import deployment from '../releases/deployed-sepolia.json' with { type: 'json' }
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
        remaining: [232, 233, 200, 150, 80, 10, 9, 1, 50, 33],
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
    const preview = page.locator('.deck section')
    await expect(preview).toHaveText(/4′33″/)
    await expect(preview).not.toContainText('could you tell which part we kept?')
    await play.click()
    await expect(preview).toContainText('could you tell which part we kept?')
    await expect(preview).toContainText('Reference · John Cage · 4′33″ · 1952')
    await play.click()
    await expect(preview).not.toContainText('could you tell which part we kept?')
    await page.getByLabel('Previous preview').click()
    await expect(preview).toContainText('Social Silence')
    await page.getByLabel('Next preview').click()
    await expect(preview).toContainText('4′33″')
    await page.getByLabel('Next preview').click()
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
  await expect(page.locator('.supply')).toHaveText('2 minted · 998 of 1,000 left')
  await expect(page.getByText('1 result', { exact: true })).toBeVisible()
  await expect(page.locator('.piece')).toHaveCount(1)
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await expect(page.locator('.piece')).toContainText('Test silence')
  await page.getByText('Rarities', { exact: true }).click()
  await expect(page.locator('#homeRarities summary')).toHaveCount(10)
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
test('Stats distinguishes sealed editions and device plays from global minutes', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.addInitScript(
    (address) => localStorage.setItem('plays:' + address + ':1', '3'),
    deployment.address,
  )
  await page.goto('/explore?tab=stats')
  const stats = page.getByRole('region', { name: 'Collection stats' })
  await expect(stats.locator('dd')).toHaveText([
    '2 / 1,000',
    '1',
    '1',
    '1',
    '0.50 min',
    '$1.50',
    '#0001 · 3 plays ↗',
  ])
  await expect(stats.locator('a')).toHaveAttribute('href', '/proof/1')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
})
test('catalogue 05 on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.route('**/api/editions', (route) =>
    route.fulfill({
      json: {
        cards: [
          {
            id: 1,
            owner: '0x0000000000000000000000000000000000000001',
            k: 9,
            published: true,
            title: 'Test title',
            source: 'Test source',
            line: 'Example line',
            traits: { 'Historical Significance': 89 },
            rank: 22,
          },
        ],
        remaining: [233, 234, 200, 150, 80, 10, 9, 1, 50, 33],
        sale: true,
      },
    }),
  )
  await page.goto('/explore')
  await page.getByLabel('Trait', { exact: true }).selectOption('Historical Significance')
  await page.getByLabel('Edition', { exact: true }).fill('Test source')
  const card = page.locator('.piece')
  await expect(card).toHaveCount(1)
  await expect(card).toContainText('Test title')
  await card.getByRole('button', { name: 'Play' }).click()
  await expect(card).toContainText('Example line')
  await card.getByRole('button', { name: 'Stop' }).click()
  await expect(card).toContainText('Test title')
  await page.getByText('Themes', { exact: true }).click()
  await expect(page.locator('.entry')).toHaveCount(33)
  await page.getByText('Traits', { exact: true }).click()
  await expect(page.locator('.entry')).toHaveCount(14)
  await page.goto('/mint')
  await page.getByText('$100', { exact: true }).click()
  await expect(page.locator('.chance')).toContainText('56.53%')
  await expect(page.locator('.chance')).toContainText('8.75%')
  await expect(page.locator('.row')).toHaveCount(10)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
})

test('pending assignments count toward the mint limit', async ({ page }) => {
  for (const minted of [1, 1000]) {
    await page.route('**/api/editions', (route) =>
      route.fulfill({
        json: {
          sale: true,
          cards: Array.from({ length: minted }, (_, i) => ({
            id: i + 1,
            assigned: false,
            published: false,
          })),
          remaining: [233, 234, 200, 150, 80, 10, 9, 1, 50, 33],
        },
      }),
    )
    await page.goto('/mint')
    await expect(page.locator('.supply')).toHaveText(
      minted === 1 ? '1 minted · 999 of 1,000 left' : '1,000 minted · 0 of 1,000 left',
    )
  }
  await expect(page.locator('.cta')).toHaveText('Sold out')
  await expect(page.locator('.cta')).toBeDisabled()
})
