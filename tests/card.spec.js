import { test, expect } from '@playwright/test'
import { newCard, record } from '../src/score.js'

test('Queen cutoff, independent sides and invalid boards', () => {
  const board = { breaker: 0, queen: 0, side: 1, men: 4 }
  for (const n of [23, 24, 28]) {
    const card = { ...newCard(), boards: [{ breaker: 1, totals: [n, 2] }] }
    expect(record(card, board).boards.at(-1).totals).toEqual([
      n === 23 ? 28 : n,
      6,
    ])
  }
  const first = record(newCard(), board)
  expect(() => record(first, board)).toThrow(/clockwise/)
  for (const invalid of [
    { men: 0 },
    { men: 10 },
    { breaker: 2 },
    { queen: null },
    { men: 1.5 },
  ]) {
    expect(() => record(newCard(), { ...board, ...invalid })).toThrow()
  }
  expect(() =>
    record({ ...newCard(), boards: [{ totals: [0, 29] }] }, board),
  ).toThrow()
})

test('sign-in failure keeps boards on device', async ({ page }) => {
  const card = record(newCard(), { breaker: 0, queen: 1, side: 1, men: 6 })
  await page.route('https://**/*', (route) =>
    route.fulfill({
      status: 400,
      json: { error: { code: 400, message: 'CONFIGURATION_NOT_FOUND' } },
    }),
  )
  await page.goto('./')
  await page.evaluate((value) => {
    localStorage.setItem('carrom.cards.v1', JSON.stringify([value]))
  }, card)
  await page.reload()
  await expect(page.getByText(/Firebase sign-in unavailable/)).toBeVisible()
  await page.reload()
  await expect(page.locator('tr.filled td').last()).toHaveText('11')
})

