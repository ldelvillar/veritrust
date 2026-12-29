import { expect, test } from './fixtures';

test.use({ storageState: { cookies: [], origins: [] } });

test('every internal link on the landing page leads to a page that exists', async ({
  page,
  request,
}) => {
  await page.goto('/');
  const hrefs = await page
    .locator('a[href^="/"]')
    .evaluateAll(links => [
      ...new Set(links.map(link => link.getAttribute('href')!.split('#')[0])),
    ]);

  expect(hrefs.length).toBeGreaterThan(0);
  for (const href of hrefs) {
    // Without following redirects, since /app/* redirects to Clerk's login and that counts as valid.
    const response = await request.get(href || '/', { maxRedirects: 0 });
    expect(response.status(), href).toBeLessThan(400);
  }
});

test('the header sign-in button opens our sign-in page, which links to sign-up', async ({
  page,
}) => {
  await page.goto('/');
  await page
    .getByRole('navigation', { name: 'Principal' })
    .getByRole('button', { name: 'Iniciar sesión' })
    .click();

  await expect(page).toHaveURL(/\/iniciar-sesion/);
  await expect(
    page.getByRole('heading', { name: /Iniciar sesión/ })
  ).toBeVisible();

  await page.getByRole('link', { name: 'Regístrate' }).click();
  await expect(page).toHaveURL(/\/registro/);
  await expect(
    page.getByRole('heading', { name: /Crea tu cuenta/ })
  ).toBeVisible();
});

test('a protected page sends a signed-out visitor to our sign-in page', async ({
  page,
}) => {
  await page.goto('/app/historial');
  await expect(page).toHaveURL(/\/iniciar-sesion/);
});

test('the demo request form confirms the request', async ({ page }) => {
  await page.goto('/demo');
  await page.getByLabel('Nombre').fill('Ana Pérez');
  await page.getByLabel('Email profesional').fill('ana@example.org');
  await page.getByLabel('Organización').fill('Diario de Salud');
  // The radio is sr-only and its label covers it, so it is checked by clicking the text, like a user.
  await page
    .getByRole('radiogroup', { name: 'Tipo de equipo' })
    .getByText('Salud pública')
    .click();
  await expect(
    page.getByRole('radio', { name: 'Salud pública' })
  ).toBeChecked();
  await page
    .getByRole('checkbox', { name: /Acepto que VeriTrust trate mis datos/ })
    .check();
  await page.getByRole('button', { name: 'Solicitar demo' }).click();

  await expect(
    page.getByRole('heading', { name: '¡Solicitud recibida!' })
  ).toBeVisible();
});

test('every page in the sitemap describes itself to search engines and social networks', async ({
  page,
  request,
}) => {
  const sitemap = await (await request.get('/sitemap.xml')).text();
  const urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]);
  expect(urls.length).toBeGreaterThan(0);

  const titles = new Set<string>();
  const descriptions = new Set<string>();
  const images = new Set<string>();
  for (const url of urls) {
    await page.goto(new URL(url).pathname, { waitUntil: 'domcontentloaded' });
    const title = await page.title();
    const meta = (selector: string) =>
      page.locator(`head meta[${selector}]`).getAttribute('content');

    titles.add(title);
    descriptions.add((await meta('name="description"')) ?? '');

    const canonical = page.locator('head link[rel="canonical"]');
    await expect(canonical, url).toHaveAttribute('href', url);
    expect(await meta('property="og:url"'), url).toBe(url);
    expect(await meta('property="og:title"'), url).toBe(title);
    expect(await meta('name="robots"'), url).not.toContain('noindex');

    images.add(new URL((await meta('property="og:image"'))!).pathname);

    await expect(page.getByRole('heading', { level: 1 }), url).toHaveCount(1);

    // Every node that structured data points to must be defined on the same page.
    const jsonLd = await page
      .locator('script[type="application/ld+json"]')
      .textContent();
    const nodes: { '@id': string }[] = JSON.parse(jsonLd!)['@graph'];
    const defined = nodes.map(node => node['@id']);
    const referenced = [...jsonLd!.matchAll(/\{"@id":"([^"]+)"\}/g)];
    expect(defined, url).toEqual(
      expect.arrayContaining(referenced.map(match => match[1]))
    );
  }
  for (const image of images) {
    expect((await request.get(image)).status(), image).toBe(200);
  }
  expect(titles.size).toBe(urls.length);
  expect(descriptions.size).toBe(urls.length);
});

test('changing the language keeps the visitor on the page and reaches sign-in', async ({
  page,
}) => {
  await page.goto('/contacto?origen=correo#formulario');
  await page
    .getByRole('navigation', { name: 'Principal' })
    .getByRole('combobox', { name: 'Idioma' })
    .selectOption('Deutsch');

  await expect(page).toHaveURL(/\/de\/contacto\?origen=correo#formulario$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  await expect(
    page.getByRole('heading', { name: 'Sprechen wir miteinander' })
  ).toBeVisible();

  await page
    .getByRole('navigation', { name: 'Hauptnavigation' })
    .getByRole('button', { name: 'Anmelden' })
    .click();
  await expect(page).toHaveURL(/\/iniciar-sesion/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
});

test('a page that exists only in Spanish leads to the home page in another language', async ({
  page,
}) => {
  await page.goto('/bulos');
  await page
    .getByRole('navigation', { name: 'Principal' })
    .getByRole('combobox', { name: 'Idioma' })
    .selectOption('English');

  await expect(page).toHaveURL(/\/en$/);
});

for (const path of ['/bulos', '/missing', '/missing.html']) {
  test(`opening ${path} keeps the chosen language`, async ({ page }) => {
    await page.goto('/en');
    await expect
      .poll(async () =>
        (await page.context().cookies()).find(
          c => c.name === 'veritrust-locale'
        )
      )
      .toMatchObject({ value: 'en' });

    await page.goto(path, { waitUntil: 'networkidle' });
    const cookies = await page.context().cookies();
    expect(cookies.find(c => c.name === 'veritrust-locale')?.value).toBe('en');
  });
}

for (const path of ['/sw.js', '/missing.png', '/missing.js/contacto']) {
  test(`${path} answers not found instead of failing`, async ({ request }) => {
    expect((await request.get(path)).status()).toBe(404);
  });
}

test('signing in from a page not found in German is in German', async ({
  page,
}) => {
  await page.goto('/de/missing');
  await page
    .getByRole('navigation', { name: 'Hauptnavigation' })
    .getByRole('button', { name: 'Anmelden' })
    .click();

  await expect(page).toHaveURL(/\/iniciar-sesion/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
});
