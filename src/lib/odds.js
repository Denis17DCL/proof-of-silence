import { counts } from './catalogue.js'
export const capWeights = [70, 70, 70, 120, 170, 400, 500, 900, 216, 270]
export const boosted = capWeights.flatMap((weight, k) => (weight > 100 ? [k] : []))
export function bonusForCents(cents) {
  if (cents >= 10000) return 2000000
  let usd = BigInt(Math.max(100, cents)) * 10n ** 16n
  let bits = 0
  while (usd >= 2n * 10n ** 18n) {
    usd /= 2n
    bits += 1 << 20
  }
  for (let i = 20; i > 0; i--) {
    usd = (usd * usd) / 10n ** 18n
    if (usd >= 2n * 10n ** 18n) {
      usd /= 2n
      bits += 1 << (i - 1)
    }
  }
  return Math.floor((bits * 301030) / 2 ** 20)
}
export function weights(remaining, usd) {
  const b = bonusForCents(Math.round((usd || 1) * 100))
  return counts.map(
    (_, k) => (remaining[k] ?? 0) * (1e6 + Math.trunc(((capWeights[k] - 100) * b) / 200)),
  )
}
export function odds(remaining, usd) {
  const scores = weights(remaining, usd)
  const total = scores.reduce((a, b) => a + b, 0)
  return scores.map((n) => (total ? (100 * n) / total : 0))
}
