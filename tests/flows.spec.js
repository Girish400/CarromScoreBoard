import { test, expect } from '@playwright/test'
test.beforeEach(async ({ page }) => {
  await page.addLocatorHandler(
    page.getByRole('dialog', { name: 'Welcome to Carrom' }),
    async () => {
      await page.getByText('Continue as guest').click()
    },
  )
})

test.beforeEach(async ({ context, page }) => {
  await context.route('https://**/*', (r) => r.abort())
  await page.addInitScript(() => localStorage.setItem('carrom.sound', 'off'))
})

for (const count of [2, 4]) {
  test(
    count + ' players: every opening through the form, save and undo',
    async ({ page }) => {
      test.setTimeout(90000)
      await page.goto('./')
      await page.getByText(count + ' players', { exact: true }).click()
      // Use DOM clicks for the large matrix. The other flows use pointer/touch events.
      const cases = await page.evaluate(async (count) => {
        const find = (selector) => document.querySelector(selector)
        const press = async (selector, index = 0) => {
          const el = document.querySelectorAll(selector)[index]
          if (!el || el.disabled)
            throw Error('Unavailable control: ' + selector)
          el.click()
          await Promise.resolve()
        }
        let checked = 0
        for (let breaker = 0; breaker < count; breaker++)
          for (let q = 0; q < 2; q++)
            for (let side = 0; side < 2; side++)
              for (let n = 1; n <= 9; n++) {
                await press('.sheet header .primary')
                await press('[aria-label="Break by"] button', breaker)
                await press('[aria-label="Queen"] button', q)
                await press('[aria-label="Board winner"] button', side)
                await press('.numbers button', n - 1)
                await press('dialog .primary')
                const cells = [...find('tr.filled').cells].map(
                  (td) => td.textContent,
                )
                const expected = ['1', 'Player ' + (breaker + 1)]
                for (const i of [0, 1]) {
                  const queen = i === q ? 5 : 0,
                    men = i === side ? n : 0
                  expected.push(String(queen), String(men), String(queen + men))
                }
                if (JSON.stringify(cells) !== JSON.stringify(expected))
                  throw Error(JSON.stringify({ cells, expected }))
                const saved = JSON.parse(
                  localStorage.getItem('carrom.cards.v1'),
                )[0].boards
                if (
                  saved.length !== 1 ||
                  saved[0].breaker !== breaker ||
                  saved[0].men !== n ||
                  saved[0].queen !== q ||
                  saved[0].side !== side
                )
                  throw Error('Wrong saved board ' + checked)
                await press('.sheet header button')
                await press('dialog .primary')
                if (find('.filled') || find('.upcoming'))
                  throw Error('Undo failed')
                checked++
              }
        return checked
      }, count)
      expect(cases).toBe(count * 36)
    },
  )

  test(
    count +
      ' players: long close game, reload, history, rematch and second-side win',
    async ({ page }) => {
      test.setTimeout(90000)
      await page.setViewportSize({
        width: count === 2 ? 320 : 390,
        height: 640,
      })
      await page.goto('./')
      const click = (name) =>
        page.getByRole('button', { name, exact: true }).click()
      await click(count + ' players')
      const names = ['José', 'Dev', 'किरण', '林'].slice(0, count)
      for (const [i, name] of names.entries())
        await page.getByLabel('Player ' + (i + 1), { exact: true }).fill(name)
      const persisted = () =>
        page.evaluate(
          () => JSON.parse(localStorage.getItem('carrom.cards.v1'))[0],
        )
      const start = count - 1
      // Alternate six-point boards until 24 all, then one point at a time.
      for (let n = 0; n < 17; n++) {
        const side = n % 2 === 0 ? 1 : 0
        await click('Add board')
        const breaker = names[(start + n) % count]
        if (!n)
          await page
            .getByRole('group', { name: 'Break by' })
            .getByRole('button', { name: breaker })
            .click()
        else await expect(page.locator('.lockedBreak b')).toHaveText(breaker)
        const queen = page
          .getByRole('group', { name: 'Queen' })
          .getByRole('button')
          .nth(side)
        await expect(queen).toContainText(n < 8 ? '(+5)' : '(+0)')
        await queen.click()
        await page
          .getByRole('group', { name: 'Board winner' })
          .getByRole('button')
          .nth(side)
          .click()
        await click('1')
        await click('Save board')
        const points = (k) => (k < 5 ? k * 6 : 24 + k - 4)
        const scores = [
          points(Math.floor((n + 1) / 2)),
          points(Math.ceil((n + 1) / 2)),
        ]
        const card = await persisted()
        expect(card.boards).toHaveLength(n + 1)
        expect(card.boards[n].totals).toEqual(scores)
        await expect(page.locator('tr.filled')).toHaveCount(n + 1)
        await expect(page.locator('.points strong')).toHaveText(
          scores.map(String),
        )
        if (n === 7) {
          await page.reload()
          await click('Add board')
          await click('Close')
          expect(await persisted()).toEqual(card)
        }
        if (n === 11) {
          await click('New game')
          await click('Keep players and start again')
          expect((await persisted()).boards).toHaveLength(0)
          expect((await persisted()).names.slice(0, count)).toEqual(names)
          await click('History')
          await page.locator('.saved').first().click()
          expect(await persisted()).toEqual(card)
        }
      }
      await expect(page.locator('.win')).toContainText(names[1])
      await expect(page.locator('.upcoming')).toHaveCount(0)
      await expect(page.getByText('Add board')).toHaveCount(0)
      await page.reload()
      await expect(page.locator('.points strong')).toHaveText(['28', '29'])
      await click('Undo')
      await click('Undo board')
      await expect(page.locator('.points strong')).toHaveText(['28', '28'])
      await expect(page.locator('.upcoming')).toContainText(names[start])
    },
  )
}
