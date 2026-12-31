import { expect, test } from './fixtures';

test('an alert opens its report and a verdict opens the history filtered by it', async ({
  page,
}) => {
  await page.goto('/app/dashboard');
  await page
    .getByRole('main')
    .getByRole('link', { name: /Vitamina C y resfriado común/ })
    .click();
  await expect(page).toHaveURL(/\/app\/analisis\/done-fake$/);

  await page.goto('/app/dashboard');
  await page.getByRole('link', { name: /^Falsos/ }).click();
  await expect(page).toHaveURL(/\/app\/historial\?verdict=fake$/);
});

test('the range is chosen with the keyboard and only changes the trend', async ({
  page,
}) => {
  await page.goto('/app/dashboard');
  await page.getByRole('radio', { name: '14d' }).focus();
  await page.keyboard.press('ArrowRight');

  await expect(page.getByRole('radio', { name: '30d' })).toBeChecked();
  await expect(
    page.getByRole('heading', { name: 'Últimos 30 días' })
  ).toBeVisible();
  await expect(
    page.getByRole('img', { name: /^Análisis por día/ })
  ).toBeVisible();
});

test('on a phone, a hint opens inside the screen and nothing overflows', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/app/dashboard');

  for (const [label, hint] of [
    ['Análisis totales', 'Número total de análisis que has completado.'],
    ['Alertas detectadas', /^Número total de tus análisis con veredicto/],
  ] as const) {
    await page
      .getByRole('button', { name: `Cómo se calcula: ${label}` })
      .focus();
    await expect(page.getByText(hint)).toHaveCSS('opacity', '1');
    await expect(page.getByText(hint)).toBeInViewport({ ratio: 1 });
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390
  );
});
