export async function dynamicQuote(provider, contract, usd) {
  const [block, suggested] = await Promise.all([
    provider.send('eth_getBlockByNumber', ['latest', false]),
    provider.send('eth_maxPriorityFeePerGas', []).catch(() => 100000n),
  ])
  const base = BigInt(block.baseFeePerGas)
  const tip = BigInt(suggested)
  const priority = tip < 100000n ? 100000n : tip > 2000000000n ? 2000000000n : tip
  const limit = 10000000000n
  if (base + priority > limit) throw Error('Gas above the mint limit. Retry later.')
  const cap = base * 3n + priority > limit ? limit : base * 3n + priority
  const [p, fee] = await contract.quote(cap)
  const art = (BigInt(Math.round(usd * 100)) * 10n ** 24n + p - 1n) / p
  const opts = { type: 2, maxFeePerGas: cap, maxPriorityFeePerGas: priority, value: art + fee }
  const estimate = await contract.mint.estimateGas(art, opts)
  opts.gasLimit = (estimate * 130n + 99n) / 100n
  return { p, art, fee, opts, gas: opts.gasLimit, g: cap }
}
