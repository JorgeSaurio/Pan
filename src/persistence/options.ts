import { z } from 'zod';
import type { KeyValueStore } from './save';

// Modo `jitless`: zod no usa `new Function`/eval. Sin esto, la CSP estricta del
// build (`script-src 'self'`, sin `unsafe-eval`) lo bloquearía en Firefox y Safari.
z.config({ jitless: true });

export const OPTIONS_KEY = 'pan-y-su-manada:options';

export const optionsSchema = z.object({
  musicVolume: z.number().min(0).max(1),
  sfxVolume: z.number().min(0).max(1),
  muted: z.boolean(),
  speed: z.enum(['slow', 'normal']),
  reducedMotion: z.boolean(),
  highContrast: z.boolean(),
  textSize: z.enum(['normal', 'large', 'xlarge']),
});

export type Options = z.infer<typeof optionsSchema>;

export function defaultOptions(prefersReducedMotion: boolean): Options {
  return {
    musicVolume: 0.3,
    sfxVolume: 0.6,
    muted: false,
    speed: 'normal',
    reducedMotion: prefersReducedMotion,
    highContrast: false,
    textSize: 'normal',
  };
}

export function loadOptions(store: KeyValueStore, fallback: Options): Options {
  try {
    const raw = store.getItem(OPTIONS_KEY);
    if (!raw) return fallback;
    const parsed = optionsSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : fallback;
  } catch {
    return fallback;
  }
}

export function saveOptions(store: KeyValueStore, options: Options): void {
  try {
    store.setItem(OPTIONS_KEY, JSON.stringify(options));
  } catch {
    /* sin almacenamiento disponible: las opciones duran solo esta sesión */
  }
}
