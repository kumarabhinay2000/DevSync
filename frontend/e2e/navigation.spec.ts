import { expect, test } from '@playwright/test'

test('landing page opens workspace and repository details', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Get started' }).first().click()
  await expect(page).toHaveURL(/\/app\/dashboard$/)
  await page.getByRole('link', { name: 'Repositories', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Find your code. Know its state.' })).toBeVisible()
  await page.getByRole('link', { name: 'Open repository' }).click()
  await expect(page).toHaveURL(/\/app\/repositories\/api-service$/)
})

test('live workspace explains missing identity configuration', async ({ page }) => {
  await page.goto('/app/workspaces')
  await expect(page.getByRole('heading', { name: 'Sign-in setup is pending.' })).toBeVisible()
})

test('sign-in page explains Google setup when identity is unavailable', async ({ page }) => {
  await page.goto('/login')
  await expect(page.getByRole('heading', { name: 'Welcome back to your code.' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeDisabled()
})

test('theme choice persists across product pages and reloads', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Switch to dark mode' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

  for (const route of ['/app/dashboard', '/app/repositories', '/app/environments', '/app/assistant', '/app/workspaces', '/app/settings']) {
    await page.goto(route)
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(page.getByRole('button', { name: 'Switch to light mode' })).toBeVisible()
  }

  await page.getByRole('button', { name: 'Switch to light mode' }).click()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
})

test('narrow product pages stay within the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  for (const route of ['/', '/login', '/app/dashboard', '/app/repositories', '/app/environments', '/app/assistant', '/app/workspaces', '/app/repositories/connect']) {
    await page.goto(route)
    const width = await page.evaluate(() => document.documentElement.scrollWidth)
    expect(width).toBeLessThanOrEqual(390)
  }
  await page.goto('/')
  await page.getByRole('button', { name: 'Open menu' }).click()
  await expect(page.getByRole('navigation', { name: 'Mobile primary' }).getByRole('link', { name: 'Get started' })).toBeVisible()
})
