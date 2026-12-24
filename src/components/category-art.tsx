import type { ReactNode } from 'react';

/*
 * The picture of each category: one real thing you would find there, drawn on a 32 by 32 grid in flat shapes. They are read at
 * 20 to 44px, so each has a silhouette of its own, no outlines and only the details that survive at that size.
 * Keys match `icon` in src/lib/categories.ts.
 */
export const CATEGORY_ART: Record<string, ReactNode> = {
  /** A paper bag with greens and a tomato showing. */
  groceries: (
    <>
      <path d="M9 13C7 8 9 4 12 3c1 3 2 6 1 10zM14 13c-1-5 1-9 5-10 1 4 0 8-2 10z" fill="#4CB963" />
      <path d="M12.5 13c0-4 1-7 3-9 2 3 2 6 1 9z" fill="#8BDB7C" />
      <circle cx="21.5" cy="11" r="4.2" fill="#F0554A" />
      <path d="M6 12h20l-1.6 15.2A2 2 0 0 1 22.4 29H9.6a2 2 0 0 1-2-1.8z" fill="#E2B47A" />
      <path d="M6 12h20l-.45 4.2H6.45z" fill="#C8955A" />
    </>
  ),
  /** A bowl of rice and curry, steaming. */
  dining: (
    <>
      <path d="M12 3c-2 2 2 3 0 5.5M19 3c-2 2 2 3 0 5.5" stroke="#FFE3C7" strokeWidth="1.8" strokeLinecap="round" fill="none" />
      <path d="M6 17c0-4 4-6.5 10-6.5S26 13 26 17z" fill="#FFF6E6" />
      <path d="M15 17c0-3.5 2-5.8 5-5.8 3.6 1 6 3 6 5.8z" fill="#D9622B" />
      <circle cx="20.5" cy="14.3" r="1.3" fill="#6FBF5B" />
      <path d="M3.5 16.5h25C28.5 23 24 28 16 28S3.5 23 3.5 16.5z" fill="#F28C38" />
      <path d="M3.5 16.5h25l-.3 2.7H3.8z" fill="#FFB46E" />
    </>
  ),
  /** The front of a bus. */
  transport: (
    <>
      <rect x="7" y="25" width="4.5" height="4" rx="1.3" fill="#D5DEE8" />
      <rect x="20.5" y="25" width="4.5" height="4" rx="1.3" fill="#D5DEE8" />
      <rect x="2.5" y="11" width="3" height="6" rx="1.4" fill="#8CC7FA" />
      <rect x="26.5" y="11" width="3" height="6" rx="1.4" fill="#8CC7FA" />
      <rect x="5" y="3.5" width="22" height="23" rx="4" fill="#3B9EF5" />
      <rect x="10" y="5.3" width="12" height="2.6" rx="1.2" fill="#FFD84A" />
      <path d="M7.5 9.8h17v7.7h-17z" fill="#E9F6FF" />
      <path d="M15.3 9.8h1.4v7.7h-1.4z" fill="#3B9EF5" />
      <circle cx="9.8" cy="21.8" r="1.9" fill="#FFF2B8" />
      <circle cx="22.2" cy="21.8" r="1.9" fill="#FFF2B8" />
      <rect x="13" y="20.7" width="6" height="2.2" rx="1" fill="#1F6FC0" />
    </>
  ),
  /** A petrol pump with its hose. */
  fuel: (
    <>
      <path d="M20 13h2.5a2 2 0 0 1 2 2v7.5a2 2 0 0 0 4 0V12l-4-4.5" fill="none" stroke="#E8E2D2" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="4.5" y="3.5" width="16" height="24" rx="3" fill="#F2B134" />
      <rect x="3" y="26" width="19" height="3" rx="1.5" fill="#C98618" />
      <rect x="7.5" y="6.5" width="10" height="7.5" rx="1.5" fill="#3A2C0C" />
      <path d="M12.5 16.3c2 2.4 3 3.7 3 5.2a3 3 0 0 1-6 0c0-1.5 1-2.8 3-5.2z" fill="#FFF3D1" />
    </>
  ),
  /** A shop's carrier bag. */
  shopping: (
    <>
      <path d="M11 12V9a5 5 0 0 1 10 0v3" fill="none" stroke="#FFD0E4" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M6 10.5h20l1.5 16a2.3 2.3 0 0 1-2.3 2.5H6.8a2.3 2.3 0 0 1-2.3-2.5z" fill="#EC5FA0" />
      <path d="M16 24.5l-4.3-4.2a2.7 2.7 0 0 1 4.3-3.2 2.7 2.7 0 0 1 4.3 3.2z" fill="#FFE6F0" />
    </>
  ),
  /** A laptop with a phone beside it. */
  electronics: (
    <>
      <rect x="4" y="6" width="21" height="15" rx="2.2" fill="#8E9BB3" />
      <rect x="6" y="8" width="17" height="11" rx="1" fill="#3DD0E6" />
      <path d="M6 19l8-11h5l-8 11z" fill="#8BE9F5" />
      <path d="M1.5 22h25v1.5a2 2 0 0 1-2 2h-21a2 2 0 0 1-2-2z" fill="#C6CFDE" />
      <rect x="20.5" y="12.5" width="9.5" height="16.5" rx="2.2" fill="#F2F5FA" />
      <rect x="22" y="14.5" width="6.5" height="11" rx=".8" fill="#4B6BFB" />
      <rect x="24" y="26.6" width="2.5" height="1" rx=".5" fill="#8E9BB3" />
    </>
  ),
  /** A T-shirt. */
  clothing: (
    <>
      <path d="M11 4 3 8.5l2.7 7L9 14v13a1.8 1.8 0 0 0 1.8 1.8h10.4A1.8 1.8 0 0 0 23 27V14l3.3 1.5 2.7-7L21 4z" fill="#C65BD6" />
      <path d="M11 4a5 5 0 0 0 10 0h-2.3a2.7 2.7 0 0 1-5.4 0z" fill="#F0B9F7" />
      <path d="M9 18h14v3.2H9z" fill="#F0B9F7" />
    </>
  ),
  /** A claw hammer. */
  home: (
    <g transform="rotate(45 16 16)">
      <rect x="13.8" y="9" width="4.4" height="21.5" rx="2" fill="#C98A4B" />
      <path d="M13.8 20h4.4v8.5a2 2 0 0 1-2 2h-.4a2 2 0 0 1-2-2z" fill="#E5533D" />
      <path d="M12 3.5h7c4 0 7 1.5 9 5.5-3-1.5-5.5-1.5-8 1.5h-8z" fill="#DCE3EC" />
      <rect x="5.5" y="2.5" width="7.5" height="9" rx="1.8" fill="#A9B4C2" />
    </g>
  ),
  /** A capsule and a tablet. */
  pharmacy: (
    <>
      <g transform="rotate(-45 14 15)">
        <path d="M14 9.5h7a5.5 5.5 0 0 1 0 11h-7z" fill="#F4FBFA" />
        <path d="M14 9.5H7a5.5 5.5 0 0 0 0 11h7z" fill="#1FB5A3" />
        <rect x="5.5" y="11.5" width="6.5" height="2" rx="1" fill="#9BE8DD" />
      </g>
      <circle cx="23.5" cy="23.5" r="5.5" fill="#FFC857" />
      <rect x="19.5" y="22.7" width="8" height="1.6" rx=".8" fill="#C98618" />
    </>
  ),
  /** A first aid box. */
  healthcare: (
    <>
      <path d="M11.5 9V7.5A2.5 2.5 0 0 1 14 5h4a2.5 2.5 0 0 1 2.5 2.5V9" fill="none" stroke="#F2777F" strokeWidth="2.2" />
      <rect x="3.5" y="8.5" width="25" height="19.5" rx="3.5" fill="#FFF3F3" />
      <path d="M3.5 23.5h25v1a3.5 3.5 0 0 1-3.5 3.5H7a3.5 3.5 0 0 1-3.5-3.5z" fill="#F6C6C9" />
      <path d="M14 11.5h4v4h4v4h-4v4h-4v-4h-4v-4h4z" fill="#EF4351" />
    </>
  ),
  /** A dumbbell. */
  personal_care: (
    <g transform="rotate(-35 16 16)">
      <rect x="8" y="14.2" width="16" height="3.6" fill="#E9DFDA" />
      <rect x="1" y="12" width="3.5" height="8" rx="1.6" fill="#D65A35" />
      <rect x="27.5" y="12" width="3.5" height="8" rx="1.6" fill="#D65A35" />
      <rect x="4" y="7.5" width="6" height="17" rx="2.4" fill="#FF8A65" />
      <rect x="22" y="7.5" width="6" height="17" rx="2.4" fill="#FF8A65" />
    </g>
  ),
  /** A SIM card. */
  telecom: (
    <>
      <path d="M9 3h9.5L26 10.5V26a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z" fill="#7C6CF2" />
      <rect x="9.5" y="14" width="13" height="11.5" rx="2.2" fill="#FFD56B" />
      <path d="M14 14v11.5M18 14v11.5M9.5 19.7H14M18 19.7h4.5" stroke="#A8761A" strokeWidth="1.2" />
    </>
  ),
  /** A lit bulb and a drop of water. */
  utilities: (
    <>
      <path d="M14 2.5a9 9 0 0 0-5.2 16.3c1 .8 1.5 1.7 1.5 2.9h7.4c0-1.2.5-2.1 1.5-2.9A9 9 0 0 0 14 2.5z" fill="#FFD84A" />
      <path d="M11 12.5l3 2.5 3-2.5M14 15v6.7" fill="none" stroke="#C98618" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M10.3 22.5h7.4v3a3 3 0 0 1-3 3h-1.4a3 3 0 0 1-3-3z" fill="#C3CAD4" />
      <path d="M24.5 15.5c3 3.7 4.5 5.9 4.5 8a4.5 4.5 0 0 1-9 0c0-2.1 1.5-4.3 4.5-8z" fill="#46B4F5" />
    </>
  ),
  /** An open umbrella. */
  insurance: (
    <>
      <path d="M16 15v10a3 3 0 0 0 6 0" fill="none" stroke="#E3E8F5" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M2.5 17C2.5 9.5 8.5 4 16 4s13.5 5.5 13.5 13c-2-2-5-2-6.7 0-1.8-2-5-2-6.8 0-1.8-2-5-2-6.8 0-1.7-2-4.7-2-6.7 0z" fill="#5C7CFA" />
      <path d="M16 4c-4 3-6.8 7-6.8 13 1.8-2 5-2 6.8 0 1.8-2 5-2 6.8 0C22.8 11 20 7 16 4z" fill="#A9BBFF" />
      <rect x="15" y="2" width="2" height="3" rx="1" fill="#E3E8F5" />
    </>
  ),
  /** A plane climbing past a cloud. */
  travel: (
    <>
      <path d="M5 27a4 4 0 0 1 .6-7.9 5.5 5.5 0 0 1 10.3-.6A4.3 4.3 0 0 1 17 27z" fill="#4FC3E8" />
      <g transform="rotate(45 19 13)">
        <path d="M19 1.5c1.5 0 2.3 1.9 2.3 4.2v4.2l8.2 5v2.8l-8.2-2.4v5l2.7 2v2.2l-5-1.2-5 1.2v-2.2l2.7-2v-5l-8.2 2.4v-2.8l8.2-5V5.7c0-2.3.8-4.2 2.3-4.2z" fill="#F4FAFD" />
      </g>
    </>
  ),
  /** A pile of books with an apple. */
  education: (
    <>
      <circle cx="16" cy="8.3" r="4.3" fill="#F0554A" />
      <path d="M16 5c0-2 1-3 3-3.3 0 2-1 3.3-3 3.3z" fill="#9CCB3B" />
      <rect x="6" y="12.5" width="19" height="5" rx="1.5" fill="#9CCB3B" />
      <rect x="8.5" y="17.5" width="19" height="5" rx="1.5" fill="#4A8DF0" />
      <rect x="4.5" y="22.5" width="21" height="5.5" rx="1.5" fill="#F2A33A" />
      <path d="M20 12.5h2v5h-2zM11 17.5h2v5h-2zM19 22.5h2.2V28H19z" fill="#fff" fillOpacity=".7" />
    </>
  ),
  /** Play, on repeat. */
  subscriptions: (
    <>
      <path d="M26.5 12.5A11.3 11.3 0 0 0 6 11M5.5 19.5A11.3 11.3 0 0 0 26 21" fill="none" stroke="#A66BF0" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M28.8 6.5v7.7h-7.6zM3.2 25.5v-7.7h7.6z" fill="#A66BF0" />
      <path d="M13 11.3v9.4a1 1 0 0 0 1.5.9l7.3-4.7a1 1 0 0 0 0-1.7l-7.3-4.8a1 1 0 0 0-1.5.9z" fill="#F1E5FF" />
    </>
  ),
  /** A box of popcorn. */
  entertainment: (
    <>
      <path d="M5.5 10a4 4 0 0 1 6.3-3.3 4.5 4.5 0 0 1 8.4 0A4 4 0 0 1 26.5 10v3h-21z" fill="#FFE9A8" />
      <circle cx="13" cy="10.5" r="3.3" fill="#FFF7DC" />
      <circle cx="19.5" cy="10.5" r="3.3" fill="#FFF7DC" />
      <path d="M5 12h22l-2.5 15.3A2 2 0 0 1 22.5 29h-13a2 2 0 0 1-2-1.7z" fill="#FFF3F0" />
      <path d="M5 12h4.4l1.5 17H9.5a2 2 0 0 1-2-1.7zM13.8 12h4.4l-.5 17h-3.4zM22.6 12H27l-2.5 15.3a2 2 0 0 1-2 1.7h-1.4z" fill="#E8505B" />
    </>
  ),
  /** A calendar with a coin due on it. */
  bnpl: (
    <>
      <rect x="3.5" y="5.5" width="22" height="21" rx="3" fill="#FFF0F6" />
      <path d="M6.5 5.5h16a3 3 0 0 1 3 3V12h-22V8.5a3 3 0 0 1 3-3z" fill="#F57FB0" />
      <path d="M8.5 3h2.4v5H8.5zM18.1 3h2.4v5h-2.4z" fill="#FFD0E2" />
      <path d="M7 15h3.5v3H7zM12.7 15h3.5v3h-3.5zM7 20.5h3.5v3H7z" fill="#F2A7C6" />
      <circle cx="22.5" cy="22" r="7" fill="#FFC93C" />
      <path d="M22.5 22v-7a7 7 0 0 1 6 10.5z" fill="#C98618" />
    </>
  ),
  /** A bank's charge slip. */
  fees: (
    <>
      <path d="M7 3h18v25l-3-2.3-3 2.3-3-2.3-3 2.3-3-2.3L7 28z" fill="#EFE3CB" />
      <path d="M10.5 7.5h7v2h-7zM10.5 11.5h11v2h-11z" fill="#B59F74" />
      <circle cx="12.5" cy="17.8" r="1.7" fill="#D8573C" />
      <circle cx="19.5" cy="22" r="1.7" fill="#D8573C" />
      <path d="M20 16.5l-8 6.8" stroke="#D8573C" strokeWidth="1.8" strokeLinecap="round" />
    </>
  ),
  /** A house. */
  rent: (
    <>
      <path d="M21 5h3.5v7H21z" fill="#8F4632" />
      <path d="M6 14l10-8.5L26 14v12.5a1.8 1.8 0 0 1-1.8 1.8H7.8A1.8 1.8 0 0 1 6 26.5z" fill="#FBE7CF" />
      <path d="M16 2.8 2.5 14.3l2.2 2.6L16 7.3l11.3 9.6 2.2-2.6z" fill="#D2694A" />
      <path d="M13 28.3V20a3 3 0 0 1 6 0v8.3z" fill="#8F4632" />
      <circle cx="17.4" cy="23.7" r=".9" fill="#FFD56B" />
    </>
  ),
  /** A taped cardboard box. */
  other: (
    <>
      <path d="M4 10.5 16 5l12 5.5V24l-12 5.5L4 24z" fill="#B98F5E" />
      <path d="M4 10.5 16 16v13.5L4 24z" fill="#D6AF7C" />
      <path d="M4 10.5 16 5l12 5.5L16 16z" fill="#EACB9F" />
      <path d="M9 8.2l12 5.5v4.8l3-1.4v-4.8L12 6.8z" fill="#FFF1D8" />
    </>
  ),
  /** A label in the category's own colour, also used where there is no category. */
  misc: (
    <>
      <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h9.3a3 3 0 0 1 2.1.9l10 10a3 3 0 0 1 0 4.2l-8.8 8.8a3 3 0 0 1-4.2 0l-10-10a3 3 0 0 1-.9-2.1z" fill="currentColor" />
      <circle cx="10.5" cy="10.5" r="2.3" fill="#161616" />
    </>
  ),
  /** A wad of banknotes. */
  salary: (
    <>
      <rect x="5.5" y="6" width="24" height="14" rx="2" fill="#1F7F4E" />
      <rect x="4" y="9" width="24" height="14" rx="2" fill="#2C9C62" />
      <rect x="2.5" y="12" width="24" height="14" rx="2" fill="#4FD18D" />
      <circle cx="14.5" cy="19" r="4" fill="#DDF9E9" />
      <circle cx="6.5" cy="19" r="1.3" fill="#DDF9E9" />
      <circle cx="22.5" cy="19" r="1.3" fill="#DDF9E9" />
    </>
  ),
  /** Coins piling up. */
  income: (
    <>
      <path d="M3 21h12v5.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" fill="#C98618" />
      <rect x="3" y="18" width="12" height="4.5" rx="2.2" fill="#FFD84A" />
      <path d="M16.5 12h12v14.5a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2z" fill="#C98618" />
      <rect x="16.5" y="9.5" width="12" height="4.5" rx="2.2" fill="#FFD84A" />
      <path d="M16.5 17h12v2h-12zM16.5 22.5h12v2h-12zM3 25h12v1.5H3z" fill="#FFD84A" />
      <path d="M8 4h2.4v3.3h3.3v2.4h-3.3V13H8V9.7H4.7V7.3H8z" fill="#9BEBC0" />
    </>
  ),
  /** Money going each way. */
  transfer: (
    <>
      <path d="M4 8.7h15V4.5l9.5 6.7-9.5 6.7v-4.2H4z" fill="#7AA2FF" />
      <path d="M28 18.3H13v-4.2l-9.5 6.7L13 27.5v-4.2h15z" fill="#DCE6FF" />
    </>
  ),
};
