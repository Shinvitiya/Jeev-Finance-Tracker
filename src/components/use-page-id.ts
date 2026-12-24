'use client';

import { useParams } from 'next/navigation';
import { useState } from 'react';

/**
 * The id in this page's address. Read here rather than from the page's `params`, which only the server can fill in: everything
 * else is on the phone already, and waiting for that made each transaction open on a loading shape, or not at all offline.
 * Kept from the first render because the address moves on while Next keeps the page alive, hidden, behind the next one.
 */
export function usePageId(): string {
  const { id } = useParams<{ id: string }>();
  return useState(id)[0];
}
