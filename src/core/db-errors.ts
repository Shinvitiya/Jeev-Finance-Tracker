/** The Postgres error code (SQLSTATE) of an error, looking through the wrappers a query library puts around it. */
export function sqlState(error: unknown): string | null {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current && typeof current === 'object'; depth++) {
    const { code, cause } = current as { code?: unknown; cause?: unknown };
    if (typeof code === 'string' && /^[0-9A-Z]{5}$/.test(code)) return code;
    current = cause;
  }
  return null;
}

/**
 * Why a database call failed, for the server log. Takes the innermost error's message: the query library's own message repeats
 * the whole query with its values, which are people's transactions and must not end up in a log.
 */
export function failureReason(error: unknown): string {
  let inner = error;
  for (let depth = 0; depth < 5 && inner instanceof Error && inner.cause instanceof Error; depth++) inner = inner.cause;
  const message = inner instanceof Error ? inner.message : 'unknown error';
  return `${sqlState(error) ?? 'no code'}: ${message.startsWith('Failed query') ? 'query failed' : message.slice(0, 200)}`;
}

/**
 * Whether the database refused a row because of the row itself: bad data (class 22) or a broken constraint (class 23).
 * Sending it again can never work. Anything else, such as a lost connection or a migration that hasn't run yet, may pass,
 * so the change must be kept and sent again.
 */
export function isRowRefused(error: unknown): boolean {
  const state = sqlState(error);
  return state !== null && (state.startsWith('22') || state.startsWith('23'));
}
