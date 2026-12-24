/**
 * Lossless, offline XLSX backup format for Jeev Ledger.
 *
 * Each table has readable columns and one `__record_json` column. The latter
 * preserves nulls, booleans, and integer minor units exactly through Excel's
 * automatic cell formatting. Restore never trusts the display columns.
 */
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';

export const BACKUP_SCHEMA_VERSION = 3;
export const BACKUP_FORMAT = 'JeevLedger/XLSX';

export const TABLES = {
  transactions: {
    sheet: 'Transactions',
    columns: ['id', 'account_id', 'amount_minor', 'currency', 'direction', 'merchant', 'description', 'category_id', 'occurred_at', 'created_at', 'updated_at', 'source', 'fingerprint', 'external_reference', 'review_status', 'notes', 'tags_json', 'linked_transfer_id', 'transfer_account_id', 'recurring_id', 'bank_name'],
  },
  accounts: {
    sheet: 'Accounts',
    columns: ['id', 'name', 'bank_name', 'type', 'last_four', 'card_last_four', 'bank_account_last_four', 'currency', 'starting_balance_minor', 'credit_limit_minor', 'last_reported_balance_minor', 'balance_as_of', 'balance_source', 'is_archived', 'is_default', 'created_at', 'updated_at'],
  },
  categories: {
    sheet: 'Categories',
    columns: ['id', 'name', 'icon', 'color', 'type', 'parent_id', 'is_system', 'is_archived', 'created_at', 'updated_at'],
  },
  budgets: {
    sheet: 'Budgets',
    columns: ['id', 'name', 'limit_minor', 'currency', 'recurrence', 'start_date', 'end_date', 'is_active', 'rollover', 'created_at', 'updated_at'],
  },
  budget_categories: {
    sheet: 'Budget Categories',
    columns: ['budget_id', 'category_id'],
  },
  merchant_rules: {
    sheet: 'Merchant Rules',
    columns: ['id', 'match_type', 'pattern', 'normalized_merchant', 'category_id', 'account_id', 'priority', 'is_enabled', 'created_at', 'updated_at'],
  },
  settings: {
    sheet: 'Settings',
    columns: ['key', 'value'],
  },
  backup_records: {
    sheet: 'Backup Records',
    columns: ['id', 'created_at', 'type', 'destination', 'filename', 'schema_version', 'status', 'error'],
  },
} as const;

/**
 * Tables added after the format was fixed. They sit in their own sheets after the metadata, so older readers skip them, and a
 * backup made before they existed still opens.
 */
export const EXTRA_TABLES = {
  ious: {
    sheet: 'Owed',
    columns: ['id', 'kind', 'person', 'amount_minor', 'currency', 'account_id', 'note', 'opened_at', 'due_date', 'payments_json', 'created_at', 'updated_at'],
  },
  bills: {
    sheet: 'Recurring',
    columns: ['id', 'name', 'amount_minor', 'currency', 'account_id', 'category_id', 'every_n', 'unit', 'start_date', 'total_payments', 'paid_count', 'ended_at', 'note', 'created_at', 'updated_at'],
  },
  cost_templates: {
    sheet: 'Templates',
    columns: ['id', 'name', 'currency', 'account_id', 'items_json', 'created_at', 'updated_at'],
  },
} as const;

export type ExtraTableName = keyof typeof EXTRA_TABLES;
export type ExtraTables = { [K in ExtraTableName]: BackupRow[] };
const EXTRA_NAMES = Object.keys(EXTRA_TABLES) as ExtraTableName[];

export type TableName = keyof typeof TABLES;
export type BackupRow = Record<string, unknown>;
export type BackupTables = { [K in TableName]: BackupRow[] };
export type WorkbookSnapshot = {
  schemaVersion: 3;
  exportedAt: string;
  tables: BackupTables;
  /** Absent in backups made before these tables existed. */
  extra?: ExtraTables;
};

export type BackupPreview = {
  exportedAt: string;
  schemaVersion: number;
  counts: Record<TableName, number>;
};

const TABLE_NAMES = Object.keys(TABLES) as TableName[];
const METADATA_SHEET = 'Backup Metadata';
const XLSX_ENTRY_LIMIT = 32 * 1024 * 1024;
const XLSX_TOTAL_LIMIT = 128 * 1024 * 1024;

function u16(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | bytes[offset + 1] << 8;
}

