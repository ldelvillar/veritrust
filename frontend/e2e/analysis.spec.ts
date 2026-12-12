import { expect, test } from './fixtures';

// The mock finishes every enqueued Analysis as false within a few seconds.
const FINISHED_VERDICT = { name: 'Contenido falso' } as const;
const PIPELINE_TIMEOUT = { timeout: 15_000 } as const;

test('a submitted text opens its report, which shows the verdict once the pipeline finishes', async ({
  page,
}) => {
  await page.goto('/app/analisis');
  await page
    .getByLabel('Pega el texto o la afirmación a verificar')
    .fill('El consumo diario de vitamina C previene el resfriado común.');
  await page.getByRole('button', { name: 'Analizar credibilidad' }).click();

  await expect(page).toHaveURL(/\/app\/analisis\/[0-9a-f-]{36}$/);
  await expect(
    page.getByText('El informe aparecerá aquí en cuanto termine el análisis')
  ).toBeVisible();
  const recent = page
    .getByRole('complementary')
    .getByRole('link', { name: /El consumo diario de vitamina C/ });
  await expect(recent).toContainText('En curso');
  await expect(page.getByRole('heading', FINISHED_VERDICT)).toBeVisible(
    PIPELINE_TIMEOUT
  );
  // The indicator's poll sees the Analysis finish and the menu renames it to its title.
  await expect(
    page.getByRole('complementary').getByRole('link', {
      name: /Vitamina C en dosis altas y resfriado común/,
    })
  ).toContainText('Falso', PIPELINE_TIMEOUT);
  await expect(page).toHaveTitle(
    /^Vitamina C en dosis altas y resfriado común \|/
  );
});

test('a failed analysis can be retried until it finishes', async ({ page }) => {
  await page.goto('/app/analisis/failed-connection');
  await page.getByRole('button', { name: 'Reintentar análisis' }).click();

  await expect(
    page.getByText('El informe aparecerá aquí en cuanto termine el análisis')
  ).toBeVisible();
  await expect(page.getByRole('heading', FINISHED_VERDICT)).toBeVisible(
    PIPELINE_TIMEOUT
  );
});

test('an unknown analysis id shows the not-found page', async ({ page }) => {
  await page.goto('/app/analisis/does-not-exist');

  await expect(
    page.getByRole('heading', {
      name: 'No hay nada que analizar en esta dirección',
    })
  ).toBeVisible();
});

test("a report's tab title gives way to the next page's", async ({ page }) => {
  await page.goto('/app/analisis/done-fake');
  await expect(page).toHaveTitle(/^Vitamina C y resfriado común \|/);

  await page.getByRole('link', { name: 'Dashboard' }).click();

  await expect(page).toHaveURL(/\/app\/dashboard$/);
  await expect(page).toHaveTitle(/^Dashboard/);
});

test("a claim's sources say what kind of study each is and where it comes from", async ({
  page,
}) => {
  await page.goto('/app/analisis/done-fake');

  const sources = page.getByRole('list', {
    name: 'Fuentes sobre esta afirmación',
  });
  await expect(sources).toContainText(
    '[1] Cochrane Database of Systematic Reviews'
  );
  await expect(sources).toContainText(
    'Revisión sistemática · 2013 · vía Europe PMC'
  );
});

test("a claim's source quotes its own words, with their translation", async ({
  page,
}) => {
  await page.goto('/app/analisis/done-fake');

  const quote = page
    .getByRole('list', { name: 'Fuentes sobre esta afirmación' })
    .getByRole('blockquote');
  await expect(quote).toContainText(
    '«La suplementación regular tuvo un efecto modesto pero constante en la reducción de la duración de los síntomas del resfriado común.»'
  );
  await expect(quote).toContainText(
    'Regular supplementation had a modest but consistent effect in reducing the duration of common cold symptoms.'
  );
  await expect(quote).toContainText('Traducción automática');
});

test("a report's summary cites its source, which leads to the reference", async ({
  page,
}) => {
  await page.goto('/app/analisis/done-fake');

  const summary = page.getByRole('region', { name: 'En resumen' });
  await expect(summary).toContainText(
    'La vitamina C en dosis altas no previene el resfriado común.'
  );
  await summary
    .getByRole('link', {
      name: 'Fuente 1: Cochrane Database of Systematic Reviews, 2013',
    })
    .click();

  await expect(page).toHaveURL(/#ref-1$/);
  await expect(
    page.getByRole('region', { name: 'Referencias' }).locator('#ref-1')
  ).toBeInViewport();
});

test("a claim's card says why it got its verdict", async ({ page }) => {
  await page.goto('/app/analisis/done-fake');

  await expect(page.getByRole('article')).toContainText(
    'Tomarla a diario solo acorta un poco la duración del resfriado.'
  );
});

test('a source keeps its number in the references', async ({ page }) => {
  await page.goto('/app/analisis/done-fake');

  const references = page.getByRole('region', { name: 'Referencias' });
  await expect(references.getByRole('listitem').first()).toContainText(/^1\./);
  await expect(references).toContainText('Bases consultadas');
});

test("a report's menu deletes it after confirming", async ({ page }) => {
  await page.goto('/app/analisis/done-fake');

  await page.getByRole('button', { name: 'Más acciones' }).click();
  await page.getByRole('button', { name: 'Eliminar' }).click();
  await page
    .getByRole('dialog', { name: '¿Eliminar este análisis?' })
    .getByRole('button', { name: 'Eliminar' })
    .click();

  await expect(page).toHaveURL(/\/app\/historial$/);
});
