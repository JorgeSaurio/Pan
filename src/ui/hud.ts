import { CATEGORY_LABEL, milestonesByCategory } from '../core/album';
import { HUMANS } from '../core/content';
import { SCENES } from '../config/balance';
import { DOG_ENTITIES } from '../config/entities';
import { DOG_INFO, dogsInScene } from '../core/dogs-ai';
import { computeMood, isNight } from '../core/needs';
import { nextScene } from '../core/scene-access';
import {
  DOG_IDS,
  HUMAN_IDS,
  NEED_KEYS,
  type Action,
  type GameState,
  type DogId,
  type HumanId,
  type NeedKey,
  type SocialKind,
} from '../core/types';
import { byId, el, setText } from './dom';

const NEED_UI: Record<NeedKey, { icon: string; label: string }> = {
  hunger: { icon: '🍖', label: 'Comida' },
  thirst: { icon: '💧', label: 'Agua' },
  walk: { icon: '🦮', label: 'Paseo' },
  exercise: { icon: '🏃', label: 'Ejercicio' },
  rest: { icon: '😴', label: 'Descanso' },
  happiness: { icon: '❤️', label: 'Felicidad' },
  bladder: { icon: '🚽', label: 'Pipí' },
  bowels: { icon: '💩', label: 'Popó' },
};

const SOCIAL_LABEL: Record<SocialKind, string> = { greet: 'Saludar', play: 'Jugar', run: 'Correr' };
const MAX_LOG = 12;
/** Tiempo que un aviso se ve como toast antes de archivarse en el log inferior. */
const TOAST_MS = 2600;
const TOAST_EXIT_MS = 320;

interface NeedRow {
  fill: HTMLElement;
  bar: HTMLElement;
  value: HTMLElement;
  last: number;
}

/** HUD accesible en HTML: barras con número, ícono y texto (nunca solo color). */
export class Hud {
  private readonly rows = new Map<NeedKey, NeedRow>();
  private readonly humanButtons = new Map<HumanId, { btn: HTMLButtonElement; bond: HTMLElement }>();
  private readonly score = byId('score');
  private readonly mood = byId('pan-mood');
  private readonly time = byId('time-of-day');
  private readonly dogsPanel = byId('dogs-panel');
  private readonly dogsTitle = byId('dogs-title');
  private readonly travelLabel = byId('travel-label');
  private readonly log = byId('log');
  private readonly toasts = byId('toasts');
  private readonly announcer = byId('announcer');
  private readonly dogStatus = new Map<DogId, HTMLElement>();
  private readonly dogCards = new Map<DogId, HTMLElement>();
  /** Mensajes pendientes de anunciar juntos (un evento no tapa al anterior). */
  private pending: string[] = [];
  /** Última vez (ms) que se refrescó el HUD; evita escrituras de DOM en cada frame. */
  private lastRefresh = -Infinity;
  /** Intervalo mínimo entre refrescos del HUD (≈10 Hz basta para barras y textos). */
  private static readonly REFRESH_MS = 100;

