import { expect, test, type Page } from '@playwright/test';

const SAVE_KEY = 'pan-y-su-manada:save';
const score = async (page: Page) => Number(await page.locator('#score').textContent());

async function newGame(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Nueva partida' }).click();
  await expect(page.locator('#screen-game')).toBeVisible();
}

test.describe('Pan y su manada', () => {
  test('sin errores de CSP ni de consola al iniciar partida', async ({ page }, info) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Pan y su manada' })).toBeVisible();
    await page.screenshot({ path: info.outputPath('inicio.png') });
    await page.getByRole('button', { name: 'Nueva partida' }).click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: info.outputPath('casa.png') });
    expect(errors).toEqual([]);
  });

  test('alimentar suma puntos', async ({ page }) => {
    await newGame(page);
    await page.keyboard.press('1');
    await expect.poll(() => score(page)).toBeGreaterThanOrEqual(11);
    await expect(page.locator('#log')).toContainText('Comida a su hora');
  });

  test('pasear lleva al parque y muestra la manada', async ({ page }, info) => {
    await newGame(page);
    await page.getByRole('button', { name: /Pasear/ }).click();
    await expect(page.locator('#dogs-panel')).toBeVisible();
    await page.waitForTimeout(600);
    await page.screenshot({ path: info.outputPath('parque.png') });
    await page.getByRole('button', { name: 'Saludar con Toby' }).click({ force: true });
    await expect(page.locator('#log')).toContainText(/ocupada|saluda/);
  });

  test('dormir la siesta', async ({ page }) => {
    await newGame(page);
    // Gasta energía jugando para que tenga sueño
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('4');
      await page.waitForTimeout(4200);
    }
    await page.keyboard.press('5');
    await expect(page.locator('#pan-mood')).toContainText('durmiendo');
  });

  test('pausa con P y Esc reanuda', async ({ page }) => {
    await newGame(page);
    await page.keyboard.press('p');
    await expect(page.getByRole('dialog', { name: 'Pausa' })).toBeVisible();
    const before = await page.locator('[aria-label="Comida"]').getAttribute('aria-valuenow');
    await page.waitForTimeout(1500);
    expect(await page.locator('[aria-label="Comida"]').getAttribute('aria-valuenow')).toBe(before);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Pausa' })).toBeHidden();
  });

  test('guardado corrupto se descarta sin caídas', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(
      (k) => localStorage.setItem(k, '{"version":1,"checksum":"00","data":"x"}'),
      SAVE_KEY,
    );
    await page.reload();
    await expect(page.getByRole('alert')).toContainText('dañada');
    await expect(page.getByRole('button', { name: 'Continuar partida' })).toBeDisabled();
    expect(await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY)).toBeNull();
    await page.getByRole('button', { name: 'Nueva partida' }).click();
    await expect(page.locator('#screen-game')).toBeVisible();
  });

  test('guardar, terminar sesión y continuar', async ({ page }) => {
    await newGame(page);
    await page.keyboard.press('1');
    await expect.poll(() => score(page)).toBeGreaterThan(0);
    await page.keyboard.press('p');
    await page.getByRole('button', { name: 'Terminar sesión' }).click();
    await expect(page.getByRole('heading', { name: 'Resumen de la sesión' })).toBeVisible();
    await page.getByRole('button', { name: 'Volver al inicio' }).click();
    await page.getByRole('button', { name: 'Continuar partida' }).click();
    await expect.poll(() => score(page)).toBeGreaterThan(0);
  });

  test('nueva partida pide confirmación si hay un guardado', async ({ page }) => {
    await newGame(page);
    await page.keyboard.press('1');
    await expect.poll(() => score(page)).toBeGreaterThan(0);
    await page.keyboard.press('p');
    await page.getByRole('button', { name: 'Terminar sesión' }).click();
    await page.getByRole('button', { name: 'Volver al inicio' }).click();
    await page.getByRole('button', { name: 'Nueva partida' }).click();
    const dialog = page.getByRole('dialog', { name: '¿Empezar una partida nueva?' });
    await expect(dialog).toBeVisible();
    await page.getByRole('button', { name: 'Mejor no, volver' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.locator('#screen-start')).toBeVisible();
    await page.getByRole('button', { name: 'Nueva partida' }).click();
    await page.getByRole('button', { name: 'Sí, empezar de nuevo' }).click();
    await expect(page.locator('#screen-game')).toBeVisible();
    await expect.poll(() => score(page)).toBe(0);
  });

  test('el panel de la manada explica el estado de cada perrito', async ({ page }) => {
    await newGame(page);
    await page.keyboard.press('7');
    await expect(page.locator('#dogs-panel')).toBeVisible();
    await expect(page.locator('#dogs')).toContainText('Confianza 0/4');
    await expect(page.locator('#dogs')).toContainText('Da puntos');
  });
});
