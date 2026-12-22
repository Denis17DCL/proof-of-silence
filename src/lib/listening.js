export function listeningKey(chainId, address) {
  const id = chainId + '/' + address.toLowerCase()
  // Preserve the original shared total on the last Sepolia release only.
  if (id === '11155111/0x84ac9db9e1283244791ab0fbb67cc1e97dd53f45') return 'minutes.json'
  return 'minutes/' + id + '.json'
}
