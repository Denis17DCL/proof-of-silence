# Sepolia integration

The original simulation uses ?demo. The legacy 100-token study uses ?sepolia. The new 1,000-piece study uses ?contract=0x… and remembers its address in this browser. Share the complete link. Only the original study creator may register the catalog through the production API. No Mainnet support.

From chain/, run npm ci and node build-full.js. This builds the browser bundle and runtime fingerprint. Changing Solidity or compiler settings can change the fingerprint. Preserve deployed versions before upgrades. Root commits to category-sorted data with SHA-256, uint16 position, 32-byte salt and JSON. Preserve the original production catalog string byte-for-byte. Never commit the catalog.

## Local checks

Run an isolated Anvil with --chain-id 11155111 --port 18569, then node test-full.js /path/to/catalog.private. This test replaces oracle contracts only on the local node. Four wallets mint and responses arrive 4, 2, 3, 1. Tests cover assignment order, unique draws, publication permissions, proof tampering, duplicate writes, metadata and player decoding. It is a functional test, not a public Sepolia fee quote.

## Scope

The test offer is returned within mint. The caller pays for VRF, gas and a publication advance. Only the offer influences the bonus. The callback settles up to two ready requests. Any remaining ready results can be processed with settle. If Chainlink does not respond the ordered queue waits. There is no reroll. Mint order determines inventory and odds may change between quote and assignment. A wallet transfer changes the owner but not the original refund beneficiary.

Publication is separate from playback. Text and traits become public through metadata. Reveal starts the local silent timer. Neither playback nor Reveal signs a transaction. The project depends on an available catalog service until publication. Do not use this unaudited experiment for real funds.

The dedicated Sepolia publisher receives 6,000,000 gas units at the quoted price. The server validates the network, runtime, original creator, catalog root and publisher. It signs only a publish call built from the committed archive. Gas limit is estimated plus 10% and 12,000 units. The excess above the gas limit times gas price is returned to the original buyer if accepted. Execution headroom remains in the test wallet. This is a trusted advance, not escrow. If estimates exceed the advance, publication waits for cheaper gas. A rejected refund stays with the publisher.

The active site requests automatic publication for assigned unpublished editions on sync. Stay on the pending screen or revisit My Collection. There is no scheduled background worker. The creator retains an emergency publish path in the contract. POS_SEPOLIA_RELAY is a server-only Vercel Production sensitive variable. Never use the test wallet for real assets. Deploy the current Full.sol from the original study account and share the generated contract URL.
