# V6 · Holder inscription on Sepolia

Run node build-ritual.js from chain after building the legacy client inputs. Run bash test-ritual.sh /secure/catalog.private with Anvil installed. The local test replaces VRF and the price feed with test doubles.

Open /?release#about with the creator wallet. Verify the treasury, deploy with sales closed, verify the contract address and open the test sale separately. Share the resulting /?contract=...#mint URL. Existing contracts retain their original publication rules.

Mint pays the offer and VRF fee. Excess VRF funding is returned or credited. No inscription reserve is taken. After assignment, the current holder may keep, transfer or inscribe the work. The website checks an EOA message signature for the specific contract, token and time, then delivers the committed body and Merkle proof. This message is reusable for two minutes while ownership holds. Contract wallets need separate integration. The on-chain inscribe call checks current ownership, assignment, uniqueness and the Merkle path. It accepts zero ETH. The sender pays gas, including on a mined revert.

Sealed means the body is absent from tokenURI. Slot and category are public. A holder can read the body before submitting, cancel and transfer. Identical catalog commitments across test and live networks can expose future works. The catalog service or offline backup is required until inscription. There is no guarantee a prior holder has never read the work. No mainnet deployment is enabled here.
