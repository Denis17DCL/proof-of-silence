# Drop architecture decision record (proposal)

Keep ERC-721, one paid mint per transaction and asynchronous assignment. No custom entropy protocol. This is research only.

## Primary sources

- [BAYC verified source](https://etherscan.io/address/0xbc4ca0eda7647a8ab7c2061c2e118a18a936f13d#code) includes an owner-set provenance string and a starting index from a block hash. Its inherited tokenURI does not enforce this permutation.
- [Azuki](https://etherscan.io/address/0xed5af388653567af2f388e6224dc7c4b3241c544#code) uses quantity minting and an owner-set base URI. Batch ownership optimizations have limited value for single mints.
- [SeaDrop](https://github.com/ProjectOpenSea/seadrop/blob/main/src/SeaDrop.sol) checks exact payment against quantity times price. [thirdweb DropERC721](https://github.com/thirdweb-dev/contracts/blob/main/contracts/prebuilts/drop/DropERC721.sol) checks total price and exposes privileged batch reveal. Neither reviewed path implements our price-weighted inventory.
- [Solady LazyShuffler](https://github.com/Vectorized/solady/blob/main/src/utils/LibPRNG.sol) can draw without replacement per category. Evaluate against the existing swap implementation before choosing. It does not produce secure entropy.
- [VRF security](https://docs.chain.link/vrf/v2-5/security), [billing](https://docs.chain.link/vrf/v2-5/billing), [network addresses](https://docs.chain.link/vrf/v2-5/supported-networks).

## Ethereum observation

At block 26635639 the [v2.5 coordinator](https://etherscan.io/address/0xD7f86b4b8Cae7D942340FF628F82735b7a20893a#readContract) s_config returned 24% native premium, 20% LINK premium, zero native flat fee and zero LINK discount. Minimum confirmations 3. Read RandomWordsFulfilled logs from 26626639 through 26635639 inclusive. Of 74 events, 73 met nativePayment && success && !onlyPremium. Median payment 0.000023403323650348 ETH, range 0.000010948133074093 to 0.000491276991941425 ETH. These are other consumers, excluding the request transaction.

At $1390/ETH and 0.15 gwei assume 400k billed gas per native response including callback. 1000 responses cost $103.416. Do not add the mock delivery charge. Separately budget request gas, queue settlement, deployment, oracle reads and publishing. For 1000 sponsored reveals the benchmark alone adds about $72.89. Measure subscription funding separately from fees.

## Storage

Actual JSON fragments total 394687 bytes. 13830 storage slots at 22100 gas per fresh nonzero cold write cost about $63.73 before transaction overhead. [SSTORE2](https://github.com/Vectorized/solady/blob/main/src/utils/SSTORE2.sol) packing into at least 17 contracts under [EIP-170](https://eips.ethereum.org/EIPS/eip-170) at 200 gas per byte costs $16.46 for data deposit alone. Add deployment, calldata, pointers and indexing. Publishing raw archives exposes the entire catalog. IPFS requires pinning and a CID alone cannot ensure availability.

## Before testnet

Commit a salted root with fixed category ranges. Snapshot the ETH/USD conversion and bonus before requesting. Store words by request ID in a minimal callback. Settle strictly in mint order in bounded calls even if replies arrive out of order. No retries for new randomness. Test head-of-line blocking, out-of-order delivery, pending odds, last token, interrupted metadata service and duplicate proofs. Provide redundant independent proof storage and permissionless publication after assignment. Emit ERC-4906 updates. A UI-only Reveal hides no public data. Test the actual VRF coordinator on Sepolia and review paid odds before launch.
