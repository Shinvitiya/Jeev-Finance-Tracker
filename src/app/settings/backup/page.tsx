'use client';

import { ChevronLeft, FileSpreadsheet, FileUp, Loader2, Table2, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { useRef, useState } from 'react';
import type { OpenedBackup, RestoreCounts } from '@/backup/finance-backup';
import { useConfirm } from '@/components/confirm-dialog';
import { useFinance } from '@/components/finance-provider';
import { Card, Header, Screen, SectionTitle } from '@/components/ui';
import { todayLocal } from '@/core/local-date';
import { transactionsCsv } from '@/core/transactions-csv';
import { saveFile } from '@/lib/save-file';

const MAX_FILE_BYTES = 30 * 1024 * 1024;
const NAMES: Record<keyof RestoreCounts, [one: string, many: string]> = {
  transactions: ['transaction', 'transactions'], accounts: ['account', 'accounts'], budgets: ['budget', 'budgets'],
  ious: ['owed item', 'owed items'], bills: ['recurring payment', 'recurring payments'], costTemplates: ['template', 'templates'],
};

/** "12 transactions, 1 account and 2 budgets", leaving out what there is none of. */
function describeCounts(counts: RestoreCounts): string {
  const parts = (Object.keys(NAMES) as (keyof RestoreCounts)[]).filter(key => counts[key] > 0).map(key => `${counts[key]} ${NAMES[key][counts[key] === 1 ? 0 : 1]}`);
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0] ?? '';
}

function Action({ icon: Icon, title, body, busy, disabled, onClick }: { icon: LucideIcon; title: string; body: string; busy: boolean; disabled: boolean; onClick: () => void }) {
  return (
    <button type="button" disabled={disabled} onClick={onClick} className="flex w-full items-center gap-3 py-3 text-left disabled:opacity-50">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-surface-alt">{busy ? <Loader2 size={16} className="animate-spin text-muted" /> : <Icon size={16} className="text-muted" />}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14px]">{title}</span>
        <span className="block text-[12px] text-muted">{body}</span>
      </span>
    </button>
  );
}

export default function BackupPage() {
  const { accounts, transactions, budgets, budgetCategories, ious, bills, costTemplates, categories, restoreData } = useFinance();
  const { confirm, dialog } = useConfirm();
  const [busy, setBusy] = useState<'backup' | 'csv' | 'restore' | null>(null);
  const [result, setResult] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const data = { accounts, transactions, budgets, budgetCategories, ious, bills, costTemplates };

  async function run(kind: 'backup' | 'csv') {
    setBusy(kind); setResult(null);
    try {
      const saved = kind === 'csv'
        ? await saveFile(`Jeev-transactions-${todayLocal()}.csv`, 'text/csv', transactionsCsv(transactions, accounts, categories))
        : await saveFile(`Jeev-backup-${todayLocal()}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          // Loaded when needed, so the workbook code isn't part of opening the app.
          (await import('@/backup/finance-backup')).backupWorkbook(data, categories, new Date()));
      if (saved) setResult({ tone: 'ok', text: 'Your file is ready. Keep it somewhere safe, since it holds your financial history.' });
    } catch { setResult({ tone: 'error', text: 'Could not make the file. Nothing in Jeev was changed.' }); }
    setBusy(null);
  }

  async function open(file: File) {
    setBusy('restore'); setResult(null);
    try {
      if (file.size > MAX_FILE_BYTES) throw new Error('too large');
      const { openBackup, restoreBackup } = await import('@/backup/finance-backup');
      const backup: OpenedBackup = openBackup(new Uint8Array(await file.arrayBuffer()), categories);
      const summary = describeCounts(restoreBackup(data, backup.data, new Date()).counts);
      const made = new Date(backup.exportedAt).toLocaleDateString('en-LK', { day: 'numeric', month: 'long', year: 'numeric' });
      if (!summary) setResult({ tone: 'ok', text: `Everything in this backup from ${made} is already here.` });
      else confirm({
        title: 'Restore this backup?', body: `Made on ${made}. This adds ${summary}. What you already have stays as it is.`, confirmLabel: 'Restore',
        onConfirm: () => {
          restoreData(current => restoreBackup(current, backup.data, new Date()).data);
          setResult({ tone: 'ok', text: `Restored ${summary}.` });
        },
      });
    } catch { setResult({ tone: 'error', text: 'This file could not be read as a Jeev backup. Nothing was changed.' }); }
    setBusy(null);
  }

  return (
    <Screen>
      {dialog}
      <Link href="/settings" className="-ml-1 mb-1 flex w-fit items-center gap-0.5 text-[13px] text-muted"><ChevronLeft size={16} />Settings</Link>
      <Header title="Backup and export" />

      <SectionTitle title="Save a copy" />
      <Card className="divide-y divide-line py-0">
        <Action icon={FileSpreadsheet} title="Back up everything" body="An Excel file Jeev can restore from" busy={busy === 'backup'} disabled={busy !== null} onClick={() => void run('backup')} />
        <Action icon={Table2} title="Export transactions" body="A CSV file for Excel, Numbers or Google Sheets" busy={busy === 'csv'} disabled={busy !== null || !transactions.length} onClick={() => void run('csv')} />
      </Card>

      <SectionTitle title="Bring data back" />
      <Card className="py-0">
        <Action icon={FileUp} title="Restore from a backup" body="Adds what is missing and never replaces what you have" busy={busy === 'restore'} disabled={busy !== null} onClick={() => picker.current?.click()} />
        <input ref={picker} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="hidden" aria-label="Backup file"
          onChange={event => {
            const file = event.target.files?.[0];
            // Cleared so choosing the same file again still counts as a change.
            event.target.value = '';
            if (file) void open(file);
          }} />
      </Card>

      {result ? <p role={result.tone === 'error' ? 'alert' : 'status'} className={`mt-4 px-1 text-[13px] ${result.tone === 'error' ? 'text-expense' : 'text-muted'}`}>{result.text}</p> : null}
    </Screen>
  );
}
