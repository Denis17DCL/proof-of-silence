import { formatEther } from 'ethers'
export class MintQuoteError extends Error {}
function checkFunds(balance, amount) {
  if (balance != null && balance < amount)
    throw new MintQuoteError(
      'Insufficient ETH. Available ' +
        formatEther(balance) +
        ' ETH. Required at least ' +
        formatEther(amount) +
        ' ETH including quoted fees.',
    )
}
export async function dynamicQuote(provider, contract, usd, account = '') {
  const [block, suggested, balance] = await Promise.all([
    provider.send('eth_getBlockByNumber', ['latest', false]),
    provider.send('eth_maxPriorityFeePerGas', []).catch(() => 100000n),
    account ? provider.getBalance(account, 'pending') : null,
  ])
  const base = BigInt(block.baseFeePerGas)
  const tip = BigInt(suggested)
  const priority = tip < 10000000n ? 10000000n : tip > 50000000n ? 50000000n : tip
  const limit = 10000000000n
  if (base + priority > limit) throw new MintQuoteError('Gas above the mint limit. Retry later.')
  const cap = base * 3n + priority > limit ? limit : base * 3n + priority
  const [p, fee] = await contract.quote(cap)
  const art = (BigInt(Math.round(usd * 100)) * 10n ** 24n + p - 1n) / p
  const opts = { type: 2, maxFeePerGas: cap, maxPriorityFeePerGas: priority, value: art + fee }
  checkFunds(balance, opts.value)
  const estimate = await contract.mint.estimateGas(art, opts)
  opts.gasLimit = (estimate * 130n + 99n) / 100n
  checkFunds(balance, opts.value + opts.gasLimit * cap)
  return { p, art, fee, opts, gas: opts.gasLimit, g: cap }
}
