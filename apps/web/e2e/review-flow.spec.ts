import { expect, test } from '@playwright/test';

test('paste review, history search, and delete flow', async ({ page }) => {
  const uid = Date.now();
  const email = `e2e_${uid}@example.com`;
  const password = 'Password123!';

  await page.goto('/signup');
  await page.getByLabel('Name').fill('E2E User');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password (min 8 characters)').fill(password);
  await page.getByRole('button', { name: 'Create free account' }).click();

  await expect(page).toHaveURL(/\/dashboard/);

  await page.getByRole('link', { name: 'New review' }).first().click();
  await expect(page).toHaveURL(/\/reviews\/new/);

  await page.getByLabel('Title (optional)').fill('E2E Paste Check');
  await page.getByLabel('Project name (optional)').fill('E2E Project');

  const editor = page.locator('.cm-content');
  await editor.click();
  await editor.fill('const unused = 1;\neval("2+2");');

  await page.getByRole('button', { name: 'Review code' }).click();
  await expect(page).toHaveURL(/\/reviews\/[0-9a-f-]+/);
  await expect(page.getByText(/Status:\s*completed/i)).toBeVisible({ timeout: 20_000 });

  await page.getByRole('link', { name: 'History' }).click();
  await expect(page).toHaveURL(/\/reviews$/);
  await page.getByPlaceholder('Search title, project, file...').fill('E2E Paste Check');
  await expect(page.getByRole('link', { name: 'E2E Paste Check' })).toBeVisible();

  await page.getByRole('button', { name: 'Delete E2E Paste Check' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByRole('link', { name: 'E2E Paste Check' })).toHaveCount(0);
});
