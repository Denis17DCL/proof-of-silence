import { test, expect } from '@playwright/test'
test('countdown persists until assignment and a declined signature stays retryable', async ({
  page,
}) => {
  let assigned = false
  const owner = '0x0000000000000000000000000000000000000001'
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
  await page.route('**/api/editions', (route) =>
    route.fulfill({
      json: {
        cards: [{ id: 1, assigned, owner, price: 1, published: false }],
        remaining: [249, 250, 200, 150, 80, 10, 9, 1, 50],
        sale: true,
      },
    }),
  )
  await page.clock.install()
  await page.goto('/mint?id=1')
  const timer = page.getByRole('timer')
  await expect(timer).toHaveText(/01:00|00:59/)
  await page.clock.fastForward(62000)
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
