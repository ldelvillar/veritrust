import { E2E_USER_EMAIL } from './constants';
import { expect, test } from './fixtures';

test.use({ viewport: { width: 390, height: 844 } });

test('the mobile menu shows the navigation and the signed-in account', async ({
  page,
}) => {
  await page.goto('/app/analisis');
  await page.getByRole('button', { name: 'Abrir menú' }).click();

  // The desktop sidebar stays in the DOM, hidden, so only the drawer is a visible complementary.
  const drawer = page.getByRole('complementary');
  await expect(
    drawer.getByRole('link', { name: 'Análisis anteriores' })
  ).toBeVisible();
  const email = drawer.getByText(E2E_USER_EMAIL);
  await expect(email).toBeVisible();

  // The whole account row opens the account menu once Clerk loads, so click its email.
  await expect(
    drawer.getByRole('button', { name: 'Abrir menú de usuario' })
  ).toBeVisible();
  // The email lets clicks through to the row's overlay, which force sends them to.
  await email.click({ force: true });
  await page.getByRole('button', { name: 'Ayuda' }).click();
  await expect(page).toHaveURL(/\/app\/ayuda$/);
});

test('the mobile logo and the app index open a new analysis', async ({
  page,
}) => {
  await page.goto('/app/historial');
  await page.getByRole('link', { name: 'VeriTrust' }).click();
  await expect(page).toHaveURL(/\/app\/analisis$/);

  await page.goto('/app');
  await expect(page).toHaveURL(/\/app\/analisis$/);
});

test.describe('on the narrowest phone with the locked file option', () => {
  test.use({
    viewport: { width: 320, height: 640 },
    mockPlan: { plan: 'free', used: 0 },
  });

  test('the analyse button leaves the file option free', async ({ page }) => {
    await page.goto('/app/analisis');
    const file = page.getByRole('tab', { name: /Archivo/ });
    const run = page.getByRole('button', { name: 'Analizar credibilidad' });
    await expect(run).toBeInViewport({ ratio: 1 });

    const fileBox = (await file.boundingBox())!;
    const runBox = (await run.boundingBox())!;
    expect(fileBox.x + fileBox.width).toBeLessThanOrEqual(runBox.x);
  });
});
