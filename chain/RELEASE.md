# Proof of Silence V5 release candidate

Sales start closed. No Ethereum mainnet address is configured. The release contract has not received an independent audit. The old demo and Sepolia contracts keep their original archive. The review page uses version 3.

## Rebuild and verify

Use Node 24 and Linux x64. Install locked dependencies in the repository root and chain directory with npm ci. From chain run the following commands. Supply the original private base64 archive as a file outside the repository. Keep redundant private backups of that file and the sealed revision files. Never change the order of the source entries.

    node build-direct.js
    node build-full.js
    node build-release.js
    node check-edition.js /path/to/archive.private
    bash test-local.sh /path/to/archive.private
    TEST_ARCHIVE=/path/to/archive.private bash fork-release.sh https://ethereum-sepolia-rpc.publicnode.com
    TEST_ARCHIVE=/path/to/archive.private bash fork-release.sh https://ethereum-rpc.publicnode.com

Run the release build last. The archive test recomputes every Merkle path and checks each score and rank. Fork tests run only on Anvil, including the request against the forked Chainlink wrapper. They simulate delivery and do not establish live VRF service. The local mock tests model responses arriving out of order.

V3 adds Description Form to the OpenSea attributes. Category, theme, scaled numeric trait points and form have ceilings of 60, 15, 20 and 5. Absolute Silence has category only. Its description is empty and its rank in the site catalog is 1. The fictional museum label is a site joke and is excluded from metadata. The contract defines 1,323,000 zero-valued samples procedurally rather than storing a WAV. Published tokenURI includes inline SVG and HTML. Verify support in the target marketplace.

## Sepolia rehearsal

Open /?release#about with the original creator. Verify the displayed root against release-runtime.json and /api/editions?health=publisher&version=3. Connect on Sepolia, sign deployment, save the contract URL, verify code and constructor arguments and open the test sale. Enter a separate treasury address for proceeds and ERC-2981 royalties before deployment. Fund the publisher separately with test ETH before opening. The creator, treasury and publisher must be distinct. The test offer is spent. Test a second wallet, transfer, play, reload, pause and pending publication. Confirm emitted Requested, Assigned, MetadataUpdate and Refunded events. Observe an actual VRF response. Record the real gas usage and the original buyer's refund.

## Mainnet gates

Confirm treasury and royalty recipient before deployment. Review the paid randomized distribution and applicable launch requirements. Independently review the contract, server signer, backups, callback ordering, availability and publisher advance. Verify wrapper, confirmations and feed against current Chainlink documentation. Check the gas cap and active price feed. Budget for VRF, gas, the 3,200,000 gas unit publication advance and a dedicated funded publisher. A minimum offer of one dollar does not cap the transaction cost. The offer goes directly to treasury. ERC-2981 suggests 750 basis points and cannot force payment by marketplaces.

Use a separate Ethereum publisher, never the Sepolia signer. Deploy Release.sol from the configured creator with publisher and treasury in that order using the exact compiler settings in build-release.js. Check the runtime and root before accepting funds. No wallet secret is needed in the frontend. Configure the checksummed address, publisher and treasury in mainnet.json, POS_ETHEREUM_RPC and POS_ETHEREUM_RELAY server-side and rebuild. Keep POS_WORKS_KEY paired with sealed-works.json. Verify the network, root, treasury, relay, paused state and ownership on the deployed contract before separately calling setSale(true). Use setSale(false) to stop new mints. Existing fulfillments and publishing remain available.

## Operational limits

Chainlink fulfillment is asynchronous. An unavailable request can hold up the ordered queue indefinitely. Never reroll. Use settle for ready backlog. Until publication the archive service is required. Publicly visible assignment precedes publication. The API returns descriptions only for published cards. Reveal is a local presentation step. On-chain metadata can be read by anyone after publication.

## Publication escrow

Mint transfers the offer directly to the treasury and retains a separate advance per token. The original buyer may top up that token only, to a total of 0.032 ETH. The publisher and creator can publish once with a valid Merkle proof. Neither can withdraw funds without publication. The contract measures verification and storage work with gasleft and adds 70,000 units for intrinsic gas, data, accounting and transfers. The combined figure is capped at 3,200,000 units and charged at the transaction gas price up to both 10 gwei and base fee plus 2 gwei. A shortfall reverts. The server simulates first, skips short budgets and never signs a V4 publication with ETH attached.

The expense formula approximates the receipt. It may overpay or underpay the sender, especially after network gas schedule changes. Check PublicationPaid against actual receipts on public Sepolia. Failed transactions cost the sender. Keep a dedicated float in the publisher, monitor its balance and protect the key. There is no automatic treasury debit.

Surplus goes to the original buyer regardless of subsequent transfers. A failed payment accrues as refundCredit for that buyer. Only the original buyer can claim to a nonzero destination. Smart wallets must support calling claimRefund. No refund is available before publication. Failure of the oracle or archive can lock funds. Resolve liveness and obtain independent review before mainnet.

Monitor the ordered queue. After out-of-order callbacks, settle any ready backlog separately so publication of one token never pays for another assignment. The site calls POST /api/editions?address=CONTRACT with the x-pos-action header set to publish. Run a monitored worker before opening production sales. Do not rely on visits to trigger publication.

## Older contracts

V3 and V3.1 already deployed retain their direct publisher advances. V3 on Sepolia at 0xEb9bE2D6e9c3aD625a86784fbf3cbf0505CFdc6A requires 1,600,000 units. The client doubles the suggested price there. The historical subsidy from publisher surplus is disabled. The original V3 source is chain/Release.sol at 1169d9e. V3.1 is at c0389dd. New deployments use V4 and the third editorial archive.

## V5 mint pricing and V4 recovery

V5 uses type 2 mint transactions. The cap is three times the current base fee plus the priority fee, limited to 10 gwei. The frontend quotes VRF and maximum escrow at that cap. The contract pays the wrapper and locks 3,200,000 times the effective inclusion price. Excess is returned in the same transaction or credited if rejected. A fee increase beyond the approved cap can still revert. V4 remains a distinct deployment with fixed mint pricing. The publication server still submits legacy transactions.

On Sepolia the creator can choose Publish as creator for an assigned, underfunded edition. The wallet signs the private catalog challenge to receive a proof. If needed, the original payer can top up that edition's escrow. The creator submits publish with zero ETH. The contract verifies the proof, compensates the sender using the existing formula and refunds the original payer. No publisher deposit is needed for this path. The deployed publisher address is fixed. Use an independently controlled signing wallet and verify key custody before any production deployment.
