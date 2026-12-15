# Proof of Silence
Interactive prototype v0.1.0. Three previews, simulated mint and reveal, collection, rarity guide and public playback. No real payments or blockchain transactions.

Vercel serves public/ and api/proof.js. Use Node 22 and npm ci. Run npx vercel dev with an isolated private Blob store (BLOB_READ_WRITE_TOKEN) and SILENCE_CATALOG in .env.local. The latter is the ordered 1,000-entry JSON array compressed with gzip and encoded as base64. Never reorder it against existing state. Keep both values out of Git. Provision the catalog and test preview before connecting production.

Ownership uses a browser cookie. Blob holds edition records, reveal markers and listening time.

## Deployment
Vercel tracks main for production at https://proof-of-silence.vercel.app/. Verify the deployed commit and check /api/proof?op=minutes after a push. Production uses a sensitive SILENCE_CATALOG variable. Preview environments need separate test data and storage.
