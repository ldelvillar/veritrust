import AxeBuilder from '@axe-core/playwright';
import type { Locator, Page } from '@playwright/test';

import { expect, test } from './fixtures';

// WCAG 2.2 A and AA, one readable line per element that breaks a rule.
async function violations(page: Page): Promise<string[]> {
  // Colours halfway through a fade or a transition would be measured as they are at that instant.
  await page.evaluate(() =>
    Promise.allSettled(
      document
        .getAnimations()
        .filter(
          animation =>
            animation.playState === 'running' &&
            animation.effect?.getComputedTiming().endTime !== Infinity
        )
        .map(animation => animation.finished)
    )
  );
  const { violations: found } = await new AxeBuilder({ page })
    // Clerk's own "Secured by" line and avatar button, whose markup is not ours.
    .exclude(':has(> a[aria-label="Clerk logo"])')
    .exclude('.cl-userButtonTrigger')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return found.flatMap(({ id, nodes }) =>
    nodes.map(
      node => `${id}: ${node.target.join(' ')} · ${node.failureSummary}`
    )
  );
}

// Opens a page of the app and waits for its data, since a page still loading would hide its problems.
async function openApp(page: Page, path: string): Promise<void> {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1 })).toBeAttached();
  await expect(
    page.getByRole('button', { name: 'Abrir menú de usuario' })
  ).toBeVisible();
  await expect(page.locator('.skeleton, main .animate-pulse')).toHaveCount(0);
}

// The e2e user keeps the system theme, so the page switches without a reload.
async function expectNoViolationsInEitherTheme(page: Page): Promise<void> {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await expect
      .poll(() =>
        page.evaluate(
          () => getComputedStyle(document.documentElement).colorScheme
        )
      )
      .toBe(colorScheme === 'dark' ? 'dark' : 'normal');
    expect(await violations(page), colorScheme).toEqual([]);
  }
}

// Every dialog and the button that opens it, through a menu item where there is one.
const DIALOGS: {
  path: string;
  name: string;
  trigger: RegExp;
  menuItem?: string;
}[] = [
  {
    path: '/app/analisis/done-fake',
    name: 'Compartir informe',
    trigger: /^Compartir$/,
  },
  {
    path: '/app/analisis/done-fake',
    name: '¿Eliminar este análisis?',
    trigger: /^Más acciones$/,
    menuItem: 'Eliminar',
  },
  {
    path: '/app/cuenta',
    name: '¿Eliminar toda tu actividad?',
    trigger: /Eliminar toda mi actividad/,
  },
];

// Opens the dialog with the keyboard and returns the button that must get focus back.
async function openDialog(
  page: Page,
  { path, name, trigger, menuItem }: (typeof DIALOGS)[number]
): Promise<Locator> {
  await openApp(page, path);
  const button = page.getByRole('button', { name: trigger });
  await button.press('Enter');
  if (menuItem)
    await page
      .getByRole('button', { name: menuItem, exact: true })
      .press('Enter');
  await expect(page.getByRole('dialog', { name })).toBeVisible();
  return button;
}

test.describe('public pages', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  for (const path of [
    '/',
    '/contacto',
    '/demo',
    '/ejemplo',
    '/bulos',
    '/bulos/vacunas-autismo',
    '/aviso-legal',
    '/iniciar-sesion',
    '/registro',
    '/missing',
  ]) {
    test(`${path} has no accessibility violations`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      expect(await violations(page)).toEqual([]);
    });
  }
});

test.describe('app', () => {
  for (const path of [
    '/app/dashboard',
    '/app/analisis',
    '/app/historial',
    '/app/cuenta',
    '/app/ayuda',
    '/app/analisis/done-fake',
    '/app/analisis/done-real',
    '/app/analisis/done-uncertain',
    '/app/analisis/failed-connection',
    '/app/analisis/pending-investigator',
  ]) {
    test(`${path} has no accessibility violations in either theme`, async ({
      page,
    }) => {
      await openApp(page, path);
      await expectNoViolationsInEitherTheme(page);
    });
  }

  test('the dialogs have no accessibility violations in either theme', async ({
    page,
  }) => {
    for (const dialog of DIALOGS) {
      await openDialog(page, dialog);
      await expectNoViolationsInEitherTheme(page);
    }
  });
});

for (const entry of DIALOGS) {
  test(`«${entry.name}» keeps keyboard focus inside and gives it back`, async ({
    page,
  }) => {
    const button = await openDialog(page, entry);
    const dialog = page.getByRole('dialog', { name: entry.name });
    await expect(dialog.locator(':focus')).toHaveCount(1);

    // Tab may leave for the browser's own controls, which reads as the body, but never for the page behind.
    for (const key of ['Tab', 'Shift+Tab'])
      for (let press = 0; press < 8; press++) {
        await page.keyboard.press(key);
        expect(
          await dialog.evaluate(
            element =>
              document.activeElement === document.body ||
              element.contains(document.activeElement)
          )
        ).toBe(true);
      }

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(button).toBeFocused();
  });
}
