import { clerk, clerkSetup } from '@clerk/testing/playwright';
import type { Page } from '@playwright/test';

import { expect, test as base } from './fixtures';

const CLERK_USERS = `${process.env.CLERK_API_URL ?? 'https://api.clerk.com'}/v1/users`;

// The theme is saved for real, so the test has its own Clerk user rather than change the one other runs share.
const test = base.extend<{ ownUser: string }>({
  storageState: { cookies: [], origins: [] },
  ownUser: async ({}, provide) => {
    const headers = {
      Authorization: `Bearer ${process.env.CLERK_SECRET_KEY}`,
      'Content-Type': 'application/json',
    };
    const email = `theme-${crypto.randomUUID()}+clerk_test@example.com`;
    const created = await fetch(CLERK_USERS, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        email_address: [email],
        first_name: 'E2E',
        last_name: 'Theme',
        skip_password_requirement: true,
        skip_legal_checks: true,
      }),
    });
    if (!created.ok)
      throw new Error(`Clerk user create: ${await created.text()}`);
    const { id } = (await created.json()) as { id: string };
    await provide(email);
    await fetch(`${CLERK_USERS}/${id}`, { method: 'DELETE', headers });
  },
});

const scheme = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.documentElement).colorScheme);

test('the app follows the system theme until the user saves another in the account', async ({
  page,
  ownUser,
}) => {
  await clerkSetup();
  await page.goto('/');
  await clerk.signIn({ page, emailAddress: ownUser });

  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/app/cuenta');
  await expect(page.getByRole('radio', { name: 'Sistema' })).toBeChecked();
  await expect.poll(() => scheme(page)).toBe('dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect.poll(() => scheme(page)).not.toBe('dark');

  const saved = page.waitForResponse(
    response =>
      response.url().includes('/v1/me') &&
      response.request().method() !== 'GET' &&
      response.ok()
  );
  await page.getByRole('radio', { name: 'Oscuro' }).check();
  await expect.poll(() => scheme(page)).toBe('dark');
  await saved;
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Oscuro' })).toBeChecked();
  await expect.poll(() => scheme(page)).toBe('dark');

  // Paper and the public site stay light.
  await page.emulateMedia({ media: 'print' });
  await expect.poll(() => scheme(page)).not.toBe('dark');
  await page.emulateMedia({ media: 'screen' });
  await page.goto('/ejemplo');
  await expect.poll(() => scheme(page)).not.toBe('dark');
});