for (const count of [2, 4]) {
  test(count + ' players through victory and undo', async ({ page }) => {
    await page.setViewportSize({ width: count === 2 ? 1280 : 360, height: 950 })
    const writes = []
    await page.route('https://**/*', (route) => {
      const url = new URL(route.request().url())
      if (url.hostname === 'identitytoolkit.googleapis.com') {
        return route.fulfill({
          json: url.pathname.endsWith(':lookup')
            ? { users: [{ localId: 'test-user' }] }
            : {
                localId: 'test-user',
                idToken: 'test-token',
                refreshToken: 'test-refresh',
                expiresIn: '3600',
              },
        })
      }
      if (
        url.hostname === 'firestore.googleapis.com' &&
        url.pathname.endsWith(':commit')
      ) {
        writes.push(route.request().postDataJSON().writes[0])
        return route.fulfill({
          json: { writeResults: [{}], commitTime: new Date().toISOString() },
        })
      }
      return route.abort()
    })
    await page.goto('./')
    const click = (name) =>
      page.getByRole('button', { name, exact: true }).click()
    const select = (group, name) =>
      page
        .getByRole('group', { name: group })
        .getByRole('button', { name, exact: true })
        .click()
    await click(count + ' players')
    const names = ['Ana', 'Dev', 'Lea', 'Raj'].slice(0, count)
    await page.getByLabel('Player 1', { exact: true }).click()
    for (const i of count === 2 ? [0, 1] : [0, 2, 1, 3]) {
      const input = page.getByLabel('Player ' + (i + 1), { exact: true })
      await expect(input).toBeFocused()
      await input.fill(names[i])
      await input.press('Enter')
    }
    const team = count === 2 ? 'Ana' : 'Ana & Lea'
    const other = count === 2 ? 'Dev' : 'Dev & Raj'
    await expect(page.locator('input[type=date]')).toHaveValue(
      /\d{4}-\d{2}-\d{2}/,
    )
    await expect(page.locator('input[type=time]')).toHaveValue(/\d{2}:\d{2}/)
    const fits = async () =>
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true)
    await fits()
    await page.locator('h1').click()
    await page.waitForTimeout(650)
    await page.screenshot({
      path: 'test-results/card' + count + '.png',
      fullPage: true,
    })
    let turn = count - 1
    const selected = page
      .getByRole('group', { name: 'Break by' })
      .getByRole('button', { pressed: true })
    for (const [men, bonus, total] of [
      [9, 5, 14],
      [5, 5, 24],
      [4, 0, 28],
      [2, 0, 30],
    ]) {
      await click('Add board')
      await expect(page.getByText('Save board')).toBeDisabled()
      if (total === 14) {
        await expect(selected).toHaveCount(0)
        await select('Break by', names.at(-1))
        await expect(selected).toHaveText(names[turn])
      } else {
        await expect(page.locator('.lockedBreak b')).toHaveText(names[turn])
        await expect(
          page.getByRole('group', { name: 'Break by' }).getByRole('button'),
        ).toHaveCount(0)
      }
      await expect(page.locator('.assignments .white + span + b')).toHaveText(
        turn % 2 === 0 ? team : other,
      )
      if (total === 24) {
        await page.waitForTimeout(350)
        await page.screenshot({ path: 'test-results/entry' + count + '.png' })
      }
      await click(team + ' (+' + bonus + ')')
      await select('Board winner', team)
      await click(String(men))
      await fits()
      await click('Save board')
      const lastRow = page.locator('tr.filled').last()
      await expect(lastRow.locator('td:nth-child(2) .white')).toHaveCount(1)
      await expect(
        lastRow.locator(
          'td:nth-child(5) .' + (turn % 2 === 0 ? 'white' : 'black'),
        ),
      ).toHaveCount(1)
      await expect(
        lastRow.locator(
          'td:nth-child(8) .' + (turn % 2 === 0 ? 'black' : 'white'),
        ),
      ).toHaveCount(1)
      await expect(
        page.locator('tr.filled').last().locator('td').nth(1),
      ).toHaveText(names[turn])
      turn = (turn + 1) % count
      if (total < 29)
        await expect(page.locator('.upcoming b')).toHaveText(
          names[turn] + ' breaks next',
        )
      else await expect(page.locator('.upcoming')).toHaveCount(0)
      await expect(page.locator('.coin.bounce')).toHaveCount(1)
      await expect(page.locator('.gain')).toHaveText('+' + (men + bonus))
      await expect(
        page.locator('tr.filled').last().locator('td').nth(4),
      ).toHaveText(String(total))
      if (total === 14) await page.reload()
    }
    await expect(page.getByText(team + ' wins with 30 points!')).toBeVisible()
    await expect(page.getByText('Saved to Firebase')).toBeVisible({
      timeout: 10000,
    })
    expect(writes.at(-1).update.name).toContain(
      'demo-carrom/databases/(default)/documents/carromUsers/test-user/cards/',
    )
    expect(writes.at(-1).update.fields.boards.arrayValue.values).toHaveLength(4)
    await expect(page.getByText('Add board')).toHaveCount(0)
    await click('Mute sounds')
    await page.reload()
    await expect(page.getByLabel('Enable sounds')).toBeVisible()
    await click('Undo')
    await click('Undo board')
    await expect(page.locator('.upcoming b')).toHaveText(
      names[2 % count] + ' breaks next',
    )
    await click('Add board')
    await expect(page.locator('.lockedBreak b')).toHaveText(names[2 % count])
    await click(other + ' (+5)')
    await select('Board winner', team)
    await click('1')
    await click('Save board')
    await expect(page.locator('tr.filled').last().locator('td')).toHaveText([
      '4',
      names[2 % count],
      '0',
      '1',
      '29',
      '5',
      '0',
      '5',
    ])
    // Switch games before the debounced backup fires.
    await page.evaluate(async () => {
      document.querySelector('nav .new').click()
      await Promise.resolve()
      document.querySelector('dialog .primary').click()
    })
    await expect
      .poll(
        () =>
          writes.at(-1).update.fields.boards.arrayValue.values.at(-1).mapValue
            .fields.totals.arrayValue.values[0].integerValue,
      )
      .toBe('29')
    await click('History')
    await page.locator('.saved').click()
    await expect(page.getByText(team + ' wins with 29 points!')).toBeVisible()
  })
}
