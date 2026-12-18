// REGISTER: every external fact is exactly one record with state stated | absent | unconfirmed.
// absent/unconfirmed records render inert (no href, no copy, no fetch).
// To state a fact, change its record here and nothing else.
export const CA_VALUE = null; // @ca-slot  (build --ca rewrites this line for branch proofs only)

export function makeRegister({ ca = CA_VALUE, x = null, github = null } = {}) {
  const rec = (state, extra = {}) => ({ state, ...extra });
  return {
    name: 'Universality',
    domain: rec('stated', { value: 'universality.cloud' }),
    chain: rec('stated', { value: 'Solana', cluster: 'mainnet', rpc: 'https://solana-rpc.publicnode.com' }),
    ca: ca ? rec('stated', { value: ca }) : rec('absent', { value: null }),
    x: x ? rec('stated', { url: x }) : rec('absent', { url: null }),
    github: github ? rec('stated', { url: github }) : rec('absent', { url: null }),
    market: rec('stated', {
      boosts: 'https://api.dexscreener.com/token-boosts/top/v1',
      tokens: 'https://api.dexscreener.com/tokens/v1/solana/',
      ownDex: 'https://api.dexscreener.com/latest/dex/tokens/',
      ownPump: 'https://frontend-api.pump.fun/coins/',
      pollMs: 60000,
      top: 10,
    }),
  };
}

export const REGISTER = makeRegister();
