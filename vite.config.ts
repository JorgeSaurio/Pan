/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';

/**
 * Política de seguridad de contenido estricta. Se inyecta solo en el build,
 * porque el servidor de desarrollo de Vite necesita estilos en línea y WebSocket (HMR).
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "media-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

function cspPlugin(): Plugin {
  return {
    name: 'inject-csp',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP },
        injectTo: 'head-prepend',
      },
    ],
  };
}

/**
 * WebKit (Safari) bloquea con CSP estricta (`style-src 'self'`) un
 * `<link rel="stylesheet" crossorigin>` del mismo origen, como si fuera
 * cross-origin. Vite añade `crossorigin` a los assets; para hojas de estilo
 * del mismo origen sobra, así que lo quitamos del HTML generado.
 */
function stripStylesheetCrossoriginPlugin(): Plugin {
  return {
    name: 'strip-stylesheet-crossorigin',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml: {
      order: 'post',
      handler: (html) => html.replace(/(<link[^>]*rel="stylesheet"[^>]*?)\scrossorigin(?=[\s>])/gi, '$1'),
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [cspPlugin(), stripStylesheetCrossoriginPlugin()],
  build: {
    target: 'es2022',
    sourcemap: false,
    assetsInlineLimit: 0,
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
    coverage: {
      provider: 'v8',
      include: ['src/core/**/*.ts', 'src/persistence/**/*.ts', 'src/app/**/*.ts'],
      thresholds: { lines: 85, functions: 85, branches: 85, statements: 85 },
      reporter: ['text', 'html'],
    },
  },
});
