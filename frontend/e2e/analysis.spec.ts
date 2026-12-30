import { expect, test } from './fixtures';

// The mock finishes every enqueued Analysis as false within a few seconds, under its own headline.
const FINISHED_HEADLINE = {
  name: 'La vitamina C en dosis altas no previene el resfriado',
} as const;
const BAND = { name: 'Veredicto' } as const;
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
  const band = page.getByRole('region', BAND);
  await expect(band.getByRole('heading', FINISHED_HEADLINE)).toBeVisible(
    PIPELINE_TIMEOUT
  );
  await expect(band.getByText('Falso', { exact: true })).toBeVisible();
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
  const band = page.getByRole('region', BAND);
  await expect(band.getByRole('heading', FINISHED_HEADLINE)).toBeVisible(
    PIPELINE_TIMEOUT
  );
  await expect(band.getByText('Falso', { exact: true })).toBeVisible();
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

test('a claim counts its sources by stance, and each says its title, study type and where it comes from', async ({
  page,
}) => {
  await page.goto('/app/analisis/done-fake');

  const sources = page.getByRole('list', {
    name: 'Fuentes sobre esta afirmación',
  });
  await expect(
    sources.getByRole('link', {
      name: '[1] Vitamin C for preventing and treating the common cold (se abre en una pestaña nueva)',
    })
  ).toBeVisible();
  await expect(sources).toContainText(
    'Revisión sistemáticaCochrane Database of Systematic Reviews · 2013 · vía Europe PMC'
  );

  const claim = page.getByRole('article');
  await expect(claim.getByText('1 fuente en contra')).toBeVisible();
  await claim.getByRole('link', { name: /^Fuente 1:/ }).hover();
  await expect(claim.getByRole('tooltip')).toContainText(
    'Revisión sistemática · 2013'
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

test("a report's summary cites its source, which opens in a new tab", async ({
  page,
}) => {
  await page.goto('/app/analisis/done-fake');

  const summary = page.getByRole('region', { name: 'En resumen' });
  await expect(summary).toContainText(
    'La vitamina C en dosis altas no previene el resfriado común.'
  );
  const cite = summary.getByRole('link', {
    name: 'Fuente 1: Cochrane Database of Systematic Reviews, 2013 (se abre en una pestaña nueva)',
  });
  await expect(cite).toHaveAttribute('target', '_blank');
  await cite.hover();
  const card = summary.getByRole('tooltip');
  await expect(card).toContainText('Vitamin C for preventing and treating');
  // A summary point states the report's conclusion, so its card shows no Stance on the claim.
  await expect(card).not.toContainText('Contradice');
});

test("a claim's card says why it got its verdict", async ({ page }) => {
  await page.goto('/app/analisis/done-fake');

  await expect(page.getByRole('article')).toContainText(
    'Tomarla a diario solo acorta un poco la duración del resfriado.'
  );
});

test('a claim marked in the analysed text jumps to its card and back', async ({
  page,
}) => {
  await page.goto('/app/analisis/done-fake');

  const mark = page
    .getByRole('region', { name: 'Texto analizado' })
    .getByRole('link', { name: /^previene por completo el resfriado común/ });
  await mark.click();
  const card = page.getByRole('article');
  await expect(card).toBeFocused();

  await card.getByRole('link', { name: 'Ver en el texto' }).click();
  await expect(mark).toBeFocused();
});

test('a claim the text does not show has no link back to it', async ({
  page,
}) => {
  await page.goto('/app/analisis/done-uncertain');

  await expect(
    page.getByRole('region', { name: 'Texto analizado' })
  ).toContainText('La dieta cetogénica mejora la memoria en adultos sanos.');
  await expect(page.getByRole('link', { name: 'Ver en el texto' })).toHaveCount(
    0
  );
});

test('a source keeps its number in the references', async ({ page }) => {
  await page.goto('/app/analisis/done-fake');

  const heading = page.getByText(/^Referencias ·/);
  const references = page.getByRole('group').filter({ has: heading });
  await heading.click();
  await expect(references.getByRole('listitem').first()).toContainText(/^1\./);
  await expect(references).toContainText('Bases consultadas');
});

test('the references list every searched database, even without results', async ({
  page,
}) => {
  await page.goto('/app/analisis/done-fake');

  const heading = page.getByText(
    'Referencias · 1 fuente · 3 bases consultadas'
  );
  const references = page.getByRole('group').filter({ has: heading });
  await heading.click();
  await expect(
    references.getByRole('listitem').filter({ hasText: 'openFDA' })
  ).toContainText('Consultada, sin fuentes en el informe');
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

test("a report's title bar says when the analysis finished", async ({
  page,
}) => {
  await page.goto('/app/analisis/done-fake');

  await expect(page.getByRole('time')).toHaveAttribute(
    'title',
    /^Analizado el \d{1,2} de \w+ de \d{4}, \d{2}:\d{2}$/
  );
});

test('content already analysed warns first, and can be analysed again', async ({
  page,
}) => {
  await page.goto('/app/analisis');
  await page.getByRole('tab', { name: 'Enlace' }).click();
  await page
    .getByLabel('Introduce la URL del artículo')
    .fill('www.example.org/salud/lavado-de-manos');
  await page.getByRole('button', { name: 'Analizar credibilidad' }).click();

  const notice = page
    .getByRole('alert')
    .filter({ hasText: 'Ya analizaste este contenido el' });
  await expect(notice).toBeVisible();
  await expect(
    notice.getByRole('link', { name: 'Ver informe' })
  ).toHaveAttribute('href', '/app/analisis/done-real');

  await notice.getByRole('button', { name: 'Analizar de nuevo' }).click();
  await expect(page).toHaveURL(/\/app\/analisis\/[0-9a-f-]{36}$/);
});
