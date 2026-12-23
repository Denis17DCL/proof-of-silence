import { test, expect } from '@playwright/test'
const owner = '0x0000000000000000000000000000000000000001'
test.beforeEach(async ({ page }) => {
  await page.addInitScript((owner) => {
    Object.defineProperty(window, 'ethereum', {
      value: {
        request: async ({ method }: { method: string }) => {
          if (method === 'eth_accounts' || method === 'eth_requestAccounts') return [owner]
          if (method === 'eth_chainId') return '0xaa36a7'
          if (method === 'personal_sign') throw Object.assign(Error('Rejected'), { code: 4001 })
          throw Error('Unexpected method ' + method)
        },
      },
    })
  }, owner)
  await page.route('**/api/minutes', (route) => route.fulfill({ json: 0 }))
})
test('header explains listening time and remembers wallet disconnect', async ({ page }) => {
  await page.goto('/')
  await page.getByText('Global silence').hover()
  await expect(page.getByRole('tooltip')).toContainText('Total minutes')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('tooltip')).toBeHidden()
  const address = page.getByRole('button', { name: /0x0000/ })
  await address.click()
  await page.getByRole('button', { name: 'Disconnect' }).click()
  await page.reload()
  const connect = page.getByRole('button', { name: 'Connect wallet' })
  await expect(connect).toBeVisible()
  await connect.click()
  await expect(address).toBeVisible()
})
test('countdown persists until assignment and a declined signature stays retryable', async ({
  page,
}) => {
  let assigned = false
  await page.route('**/api/editions', (route) =>
    route.fulfill({
      json: {
        cards: [{ id: 1, assigned, owner, price: 1, published: false }],
        remaining: [232, 234, 200, 150, 80, 10, 9, 1, 50, 33],
        sale: true,
      },
    }),
  )
  await page.clock.install()
  await page.goto('/mint?id=1')
  const timer = page.getByRole('timer')
  await expect(timer).toHaveText(/02:00|01:59/)
  await page.clock.fastForward(62000)
  await expect(timer).toHaveText(/^00:5[78]$/)
  await page.clock.fastForward(60000)
  await expect(timer).toHaveText(/^\+00:0[23]$/)
  await page.reload()
  await expect(timer).toHaveText(/^\+00:/)
  assigned = true
  await page.clock.fastForward(6100)
  await expect(timer).toHaveCount(0)
  const button = page.getByRole('button', { name: 'Inscribe my silence' })
  await button.click()
  await expect(page.getByRole('status')).toContainText(/rejected|denied|cancelled/i)
  await expect(button).toBeEnabled()
  await expect(page.getByText('View proof')).toHaveCount(0)
})

test('returning from the wallet picks up assignment and an older block cannot restart the timer', async ({
  page,
}) => {
  let block = 100
  await page.clock.install()
  await page.route('**/api/editions', (route) =>
    route.fulfill({
      json: {
        block,
        cards: [
          {
            id: 1,
            assigned: block === 101,
            owner,
            price: 5,
            published: false,
            k: block === 101 ? 3 : undefined,
          },
        ],
        remaining: [233, 234, 200, 149, 80, 10, 9, 1, 50, 33],
        sale: true,
      },
    }),
  )
  await page.goto('/mint?id=1')
  await expect(page.getByRole('timer')).toBeVisible()
  block = 101
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  const ready = page.getByRole('button', { name: 'Inscribe my silence' })
  await expect(ready).toBeVisible({ timeout: 1500 })
  block = 100
  const response = page.waitForResponse('**/api/editions')
  await page.clock.fastForward(6500)
  await response
  await page.clock.fastForward(100)
  await expect(ready).toBeVisible()
  await expect(page.getByRole('timer')).toHaveCount(0)
})
