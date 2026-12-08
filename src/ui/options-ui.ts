import type { Options } from '../persistence/options';
import { byId } from './dom';

/** Aplica las opciones visuales al documento (contraste, texto, movimiento). */
export function applyDocumentOptions(o: Options): void {
  const root = document.documentElement;
  root.classList.toggle('high-contrast', o.highContrast);
  root.classList.toggle('reduced-motion', o.reducedMotion);
  root.dataset['textSize'] = o.textSize;
}

/** Conecta el diálogo de opciones. Cada cambio se aplica al instante y es reversible. */
export function bindOptions(initial: Options, onChange: (o: Options) => void): void {
  let current = { ...initial };
  const music = byId<HTMLInputElement>('opt-music');
  const sfx = byId<HTMLInputElement>('opt-sfx');
  const muted = byId<HTMLInputElement>('opt-muted');
  const speed = byId<HTMLSelectElement>('opt-speed');
  const motion = byId<HTMLInputElement>('opt-motion');
  const contrast = byId<HTMLInputElement>('opt-contrast');
  const text = byId<HTMLSelectElement>('opt-text');

  music.value = String(current.musicVolume);
  sfx.value = String(current.sfxVolume);
  muted.checked = current.muted;
  speed.value = current.speed;
  motion.checked = current.reducedMotion;
  contrast.checked = current.highContrast;
  text.value = current.textSize;

  const read = (): void => {
    current = {
      musicVolume: Number(music.value),
      sfxVolume: Number(sfx.value),
      muted: muted.checked,
      speed: speed.value === 'slow' ? 'slow' : 'normal',
      reducedMotion: motion.checked,
      highContrast: contrast.checked,
      textSize: text.value === 'large' || text.value === 'xlarge' ? text.value : 'normal',
    };
    onChange(current);
  };
  for (const input of [music, sfx, muted, speed, motion, contrast, text]) {
    input.addEventListener('input', read);
    input.addEventListener('change', read);
  }
}

export function setMutedCheckbox(value: boolean): void {
  byId<HTMLInputElement>('opt-muted').checked = value;
}
