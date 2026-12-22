import test from 'node:test'
import assert from 'node:assert/strict'
import { id, parseEther, ZeroAddress } from 'ethers'
import { fixture } from './fixture.js'

const reverted = (signature) => (error) => error.data?.slice(0, 10) === id(signature).slice(0, 10)

test('ERC721-C discovery, validator permissions and all transfer entry points', async (t) => {
  const { c, users, buyer, mint, deploy, oracle, lib } = await fixture(t)
  const v = await deploy('RejectingValidator')
  assert.equal(await c.supportsInterface('0xad0d7f6c'), true)
  assert.equal(await c.supportsInterface('0xa07d229a'), true)
  assert.deepEqual([...(await c.getTransferValidationFunction())], ['0xcaee23ea', true])
  assert.equal(await c.getTransferValidator(), ZeroAddress)
  await assert.rejects(
    buyer.setTransferValidator(v.target),
    reverted('OwnableUnauthorizedAccount(address)'),
  )
  for (const invalid of [c.target, users[4].address])
    await assert.rejects(c.setTransferValidator(invalid), reverted('InvalidAddress()'))
  const receipt = await (await c.setTransferValidator(v.target)).wait()
  const event = receipt.logs.find((log) => log.fragment?.name === 'TransferValidatorUpdated')
  assert.deepEqual([...event.args], [ZeroAddress, v.target])
  await (await c.setSale(true)).wait()
  await mint()
  await (await oracle.fulfill(c.target, 1, 1234)).wait()
  const { body, salt, proof } = lib.get()
  await (await buyer.inscribe(1, body, salt, proof)).wait()
  const args = [users[1].address, users[2].address, 1]
  await assert.rejects(buyer.transferFrom.staticCall(...args), /Blocked/)
  await assert.rejects(
    buyer['safeTransferFrom(address,address,uint256)'].staticCall(...args),
    /Blocked/,
  )
  await assert.rejects(
    buyer['safeTransferFrom(address,address,uint256,bytes)'].staticCall(...args, '0x'),
    /Blocked/,
  )
  assert.equal(await c.ownerOf(1), args[0])
  await (await c.setTransferValidator(ZeroAddress)).wait()
  await (await buyer.transferFrom(...args)).wait()
  assert.equal(await c.ownerOf(1), args[1])
})
test('mock resale settles 7.5% to treasury and rejects missing or short payouts', async (t) => {
  const { p, c, users, buyer, mint, deploy } = await fixture(t)
  const market = await deploy('MockMarketplace')
  await (await c.setTransferValidator(market.target)).wait()
  assert.equal(await market.tokenType(c.target), 721n)
  await (await c.setSale(true)).wait()
  await mint()
  const seller = users[1].address,
    treasury = users[6].address,
    value = parseEther('1'),
    fee = parseEther('0.075')
  const sale = market.connect(users[2])
  assert.equal(await c.isApprovedForAll(seller, market.target), false)
  await assert.rejects(
    sale.buy.staticCall(c.target, 1, fee, { value }),
    reverted('ERC721InsufficientApproval(address,uint256)'),
  )
  await (await buyer.approve(market.target, 1)).wait()
  const before = await p.getBalance(treasury),
    balance = await p.getBalance(seller)
  for (const v of [0n, fee - 1n])
    await assert.rejects(
      sale.buy.staticCall(c.target, 1, v, { value }),
      reverted('NotAuthorized()'),
    )
  await (await sale.buy(c.target, 1, fee, { value })).wait()
  assert.equal((await p.getBalance(treasury)) - before, fee)
  assert.equal((await p.getBalance(seller)) - balance, value - fee)
  assert.equal(await c.ownerOf(1), users[2].address)
})
