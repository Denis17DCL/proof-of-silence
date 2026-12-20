import { test, expect } from '@playwright/test'
import release from '../releases/sepolia.json' with { type: 'json' }
import deployed from '../releases/deployed-sepolia.json' with { type: 'json' }
test('deployment page does not offer a transaction to other wallets', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'ethereum', {
      value: {
        request: async ({ method }: { method: string }) => {
          if (method === 'eth_chainId') return '0xaa36a7'
          if (method === 'eth_accounts' || method === 'eth_requestAccounts')
            return ['0x0000000000000000000000000000000000000001']
          throw Error('Unexpected method ' + method)
        },
      },
    })
  })
  await page.goto('/deploy')
  if (release.digest === deployed.digest) {
    await expect(page.getByText('Already deployed')).toBeVisible()
    await expect(page.getByText(deployed.address)).toBeVisible()
  } else await expect(page.getByText('Switch to the owner account.')).toBeVisible()
  await expect(page.locator('main button')).toHaveCount(0)
})
