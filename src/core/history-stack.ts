/**
 * The sub pages open above a main page, oldest first, kept in step with the browser's history. `how` is how the new page came
 * up: opened on top, put in place of the current one, or reached by going back.
 */
export function nextStack(stack: readonly string[], path: string, how: 'opened' | 'replaced' | 'back', isRoot: boolean): string[] {
  if (isRoot) return [];
  if (how === 'back') {
    const at = stack.lastIndexOf(path);
    // Forward is rare in an installed app: a page not in the stack counts as opened.
    return at >= 0 ? stack.slice(0, at + 1) : [...stack, path];
  }
  // With nothing underneath, the app was opened on a sub page, and what replaces it has nothing underneath either.
  if (how === 'replaced') return stack.length ? [...stack.slice(0, -1), path] : [];
  return [...stack, path];
}

/** How many steps back `path` is from the page on top, or 0 if it isn't underneath it. */
export function stepsBackTo(stack: readonly string[], path: string): number {
  const at = stack.lastIndexOf(path);
  return at < 0 ? 0 : stack.length - 1 - at;
}
