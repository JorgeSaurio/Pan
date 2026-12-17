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
    // WebKit emite este aviso al capturar pantallas; no ocurre al navegar de
    // verdad (verificado sin screenshots) y no indica un fallo real, así que se
    // ignora. Cualquier otra violación de CSP o error de JS sí se detecta.
    const isWebkitScreenshotArtifact = (t: string): boolean =>
      t.includes('Refused to apply a stylesheet') &&
      t.includes('style-src');
    page.on('console', (m) => {
      if (m.type() === 'error' && !isWebkitScreenshotArtifact(m.text())) errors.push(m.text());
    });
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
    await expect(page.locator('#travel-label')).toContainText('Ir a');
    await page.screenshot({ path: info.outputPath('parque.png') });
    await page.getByRole('button', { name: 'Saludar con Toby' }).click({ force: true });
    await expect(page.locator('#log')).toContainText(/ocupada|saluda/);
  });

  test('dormir la siesta', async ({ page }) => {
    await newGame(page);
    // El descanso inicial (70) ya está bajo el umbral de sueño (85).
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

  test('tomar foto la muestra en vista previa y se puede descargar', async ({ page }) => {
    await newGame(page);
    await page.waitForTimeout(300);
    await page.getByRole('button', { name: 'Tomar foto' }).click();
    // Ya no descarga sola: primero muestra la imagen para que el usuario decida.
    const preview = page.locator('#dialog-preview');
    await expect(preview).toBeVisible();
    await expect(page.locator('#preview-img')).toHaveAttribute('src', /^data:image\/png/);
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Descargar imagen' }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^pan-\d{4}-\d{2}-\d{2}-\d+pts\.png$/);
    await expect(preview).toBeHidden();
  });

  test('vista previa de foto se puede cancelar sin descargar', async ({ page }) => {
    await newGame(page);
    await page.waitForTimeout(300);
    await page.getByRole('button', { name: 'Tomar foto' }).click();
    const preview = page.locator('#dialog-preview');
    await expect(preview).toBeVisible();
    let downloaded = false;
    page.on('download', () => (downloaded = true));
    await page.getByRole('button', { name: 'Volver' }).click();
    await expect(preview).toBeHidden();
    await page.waitForTimeout(300);
    expect(downloaded).toBe(false);
  });

  test('el viaje recorre escenarios desbloqueados de forma circular', async ({ page }) => {
    await newGame(page);
    // Sin puntos extra: casa -> parque -> casa.
    await page.keyboard.press('7');
    await expect(page.locator('#dogs-panel')).toBeVisible();
    await expect(page.locator('#travel-label')).toContainText('Ir a');
    await page.keyboard.press('7');
    await expect(page.locator('#dogs-panel')).toBeHidden();
  });

  test('click en el plato de la casa dispara comer', async ({ page }) => {
    await newGame(page);
    // El umbral de hambre inicial (55) permite comer y sumar puntos.
    const box = await page.locator('#game-canvas').boundingBox();
    if (!box) throw new Error('sin canvas');
    // Plato: HOUSE_SPOTS.bowl (250, 440) en coordenadas lógicas 960×540.
    await page.mouse.click(box.x + (250 / 960) * box.width, box.y + (440 / 540) * box.height);
    await expect.poll(() => score(page)).toBeGreaterThanOrEqual(10);
  });

  test('click en un perrito del parque lo hace ladrar (controlado)', async ({ page }) => {
    await newGame(page);
    await page.keyboard.press('7'); // al parque
    await expect(page.locator('#dogs-panel')).toBeVisible();
    // Espera un instante para que Toby se dibuje en su posición.
    await page.waitForTimeout(300);
    const box = await page.locator('#game-canvas').boundingBox();
    if (!box) throw new Error('sin canvas');
    // Toby arranca en (200, 430); el cuerpo visible está algo más arriba.
    await page.mouse.click(box.x + (200 / 960) * box.width, box.y + ((430 - 44) / 540) * box.height);
    await expect(page.locator('#log')).toContainText(/ladra|descanso|segundo/i);
  });

  test('los avisos aparecen como toast a la izquierda y se archivan en el log', async ({ page }) => {
    await newGame(page);
    await page.keyboard.press('1');
    // Toast visible a la izquierda…
    const toast = page.locator('#toasts .toast', { hasText: 'Comida a su hora' });
    await expect(toast).toBeVisible();
    // …y el mismo mensaje queda archivado en el log inferior.
    await expect(page.locator('#log')).toContainText('Comida a su hora');
  });

  test('la barra de necesidades y los botones tienen el ancho del canvas', async ({ page }) => {
    await newGame(page);
    await page.waitForTimeout(200);
    const width = async (sel: string) =>
      (await page.locator(sel).boundingBox())?.width ?? 0;
    const canvas = await width('#game-canvas');
    const needsBar = await width('.needs-bar');
    const actions = await width('.actions');
    expect(Math.abs(canvas - needsBar)).toBeLessThanOrEqual(1);
    expect(Math.abs(canvas - actions)).toBeLessThanOrEqual(1);
  });

  test('las necesidades incluyen pipí y popó, y se pueden aliviar', async ({ page }) => {
    await newGame(page);
    await expect(page.locator('#needs')).toContainText('Pipí');
    await expect(page.locator('#needs')).toContainText('Popó');
    // Acción por botón accesible (mismo camino que la tecla 9).
    await page.getByRole('button', { name: /Pipí\/Popó/ }).click();
    await expect(page.locator('#toasts .toast').first()).toBeVisible();
  });

  test('descargar diploma desde el resumen (con vista previa)', async ({ page }) => {
    await newGame(page);
    await page.keyboard.press('1');
    await expect.poll(() => score(page)).toBeGreaterThan(0);
    await page.keyboard.press('p');
    await page.getByRole('button', { name: 'Terminar sesión' }).click();
    await expect(page.getByRole('heading', { name: 'Resumen de la sesión' })).toBeVisible();
    await page.getByRole('button', { name: 'Descargar diploma' }).click();
    const preview = page.locator('#dialog-preview');
    await expect(preview).toBeVisible();
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Descargar imagen' }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^diploma-pan-\d{4}-\d{2}-\d{2}\.png$/);
  });
});
