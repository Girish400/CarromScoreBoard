import { test, expect } from '@playwright/test'
test.beforeEach(async ({ page }) => {
  await page.addLocatorHandler(
    page.getByRole('dialog', { name: 'Welcome to Carrom' }),
    async () => {
      await page.getByText('Continue as guest').click()
    },
  )
})
import { newCard, record } from '../src/score.js'

const key = 'carrom.cards.v1'
const sample = record(newCard(), { breaker: 1, queen: 0, side: 1, men: 8 })
test.beforeEach(async ({ context }) => {
  await context.route('https://**/*', (route) => route.abort())
})

test('corrupt primary save recovers latest good local copy', async ({
  page,
}) => {
  await page.goto('./')
  await page.evaluate(
    ([k, c]) => localStorage.setItem(k, JSON.stringify([c])),
    [key, sample],
  )
  await page.reload()
  await expect(page.locator('tr.filled')).toHaveCount(1)
  await page.evaluate((k) => localStorage.setItem(k, '{broken'), key)
  await page.reload()
  await expect(page.locator('tr.filled td').last()).toHaveText('8')
})

test('rebuild cached totals and Queen bonus from board entries', async ({
  page,
}) => {
  const card = structuredClone(sample)
  card.boards[0].totals = [99, 99]
  card.boards[0].bonus = 0
  await page.addInitScript(
    ([k, c]) => localStorage.setItem(k, JSON.stringify([c])),
    [key, card],
  )
  await page.goto('./')
  await expect(page.locator('tr.filled td')).toHaveText([
    '1',
    'Player 2',
    '5',
    '0',
    '5',
    '0',
    '8',
    '8',
  ])
})

test('storage denied still permits scoring with a visible warning', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('denied')
      },
    })
  })
  await page.goto('./')
  await expect(page.getByRole('alert')).toBeVisible()
  await page.getByLabel('Mute sounds').click()
  await page.getByText('Add board').click()
  for (const group of ['Break by', 'Queen', 'Board winner'])
    await page
      .getByRole('group', { name: group })
      .getByRole('button')
      .first()
      .click()
  await page.getByText('9', { exact: true }).click()
  await page.getByText('Save board').click()
  await expect(page.locator('tr.filled td').nth(4)).toHaveText('14')
})

test('quota failure warns without erasing the last successful board', async ({
  page,
}) => {
  await page.goto('./')
  await page.evaluate(
    ([k, c]) => localStorage.setItem(k, JSON.stringify([c])),
    [key, sample],
  )
  await page.reload()
  await expect(page.locator('tr.filled')).toHaveCount(1)
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('Full', 'QuotaExceededError')
    }
  })
  await page.getByLabel('Player 1', { exact: true }).fill('Unsaved')
  await expect(page.getByRole('alert')).toContainText('not saved')
  await page.reload()
  await expect(page.locator('tr.filled td').last()).toHaveText('8')
})

test('unreadable history is preserved rather than silently replaced', async ({
  page,
}) => {
  await page.addInitScript((k) => localStorage.setItem(k, '[{}]'), key)
  await page.goto('./')
  await expect(page.getByRole('alert')).toContainText('preserved')
  await page.getByLabel('Player 1', { exact: true }).fill('Test')
  expect(await page.evaluate((k) => localStorage.getItem(k), key)).toBe('[{}]')
})

test('duplicate names are distinguished by seat on both teams', async ({
  page,
}) => {
  await page.goto('./')
  await page.getByText('4 players', { exact: true }).click()
  for (let i = 1; i <= 4; i++)
    await page.getByLabel('Player ' + i, { exact: true }).fill('Sam')
  await page.getByText('Add board').click()
  await expect(
    page.getByRole('group', { name: 'Break by' }).getByRole('button'),
  ).toHaveText(['Sam (1)', 'Sam (2)', 'Sam (3)', 'Sam (4)'])
  await expect(
    page.getByRole('group', { name: 'Board winner' }).getByRole('button'),
  ).toHaveText(['Sam (1) & Sam (3)', 'Sam (2) & Sam (4)'])
})

test('a stale tab cannot overwrite a saved game', async ({ page, context }) => {
  await page.goto('./')
  await expect(page.getByText('Saved on device')).toBeVisible()
  const second = await context.newPage()
  await second.goto('./')
  await second.getByText('Continue as guest').click()
  await expect(second.getByText('Saved on device')).toBeVisible()
  await page.getByLabel('Player 1', { exact: true }).fill('First tab')
  await second.getByLabel('Player 2', { exact: true }).fill('Second tab')
  await expect(second.getByRole('alert')).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('Player 1', { exact: true })).toHaveValue(
    'First tab',
  )
})
