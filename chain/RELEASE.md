# Proof of Silence V3 release candidate

Sales start closed. No Ethereum mainnet address is configured. The release contract has not received an independent audit. The old demo and Sepolia contracts keep their original archive. The review page uses version 3.

## Rebuild and verify

Use Node 24 and Linux x64. Install locked dependencies in the repository root and chain directory with npm ci. From chain run the following commands. Supply the original private base64 archive as a file outside the repository. Keep redundant private backups of that file and the sealed revision files. Never change the order of the source entries.

    node build-direct.js
    node build-full.js
    node build-release.js
    node check-edition.js /path/to/archive.private
    bash test-local.sh /path/to/archive.private
    bash fork-release.sh https://ethereum-sepolia-rpc.publicnode.com
    bash fork-release.sh https://ethereum-rpc.publicnode.com

Run the release build last. The archive test recomputes every Merkle path and checks each score and rank. Fork tests run only on Anvil, including the request against the forked Chainlink wrapper. They simulate delivery and do not establish live VRF service. The local mock tests model responses arriving out of order.

V3 adds Description Form to the OpenSea attributes. Category, theme, scaled numeric trait points and form have ceilings of 60, 15, 20 and 5. Absolute Silence has category only. Its description is empty and its rank in the site catalog is 1. The fictional museum label is a site joke and is excluded from metadata. The contract defines 1,323,000 zero-valued samples procedurally rather than storing a WAV. Published tokenURI includes inline SVG and HTML. Verify support in the target marketplace.

## Sepolia rehearsal

Open /?release#about with the original creator. Verify the displayed root against release-runtime.json and /api/editions?health=publisher&version=3. Connect on Sepolia, sign deployment, save the contract URL, verify code and constructor arguments and open the test sale. Both proceeds and ERC-2981 royalties point to the creator. The test offer is spent. Test a second wallet, transfer, play, reload, pause and pending publication. Confirm emitted Requested, Assigned, MetadataUpdate and Refunded events. Observe an actual VRF response. Record the real gas usage and the original buyer's refund.

## Mainnet gates

Confirm treasury and royalty recipient before deployment. Review the paid randomized distribution and applicable launch requirements. Independently review the contract, server signer, backups, callback ordering, availability and publisher advance. Verify wrapper, confirmations and feed against current Chainlink documentation. Check the gas cap and active price feed. Budget for VRF, gas, the 3,200,000 gas unit publication advance and a dedicated funded publisher. A minimum offer of one dollar does not cap the transaction cost. The offer goes directly to treasury. ERC-2981 suggests 750 basis points and cannot force payment by marketplaces.

Use a separate Ethereum publisher, never the Sepolia signer. Deploy Release.sol from the configured creator with publisher and treasury in that order using the exact compiler settings in build-release.js. Check the runtime and root before accepting funds. No wallet secret is needed in the frontend. Configure the checksummed address, publisher and treasury in mainnet.json, POS_ETHEREUM_RPC and POS_ETHEREUM_RELAY server-side and rebuild. Keep SILENCE_CATALOG unchanged. Verify the network, root, treasury, relay, paused state and ownership on the deployed contract before separately calling setSale(true). Use setSale(false) to stop new mints. Existing fulfillments and publishing remain available.

## Operational limits

Chainlink fulfillment is asynchronous. An unavailable request can hold up the ordered queue indefinitely. Never reroll. Use settle for ready backlog. Until publication the archive service is required. Publicly visible assignment precedes publication. The API returns descriptions only for published cards. Reveal is a local presentation step. On-chain metadata can be read by anyone after publication.

The advancing buyer trusts the relay. It receives the advance immediately. It returns only the excess over a buffered gas estimate, subject to the original buyer accepting ETH. The publisher retains unused headroom and any rejected refund. There is no escrow or guaranteed refund. Monitor pending transactions and oldest unpublished edition. A low advance or price spike can stall the publisher. Run an independent monitored worker before opening production sales. The site calls POST /api/editions?address=CONTRACT with x-pos-action set to publish on sync. Each call handles at most one publication. A creator can also use publish with the private library proof. Verify the assigned slot and the refund amount before sending. Do not rely on browser visits for unattended publication.

V3.1 sets publicationGas to 3,200,000 at the normal quoted gas price. V3 on Sepolia at 0xEb9bE2D6e9c3aD625a86784fbf3cbf0505CFdc6A still requires 1,600,000 units. The test client doubles the suggested price there, which also raises gas and wrapper costs. Only this rehearsal may use a bounded Sepolia publisher surplus. Its original source is chain/Release.sol at 1169d9e. Never apply that fallback to Ethereum mainnet.
