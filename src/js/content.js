// All page copy for the deep sections lives here. Written for this project; figures stated in copy are
// properties of the build itself (ten rows, one-minute cycle), never invented statistics.
const svg = (inner) => `<svg viewBox="0 0 32 32" width="32" height="32" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${inner}</svg>`;
const A = 'class="a"', F = 'class="f"';

export const FEATURES = [
  { t: 'Live board', p: 'Ten Solana coins ranked by boosts, showing price, daily change, volume and liquidity, redrawn each minute.',
    i: svg(`<rect ${A} x="5" y="17" width="5" height="9" rx="1"/><rect ${F} x="13.5" y="11" width="5" height="15" rx="1"/><rect ${A} x="22" y="5" width="5" height="21" rx="1"/>`) },
  { t: 'Reserved first row', p: 'One top row waits for our own token and takes over the instant a contract address is stated.',
    i: svg(`<circle ${A} cx="16" cy="12" r="6"/><path ${F} d="M16 18v9M12 27h8"/>`) },
  { t: 'Address comparison', p: 'Paste any Solana-style or 0x-style string and see whether it matches our single stated record.',
    i: svg(`<rect ${A} x="4" y="8" width="14" height="14" rx="3"/><rect ${F} x="14" y="12" width="14" height="14" rx="3"/>`) },
  { t: 'Dim until announced', p: 'Channels without a stated link stay dimmed and unclickable, so nothing points at an unconfirmed place.',
    i: svg(`<path ${A} d="M13 19l-3 3a4 4 0 0 1-6-6l3-3"/><path ${A} d="M19 13l3-3a4 4 0 0 1 6 6l-3 3"/><path ${F} d="M12 4v4M4 12h4M24 28v-4M28 20h-4"/>`) },
  { t: 'Calm failure mode', p: 'When a data source stalls, the board keeps its last good figures and tells you plainly it is retrying.',
    i: svg(`<circle ${F} cx="16" cy="16" r="11"/><circle ${A} cx="16" cy="16" r="5"/>`) },
  { t: 'Scrolling ticker', p: 'A moving band mirrors the board so price movement stays in sight while you read elsewhere.',
    i: svg(`<path ${A} d="M4 16h20"/><path ${F} d="M18 9l7 7-7 7"/>`) },
  { t: 'Rests when hidden', p: 'Polling pauses while the tab is out of view and fires immediately when you come back.',
    i: svg(`<circle ${F} cx="16" cy="16" r="11"/><path ${A} d="M13 11v10M19 11v10"/>`) },
  { t: 'Motion that yields', p: 'Every animation has a still version for visitors whose device asks for less movement.',
    i: svg(`<path ${A} d="M3 18c3-8 6-8 9 0s6 8 9 0 5-6 8-2"/><path ${F} d="M5 27L27 5"/>`) },
];

export const STEPS = [
  { t: 'Fetch', p: 'Your browser asks a public boost list for Solana tokens and ranks them by total boost amount.' },
  { t: 'Enrich', p: 'Each top token is looked up again for its busiest trading pair: price, change, volume and liquidity.' },
  { t: 'Pin', p: 'Once a contract address is stated, our token takes row one and any duplicate lower down disappears.' },
  { t: 'Repeat', p: 'The cycle runs on a timer, rests while the tab is hidden, and resumes the moment you return.' },
];

export const BAND_A = ['Learn', 'Share', 'Build', 'Compare'];
export const BAND_B = ['Solana', 'One record', 'Open board', 'No wallet prompts'];

export const FAQ = [
  ['What is this page?', 'A home for a knowledge-sharing project on Solana, paired with a live board of the coins attracting the most boosts.'],
  ['Is there a token yet?', 'A contract address appears in the slot at the top the moment one is stated. Until then that slot, the pinned row and the social icons stay inert.'],
  ['Why is the first board row a placeholder?', 'It is reserved for our own token. It carries the project mark and dotted cells so the layout never shifts when the real figures arrive.'],
  ['Where do the market figures come from?', 'Public DexScreener endpoints, called straight from your browser. When a contract is stated, pump.fun is asked in parallel for the token image.'],
  ['Does the page ask for my wallet?', 'No. It never requests a connection, a signature or a key, and it keeps nothing about you.'],
  ['An address in a message differs from the one at the top. What now?', 'Treat it as unrelated to us until we say otherwise. Paste it into the comparison box to see exactly how it stacks up against the stated record.'],
];

export const TOKEN_COPY = {
  absent: 'No contract address has been stated. The bar below stays inert, and so does every control that would copy it.',
  stated: 'This is the one contract address this project points to. Select the bar to copy it.',
  channel: { absent: 'Not announced yet. This card stays inert until a link is stated.', stated: 'Official channel, now stated.' },
};

export const CTA_COPY = {
  absent: 'The top slot is reserved. When a contract is stated it appears there, in the pinned row, and on this band.',
  stated: 'The contract is stated. Copy it here, then compare anything else you receive against it.',
};
