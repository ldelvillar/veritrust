import { expect, test } from './fixtures';

const DONE_TITLE = 'Vitamina C y resfriado común';

test('pinning an analysis moves it from the recent ones to the pinned ones', async ({
  page,
}) => {
  await page.goto('/app/historial');
  const menu = page.getByRole('complementary');
  const pinned = menu.getByRole('region', { name: 'Fijados' });
  const recent = menu.getByRole('region', { name: 'Recientes' });
  const link = { name: `Falso: ${DONE_TITLE}` };
  await expect(recent.getByRole('link', link)).toBeVisible();
  await expect(pinned).toBeHidden();

  await recent
    .getByRole('button', { name: `Más acciones: ${DONE_TITLE}` })
    .click();
  await page.getByRole('menuitem', { name: 'Fijar' }).click();

  await expect(pinned.getByRole('link', link)).toBeVisible();
  await expect(recent.getByRole('link', link)).toBeHidden();

  await pinned
    .getByRole('button', { name: `Más acciones: ${DONE_TITLE}` })
    .click();
  await page.getByRole('menuitem', { name: 'Desfijar' }).click();

  await expect(pinned).toBeHidden();
  await expect(recent.getByRole('link', link)).toBeVisible();
});

test('the row menu shares an analysis and deletes it', async ({ page }) => {
  await page.goto('/app/historial');
  const menu = page.getByRole('complementary');
  const more = menu.getByRole('button', {
    name: `Más acciones: ${DONE_TITLE}`,
  });

  await more.click();
  await page.getByRole('menuitem', { name: 'Compartir' }).click();
  const share = page.getByRole('dialog', { name: 'Compartir informe' });
  await share.getByRole('button', { name: 'Crear enlace público' }).click();
  await expect(share.getByLabel('Enlace público')).toHaveValue(/\/r\/.+/);
  await share.getByRole('button', { name: 'Cerrar' }).click();

  await more.click();
  await page.getByRole('menuitem', { name: 'Eliminar' }).click();
  const confirm = page.getByRole('dialog', {
    name: '¿Eliminar este análisis?',
  });
  await expect(confirm).toContainText(`«${DONE_TITLE}» se borrará`);
  await confirm.getByRole('button', { name: 'Eliminar' }).click();

  await expect(confirm).toBeHidden();
  await expect(
    menu.getByRole('link', { name: `Falso: ${DONE_TITLE}` })
  ).toBeHidden();
});

test('deleting the open analysis from the menu goes back to the history', async ({
  page,
}) => {
  await page.goto('/app/analisis/done-fake');
  await page
    .getByRole('complementary')
    .getByRole('button', { name: `Más acciones: ${DONE_TITLE}` })
    .click();
  await page.getByRole('menuitem', { name: 'Eliminar' }).click();
  await page
    .getByRole('dialog', { name: '¿Eliminar este análisis?' })
    .getByRole('button', { name: 'Eliminar' })
    .click();

  await expect(page).toHaveURL(/\/app\/historial$/);
});

test('the recent list links to the whole history', async ({ page }) => {
  await page.goto('/app/analisis');
  await expect(
    page
      .getByRole('complementary')
      .getByRole('region', { name: 'Recientes' })
      .getByRole('link', { name: 'Ver todo' })
  ).toHaveAttribute('href', '/app/historial');
});

test('the collapsed menu still shows a running analysis', async ({ page }) => {
  await page.goto('/app/dashboard');
  await page.getByRole('button', { name: 'Colapsar menú' }).click();

  await expect(
    page.getByRole('link', { name: '1 análisis en curso' })
  ).toHaveAttribute('href', '/app/analisis/pending-investigator');
});

test.describe('on the Free plan', () => {
  test.use({ mockPlan: { plan: 'free', used: 0 } });

  test('pins from the menu and filters the history by pinned', async ({
    page,
  }) => {
    await page.goto('/app/historial');
    const menu = page.getByRole('complementary');
    await menu
      .getByRole('button', { name: `Más acciones: ${DONE_TITLE}` })
      .click();
    await page.getByRole('menuitem', { name: 'Fijar' }).click();
    await expect(
      menu
        .getByRole('region', { name: 'Fijados' })
        .getByRole('link', { name: `Falso: ${DONE_TITLE}` })
    ).toBeVisible();

    await page.getByRole('button', { name: 'Filtros' }).click();
    await page.getByRole('button', { name: 'Filtrar por fijados' }).click();
    await page.getByRole('option', { name: 'Fijados', exact: true }).click();

    await expect(page).toHaveURL(/pinned=pinned/);
    await expect(page.getByText('1 análisis que coincide')).toBeVisible();

    // Past the menu's limit a pin lives only here, so the History row unpins it too.
    await page.getByRole('button', { name: 'Desfijar análisis' }).click();
    await expect(menu.getByRole('region', { name: 'Fijados' })).toBeHidden();
  });
});
