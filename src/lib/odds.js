export function odds(remaining, usd) {
  const boost = Math.log10(Math.min(100, Math.max(1, usd || 1)))
  const weights = [1, 1, 1, 1, 1, 1 + 1.5 * boost, 1 + 2 * boost, 1 + 4 * boost, 1]
  const scores = remaining.map((n, k) => n * weights[k])
  const total = scores.reduce((a, b) => a + b, 0)
  return scores.map((n) => (total ? (100 * n) / total : 0))
}
