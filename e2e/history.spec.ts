import { test, expect } from '@playwright/test'
test('History links to sources and reveals each of three scenes only during playback', async ({
  page,
}) => {
  await page.route('**/api/minutes', (route) => route.fulfill({ json: 0 }))
  await page.goto('/')
  await page.getByRole('link', { name: 'History', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'A Brief History of Nothing' })).toBeVisible()
  await expect(page.locator('ol time')).toHaveCount(11)
  await expect(page.locator('ol a[href^="https://"]')).toHaveCount(11)
  for (const width of [320, 375, 950, 1280]) {
    await page.setViewportSize({ width, height: 800 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    )
  }
  for (const scene of ['one hand clapping', 'another prayer', 'token drops 99%']) {
    const line = page.getByText(scene, { exact: false })
    await expect(line).toHaveCount(0)
    await page.getByRole('button', { name: 'Play', exact: true }).click()
    await expect(line).toBeVisible()
    await page.getByRole('button', { name: 'Next preview' }).click()
    await expect(line).toHaveCount(0)
  }
  await expect(page.getByText('PREVIEW · 01 / 03')).toBeVisible()
  await page.getByRole('button', { name: 'Verify silence' }).click()
  await expect(page.locator('output')).toContainText('0 non-zero')
  await expect(page.getByRole('link', { name: 'Mint your moment of silence' })).toHaveAttribute(
    'href',
    '/mint',
  )
})
