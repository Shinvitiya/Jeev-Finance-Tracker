'use client';

import { X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { use, useState } from 'react';
import { CARD_NETWORKS, type CardNetwork } from '@/core/card-networks';
import { newId } from '@/core/ids';
import { accountToInput, buildNewAccount, canLinkCard, hasCard, isBankAccount } from '@/core/new-account';
import type { AccountRow, AccountType } from '@/core/types';
import { BankPicker, OTHER_BANK } from './bank-picker';
import { checkBalanceHref, checkedOn } from './balance-check';
import { useFinance } from './finance-provider';
import { Chip, inputClass, Label } from './form-parts';
import { CardNetworkBadge } from './logos';
import { useSwipeToClose } from './swipe-to-close';
import { useConfirm } from './confirm-dialog';
import { Money, Screen } from './ui';

const TYPES: { value: AccountType; label: string; name: string }[] = [
  { value: 'savings', label: 'Savings', name: 'Savings' },
  { value: 'current', label: 'Current', name: 'Current account' },
  { value: 'credit', label: 'Credit card', name: 'Credit card' },
  { value: 'debit', label: 'Debit card', name: 'Debit card' },
  { value: 'cash', label: 'Cash', name: 'Cash' },
  { value: 'other', label: 'Other', name: 'Account' },
];

export function AccountForm({ existing }: { existing?: AccountRow }) {
  const router = useRouter();
  const { accounts, transactions, addAccount, updateAccount, deleteAccount } = useFinance();
  const { confirm, dialog } = useConfirm();
  const initial = existing ? accountToInput(existing) : null;
  const [type, setType] = useState<AccountType>(initial?.type ?? 'savings');
  const [name, setName] = useState(initial?.name ?? '');
  const [bankChoice, setBankChoice] = useState(initial?.bankChoice ?? '');
  const [otherBank, setOtherBank] = useState(initial?.bankName ?? '');
  const [lastFour, setLastFour] = useState(initial?.lastFour ?? '');
  const [cardLastFour, setCardLastFour] = useState(initial?.cardLastFour ?? '');
  const [cardNetwork, setCardNetwork] = useState<CardNetwork | null>(initial?.cardNetwork ?? null);
  const [balance, setBalance] = useState(initial?.balance ?? '');
  const [creditLimit, setCreditLimit] = useState(initial?.creditLimit ?? '');
  const [makeDefault, setMakeDefault] = useState(initial?.makeDefault ?? accounts.length === 0);
  const [error, setError] = useState<string | null>(null);

  // A sheet over the Wallet: swipe down to close it, as with the X.
  useSwipeToClose(() => router.back());

  const bankAccount = isBankAccount(type);
  const credit = type === 'credit';
  const cardNumber = credit || type === 'debit';
  // Once a balance has been checked with the bank, the starting one no longer decides today's figure.
  const checked = existing?.last_reported_balance_minor != null && (existing.type === 'credit') === credit ? existing : null;
  const placeholderName = TYPES.find(t => t.value === type)?.name ?? 'Account';

  function save(event: React.FormEvent) {
    event.preventDefault();
    const result = buildNewAccount({
      type, name: name.trim() || placeholderName, bankName: bankChoice === OTHER_BANK ? otherBank : bankChoice,
      lastFour, cardLastFour, cardNetwork, balance, creditLimit, makeDefault,
    }, newId(), new Date(), existing);
    if (!result.ok) return setError(result.error);
    if (existing) updateAccount(result.account);
    else addAccount(result.account);
    router.back();
  }

  function remove() {
    if (!existing) return;
    const count = transactions.filter(t => t.account_id === existing.id || t.transfer_account_id === existing.id).length;
    const keeps = count ? `Its ${count} transaction${count === 1 ? '' : 's'} will stay in your history without an account. ` : '';
    confirm({
      title: `Delete ${existing.name}?`, body: `${keeps}This cannot be undone.`, confirmLabel: 'Delete', destructive: true,
      onConfirm: () => { deleteAccount(existing.id); router.back(); },
    });
  }

  return (
    <Screen>
      {dialog}
      {/* Grab handle, as on iOS sheets: says the sheet can be swiped down. */}
      <div aria-hidden className="mx-auto -mt-1 mb-2 h-[5px] w-9 rounded-full bg-subtle/50" />
      <header className="mb-5 flex h-11 items-center justify-between">
        <h1 className="text-base font-medium">{existing ? 'Edit account' : 'New account'}</h1>
        <button type="button" onClick={() => router.back()} aria-label="Close" className="flex size-9 items-center justify-center rounded-full bg-surface-alt hover:bg-line"><X size={18} /></button>
      </header>
      <form onSubmit={save} noValidate>
        <Label>Type</Label>
        <div className="mb-5 flex flex-wrap gap-2">
          {TYPES.map(t => <Chip key={t.value} selected={type === t.value} onClick={() => { setType(t.value); setError(null); }}>{t.label}</Chip>)}
        </div>

        <Label htmlFor="account-name">Name</Label>
        <input id="account-name" value={name} onChange={e => setName(e.target.value)} placeholder={placeholderName} className={inputClass} />

        {bankAccount ? (
          <>
            <Label htmlFor="account-bank">Bank</Label>
            <BankPicker id="account-bank" value={bankChoice} onChange={setBankChoice} />
            {bankChoice === OTHER_BANK ? (
              <>
                <Label htmlFor="account-other-bank">Bank name</Label>
                <input id="account-other-bank" value={otherBank} onChange={e => setOtherBank(e.target.value)} placeholder="Which bank?" className={inputClass} />
              </>
            ) : null}

            <Label htmlFor="account-last-four">{cardNumber ? 'Card number, last 4 digits (optional)' : 'Account number, last 4 digits (optional)'}</Label>
            <input id="account-last-four" inputMode="numeric" maxLength={4} value={lastFour} onChange={e => setLastFour(e.target.value.replace(/\D/g, ''))} placeholder="1234" className={`${inputClass} tracking-[.2em]`} />

            {canLinkCard(type) ? (
              <>
                <Label htmlFor="account-card-last-four">Debit card number, last 4 digits (optional)</Label>
                <input id="account-card-last-four" inputMode="numeric" maxLength={4} value={cardLastFour} onChange={e => setCardLastFour(e.target.value.replace(/\D/g, ''))} placeholder="1234" className={`${inputClass} tracking-[.2em]`} />
                <p className="-mt-3 mb-5 text-xs leading-relaxed text-muted">Card alerts name the card, not the account. Add both so each alert lands on this account.</p>
              </>
            ) : null}
          </>
        ) : null}

        {hasCard(type) ? (
          <>
            <Label>Card network</Label>
            <div className="mb-5 flex flex-wrap gap-2">
              <Chip selected={cardNetwork == null} onClick={() => setCardNetwork(null)}>None</Chip>
              {CARD_NETWORKS.map(network => (
                <Chip key={network.id} selected={cardNetwork === network.id} onClick={() => setCardNetwork(network.id)}>
                  <CardNetworkBadge network={network.id} />
                  {network.label}
                </Chip>
              ))}
            </div>
          </>
        ) : null}

        {credit ? (
          <>
            <Label htmlFor="account-limit">Credit limit (LKR)</Label>
            <input id="account-limit" inputMode="decimal" value={creditLimit} onChange={e => setCreditLimit(e.target.value)} placeholder="0.00" className={`${inputClass} tabular-nums`} />
          </>
        ) : null}

        {checked ? (
          <>
            <Label>{credit ? 'Amount owed' : 'Balance'}</Label>
            <Link href={checkBalanceHref(checked.id)} className="mb-5 flex items-center gap-3 rounded-xl bg-surface px-3 py-2.5 text-sm active:opacity-60">
              <span className="min-w-0 flex-1"><Money minor={checked.last_reported_balance_minor!} currency={checked.currency} /><span className="mt-0.5 block text-xs text-muted">{checkedOn(checked)}</span></span>
              <span className="text-muted">Check again</span>
            </Link>
          </>
        ) : (
          <>
            <Label htmlFor="account-balance">{existing ? (credit ? 'Starting amount owed (LKR)' : 'Starting balance (LKR)') : credit ? 'Amount owed now (LKR)' : 'Balance now (LKR)'}</Label>
            <input id="account-balance" inputMode="decimal" value={balance} onChange={e => setBalance(e.target.value)} placeholder="0.00" className={`${inputClass} mb-1.5 tabular-nums`} />
            <p className="mb-5 px-0.5 text-xs leading-relaxed text-muted">
              {existing ? 'The amount before the transactions you’ve added. Changing it moves today’s figure by the same amount.' : credit ? 'Purchases you add from now on are counted on top of this.' : 'Transactions you add from now on adjust this balance.'}
            </p>
          </>
        )}

        <button type="button" role="switch" aria-checked={makeDefault} onClick={() => setMakeDefault(on => !on)}
          className="mb-6 flex w-full items-center justify-between gap-3 rounded-xl border border-transparent bg-surface px-3 py-2.5 text-left text-sm">
          <span>
            <span className="block text-ink">Default account</span>
            <span className="block text-xs text-muted">Picked first for new transactions</span>
          </span>
          <span aria-hidden className={`relative h-[26px] w-[44px] shrink-0 rounded-full transition-colors ${makeDefault ? 'bg-income' : 'bg-surface-alt'}`}>
            <span className={`absolute top-[3px] size-5 rounded-full bg-white shadow transition-transform ${makeDefault ? 'translate-x-[21px]' : 'translate-x-[3px]'}`} />
          </span>
        </button>

        {error ? <p role="alert" className="mb-4 text-sm text-expense">{error}</p> : null}
        <button type="submit" className="h-11 w-full rounded-xl bg-ink text-sm font-medium text-background transition-transform active:scale-[.98]">{existing ? 'Save changes' : 'Add account'}</button>
        {existing ? <button type="button" onClick={remove} className="mt-2 h-11 w-full text-sm font-medium text-expense">Delete account</button> : null}
      </form>
    </Screen>
  );
}

export function EditAccount({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { accounts } = useFinance();
  const existing = accounts.find(a => a.id === id);
  if (!existing) {
    return (
      <Screen>
        <h1 className="mb-2 text-base font-medium">Account not found</h1>
        <p className="mb-6 text-muted">It may have been deleted.</p>
        <Link href="/accounts" className="font-medium text-accent">Back to the Wallet</Link>
      </Screen>
    );
  }
  return <AccountForm key={existing.id} existing={existing} />;
}
