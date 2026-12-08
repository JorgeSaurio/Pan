import { MILESTONES } from '../core/album';
import { HUMANS } from '../core/content';
import { DOG_INFO } from '../core/dogs-ai';
import { computeMood, isNight } from '../core/needs';
import {
  DOG_IDS,
  HUMAN_IDS,
  NEED_KEYS,
  type Action,
  type GameState,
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
};

const SOCIAL_LABEL: Record<SocialKind, string> = { greet: 'Saludar', play: 'Jugar', run: 'Correr' };
const MAX_LOG = 4;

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
  private readonly travelLabel = byId('travel-label');
  private readonly log = byId('log');
  private readonly announcer = byId('announcer');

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
      box.appendChild(
        el('div', { className: 'dog-card' }, [
          el('h3', { text: `${info.name} (${info.trait})` }),
          row,
        ]),
      );
    }
  }

  update(state: GameState): void {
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
    this.dogsPanel.hidden = state.scene !== 'park';
    setText(this.travelLabel, state.scene === 'park' ? 'Volver a casa' : 'Ir al parque');
  }

  /** Muestra un mensaje en el registro visible y lo anuncia a lectores de pantalla. */
  message(text: string, variant: 'info' | 'tip' | 'points-up' | 'points-down' = 'info'): void {
    const li = el('li', { className: variant, text });
    this.log.prepend(li);
    while (this.log.children.length > MAX_LOG) this.log.lastElementChild?.remove();
    this.announcer.textContent = variant === 'tip' ? `Consejo: ${text}` : text;
  }

  clearLog(): void {
    this.log.replaceChildren();
  }

  renderAlbum(state: GameState): void {
    const list = byId('album-list');
    list.replaceChildren(
      ...MILESTONES.map((m) => {
        const unlocked = state.milestones.includes(m.id);
        return el('li', { className: unlocked ? 'unlocked' : '' }, [
          el('span', { className: 'state', text: unlocked ? '💕 Logrado:' : '🔒 Bloqueado:' }),
          el('span', { text: m.title }),
        ]);
      }),
    );
  }
}
