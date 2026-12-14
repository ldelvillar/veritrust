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

  // The whole account row opens the account menu once Clerk loads, so click where the email is.
  await expect(
    drawer.getByRole('button', { name: 'Abrir menú de usuario' })
  ).toBeVisible();
  const box = await email.boundingBox();
  if (!box) throw new Error('The account row has no box');
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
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
