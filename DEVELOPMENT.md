# Development

Use Node.js 24 and npm. The Next.js Pages Router serves the site and API from one project. Hardhat 3 compiles Solidity 0.8.30 using the pinned local solc package. The EVM target is Cancun for OpenZeppelin’s transient reentrancy guard. Local tests run on chain ID 31337.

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

Run `npx hardhat test --network amsterdam` for the additional experimental gas schedule. The callback budget test includes cold storage access, while the batch sell-out test checks all 1,000 assignments.

The check runs TypeScript, Hardhat tests, a production build and Playwright against the built site. Tests use local fixtures without a wallet key or live transaction. Set CHROMIUM_PATH for a system Chromium. Run `npm run format` before committing.

With POS_WORKS_KEY in the shell, run `npm run verify` to validate every work, the inventory, tie-aware ranks and all Merkle proofs. Node CLI scripts read exported environment variables. Next's .env.local loading applies only to the site.

## Sepolia release

The default site address points to the existing test deployment. The new Solidity source is for the next deployment. Its constructor takes the treasury, catalog root, VRF wrapper and eight-decimal ETH/USD feed. It emits an indexed Inscribed event for transaction lookup. If no indexed transaction is available the proof page links to contract events.

1. Use a separate local shell. Export SEPOLIA_RPC_URL, POS_WORKS_KEY, TREASURY, DEPLOY_KEYSTORE (an absolute path to an encrypted Ethereum JSON keystore outside the repo), and KEYSTORE_PASSWORD. Use a dedicated testnet signer. The treasury must differ from the signer.
2. Run `npm run deploy` to compile, validate all works and estimate deployment gas. Confirm the creator, treasury, root and network. The contract specifies a 7.5% ERC-2981 royalty. Marketplace payment is voluntary.
3. Only when ready to spend test ETH, run `npm run deploy -- --broadcast`. The contract starts with sales closed.
4. Set NEXT_PUBLIC_CONTRACT_ADDRESS to the printed address, rebuild and deploy. Configure Vercel with the Next.js preset and the server variables above. Approved signing origins are in `src/server/chain.js`. Private review at `/review` is restricted to the catalog curator independently of the contract deployer.
5. Connect the creator wallet on Sepolia and open the sale in My Collection. Test mint, assignment, inscription and playback with a different wallet.

## Release behavior and administration

The original Sepolia contract assigns in mint order. The new release assigns one edition per callback, in fulfillment order, with a 300,000 gas limit. A missing VRF response leaves that NFT pending. Other callbacks still complete. No reroll or administrator-supplied randomness is available. Monitor Requested and Assigned events, check the Chainlink wrapper for failed fulfillments and pause sales if necessary. The order of callbacks can affect which slots remain available.

- Use a multisig for ownership. Call transferOwnership and have the next owner call acceptOwnership. A lost owner key still cannot be recovered. Renouncing ownership is disabled.
- setTreasury changes the destination for sales and outstanding unpaidTreasury. If an ETH payment fails, anyone can call withdrawTreasury to send that balance to the configured treasury. Buyer refundCredit is separate.
- setRoyaltyReceiver changes the ERC-2981 recipient independently. The rate stays at 750 basis points. contractURI returns base64 collection JSON with the current recipient.
- setOracles requires sales to be closed. Only use verified Chainlink addresses. The owner is trusted to choose the randomness and price providers for future mints. Older requests stay bound to their original wrapper. Check [VRF networks](https://docs.chain.link/vrf/v2-5/supported-networks) and [price feeds](https://docs.chain.link/data-feeds/price-feeds/addresses) before deployment.
- Assignment publishes the category. The text stays sealed until inscription. Only the holder may inscribe. ERC-721 transfer approval does not authorize publication. Inscribe before moving a token into custody that cannot sign the holder check.
- [OpenSea retired testnets](https://support.opensea.io/en/articles/11833955-farewell-testnets). Validate contractURI, tokenURI, SVG and sandboxed animation_url locally. Marketplace rendering and royalty enforcement are not guaranteed.

Do not launch on mainnet without an independent review of the release and the outstanding callback risk.
