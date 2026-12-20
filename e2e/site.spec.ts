import { expect, test } from '@playwright/test'
test.beforeEach(async ({ page }) => {
  await page.route('**/api/minutes', (route) => route.fulfill({ json: 30000 }))
  await page.route('**/api/editions', (route) =>
    route.fulfill({
      json: {
        cards: [
          {
            id: 1,
            assigned: true,
            published: true,
            owner: '0x0000000000000000000000000000000000000001',
            price: 1,
            k: 0,
            line: 'Test silence',
            rank: 50,
            topic: 'Music',
            traits: { Awkwardness: 25 },
          },
          {
            id: 2,
            k: 5,
            assigned: true,
            published: false,
            owner: '0x0000000000000000000000000000000000000001',
            price: 2,
          },
        ],
        remaining: [249, 249, 200, 150, 80, 10, 9, 1, 50],
        sale: true,
      },
    }),
  )
})
for (const width of [375, 1280])
  test('preview and verification at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 820 })
    await page.goto('/')
    const play = page.locator('#play')
    await expect(page.getByText('The sound of one hand clapping.')).toHaveCount(0)
    await play.click()
    await expect(page.locator('section')).toContainText('one hand clapping')
    await page.getByLabel('Next preview').click()
    await play.click()
    await expect(page.locator('section')).toContainText('prayer')
    await play.click()
    await expect(page.locator('section')).not.toContainText('prayer')
    await page.getByText('Verify silence').click()
    await expect(page.locator('output')).toContainText('1,323,000')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    )
  })
test('visitors can play only inscribed works and filter by theme', async ({ page }) => {
  await page.goto('/explore')
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toHaveCount(1)
  await page.getByLabel('Theme').selectOption('Music')
  await expect(page.locator('.piece')).toHaveCount(1)
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await expect(page.locator('.piece')).toContainText('Test silence')
  await page.getByText('Rarities', { exact: true }).click()
  await expect(page.locator('#homeRarities summary')).toHaveCount(9)
})
test('the mint floor and odds cap are enforced by the UI', async ({ page }) => {
  await page.goto('/mint')
  await page.getByLabel('Amount in USD').fill('0')
  await expect(page.locator('.cta')).toBeDisabled()
  await page.getByText('$100', { exact: true }).click()
  const odds = await page.locator('.row').allTextContents()
  await page.getByText('$500', { exact: true }).click()
  expect(await page.locator('.row').allTextContents()).toEqual(odds)
})

test('assigned sealed editions show only their category and no player', async ({ page }) => {
  await page.goto('/explore')
  await page.getByLabel('Status').selectOption('Sealed')
  const piece = page.locator('.piece')
  await expect(piece).toHaveCount(1)
  await expect(piece).toContainText('Super Rare Silence')
  await expect(piece.locator('button, .traits span, details')).toHaveCount(0)
})
