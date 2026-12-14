import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/**
 * Auditoría automática de accesibilidad con axe-core.
 * Cubre WCAG 2.0 A/AA, WCAG 2.1 AA y WCAG 2.2 AA (ISO/IEC 40500 + 2.2).
 * Complementa (no reemplaza) la prueba manual con lectores de pantalla.
 */

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function scan(page: Page, label: string): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const summary = results.violations.map((v) => ({
    id: v.id,
    impact: v.impact,
    help: v.help,
    nodes: v.nodes.map((n) => n.target.join(' ')),
  }));
  test.info().attach(`axe-${label}.json`, {
    body: JSON.stringify(summary, null, 2),
    contentType: 'application/json',
  });
  expect(summary, `Violaciones de accesibilidad en «${label}»`).toEqual([]);
}

test.describe('Accesibilidad (axe-core)', () => {
  test('pantalla de inicio', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Pan y su manada' })).toBeVisible();
    await scan(page, 'inicio');
  });

  test('instrucciones', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Instrucciones' }).click();
    await expect(page.getByRole('heading', { name: 'Cómo jugar' })).toBeVisible();
    await scan(page, 'instrucciones');
  });

  test('diálogo de opciones', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Opciones' }).click();
    await expect(page.getByRole('dialog', { name: 'Opciones' })).toBeVisible();
    await scan(page, 'opciones');
  });

  test('partida en curso', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Nueva partida' }).click();
    await expect(page.locator('#screen-game')).toBeVisible();
    await page.waitForTimeout(300);
    await scan(page, 'partida');
  });

  test('pausa', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Nueva partida' }).click();
    await page.keyboard.press('p');
    await expect(page.getByRole('dialog', { name: 'Pausa' })).toBeVisible();
    await scan(page, 'pausa');
  });

  test('álbum de cariño', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Nueva partida' }).click();
    await page.getByRole('button', { name: 'Álbum de cariño' }).click();
    await expect(page.getByRole('dialog', { name: 'Álbum de cariño' })).toBeVisible();
    await scan(page, 'album');
  });

  test('resumen de sesión', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Nueva partida' }).click();
    await page.keyboard.press('p');
    await page.getByRole('button', { name: 'Terminar sesión' }).click();
    await expect(page.getByRole('heading', { name: 'Resumen de la sesión' })).toBeVisible();
    await scan(page, 'resumen');
  });
});
