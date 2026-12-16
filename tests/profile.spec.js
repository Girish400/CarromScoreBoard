import { test, expect } from '@playwright/test'
import { phoneIndex, deviceIdentity } from '../src/playerProfile.js'

test('mobile number is an index, not a credential', async () => {
  expect(await phoneIndex('12-34')).toBe(await phoneIndex('(12) 34'))
  expect(await phoneIndex('12-34')).not.toBe(await phoneIndex('1235'))
  await expect(deviceIdentity('1234')).rejects.toThrow()
  const key = 'a'.repeat(64)
  const identity = await deviceIdentity(key)
  expect(identity).toEqual(await deviceIdentity(key))
  expect(identity).not.toEqual(await deviceIdentity('b'.repeat(64)))
})

test('first visit accepts any entered number without verification or password', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const calls = []
  await page.route('https://**/*', (route) => {
    calls.push(new URL(route.request().url()).pathname)
    return route.fulfill({
      status: 400,
      json: { error: { code: 400, message: 'NETWORK_REQUEST_FAILED' } },
    })
  })
  await page.goto('./')
  await page.getByLabel('Your name').fill('Alex')
  await page.getByLabel('Mobile number').fill('1')
  await expect(page.locator('input[type=password]')).toHaveCount(0)
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  expect(calls.some((path) => path.endsWith('accounts:signUp'))).toBeTruthy()
  expect(
    calls.some((path) => /sendVerificationCode|sendOobCode/.test(path)),
  ).toBeFalsy()
  await page.getByText('Continue as guest').click()
  await page.reload()
  await expect(page.getByText('Saved on device')).toBeVisible()
  await expect(page.getByLabel('Mobile number')).toBeVisible()
})
