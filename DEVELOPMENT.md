# Development

Use Node.js 24 and npm. The Next.js Pages Router serves the site and API from one project. Hardhat 3 compiles Solidity 0.8.30 using the pinned local solc package. The EVM target is Cancun for OpenZeppelin’s transient reentrancy guard. Local tests run on chain ID 31337.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. The home previews work without credentials. For live contract data, copy `.env.example` to `.env.local` and configure the server variables. Restart Next after changing configuration.

| Setting | Purpose |
| --- | --- |
| NEXT_PUBLIC_NETWORK | sepolia (default) or mainnet. Rebuild after changing networks. |
| NEXT_PUBLIC_CONTRACT_ADDRESS | Verified collection on that network. Rebuild when switching releases. |
| MAINNET_RPC_URL | Server RPC endpoint for Ethereum mainnet. |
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
- `scripts` contains offline catalog verification and deployment to Sepolia or Ethereum mainnet.

## Checks

```sh
npx playwright install chromium
npm run check
```

Run `npx hardhat test --network amsterdam` for the additional experimental gas schedule. The callback budget test includes cold storage access, while the batch sell-out test checks all 1,000 assignments.

The check runs TypeScript, Hardhat tests, a production build and Playwright against the built site. Tests use local fixtures without a wallet key or live transaction. Set CHROMIUM_PATH for a system Chromium. Run `npm run format` before committing.

With POS_WORKS_KEY in the shell, run `npm run verify` to validate every work, the inventory, tie-aware ranks and all Merkle proofs. With the same key, Hardhat also rehearses the exact Sepolia creation data, a $100 mint, holder signature, inscription and player retrieval against local simulated Chainlink contracts. Without the key that test is skipped. Node CLI scripts read exported environment variables. Next's .env.local loading applies only to the site.

## Deploy and verify

Run from a clean checkout with Node 24, `npm ci` and `npm run check`. Keep POS_WORKS_KEY in the local shell for catalog validation. Never expose it to the browser. The current site stays on its previous contract until you explicitly change the build configuration.

1. Run `npm run deploy -- --network sepolia`. The default action validates the catalog, checks RPC chain ID, feed freshness and native VRF pricing, simulates creation and prints gas, balance and digests. Confirm creator, treasury and Chainlink addresses. SEPOLIA_CREATOR, SEPOLIA_TREASURY and SEPOLIA_RPC_URL override the test defaults.
2. For Sepolia wallet signing, run `npm run deploy -- --network sepolia --prepare`. Review and commit the unsigned releases/sepolia.json then build the site. Open /deploy with the creator wallet. Select Check deployment, review fees and sign Deploy on Sepolia once. Save the transaction hash. After an interruption use Check deployment in the same browser or look up the receipt before signing again.
3. For CLI signing instead, export SEPOLIA_KEYSTORE (absolute path to an encrypted JSON keystore outside the repo), SEPOLIA_KEYSTORE_PASSWORD and SEPOLIA_MAX_ETH (total gas budget in ETH) in a private shell. Run `npm run deploy -- --network sepolia --broadcast --confirm sepolia-<digest>`, substituting the full dry-run digest including 0x. Keep signing credentials off Vercel.
4. Before opening the sale run `npm run deploy -- --network sepolia --check <address>`. This checks deployed code, roles, catalog root, royalties, oracles, metadata, inventory, closed sale, zero supply and quote. It does not publish source on a block explorer.
5. Set NEXT_PUBLIC_NETWORK=sepolia and NEXT_PUBLIC_CONTRACT_ADDRESS to the verified address and rebuild. Configure SEPOLIA_RPC_URL on the server. Check the site against the new contract. Open the sale from My Collection as creator. Use another wallet to mint, wait for a real VRF callback, inscribe and check playback, proof and transfers.
6. After testnet acceptance and independent review, repeat the CLI flow from the tested commit with `--network mainnet`, MAINNET_ variables and a fresh `mainnet-<digest>` confirmation. Explicit MAINNET_CREATOR and MAINNET_TREASURY are required. Verify MAINNET_RPC_URL and funding, compare the runtime hash and catalog root with Sepolia and review network-specific constructor arguments. Only after verification rebuild with NEXT_PUBLIC_NETWORK=mainnet and the verified mainnet address. The regular /deploy page stays Sepolia-only. For V3, /deploy-mainnet is available until NEXT_PUBLIC_CONTRACT_ADDRESS matches the verified V3 address. While these addresses differ the Mainnet site shows previews only. It accepts only the confirmed creator at nonce seven and requests at most 0.003 ETH for gas. Verify the final fee in MetaMask. After three confirmations select Verify deployment, then run the CLI check before switching the site. Never repeat a pending transaction.

## Release behavior and administration

The original Sepolia contract assigns in mint order. The new release assigns one edition per callback, in fulfillment order, with a 300,000 gas limit. A missing VRF response leaves that NFT pending. Other callbacks still complete. No reroll or administrator-supplied randomness is available. Monitor Requested and Assigned events, check the Chainlink wrapper for failed fulfillments and pause sales if necessary. The order of callbacks can affect which slots remain available.

