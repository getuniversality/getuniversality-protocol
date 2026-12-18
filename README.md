# Universality

**Shared knowledge, with a live window onto Solana.**

[![Live site](https://img.shields.io/badge/live-universality.cloud-fb7f01?style=flat-square)](https://universality.cloud)
[![Chain](https://img.shields.io/badge/chain-Solana-000000?style=flat-square)](https://solana.com)
[![License: MIT](https://img.shields.io/badge/license-MIT-fcfcfb?style=flat-square)](LICENSE)

| | |
|---|---|
| Chain | Solana (mainnet) |
| Contract address | `CA: not announced yet` |
| Site | https://universality.cloud |

## Overview

Universality is a static web page that pairs a project home with a live market board for Solana. It makes
no wallet connections and stores nothing about visitors.

## Features

- **Contract slot** at the very top of the page: full address, click to copy, inert until an address is stated.
- **Market board**: the ten Solana tokens with the most boosts on DexScreener, with logo, symbol, name, price,
  24h change, 24h volume and liquidity. Skeleton loading, exponential backoff, last good data kept on a failed
  refresh, 60-second polling that pauses while the tab is hidden.
- **Own-token row**: once a contract address is stated, row #1 is pinned and fed in parallel by DexScreener and
  pump.fun; until then it shows the project mark as a placeholder.
- **Address comparison**: paste any Solana-style or 0x-style address and see whether it matches the stated record.
- **Registers**: every external fact (contract, X, GitHub, market source) is one record with a state of
  `stated`, `absent` or `unconfirmed`; anything not stated renders inert.
- Motion throughout (spring reveals, hero parallax, spotlight hover), with a full reduced-motion fallback.

## Links

- Website: https://universality.cloud
- X: not announced yet
- GitHub: not announced yet
- Whitepaper: [docs/whitepaper.md](docs/whitepaper.md)

## Develop

```sh
npm run build   # src/ -> dist/ (brand assets derived from brand/)
npm test        # proves both register branches (CA absent / CA stated)
npm run dev     # serve dist/ on http://localhost:4817
```

To state a fact, edit its record in `src/js/register.js`.

## License

MIT, see [LICENSE](LICENSE).
