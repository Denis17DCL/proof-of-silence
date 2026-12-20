import { defineConfig } from 'hardhat/config'
import nodeTest from '@nomicfoundation/hardhat-node-test-runner'
import { createRequire } from 'node:module'
export default defineConfig({
  plugins: [nodeTest],
  solidity: {
    version: '0.8.30',
    path: createRequire(import.meta.url).resolve('solc/soljson.js'),
    settings: { viaIR: true, optimizer: { enabled: true, runs: 200 }, evmVersion: 'shanghai' },
  },
  networks: { default: { type: 'edr-simulated', chainId: 11155111 } },
})
