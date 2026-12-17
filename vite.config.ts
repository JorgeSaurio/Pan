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
  "worker-src 'self'",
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
 *
 * Además quitamos `crossorigin` del `<script type="module">` del bundle: ese
 * atributo obliga a la petición a modo CORS, y una respuesta cacheada por el
 * service worker (tipo `basic`) no pasa ese chequeo cuando no hay red, lo que
 * rompería el arranque offline de la PWA. Son assets del mismo origen.
 */
function stripAssetCrossoriginPlugin(): Plugin {
  return {
    name: 'strip-asset-crossorigin',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml: {
      order: 'post',
      handler: (html) =>
        html
          .replace(/(<link[^>]*rel="stylesheet"[^>]*?)\scrossorigin(?=[\s>])/gi, '$1')
          .replace(/(<script[^>]*type="module"[^>]*?)\scrossorigin(?=[\s>])/gi, '$1'),
    },
  };
}

/**
 * Genera `sw.js` en el build con la lista exacta de assets hasheados que Vite
 * emite (HTML + JS + CSS + iconos). Estrategia:
 *  - navegaciones: network-first con fallback al shell cacheado (permite
 *    actualizar, pero la app abre sin red).
 *  - resto de recursos del precache: cache-first (son inmutables por hash).
 * Los recursos que no están en el precache se dejan pasar a la red tal cual.
 */
function serviceWorkerPlugin(): Plugin {
  return {
    name: 'generate-service-worker',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const precache = new Set<string>(['./', './index.html', './manifest.webmanifest', './favicon.svg']);
      for (const fileName of Object.keys(bundle)) {
        if (/\.(js|css|html|svg|png|webmanifest|woff2?)$/.test(fileName)) {
          precache.add(`./${fileName.replace(/\\/g, '/')}`);
        }
      }
      const sw = `/* Generado automaticamente por vite.config.ts. No editar a mano. */
const CACHE = 'pan-v1';
const SHELL = './index.html';
const PRECACHE = ${JSON.stringify([...precache], null, 2)};

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  // Navegaciones: network-first; si no hay red, servir el shell precacheado.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(SHELL, copy));
          return response;
        })
        .catch(() => caches.match(SHELL, { ignoreVary: true })),
    );
    return;
  }

  // Resto de recursos del mismo origen: network-first con guardado al vuelo.
  // Guardar la respuesta real (con sus cabeceras) evita problemas de Vary/CORS;
  // y cachear cualquier asset (no solo el precache) cubre también los iconos.
  // El fallback usa ignoreVary: los assets llevan hash en el nombre, así que
  // reutilizarlos aunque cambie el header Origin es correcto y seguro offline.
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request, { ignoreVary: true });
        return cached || Response.error();
      }),
  );
});
`;
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: sw });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [cspPlugin(), stripAssetCrossoriginPlugin(), serviceWorkerPlugin()],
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