- Use a multisig for ownership. Call transferOwnership and have the next owner call acceptOwnership. A lost owner key still cannot be recovered. Renouncing ownership is disabled.
- setTreasury changes the destination for sales and outstanding unpaidTreasury. If an ETH payment fails, anyone can call withdrawTreasury to send that balance to the configured treasury. Buyer refundCredit is separate.
- setRoyaltyReceiver changes the ERC-2981 recipient independently. The rate stays at 750 basis points. contractURI returns base64 collection JSON with the current recipient.
- setOracles requires sales to be closed. Only use verified Chainlink addresses. The owner is trusted to choose the randomness and price providers for future mints. Older requests stay bound to their original wrapper. Check [VRF networks](https://docs.chain.link/vrf/v2-5/supported-networks) and [price feeds](https://docs.chain.link/data-feeds/price-feeds/addresses) before deployment.
- Assignment publishes the category. The text stays sealed until inscription. Only the holder may inscribe. ERC-721 transfer approval does not authorize publication. Inscribe before moving a token into custody that cannot sign the holder check.
- [OpenSea retired testnets](https://support.opensea.io/en/articles/11833955-farewell-testnets). Validate contractURI, tokenURI, SVG and sandboxed animation_url locally. Marketplace rendering and royalty enforcement are not guaranteed.

Do not launch on mainnet without an independent review of the release and the outstanding callback risk.

## Catalogue 05

The previous Sepolia address stays in the deployment record until the owner deploys the new contract. This build shows the initial supply and disables minting against the old address. Keep the live site on the previous revision during testing. Verify the new contract while closed, then update the deployment record and any address override together. Retain the previous encrypted archive and key for old editions.

- The unsigned Sepolia manifest and sealed archive belong together. Run `npm run verify` with POS_WORKS_KEY and compare the root with the manifest. Never publish the editorial JSON, the private review page export, or the key.
- For a future edition only, use `node scripts/pack.js /private/editorial.json /private/new-vault.json` with a fresh destination. It shuffles slots and generates fresh salts. Repacking changes the root and requires another deployment. Editorial references are independent of token IDs.
- Each trait value is a reproducible artistic rating derived from the text and trait name. Scores add category (up to 60), theme (15), traits (20) and form (5). See scripts/scoring.js for the frequency curves. Equal scores share a rank. Absolute Silence has rank 1 by definition and only a category attribute.
- The UI uses the same integer interpolation as drawWeights(usd), which accepts dollars scaled by 10^18. At the cap each remaining edition weighs 0.70 for Funny, Awkward and Social, 1.20 for Painful, 1.70 for Existential, 2.16 for Art, 2.70 for Historical, 4 for Super Rare, 5 for Sacred and 9 for Absolute. Divide each category total by the sum over the remaining supply. The actual draw uses the mint-time oracle price and fulfillment-time inventory.

### Inscribed covers release

The title includes the catalogue rank once the holder inscribes a ranked work. OpenSea controls its own diamond badge. Enable Show OpenRarity ranking in Studio after indexing and check the contract settings. Category uses frequency and Score uses higher_is_rarer. The badge may move as inventory is revealed.

A mint credits the full unused Chainlink allowance to the payer. On inscription the caller receives their own accumulated credit if the transfer succeeds. Selling a token does not transfer credit. Test with Added protection enabled before launch. Local simulations do not establish MetaMask relay compatibility.

The browser release pins the creator's Ethereum nonce at 7. A different nonce requires a fresh address review and updated release before signing. Retain the previous deployment records and the original encrypted catalogue for access to older tokens. Keep the production site on the prior version until the Sepolia mint, VRF, inscription, credit withdrawal and player checks pass.

### OpenSea resale checks

1. Verify the fresh deployment before changing settings. ERC-2981 quotes 750 basis points. The ERC721-C validator starts at zero. The owner can change or clear it, which can restrict transfers or disable enforcement.
2. In [OpenSea Studio](https://opensea.io/studio), select the new contract on Ethereum. Under Creator Earnings set 7.5% for the current royalty receiver, then enable **Enforce earnings**. Review each transaction against [OpenSea’s instructions](https://support.opensea.io/en/articles/8867026-how-do-i-set-creator-earnings-on-opensea). Recheck both settings whenever the receiver changes.
3. Compare getTransferValidator() with the official validator selected by Studio. Check [enforcement status](https://docs.opensea.io/reference/get_creator_fee_enforcement) for the new slug. Require enabled, not just eligible. Keep public mint closed pending confirmation.
4. Check the recipient and amount in a [restricted Seaport order](https://docs.opensea.io/docs/creator-fee-enforcement) and verify the actual ETH or WETH payment on settlement. Local tests use a mock market and validator. They cannot establish OpenSea eligibility or payment. Test smart accounts (including EIP-7702) with the selected policy. Unsupported markets may be blocked, and direct sales outside a marketplace may skip royalties.
