/**
 * Teaching Jeev a new alert format from one example. The person says which parts of the message are the amount, the merchant and
 * the card digits; everything else is kept as the fixed text of the format, with other numbers (dates, times, references)
 * allowed to vary. The result is a regular expression with named groups that needs no AI to use later.
 */
export interface TemplateFields {
  amount: string;
  merchant: string;
  lastFour?: string | null;
}

export type TemplateResult = { ok: true; pattern: string } | { ok: false; error: string };

export interface TemplateMatch {
  amount: string;
  merchant: string;
  lastFour: string | null;
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Literal text between the parts the person marked: fixed words stay, numbers become \d+, runs of spaces become \s+. */
function literal(text: string): string {
  return text.split(/(\d+|\s+)/).map(part => (/^\d+$/.test(part) ? '\\d+' : /^\s+$/.test(part) ? '\\s+' : escape(part))).join('');
}

export function buildTemplate(sample: string, fields: TemplateFields): TemplateResult {
  const text = sample.trim();
  if (text.length < 15 || text.length > 1000) return { ok: false, error: 'The example message is too short or too long' };
  const marks: { start: number; end: number; group: string }[] = [];
  const mark = (value: string | null | undefined, group: string, source: string): string | null => {
    if (value == null || value === '') return null;
    const start = text.indexOf(value);
    if (start < 0) return `The ${source} “${value}” is not in the message`;
    if (marks.some(m => start < m.end && start + value.length > m.start)) return `The ${source} overlaps another field`;
    marks.push({ start, end: start + value.length, group });
    return null;
  };
  const problems = [
    mark(fields.amount, '(?<amount>[0-9][0-9,]*(?:\\.[0-9]{1,2})?)', 'amount'),
    mark(fields.merchant, '(?<merchant>.+?)', 'merchant'),
    mark(fields.lastFour ?? null, '(?<last4>\\d{4})', 'card digits'),
  ].filter(Boolean);
  if (problems.length) return { ok: false, error: problems[0]! };
  if (!marks.some(m => m.group.startsWith('(?<amount>'))) return { ok: false, error: 'Mark the amount in the message' };

  marks.sort((a, b) => a.start - b.start);
  let pattern = '^';
  let cursor = 0;
  for (const m of marks) {
    pattern += literal(text.slice(cursor, m.start)) + m.group;
    cursor = m.end;
  }
  pattern += `${literal(text.slice(cursor))}$`;

  // The pattern must read its own example back correctly, or it would mislead later messages.
  const read = matchTemplate(pattern, text);
  if (!read || read.amount !== fields.amount || (fields.merchant && read.merchant.trim() !== fields.merchant.trim())) {
    return { ok: false, error: 'That format could not be read back from the example. Try marking the parts again' };
  }
  return { ok: true, pattern };
}

/** Applies a saved pattern to a message. Returns null when it doesn't match, or the pattern is not usable. */
export function matchTemplate(pattern: string, message: string): TemplateMatch | null {
  if (pattern.length > 4000) return null;
  let match: RegExpExecArray | null;
  try {
    match = new RegExp(pattern, 'i').exec(message.trim());
  } catch {
    return null;
  }
  const groups = match?.groups;
  if (!groups?.amount) return null;
  return { amount: groups.amount, merchant: (groups.merchant ?? '').trim(), lastFour: groups.last4 ?? null };
}
