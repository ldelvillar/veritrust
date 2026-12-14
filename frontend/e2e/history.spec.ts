import { expect, test } from './fixtures';

test('a verdict card filters the history and keeps the filter in the URL', async ({
  page,
}) => {
  await page.goto('/app/historial');
  await page.getByRole('button', { name: /Falsos$/ }).click();

  await expect(page).toHaveURL(/verdict=fake/);
  const rows = page.getByRole('main').getByRole('listitem');
  await expect(rows).toHaveCount(1);
  // The row is named by the Analysis title, not its input.
  await expect(rows).toContainText('Vitamina C y resfriado común');
});

test('a page past the last one links back to the last page with results', async ({
  page,
}) => {
  await page.goto('/app/historial?page=2');
  await expect(page.getByText('6 análisis', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Ir a la última página' }).click();

  await expect(page).not.toHaveURL(/page=/);
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(6);
});

test.describe('on the Free plan', () => {
  test.use({ mockPlan: { plan: 'free', used: 0 } });

  test('the history shows the last 30 days with its tools locked', async ({
    page,
  }) => {
    await page.goto('/app/historial?verdict=fake');

    await expect(page.getByText(/Mostrando los últimos 30 días/)).toBeVisible();
    await expect(
      page.getByPlaceholder('Buscar por título o fuente…')
    ).toBeDisabled();
    await expect(page.getByRole('button', { name: /Falsos$/ })).toBeDisabled();
    // The filtered URL never reaches the API, so the default query is listed, without anything older than 30 days.
    const rows = page.getByRole('main').getByRole('listitem');
    await expect(rows).toHaveCount(5);
    await expect(rows.filter({ hasText: 'Caminar a diario' })).toHaveCount(0);
  });
});
