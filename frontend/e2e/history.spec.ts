import { expect, test } from './fixtures';

test('the verdict filter narrows the history and stays in the URL', async ({
  page,
}) => {
  await page.goto('/app/historial');
  await page.getByRole('radio', { name: 'Falsos 1', exact: true }).check();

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
  await expect(page.getByRole('radio', { name: 'Todos 6' })).toBeVisible();
  await page.getByRole('button', { name: 'Ir a la última página' }).click();

  await expect(page).not.toHaveURL(/page=/);
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(6);
});

test('a click anywhere on a row opens its report', async ({ page }) => {
  await page.goto('/app/historial');
  const row = page.getByRole('main').getByRole('listitem').first();
  await row.click({ position: { x: 12, y: 12 } });

  await expect(page).toHaveURL(/\/app\/analisis\/[\w-]+$/);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('each row keeps its actions inside the card, in a menu', async ({
    page,
  }) => {
    await page.goto('/app/historial');
    const rows = page.getByRole('main').getByRole('listitem');
    await expect(rows).toHaveCount(6);
    const more = rows.getByRole('button', { name: /^Más acciones:/ });
    await expect(more).toHaveCount(6);
    for (const button of await more.all()) {
      await button.scrollIntoViewIfNeeded();
      await expect(button).toBeInViewport({ ratio: 1 });
    }

    await more.first().click();
    await page.getByRole('menuitem', { name: 'Eliminar' }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /^Eliminar/ })
      .click();
    await expect(rows).toHaveCount(5);
  });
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
    await expect(page.getByRole('radio', { name: /^Falsos/ })).toBeDisabled();
    // The filtered URL never reaches the API, so the default query is listed, without anything older than 30 days.
    const rows = page.getByRole('main').getByRole('listitem');
    await expect(rows).toHaveCount(5);
    await expect(rows.filter({ hasText: 'Caminar a diario' })).toHaveCount(0);
  });
});
