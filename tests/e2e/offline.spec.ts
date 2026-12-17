import { expect, test } from '@playwright/test';

/**
 * Verifica que la app es realmente utilizable sin red tras la primera visita:
 * el service worker precachea el shell y los assets, y una navegación offline
 * debe seguir sirviendo la pantalla de inicio.
 */
test.describe('PWA offline', () => {
  test('sirve la app sin conexión tras la primera visita', async ({ page, context }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Pan y su manada' })).toBeVisible();

    // Esperar a que el SW se registre y quede controlando la página.
    await page.waitForFunction(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      return Boolean(reg && (reg.active || reg.waiting || reg.installing));
    });
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));

    // Cortar la red por completo y recargar.
    await context.setOffline(true);
    await page.reload();

    // La app debe seguir abriendo desde la caché del SW.
    await expect(page.getByRole('heading', { name: 'Pan y su manada' })).toBeVisible();

    // Y debe ser jugable offline: empezar partida y sumar puntos.
    await page.getByRole('button', { name: 'Nueva partida' }).click();
    await expect(page.locator('#screen-game')).toBeVisible();
    await page.keyboard.press('1');
    await expect
      .poll(async () => Number(await page.locator('#score').textContent()))
      .toBeGreaterThanOrEqual(11);

    await context.setOffline(false);
  });

  test('expone sw.js y el manifest en el build', async ({ request }) => {
    const sw = await request.get('/sw.js');
    expect(sw.ok()).toBeTruthy();
    expect(await sw.text()).toContain("const CACHE = 'pan-v1'");

    const manifest = await request.get('/manifest.webmanifest');
    expect(manifest.ok()).toBeTruthy();
    const json = await manifest.json();
    expect(json.display).toBe('standalone');
  });
});
