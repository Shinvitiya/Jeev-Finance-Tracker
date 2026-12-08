export const BANKS = [
  { name: 'Commercial Bank', domain: 'combank.lk', aliases: ['COMMERCIALBANK', 'COMBANK', 'COMMERZBANKLK'] },
  { name: 'Sampath Bank', domain: 'sampath.lk', aliases: ['SAMPATHBANK', 'SAMPATH'] },
  { name: 'Hatton National Bank', domain: 'hnb.lk', aliases: ['HATTONNATIONALBANK', 'HNB'] },
  { name: 'Bank of Ceylon', domain: 'boc.lk', aliases: ['BANKOFCEYLON', 'BOC'] },
  { name: "People's Bank", domain: 'peoplesbank.lk', aliases: ['PEOPLESBANK'] },
  { name: 'Seylan Bank', domain: 'seylan.lk', aliases: ['SEYLANBANK', 'SEYLAN'] },
  { name: 'Nations Trust Bank', domain: 'nationstrust.com', aliases: ['NATIONSTRUSTBANK', 'NTB'] },
  { name: 'National Savings Bank', domain: 'nsb.lk', aliases: ['NATIONALSAVINGSBANK', 'NSB'] },
  { name: 'DFCC Bank', domain: 'dfcc.lk', aliases: ['DFCCBANK', 'DFCC'] },
  { name: 'HSBC', domain: 'hsbc.lk', aliases: ['HSBC'] },
  { name: 'Standard Chartered', domain: 'sc.com', aliases: ['STANDARDCHARTERED', 'SCB'] },
  { name: 'Amana Bank', domain: 'amanabank.lk', aliases: ['AMANABANK', 'AMANA'] },
  { name: 'NDB Bank', domain: 'ndbbank.com', aliases: ['NDBBANK', 'NDB', 'NATIONALDEVELOPMENTBANK'] },
  { name: 'Pan Asia Bank', domain: 'pabcbank.com', aliases: ['PANASIABANK', 'PANASIA', 'PABC'] },
  { name: 'Union Bank', domain: 'unionb.com', aliases: ['UNIONBANK', 'UNIONBANKOFCOLOMBO'] },
  { name: 'Cargills Bank', domain: 'cargillsbank.com', aliases: ['CARGILLSBANK'] },
  { name: 'SDB Bank', domain: 'sdb.lk', aliases: ['SDBBANK', 'SDB', 'SANASADEVELOPMENTBANK'] },
] as const;

export function canonicalBankName(name: string): string {
  const key = name.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return BANKS.find(bank => bank.aliases.some(alias => alias === key))?.name ?? name.trim();
}

/** Website of a bank, used to fetch its icon when the app has no bundled logo. */
export function bankDomain(name: string | null): string | null {
  if (!name) return null;
  const canonical = canonicalBankName(name);
  return BANKS.find(bank => bank.name === canonical)?.domain ?? null;
}
