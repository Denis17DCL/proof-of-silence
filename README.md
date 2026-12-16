# Proof of Silence
Current release candidate · [V3 build, verification and launch gates](chain/RELEASE.md). The following sections document earlier studies.

Interactive prototype v0.1.0. Three previews, simulated mint and reveal, collection, rarity guide and public playback. No real payments or blockchain transactions.

Vercel serves public/ and api/proof.js. Use Node 22 and npm ci. Run npx vercel dev with an isolated private Blob store (BLOB_READ_WRITE_TOKEN) and SILENCE_CATALOG in .env.local. The latter is the ordered 1,000-entry JSON array compressed with gzip and encoded as base64. Never reorder it against existing state. Keep both values out of Git. Provision the catalog and test preview before connecting production.

Ownership uses a browser cookie. Blob holds edition records, reveal markers and listening time.

## Deployment
Vercel tracks main for production at https://proof-of-silence.vercel.app/. Verify the deployed commit and check /api/proof?op=minutes after a push. Production uses a sensitive SILENCE_CATALOG variable. Preview environments need separate test data and storage.

## v0.2.0 · Sepolia studies
Open /sepolia.html in an injected Ethereum wallet. Use Sepolia test ETH only. Deploying creates a personal ERC-721 and mints #0001. Save the resulting URL to reopen the study from another wallet. The creator may mint two more. Only the current owner can reveal. Use your wallet's NFT transfer feature to send a token, then open the same study URL with the recipient and refresh. No key is sent to this site.

The three scenes are public and sequential. Reveal changes tokenURI and emits MetadataUpdate. The silent player measures elapsed time. The contract defines zero samples and returns inline JSON, SVG and HTML. Marketplace support is unverified. This test contract is unaudited and separate from the simulated collection.

From chain/ on Linux with Node 22+, run npm ci, npm run build and npm test. The build compiles Silence.sol and bundles the wallet into public/study.js. Commit that generated file after changes. The test uses an ephemeral local Anvil instance with Sepolia chain ID.

## Direct funding study
Open /direct.html with an injected standard Sepolia EOA. Deploy a separate contract once. The creator can then request one NFT at a time until 100 are minted. Click Get quote, then Mint. A legacy gas price is quoted for 60 seconds. If the wallet changes it, re-quote. The offer sets odds using the Sepolia ETH/USD feed and is returned in the same transaction. The native Chainlink wrapper receives its execution-time quote. The buyer pays that fee and transaction gas. Do not use a wallet that rejects native refunds or ERC721 transfers.

A single pending request blocks further mints until fulfillment. No rerolls. Public category samples repeat across editions. The authenticated callback assigns a unique slot and emits MetadataUpdate. Reveal displays the result locally. This is an unaudited experiment without production payments, private catalog or recovery from failed callbacks.

From chain/ run node build-direct.js. To test locally, start Anvil on port 18559 with a Sepolia fork, then node fork-direct.js. The test uses local-only state changes to model a plain EOA and simulate delivery from the wrapper after exercising the actual forked request path.
