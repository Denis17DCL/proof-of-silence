# Development

Use Node.js 24 and npm. The Next.js Pages Router serves the site and API from one project. Hardhat 3 compiles Solidity 0.8.30 using the pinned local solc package.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. The home previews work without credentials. For live contract data, copy `.env.example` to `.env.local` and configure the server variables. Restart Next after changing configuration.

| Setting | Purpose |
| --- | --- |
| NEXT_PUBLIC_CONTRACT_ADDRESS | The Sepolia collection. Build again when switching releases. |
| SEPOLIA_RPC_URL | Server RPC endpoint. Defaults to a public Sepolia endpoint. |
| POS_WORKS_KEY | Private catalog key. Required for inventory, inscription, review and release verification. |
| BLOB_READ_WRITE_TOKEN | Private Vercel Blob store for the shared listening counter. Optional for playback. |

Never use the public prefix for keys or RPC credentials. Keep the private catalog key backed up separately. Losing it prevents future inscriptions. The site does not hold a transaction signing key.

## Project map

- `src/pages` contains the public routes, creator review and API handlers.
- `src/components` contains the session, players, edition card and rarity guide.
- `src/lib` contains the web ABI, wallet flow, fee calculation, odds and collection definitions.
- `src/server` contains RPC setup, signature validation and encrypted works. Keep it out of client imports.
- `contracts` contains ProofOfSilence and the test oracle.
- `test` contains Hardhat and domain tests. `e2e` contains Playwright browser tests.
- `scripts` contains offline catalog verification and testnet deployment.

## Checks

```sh
npx playwright install chromium
npm run check
```

The check runs TypeScript, Hardhat tests, a production build and Playwright against the built site. Tests use local fixtures without a wallet key or live transaction. Set CHROMIUM_PATH for a system Chromium. Run `npm run format` before committing.

With POS_WORKS_KEY in the shell, run `npm run verify` to validate every work, the inventory, tie-aware ranks and all Merkle proofs. Node CLI scripts read exported environment variables. Next's .env.local loading applies only to the site.

## Sepolia release

The default site address points to the existing test deployment. The new Solidity source is for the next deployment. Its constructor takes the treasury and the catalog root. It emits an indexed Inscribed event for transaction lookup. If no indexed transaction is available the proof page links to contract events.

1. Use a separate local shell. Export SEPOLIA_RPC_URL, POS_WORKS_KEY, TREASURY, DEPLOY_KEYSTORE (an absolute path to an encrypted Ethereum JSON keystore outside the repo), and KEYSTORE_PASSWORD. Use a dedicated testnet signer. The treasury must differ from the signer.
2. Run `npm run deploy` to compile, validate all works and estimate deployment gas. Confirm the creator, treasury, root and network. The contract specifies a 7.5% ERC-2981 royalty. Marketplace payment is voluntary.
3. Only when ready to spend test ETH, run `npm run deploy -- --broadcast`. The contract starts with sales closed.
4. Set NEXT_PUBLIC_CONTRACT_ADDRESS to the printed address, rebuild and deploy. Configure Vercel with the Next.js preset and the server variables above. Approved signing origins are in `src/server/chain.js`. Private review at `/review` is restricted to the catalog curator independently of the contract deployer.
5. Connect the creator wallet on Sepolia and open the sale in My Collection. Test mint, assignment, inscription and playback with a different wallet.

Assignments settle in order. A missing VRF callback can hold up subsequent editions. The creator interface can process ready assignments, but it cannot supply missing randomness. Check the request on Chainlink before investigating a delayed mint. Do not deploy to mainnet without reviewing this failure mode and auditing the contract.