  constructor(private readonly onAction: (a: Action) => void) {
    this.buildNeeds();
    this.buildHumans();
    this.buildDogs();
    for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-action]')) {
      btn.addEventListener('click', () => {
        const type = btn.dataset['action'];
        if (type === 'social') onAction({ type: 'social', dog: 'nearest', kind: 'greet' });
        else if (
          type === 'feed' ||
          type === 'water' ||
          type === 'walk' ||
          type === 'play' ||
          type === 'sleep' ||
          type === 'snack' ||
          type === 'relieve' ||
          type === 'travel'
        ) {
          onAction({ type });
        }
      });
    }
  }

  private buildNeeds(): void {
    const list = byId('needs');
    for (const key of NEED_KEYS) {
      const ui = NEED_UI[key];
      const fill = el('div', { className: 'bar-fill' });
      const bar = el(
        'div',
        {
          className: 'bar',
          attrs: {
            role: 'progressbar',
            'aria-valuemin': '0',
            'aria-valuemax': '100',
            'aria-label': ui.label,
          },
        },
        [fill],
      );
      const value = el('span', { className: 'need-value', text: '0' });
      list.appendChild(
        el('li', { className: 'need' }, [
          el('span', { className: 'need-icon', text: ui.icon, attrs: { 'aria-hidden': 'true' } }),
          el('span', { className: 'need-label', text: ui.label }),
          bar,
          value,
        ]),
      );
      this.rows.set(key, { fill, bar, value, last: -1 });
    }
  }

  private buildHumans(): void {
    const box = byId('humans');
    for (const id of HUMAN_IDS) {
      const h = HUMANS[id];
      const bond = el('small', { text: 'Vínculo 0' });
      const btn = el(
        'button',
        { className: 'btn', attrs: { type: 'button', 'aria-pressed': 'false', title: h.bonus } },
        [el('span', { text: `${h.name} · ${h.role}` }), bond],
      );
      btn.addEventListener('click', () => this.onAction({ type: 'switchHuman', human: id }));
      box.appendChild(btn);
      this.humanButtons.set(id, { btn, bond });
    }
  }

  private buildDogs(): void {
    const box = byId('dogs');
    for (const id of DOG_IDS) {
      const info = DOG_INFO[id];
      const row = el('div', { className: 'row' });
      for (const kind of ['greet', 'play', 'run'] as const) {
        const b = el('button', {
          className: 'btn small',
          text: SOCIAL_LABEL[kind],
          attrs: { type: 'button', 'aria-label': `${SOCIAL_LABEL[kind]} con ${info.name}` },
        });
        b.addEventListener('click', () => this.onAction({ type: 'social', dog: id, kind }));
        row.appendChild(b);
      }
      const status = el('p', { className: 'dog-status', text: '' });
      this.dogStatus.set(id, status);
      const card = el('div', { className: 'dog-card' }, [
        el('h3', { text: `${info.name} (${info.trait})` }),
        status,
        row,
      ]);
      this.dogCards.set(id, card);
      box.appendChild(card);
    }
  }

  update(state: GameState): void {
    // El HUD se llama cada frame; limitar las escrituras de DOM a ~10 Hz.
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastRefresh < Hud.REFRESH_MS) return;
    this.lastRefresh = now;
    for (const key of NEED_KEYS) {
      const row = this.rows.get(key);
      if (!row) continue;
      const v = Math.round(state.needs[key]);
      if (v === row.last) continue;
      row.last = v;
      row.fill.style.width = `${v}%`;
      row.fill.classList.toggle('low', v < 25);
      row.fill.classList.toggle('mid', v >= 25 && v < 50);
      const word = v < 25 ? 'bajo' : v < 50 ? 'medio' : 'bien';
      setText(row.value, `${v} ${v < 25 ? '⚠' : ''}`.trim());
      row.bar.setAttribute('aria-valuenow', String(v));
      row.bar.setAttribute('aria-valuetext', `${v} de 100, ${word}`);
    }
    setText(this.score, String(state.score));
    const night = isNight(state.dayPhase);
    setText(this.mood, `Pan está: ${computeMood(state.needs, state.pan.activity, night)}`);
    setText(this.time, night ? '🌙 Noche' : '☀️ Día');
    for (const [id, { btn, bond }] of this.humanButtons) {
      btn.setAttribute('aria-pressed', String(state.activeHuman === id));
      setText(bond, `Vínculo ${Math.round(state.bonds[id])}`);
    }
    this.dogsPanel.hidden = state.scene === 'house';
    if (!this.dogsPanel.hidden) {
      setText(this.dogsTitle, `La manada · ${SCENES[state.scene].label}`);
      this.updateDogs(state);
    }
    const target = nextScene(state.scene, state.score);
    setText(
      this.travelLabel,
      target === state.scene ? 'Sin otros escenarios' : `Ir a ${SCENES[target].label}`,
    );
  }

  /** Estado legible de cada perrito: por qué podría negarse y si da puntos ahora. */
  private updateDogs(state: GameState): void {
    const present = new Set(dogsInScene(state.dogs, state.scene).map((d) => d.id));
    for (const dog of state.dogs) {
      const node = this.dogStatus.get(dog.id);
      const card = this.dogCards.get(dog.id);
      if (card) card.hidden = !present.has(dog.id);
      if (!node || !present.has(dog.id)) continue;
      const parts = [`Energía ${Math.round(dog.energy)}`];
      const dogma = DOG_ENTITIES[dog.id].rules;
      if (dogma.trustMax !== undefined && dogma.trustForRun !== undefined) {
        const goal = dogma.trustForRun;
        parts.push(
          dog.trust >= goal ? 'Confianza máxima' : `Confianza ${Math.floor(dog.trust)}/${goal}`,
        );
      }
      parts.push(dog.cooldown > 0 ? `Descansa ${Math.ceil(dog.cooldown)} s` : 'Disponible');
      parts.push(dog.socialReady > 0 ? `Puntos en ${Math.ceil(dog.socialReady)} s` : 'Da puntos');
      setText(node, parts.join(' · '));
    }
  }

  /**
   * Muestra un aviso: aparece como **toast** a la izquierda (sin moverse del juego)
   * y, al desvanecerse, se archiva en el log inferior. El historial queda además
   * listo para anunciar por el lector de pantalla (`flush`).
   */
  message(text: string, variant: 'info' | 'tip' | 'points-up' | 'points-down' = 'info'): void {
    const li = el('li', { className: variant, text });
    this.log.prepend(li);
    while (this.log.children.length > MAX_LOG) this.log.lastElementChild?.remove();
    this.pending.push(variant === 'tip' ? `Consejo: ${text}` : text);
    this.showToast(text, variant);
  }

  /** Crea el toast animado; se autodescarta y queda archivado (visible) en el log. */
  private showToast(text: string, variant: 'info' | 'tip' | 'points-up' | 'points-down'): void {
    const toast = el('div', { className: `toast ${variant} enter`, text });
    this.toasts.appendChild(toast);
    // Siguiente frame: quitar `enter` para animar la entrada desde la izquierda.
    requestAnimationFrame(() => toast.classList.remove('enter'));
    const remove = (): void => {
      toast.classList.add('leave');
      window.setTimeout(() => toast.remove(), TOAST_EXIT_MS);
    };
    window.setTimeout(remove, TOAST_MS);
  }

  /** Anuncia juntos todos los mensajes acumulados desde el último anuncio. */
  flush(): void {
    if (this.pending.length === 0) return;
    this.announcer.textContent = this.pending.join(' ');
    this.pending = [];
  }

  /** Aviso persistente si el navegador no permite guardar. */
  saveWarning(): void {
    this.message(
      'No se pudo guardar la partida en este navegador. Tu progreso durará solo esta sesión.',
      'tip',
    );
  }

  clearLog(): void {
    this.log.replaceChildren();
    this.toasts.replaceChildren();
    this.lastRefresh = -Infinity;
  }

  renderAlbum(state: GameState): void {
    const groups = milestonesByCategory().map(({ category, items }) => {
      const unlockedCount = items.filter((m) => state.milestones.includes(m.id)).length;
      const heading = el('h3', {
        className: 'album-category',
        text: `${CATEGORY_LABEL[category]} · ${unlockedCount}/${items.length}`,
      });
      const list = el(
        'ul',
        { className: 'album' },
        items.map((m) => {
          const unlocked = state.milestones.includes(m.id);
          const shown = Math.min(m.target, Math.round(m.progress(state)));
          return el('li', { className: unlocked ? 'unlocked' : '' }, [
            el('span', { className: 'state', text: unlocked ? '💕 Logrado:' : '🔒 Bloqueado:' }),
            el('span', { text: m.title }),
            unlocked ? el('span') : el('span', { className: 'album-progress', text: `${shown}/${m.target}` }),
          ]);
        }),
      );
      return el('div', { className: 'album-group' }, [heading, list]);
    });
    byId('album-list').replaceChildren(...groups);
  }
}
