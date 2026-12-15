# Sepolia integration

The original simulation uses ?demo. The legacy 100-token study uses ?sepolia. The new 1,000-piece study uses ?contract=0x… and remembers its address in this browser. Share the complete link. Only the original study creator may register the catalog through the production API. No Mainnet support.

From chain/, run npm ci and node build-full.js. This builds the browser bundle and runtime fingerprint. Changing Solidity or compiler settings can change the fingerprint. Preserve deployed versions before upgrades. Root commits to category-sorted data with SHA-256, uint16 position, 32-byte salt and JSON. Preserve the original production catalog string byte-for-byte. Never commit the catalog.

## Local checks

Run an isolated Anvil with --chain-id 11155111 --port 18569, then node test-full.js /path/to/catalog.private. This test replaces oracle contracts only on the local node. Four wallets mint and responses arrive 4, 2, 3, 1. Tests cover assignment order, unique draws, publication permissions, proof tampering, duplicate writes, metadata and player decoding. It is a functional test, not a public Sepolia fee quote.

## Scope

The test offer is returned within mint. The caller pays for VRF, gas and a publication advance. Only the offer influences the bonus. The callback settles up to two ready requests. Any remaining ready results can be processed with settle. If Chainlink does not respond the ordered queue waits. There is no reroll. Mint order determines inventory and odds may change between quote and assignment. A wallet transfer changes the owner but not the original refund beneficiary.

Publication is separate from playback. Text and traits become public through metadata. Reveal starts the local silent timer. Neither playback nor Reveal signs a transaction. The project depends on an available catalog service until publication. Do not use this unaudited experiment for real funds.

In this build the publisher is the creator, who receives a 6,000,000 gas-unit test advance at the quoted gas price and uses Creator · Publish to return the estimated unused portion. This is a trusted manual service, not escrow. Refund amount is not enforced and recipients that reject native transfers may not receive it. The creator can advance a ready queue through Settle. If the same account is both creator and buyer, it signs both roles. Metadata is available from the API after assignment even before on-chain publication.
