export function requestText(contract, id, time, host = 'proofofsilence.art') {
  return [
    host,
    'Read the inscription data for Proof of Silence #' + id + '.',
    'No transaction or spending permission.',
    'Ethereum Sepolia (11155111)',
    contract.toLowerCase(),
    new Date(time).toISOString(),
  ].join('\n')
}
