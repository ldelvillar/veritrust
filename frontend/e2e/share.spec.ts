import { expect, test } from './fixtures';

test('a shared report opens for a visitor without an account', async ({
  page,
  browser,
}) => {
  await page.goto('/app/analisis/done-fake');
  await page.getByRole('button', { name: 'Compartir' }).click();
  const dialog = page.getByRole('dialog', { name: 'Compartir informe' });
  await dialog.getByRole('button', { name: 'Crear enlace público' }).click();
  const link = dialog.getByLabel('Enlace público');
  await expect(link).toHaveValue(/\/r\/.+/);
  const shareUrl = await link.inputValue();

  const visitor = await browser.newContext({
    storageState: { cookies: [], origins: [] },
  });
  const visitorPage = await visitor.newPage();
  await visitorPage.goto(shareUrl);

  await expect(
    visitorPage.getByRole('heading', {
      name: 'Vitamina C y resfriado común',
    })
  ).toBeVisible();
  const band = visitorPage.getByRole('region', { name: 'Veredicto' });
  await expect(
    band.getByRole('heading', {
      name: 'La vitamina C en dosis altas no previene el resfriado',
    })
  ).toBeVisible();
  await expect(band.getByText('Falso', { exact: true })).toBeVisible();
  await expect(visitorPage.getByRole('time')).toBeVisible();
  // The public view does not link to /app/*, which requires an account, nor offers the owner's sharing.
  await expect(
    visitorPage.getByRole('link', { name: 'Cómo leer este informe →' })
  ).toHaveCount(0);
  await expect(
    visitorPage.getByRole('button', { name: 'Compartir' })
  ).toHaveCount(0);
  await visitor.close();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("a report's link goes to the device's own share menu", async ({
    page,
  }) => {
    // Headless Chromium has no share menu, so the test keeps what it would receive.
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: async (data: ShareData) => {
          document.documentElement.dataset.shared = JSON.stringify(data);
        },
      });
    });
    await page.goto('/app/analisis/done-fake');
    await page.getByRole('button', { name: 'Compartir' }).click();
    const dialog = page.getByRole('dialog', { name: 'Compartir informe' });
    await dialog.getByRole('button', { name: 'Crear enlace público' }).click();
    const url = await dialog.getByLabel('Enlace público').inputValue();
    await dialog.getByRole('button', { name: 'Compartir' }).click();

    await expect(page.locator('html')).toHaveAttribute(
      'data-shared',
      JSON.stringify({ title: 'Vitamina C y resfriado común', url })
    );
  });
});

test.describe('on the Free plan', () => {
  test.use({ mockPlan: { plan: 'free', used: 0 } });

  test('sharing offers the upgrade instead of a public link', async ({
    page,
  }) => {
    await page.goto('/app/analisis/done-fake');
    await page.getByRole('button', { name: 'Compartir' }).click();
    const dialog = page.getByRole('dialog', { name: 'Compartir informe' });

    await expect(
      dialog.getByText('Los enlaces públicos son del plan Pro.')
    ).toBeVisible();
    await expect(
      dialog.getByRole('button', { name: 'Crear enlace público' })
    ).toHaveCount(0);
  });
});
