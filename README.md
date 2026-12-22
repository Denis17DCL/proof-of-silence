# Proof of Silence

We recorded absolutely nothing. 1,000 times.

Each track contains 30 seconds of silence. Press Play and a sentence sets the scene. A hand about to clap. A prayer awaiting an answer. A crypto chat after the crash.

**[Listen to the previews](https://proofofsilence.art)** · [Explore the collection](https://proofofsilence.art/explore) · [Mint on Ethereum](https://proofofsilence.art/mint)

## Collect a moment

Proof of Silence currently runs on [**Ethereum Mainnet**](https://etherscan.io/address/0x33Feb831C8907d8ED5483637b7d68CCE4DFc1be1). Transactions cost real ETH. Listening to previews and inscribed works requires no wallet.

1. **Mint.** Choose an offer starting at the equivalent of US$1 in ETH. Your wallet also covers the Chainlink fee and network gas. Unused Chainlink funds stay with the original payer as a credit. Your next inscription attempts to return your full credit. You can also claim it in My Collection. Offers up to $100 increase the draw weights for Painful, Existential, Art, Historical, Super Rare, Sacred and Absolute Silence. Their combined chance starts at 33.30% for $1 and reaches 56.53% at $100 with the full supply. The remaining inventory changes the odds. Offers above $100 get the same weights as $100.
2. **Wait.** Chainlink VRF supplies randomness. The contract assigns a work from the remaining editions. You can leave and return to [My Collection](https://proofofsilence.art/collection).
3. **Inscribe.** You can keep the NFT sealed. To make it playable, sign a free ownership check, then confirm a second transaction for gas. The contract checks the work against the catalog commitment and stores the text on Ethereum.
4. **Play.** Open your piece and press Play. After inscription anyone can listen, inspect the metadata and download the standalone HTML player from **View proof**.

The assigned slot and category are public even while the work is sealed. The holder’s browser receives the text before the inscription transaction is confirmed. Sealed works still depend on the private catalog service.

## Resales

The collection requests a 7.5% creator royalty. Check the fee breakdown before listing. When enforcement is enabled, some marketplaces may be unable to transfer your NFT. A direct wallet transfer does not collect royalties.

## What does verification measure?

30 seconds × 44,100 samples per second = 1,323,000 samples. **Verify silence** checks that every value in the player’s sample buffer is zero. The contract’s sampleAt function simply returns zero by design. Verification reads the actual player buffer. It cannot measure your surroundings or your thoughts.

The collection contains ten [rarity categories](https://proofofsilence.art/explore?tab=rarities). Ten works are Super Rare, nine are Sacred, and one is Absolute Silence. That last one leaves the sentence blank.

Explore 33 themes and 14 numeric traits. The 33 Historical works include references to art, music and performance. A reference credits an inspiration and implies no endorsement. The offer affects the draw only. A work’s score and rank are fixed before minting.

## For developers

See [Development and Sepolia deployment](DEVELOPMENT.md) for setup, tests, configuration and contract release instructions.

An independent security audit of the deployed release has not been confirmed.
