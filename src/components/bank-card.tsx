import { CARD_NETWORKS } from '@/core/card-networks';
import type { AccountRow } from '@/core/types';
import type { AccountDisplay } from '@/lib/balances';
import { NotePrint } from './banknote';
import { bankCardTheme, BankWordmark, CardNetworkMark, type CardTheme } from './logos';
import { TabLink } from './tab-history';
import { Money } from './ui';

const TYPE_LABEL: Record<string, string> = { savings: 'Savings', current: 'Current', debit: 'Debit', credit: 'Credit', cash: 'Cash', other: 'Account' };

/** Two flat discs printed off the card's right edge, one over the other, in the bank's colour. */
function CardPrint({ theme }: { theme: CardTheme }) {
  const opacity = theme.dark ? 0.16 : 0.1;
  return (
    <svg viewBox="0 0 343 216" preserveAspectRatio="xMaxYMax slice" className="pointer-events-none absolute inset-0 size-full" aria-hidden>
      <circle cx="318" cy="196" r="150" fill={theme.print} opacity={opacity} />
      <circle cx="372" cy="104" r="150" fill={theme.print} opacity={opacity} />
    </svg>
  );
}

/** What is printed on an account's card: the bank's colours, or a banknote for cash. */
function AccountPrint({ account, theme, strip }: { account: AccountRow; theme: CardTheme; strip?: boolean }) {
  if (account.type === 'cash') return <NotePrint symbol={account.currency === 'LKR' ? 'Rs' : account.currency} strip={strip} />;
  return <CardPrint theme={theme} />;
}

/** The gold contact chip. */
function Chip() {
  return (
    <svg width="38" height="28" viewBox="0 0 38 28" aria-hidden>
      <rect width="38" height="28" rx="6" fill="#d9b76a" />
      <path d="M0 9.5h12.5M0 18.5h12.5M25.5 9.5H38M25.5 18.5H38M12.5 0v28M25.5 0v28M12.5 14h13" stroke="#8d7136" strokeWidth="1" fill="none" />
    </svg>
  );
}

/** An account drawn as its bank card, filling the box it is given. The Wallet stacks these so only the top quarter shows. */
export function BankCard({ display }: { display: AccountDisplay }) {
  const { account, amountMinor } = display;
  const ending = account.card_last_four ?? account.last_four;
  const theme = bankCardTheme(account.bank_name);
  const soft = theme.dark ? 'text-white/70' : 'text-black/60';
  const cash = account.type === 'cash';
  return (
    <div className={`relative size-full overflow-hidden rounded-2xl px-5 pb-4 pt-3 shadow-[0_-1px_0_rgba(0,0,0,.14),0_-3px_10px_rgba(0,0,0,.14)] ${theme.dark ? 'text-white' : 'text-[#111]'}`} style={{ backgroundColor: theme.background }}>
      <AccountPrint account={account} theme={theme} />
      <div className="relative flex h-full flex-col justify-between">
        <div className="flex h-9 items-center justify-between gap-3">
          <BankWordmark bankName={account.bank_name} dark={theme.dark} />
          <span className="shrink-0 text-right">
            <span className="block text-base font-medium leading-5">{amountMinor == null ? '—' : <Money minor={amountMinor} currency={account.currency} />}</span>
            <span className={`block text-xs ${soft}`}>{display.label}</span>
          </span>
        </div>
        {cash ? null : <Chip />}
        <div className="flex items-end justify-between gap-3">
          {/* Cash cards already say "Cash" at the top, so skip the repeated name and type. */}
          {cash ? <p className={`text-xs ${soft}`}>Cash on hand</p> : (
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{account.name}</p>
              <p className={`text-xs tabular-nums ${soft}`}>{TYPE_LABEL[account.type]}{ending ? <span className="ml-2 tracking-[.1em]">•••• {ending}</span> : null}</p>
            </div>
          )}
          <CardNetworkMark network={account.card_network} dark={theme.dark} />
        </div>
      </div>
    </div>
  );
}

/** Home's small wallet: the cards overlapping, each showing its bank, balance and name. Tapping one opens that card. */
export function CardStack({ displays }: { displays: AccountDisplay[] }) {
  return (
    <ul>
      {displays.map(({ account, amountMinor, label }, i) => {
        const theme = bankCardTheme(account.bank_name);
        const soft = theme.dark ? 'text-white/70' : 'text-black/60';
        const front = i === displays.length - 1;
        const ending = account.card_last_four ?? account.last_four;
        const network = CARD_NETWORKS.find(n => n.id === account.card_network)?.label;
        return (
          <li key={account.id} className={`relative ${i ? '-mt-10' : ''}`}>
            <TabLink href={`/accounts?account=${encodeURIComponent(account.id)}`} style={{ backgroundColor: theme.background }}
              className={`relative block h-[100px] overflow-hidden rounded-2xl px-5 pt-3 shadow-[0_-1px_0_rgba(0,0,0,.14),0_-3px_10px_rgba(0,0,0,.14)] transition-transform duration-200 active:-translate-y-1 ${theme.dark ? 'text-white' : 'text-[#111]'}`}>
              {front ? <AccountPrint account={account} theme={theme} strip /> : null}
              <span className="relative flex h-9 items-center justify-between gap-3">
                <BankWordmark bankName={account.bank_name} dark={theme.dark} />
                <span className="min-w-0 text-right">
                  <span className="block text-sm font-medium">{amountMinor == null ? '—' : <Money minor={amountMinor} currency={account.currency} />}</span>
                  <span className={`block truncate text-xs ${soft}`}>{account.type === 'cash' ? label : account.name}</span>
                </span>
              </span>
              {front ? (
                <span className={`relative mt-4 flex justify-between gap-3 text-xs tabular-nums ${soft}`}>
                  <span>{account.type === 'cash' ? 'Cash on hand' : TYPE_LABEL[account.type]}</span>
                  {ending ? <span>{network ? `${network} ` : ''}•••• {ending}</span> : null}
                </span>
              ) : null}
            </TabLink>
          </li>
        );
      })}
    </ul>
  );
}
