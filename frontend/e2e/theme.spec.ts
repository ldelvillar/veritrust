import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';

const scheme = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.documentElement).colorScheme);

// The choice is saved for real in the test user's Clerk account, so the test leaves it on the system's.
async function choose(page: Page, label: string) {
  const saved = page.waitForResponse(
    response =>
      response.url().includes('/v1/me') &&
      response.request().method() !== 'GET' &&
      response.ok()
  );
  await page.getByRole('radio', { name: label }).check();
  await saved;
}

test('the app follows the system theme until the user saves another in the account', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/app/cuenta');
  await expect(page.getByRole('radio', { name: 'Sistema' })).toBeChecked();
  await expect.poll(() => scheme(page)).toBe('dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect.poll(() => scheme(page)).not.toBe('dark');

  await choose(page, 'Oscuro');
  await expect.poll(() => scheme(page)).toBe('dark');
  try {
    await page.reload();
    await expect(page.getByRole('radio', { name: 'Oscuro' })).toBeChecked();
    await expect.poll(() => scheme(page)).toBe('dark');

    // Paper and the public site stay light.
    await page.emulateMedia({ media: 'print' });
    await expect.poll(() => scheme(page)).not.toBe('dark');
    await page.emulateMedia({ media: 'screen' });
    await page.goto('/ejemplo');
    await expect.poll(() => scheme(page)).not.toBe('dark');
  } finally {
    await page.goto('/app/cuenta');
    await choose(page, 'Sistema');
  }
});