function u32(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] | bytes[offset + 1] << 8 | bytes[offset + 2] << 16 | bytes[offset + 3] << 24) >>> 0;
}

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, value) => {
  let result = value;
  for (let i = 0; i < 8; i++) result = result & 1 ? 0xedb88320 ^ result >>> 1 : result >>> 1;
  return result >>> 0;
});

function crc32(bytes: Uint8Array): number {
  let result = 0xffffffff;
  for (const byte of bytes) result = CRC_TABLE[(result ^ byte) & 0xff] ^ result >>> 8;
  return (result ^ 0xffffffff) >>> 0;
}

/** Check declared ZIP sizes and file CRCs before trusting parsed workbook data. */
function zipDirectory(bytes: Uint8Array): Map<string, number> {
  let eocd = -1;
  for (let cursor = bytes.length - 22; cursor >= Math.max(0, bytes.length - 65_557); cursor--) {
    if (u32(bytes, cursor) === 0x06054b50) { eocd = cursor; break; }
  }
  if (eocd < 0) fail('ZIP directory is missing');
  const count = u16(bytes, eocd + 10);
  const directoryBytes = u32(bytes, eocd + 12);
  let offset = u32(bytes, eocd + 16);
  if (count > 100 || offset + directoryBytes > eocd) fail('ZIP directory is invalid');
  const checksums = new Map<string, number>();
  let total = 0;
  for (let index = 0; index < count; index++) {
    if (offset + 46 > bytes.length || u32(bytes, offset) !== 0x02014b50) fail('ZIP entry is invalid');
    const flags = u16(bytes, offset + 8);
    const method = u16(bytes, offset + 10);
    const expectedCrc = u32(bytes, offset + 16);
    const size = u32(bytes, offset + 24);
    const nameLength = u16(bytes, offset + 28);
    const extraLength = u16(bytes, offset + 30);
    const commentLength = u16(bytes, offset + 32);
    if (flags & 1 || ![0, 8].includes(method)) fail('encrypted or unsupported ZIP entry');
    if (size > XLSX_ENTRY_LIMIT || (total += size) > XLSX_TOTAL_LIMIT) fail('uncompressed workbook is too large');
    if (offset + 46 + nameLength + extraLength + commentLength > bytes.length) fail('ZIP name is invalid');
    const name = strFromU8(bytes.subarray(offset + 46, offset + 46 + nameLength));
    if (checksums.has(name) || name.startsWith('/') || name.includes('..')) fail('duplicate or unsafe ZIP path');
    checksums.set(name, expectedCrc);
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return checksums;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function fail(message: string): never {
  throw new Error(`Invalid finance backup: ${message}`);
}

function assertRow(row: unknown, table: TableName | ExtraTableName, index: number): asserts row is BackupRow {
  if (!isObject(row)) fail(`${table} row ${index + 1} is not an object`);
  for (const column of { ...TABLES, ...EXTRA_TABLES }[table].columns as readonly string[]) {
    if (!(column in row)) fail(`${table} row ${index + 1} lacks ${column}`);
  }
  for (const [key, value] of Object.entries(row)) {
    if (value !== null && !['string', 'number', 'boolean'].includes(typeof value)) {
      fail(`${table} row ${index + 1} has unsupported ${key}`);
    }
    if (typeof value === 'number' && !Number.isSafeInteger(value)) {
      fail(`${table} row ${index + 1} has an unsafe numeric ${key}`);
    }
  }
  for (const moneyColumn of ['amount_minor', 'limit_minor', 'starting_balance_minor', 'credit_limit_minor', 'last_reported_balance_minor']) {
    const value = row[moneyColumn];
    if (value === undefined || value === null) continue;
    if (typeof value === 'number' && Number.isSafeInteger(value)) continue;
    if (typeof value === 'string' && /^-?\d+$/.test(value)) continue;
    fail(`${table} row ${index + 1} has invalid ${moneyColumn}`);
  }
}

function getTables(input: unknown): BackupTables {
  if (!isObject(input)) fail('snapshot is not an object');
  const source = isObject(input.tables) ? input.tables : input;
  const output = {} as BackupTables;
  for (const table of TABLE_NAMES) {
    const rows = source[table];
    if (!Array.isArray(rows)) fail(`missing ${table} table`);
    rows.forEach((row, index) => assertRow(row, table, index));
    output[table] = rows as BackupRow[];
  }
  return output;
}

function getExtra(input: unknown): ExtraTables | undefined {
  if (input === undefined) return undefined;
  if (!isObject(input)) fail('extra tables are not an object');
  const output = {} as ExtraTables;
  for (const table of EXTRA_NAMES) {
    const rows = input[table] ?? [];
    if (!Array.isArray(rows)) fail(`${table} is not a table`);
    const seen = new Set<string>();
    rows.forEach((row, index) => {
      assertRow(row, table, index);
      if (typeof row.id !== 'string' || !row.id || seen.has(row.id)) fail(`${table} row ${index + 1} has a missing or repeated key`);
      seen.add(row.id);
    });
    output[table] = rows as BackupRow[];
  }
  return output;
}

export function validateSnapshot(input: unknown): WorkbookSnapshot {
  if (!isObject(input)) fail('snapshot is not an object');
  const version = input.schemaVersion ?? BACKUP_SCHEMA_VERSION;
  if (version !== BACKUP_SCHEMA_VERSION) fail(`unsupported schema version ${String(version)}`);
  const exportedAt = typeof input.exportedAt === 'string' ? input.exportedAt : new Date().toISOString();
  if (!Number.isFinite(Date.parse(exportedAt))) fail('invalid export timestamp');
  const tables = getTables(input);

  const ids = new Map<TableName, Set<string>>();
  for (const table of TABLE_NAMES) {
    const set = new Set<string>();
    for (const [index, row] of tables[table].entries()) {
      const id = table === 'settings' ? row.key : table === 'budget_categories' ? `${row.budget_id}:${row.category_id}` : row.id;
      if (typeof id !== 'string' || !id) fail(`${table} row ${index + 1} lacks a valid key`);
      if (set.has(id)) fail(`duplicate key in ${table}: ${id}`);
      set.add(id);
    }
    ids.set(table, set);
  }
  const references: [TableName, string, TableName][] = [
    ['transactions', 'account_id', 'accounts'], ['transactions', 'transfer_account_id', 'accounts'], ['transactions', 'category_id', 'categories'],
    ['budgets', 'id', 'budgets'], ['budget_categories', 'budget_id', 'budgets'],
    ['budget_categories', 'category_id', 'categories'], ['merchant_rules', 'category_id', 'categories'],
    ['merchant_rules', 'account_id', 'accounts'], ['categories', 'parent_id', 'categories'],
  ];
  for (const [table, column, target] of references) {
    for (const row of tables[table]) {
      const id = row[column];
      if (id !== null && id !== undefined && id !== '' && !ids.get(target)!.has(String(id))) {
        fail(`${table}.${column} points to a missing ${target} row`);
      }
    }
  }
  const extra = getExtra(input.extra);
  return { schemaVersion: 3, exportedAt, tables, ...(extra ? { extra } : {}) };
}

function xml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
}

function safeDisplay(value: unknown): string {
  if (value === null || value === undefined) return '';
  const raw = typeof value === 'string' ? value : String(value);
  // Inline strings are literal in XLSX; this also protects text copied to CSV.
  return /^[\s]*[=+\-@]/.test(raw) ? `'${raw}` : raw;
}

function excelColumn(index: number): string {
  let n = index + 1;
  let label = '';
  while (n > 0) {
    n--;
    label = String.fromCharCode(65 + n % 26) + label;
    n = Math.floor(n / 26);
  }
  return label;
}

function cell(row: number, column: number, value: string): string {
  return `<c r="${excelColumn(column)}${row}" t="inlineStr"><is><t xml:space="preserve">${xml(value)}</t></is></c>`;
}

function worksheet(headers: string[], rows: unknown[][]): string {
  const allRows = [headers, ...rows];
  const sheetRows = allRows.map((values, index) => {
    const rowNumber = index + 1;
    return `<row r="${rowNumber}">${values.map((value, col) => cell(rowNumber, col, String(value ?? ''))).join('')}</row>`;
  }).join('');
  const maxCell = `${excelColumn(headers.length - 1)}${allRows.length}`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<dimension ref="A1:${maxCell}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
    `<sheetFormatPr defaultRowHeight="16"/><sheetData>${sheetRows}</sheetData>` +
    `<autoFilter ref="A1:${maxCell}"/></worksheet>`;
}

function contentTypes(sheetCount: number): string {
  const sheets = Array.from({ length: sheetCount }, (_, index) =>
    `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
    `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
    sheets + `</Types>`;
}

function workbookXml(sheetNames: string[]): string {
  const sheets = sheetNames.map((name, index) =>
    `<sheet name="${xml(name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets}</sheets></workbook>`;
}

function workbookRels(sheetCount: number): string {
  const sheets = Array.from({ length: sheetCount }, (_, index) =>
    `<Relationship Id="rId${index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` + sheets +
    `<Relationship Id="rId${sheetCount + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;
}

export function createWorkbook(input: unknown): Uint8Array {
  const snapshot = validateSnapshot(input);
  const metadataIndex = TABLE_NAMES.length + 1;
  const extra = snapshot.extra;
  const sheetNames = [...TABLE_NAMES.map(table => TABLES[table].sheet), METADATA_SHEET, ...(extra ? EXTRA_NAMES.map(table => EXTRA_TABLES[table].sheet) : [])];
  const files: Record<string, Uint8Array> = {
    '[Content_Types].xml': strToU8(contentTypes(sheetNames.length)),
    '_rels/.rels': strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'),
    'xl/workbook.xml': strToU8(workbookXml(sheetNames)),
    'xl/_rels/workbook.xml.rels': strToU8(workbookRels(sheetNames.length)),
    'xl/styles.xml': strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="1"><font><sz val="11"/><name val="Aptos"/></font></fonts><fills count="1"><fill><patternFill patternType="none"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs></styleSheet>'),
  };
  TABLE_NAMES.forEach((table, index) => {
    const columns = TABLES[table].columns as readonly string[];
    const headers = [...columns, '__record_json'];
    const rows = snapshot.tables[table].map(row => [
      ...columns.map(column => safeDisplay(row[column])),
      JSON.stringify(row),
    ]);
    files[`xl/worksheets/sheet${index + 1}.xml`] = strToU8(worksheet(headers, rows));
  });
  const counts = Object.fromEntries(TABLE_NAMES.map(table => [table, snapshot.tables[table].length]));
  const metadataRows = [
    ['format', BACKUP_FORMAT],
    ['schemaVersion', String(snapshot.schemaVersion)],
    ['exportedAt', snapshot.exportedAt],
    ['counts', JSON.stringify(counts)],
  ];
  files[`xl/worksheets/sheet${metadataIndex}.xml`] = strToU8(worksheet(['key', 'value'], metadataRows));
  if (extra) EXTRA_NAMES.forEach((table, index) => {
    const columns = EXTRA_TABLES[table].columns as readonly string[];
    const rows = extra[table].map(row => [...columns.map(column => safeDisplay(row[column])), JSON.stringify(row)]);
    files[`xl/worksheets/sheet${metadataIndex + 1 + index}.xml`] = strToU8(worksheet([...columns, '__record_json'], rows));
  });
  return zipSync(files, { level: 2 });
}

function unescapeXml(value: string): string {
  return value.replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, (_match, entity: string) => {
    if (entity === 'amp') return '&';
    if (entity === 'lt') return '<';
    if (entity === 'gt') return '>';
    if (entity === 'quot') return '"';
    if (entity === 'apos') return "'";
    const code = entity.startsWith('#x') ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
    return Number.isFinite(code) && code <= 0x10ffff ? String.fromCodePoint(code) : '';
  });
}

function columnNumber(label: string): number {
  let value = 0;
  for (const char of label) value = value * 26 + char.charCodeAt(0) - 64;
  return value - 1;
}

function sharedStrings(xmlText: string | undefined): string[] {
  if (!xmlText) return [];
  const strings: string[] = [];
  for (const match of xmlText.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)) {
    const parts = [...match[1].matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map(piece => unescapeXml(piece[1]));
    strings.push(parts.join(''));
  }
  return strings;
}

function parseWorksheet(xmlText: string, strings: string[]): string[][] {
  if (!/<worksheet\b/.test(xmlText) || !/<sheetData\b/.test(xmlText)) fail('worksheet XML is malformed');
  const rows: string[][] = [];
  for (const rowMatch of xmlText.matchAll(/<row\b[^>]*r="(\d+)"[^>]*>([\s\S]*?)<\/row>/g)) {
    const rowIndex = Number(rowMatch[1]) - 1;
    if (!Number.isSafeInteger(rowIndex) || rowIndex < 0 || rowIndex > 1_000_000) fail('invalid worksheet row');
    const row: string[] = [];
    for (const cellMatch of rowMatch[2].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ref = /\br="([A-Z]+)\d+"/.exec(cellMatch[1]);
      if (!ref) fail('worksheet cell lacks address');
      const column = columnNumber(ref[1]);
      if (column < 0 || column > 200) fail('worksheet column is out of range');
      const type = /\bt="([^"]+)"/.exec(cellMatch[1])?.[1];
      const body = cellMatch[2] ?? '';
      let value = '';
      if (type === 'inlineStr') {
        value = [...body.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map(item => unescapeXml(item[1])).join('');
      } else {
        value = unescapeXml(/<v>([\s\S]*?)<\/v>/.exec(body)?.[1] ?? '');
        if (type === 's') value = strings[Number(value)] ?? fail('missing shared string');
      }
      row[column] = value;
    }
    rows[rowIndex] = row;
  }
  return rows;
}

function textEntry(zip: Record<string, Uint8Array>, path: string): string {
  const bytes = zip[path];
  if (!bytes) fail(`missing ${path}`);
  if (bytes.length > XLSX_ENTRY_LIMIT) fail(`${path} is too large`);
  return strFromU8(bytes);
}

export function parseWorkbook(bytes: Uint8Array): WorkbookSnapshot {
  if (!(bytes instanceof Uint8Array) || bytes.length < 100 || bytes.length > XLSX_TOTAL_LIMIT) fail('file is empty or too large');
  const checksums = zipDirectory(bytes);
  let zip: Record<string, Uint8Array>;
  try {
    zip = unzipSync(bytes);
  } catch {
    return fail('ZIP structure is corrupt');
  }
  for (const [path, expectedCrc] of checksums) {
    const content = zip[path];
    if (!content || content.length > XLSX_ENTRY_LIMIT || crc32(content) !== expectedCrc) fail(`ZIP entry ${path} is corrupt`);
  }
  if (!zip['[Content_Types].xml'] || !zip['xl/workbook.xml']) fail('not an XLSX workbook');
  const workbook = textEntry(zip, 'xl/workbook.xml');
  const expectedNames = [...TABLE_NAMES.map(table => TABLES[table].sheet), METADATA_SHEET];
  for (const name of expectedNames) {
    if (!workbook.includes(`name="${xml(name)}"`)) fail(`missing ${name} sheet`);
  }
  const strings = sharedStrings(zip['xl/sharedStrings.xml'] ? textEntry(zip, 'xl/sharedStrings.xml') : undefined);
  const metadataSheet = parseWorksheet(textEntry(zip, `xl/worksheets/sheet${expectedNames.length}.xml`), strings);
  const metadata = Object.fromEntries(metadataSheet.slice(1).filter(row => row?.[0]).map(row => [row[0], row[1] ?? '']));
  // The native App Intent uses snake_case metadata; both exporters share the
  // same table layout and exact-record column.
  if (metadata.format !== BACKUP_FORMAT && metadata.app_marker !== 'JeevLedger') fail('unrecognized backup format');
  const schemaVersion = metadata.schemaVersion ?? metadata.schema_version;
  const exportedAt = metadata.exportedAt ?? metadata.created_at;
  const sourceVersion = Number(schemaVersion);
  if (![1, 2, BACKUP_SCHEMA_VERSION].includes(sourceVersion)) fail(`unsupported schema version ${schemaVersion}`);
  if (!Number.isFinite(Date.parse(exportedAt))) fail('invalid export timestamp');
  let expectedCounts: Record<string, number> | undefined;
  if (metadata.counts) {
    try {
      expectedCounts = JSON.parse(metadata.counts);
    } catch {
      return fail('invalid row counts');
    }
  }
  const tables = {} as BackupTables;
  TABLE_NAMES.forEach((table, index) => {
    const rows = parseWorksheet(textEntry(zip, `xl/worksheets/sheet${index + 1}.xml`), strings);
    const headers = rows[0] ?? fail(`missing ${table} headers`);
    const columns = TABLES[table].columns as readonly string[];
    for (const column of columns.filter(column =>
      !(table === 'accounts' && sourceVersion === 1 && ['card_last_four', 'bank_account_last_four'].includes(column))
      && !(sourceVersion < 3 && ((table === 'accounts' && column === 'credit_limit_minor') || (table === 'transactions' && column === 'transfer_account_id'))))) {
      if (!headers.includes(column)) fail(`${table} lacks ${column} header`);
    }
    const jsonColumn = headers.indexOf('__record_json');
    if (jsonColumn < 0) fail(`${table} lacks exact record data`);
    tables[table] = rows.slice(1).filter(row => row?.some(value => value !== undefined && value !== '')).map((row, rowIndex) => {
      try {
        const item = JSON.parse(row[jsonColumn]);
        if (sourceVersion === 1 && table === 'accounts' && isObject(item)) {
          item.card_last_four = typeof item.last_four === 'string' && /^\d{4}$/.test(item.last_four) ? item.last_four : null;
          item.bank_account_last_four = null;
        }
        if (sourceVersion < 3 && table === 'accounts' && isObject(item) && !('credit_limit_minor' in item)) item.credit_limit_minor = null;
        if (sourceVersion < 3 && table === 'transactions' && isObject(item) && !('transfer_account_id' in item)) item.transfer_account_id = null;
        assertRow(item, table, rowIndex);
        return item;
      } catch {
        return fail(`${table} row ${rowIndex + 1} has invalid record data`);
      }
    });
    if (expectedCounts && tables[table].length !== expectedCounts[table]) fail(`${table} row count differs from metadata`);
  });
  // All of the added sheets or none: they are always written together.
  const hasExtra = EXTRA_NAMES.every(table => workbook.includes(`name="${xml(EXTRA_TABLES[table].sheet)}"`));
  const extra = hasExtra ? Object.fromEntries(EXTRA_NAMES.map((table, index) => {
    const rows = parseWorksheet(textEntry(zip, `xl/worksheets/sheet${expectedNames.length + 1 + index}.xml`), strings);
    const jsonColumn = rows[0]?.indexOf('__record_json') ?? -1;
    if (jsonColumn < 0) fail(`${table} lacks exact record data`);
    return [table, rows.slice(1).filter(row => row?.[jsonColumn]).map((row, rowIndex) => {
      try { return JSON.parse(row[jsonColumn]) as unknown; } catch { return fail(`${table} row ${rowIndex + 1} has invalid record data`); }
    })];
  })) : undefined;
  return validateSnapshot({ schemaVersion: 3, exportedAt, tables, extra });
}

export function previewWorkbook(bytes: Uint8Array): BackupPreview {
  const parsed = parseWorkbook(bytes);
  return {
    exportedAt: parsed.exportedAt,
    schemaVersion: parsed.schemaVersion,
    counts: Object.fromEntries(TABLE_NAMES.map(table => [table, parsed.tables[table].length])) as Record<TableName, number>,
  };
}

/** Merge on stable row keys. Incoming rows win except duplicate transactions. */
export function mergeSnapshots(currentInput: unknown, incomingInput: unknown): WorkbookSnapshot {
  const current = validateSnapshot(currentInput);
  const incoming = validateSnapshot(incomingInput);
  const tables = {} as BackupTables;
  for (const table of TABLE_NAMES) {
    const key = (row: BackupRow): string => table === 'settings' ? String(row.key) :
      table === 'budget_categories' ? `${row.budget_id}:${row.category_id}` : String(row.id);
    const merged = new Map(current.tables[table].map(row => [key(row), row]));
    const fingerprints = table === 'transactions' ? new Set(current.tables.transactions.map(row => row.fingerprint).filter(Boolean)) : null;
    for (const row of incoming.tables[table]) {
      if (table === 'transactions' && !merged.has(key(row)) && row.fingerprint && fingerprints!.has(row.fingerprint)) continue;
      merged.set(key(row), row);
      if (table === 'transactions' && row.fingerprint) fingerprints!.add(row.fingerprint);
    }
    tables[table] = [...merged.values()];
  }
  const extra = current.extra || incoming.extra ? Object.fromEntries(EXTRA_NAMES.map(table => [
    table, [...new Map([...(current.extra?.[table] ?? []), ...(incoming.extra?.[table] ?? [])].map(row => [row.id, row])).values()],
  ])) : undefined;
  return validateSnapshot({ schemaVersion: 3, exportedAt: new Date().toISOString(), tables, extra });
}
