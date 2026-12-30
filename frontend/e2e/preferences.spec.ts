import { clerk, clerkSetup } from '@clerk/testing/playwright';
import type { Page } from '@playwright/test';

import { expect, test as base } from './fixtures';

const CLERK_USERS = `${process.env.CLERK_API_URL ?? 'https://api.clerk.com'}/v1/users`;

// Preferences are saved for real, so each test has its own Clerk user rather than change the one other runs share.
const test = base.extend<{ ownUser: string }>({
  storageState: { cookies: [], origins: [] },
  ownUser: async ({}, provide) => {
    const headers = {
      Authorization: `Bearer ${process.env.CLERK_SECRET_KEY}`,
      'Content-Type': 'application/json',
    };
    const email = `preferences-${crypto.randomUUID()}+clerk_test@example.com`;
    const created = await fetch(CLERK_USERS, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        email_address: [email],
        first_name: 'E2E',
        last_name: 'Preferences',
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

const accountSaved = (page: Page) =>
  page.waitForResponse(
    response =>
      response.url().includes('/v1/me') &&
      response.request().method() !== 'GET' &&
      response.ok()
  );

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

  const saved = accountSaved(page);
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

test('the language saved in the account wins over the browser it is opened in', async ({
  page,
  ownUser,
}) => {
  await clerkSetup();
  await page.goto('/');
  await clerk.signIn({ page, emailAddress: ownUser });
  await page.goto('/app/cuenta');
  await page
    .getByRole('main')
    .getByRole('combobox', { name: 'Idioma' })
    .selectOption('Polski');

  await expect(
    page.getByRole('heading', { level: 1, name: 'Konto i plan' })
  ).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'pl');

  // Another device has no cookie, or one with another language.
  await page
    .context()
    .addCookies([{ name: 'veritrust-locale', value: 'de', url: page.url() }]);
  await page.goto('/app/ayuda');
  await expect(
    page.getByRole('heading', { level: 1, name: 'W czym możemy pomóc?' })
  ).toBeVisible();
});

test('emails about analyses stay off until the user turns them on in the account', async ({
  page,
  ownUser,
}) => {
  await clerkSetup();
  await page.goto('/');
  await clerk.signIn({ page, emailAddress: ownUser });
  await page.goto('/app/cuenta');
  const emails = page.getByRole('switch', { name: 'Avisos por correo' });
  await expect(emails).toBeEnabled();
  await expect(emails).not.toBeChecked();

  const saved = accountSaved(page);
  await emails.check();
  await saved;
  await page.reload();
  await expect(emails).toBeChecked();
});
