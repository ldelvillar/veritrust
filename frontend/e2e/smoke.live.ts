import { expect, test } from '@playwright/test';

import { LIVE_RUN_WAIT_MS } from './constants';

// The verdict band, found the same way whatever headline the model writes.
const VERDICT_BAND = { name: 'Veredicto', exact: true } as const;
// The label of each of the four Verdicts, from VERDICT_META.
const VERDICT_LABEL = /^(Verdadero|Falso|Parcialmente falso|Dudoso)$/;

test('a submitted claim runs through the real pipeline and opens its report', async ({
  page,
}) => {
  await page.goto('/app/analisis');
  await page
    .getByLabel('Pega el texto o la afirmación a verificar')
    .fill('El consumo diario de vitamina C previene el resfriado común.');
  await page.getByRole('button', { name: 'Analizar credibilidad' }).click();

  // An earlier smoke on the same database already analysed this claim, so the form asks first.
  const again = page.getByRole('button', { name: 'Analizar de nuevo' });
  const pending = page.getByText('El informe aparecerá aquí en cuanto termine');
  await expect(again.or(pending)).toBeVisible();
  if (await again.isVisible()) await again.click();
  await expect(page).toHaveURL(/\/app\/analisis\/[0-9a-f-]{36}$/);

  const verdict = page.getByRole('region', VERDICT_BAND);
  const failed = page.getByText('No se pudo completar el análisis');
  // Waits for whichever ending the Run reaches, so a failed Run ends the test at once.
  await expect(verdict.or(failed)).toBeVisible({ timeout: LIVE_RUN_WAIT_MS });
  await expect(failed).toBeHidden();
  await expect(verdict.getByText(VERDICT_LABEL)).toBeVisible();
});
