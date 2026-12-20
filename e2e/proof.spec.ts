import { expect, test } from '@playwright/test'
test('proof verifies the actual buffer and exports the original player', async ({ page }) => {
  const html = '<button>Play</button><script>const audio=new Float32Array(1323000)</script>'
  await page.route('**/api/minutes', (route) => route.fulfill({ json: 0 }))
  await page.route('**/api/artwork?*', (route) =>
    route.fulfill({
      json: {
        name: 'Proof #1',
        animation_url: 'data:text/html;base64,' + Buffer.from(html).toString('base64'),
      },
    }),
  )
  await page.goto('/proof/1')
  await expect(page.frameLocator('iframe').getByText('Play')).toBeVisible()
  await page.getByText('Verify silence').click()
  await expect(page.locator('output')).toContainText('1,323,000')
  const pending = page.waitForEvent('download')
  await page.getByText('Download artwork').click()
  const stream = await (await pending).createReadStream()
  let result = ''
  for await (const chunk of stream) result += chunk
  expect(result).toBe(html)
})
