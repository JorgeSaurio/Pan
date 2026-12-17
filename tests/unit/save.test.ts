import { describe, expect, it } from 'vitest';
import { createInitialState } from '../../src/core/state';
import {
  defaultOptions,
  loadOptions,
  OPTIONS_KEY,
  saveOptions,
} from '../../src/persistence/options';
import {
  deserialize,
  loadGame,
  SAVE_KEY,
  saveGame,
  migrate,
  serialize,
  sha256Hex,
  type KeyValueStore,
} from '../../src/persistence/save';

class MemoryStore implements KeyValueStore {
  map = new Map<string, string>();
  getItem(k: string) {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, v);
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
}

const brokenStore: KeyValueStore = {
  getItem: () => {
    throw new Error('sin acceso');
  },
  setItem: () => {
    throw new Error('cuota llena');
  },
  removeItem: () => {
    throw new Error('sin acceso');
  },
};

describe('persistence', () => {
  it('sha256 síncrono coincide con vectores de prueba conocidos', () => {
    expect(sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
    expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    // Mensaje de varios bloques (FIPS 180-2, ejemplo 2).
    expect(sha256Hex('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')).toBe(
      '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
    );
  });

  it('sha256 síncrono coincide con Web Crypto en textos con tildes y emojis', async () => {
    const text = JSON.stringify({ texto: 'Pan está feliz 🐶 ñandú', n: 'x'.repeat(200) });
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    const expected = Array.from(new Uint8Array(digest), (b) =>
      b.toString(16).padStart(2, '0'),
    ).join('');
    expect(sha256Hex(text)).toBe(expected);
  });

  it('un guardado antiguo con una siesta en curso se carga con Pan libre (sin doble conteo)', async () => {
    const old = JSON.parse(JSON.stringify(createInitialState()));
    old.pan.activity = 'sleeping';
    old.pan.activityLeft = 5;
    old.pan.activityTotal = 20;
    delete old.pan.by;
    delete old.pan.reward;
    const data = JSON.stringify(old);
    const r = await deserialize(JSON.stringify({ version: 1, checksum: sha256Hex(data), data }));
    expect(r.status).toBe('ok');
    if (r.status === 'ok') {
      expect(r.state.pan.activity).toBe('idle');
      expect(r.state.pan.activityTotal).toBe(0);
    }
    expect(migrate(null)).toBeNull();
    expect(migrate({ score: 1 })).toEqual({ score: 1 });
  });

  it('carga guardados anteriores sin los campos nuevos', async () => {
    const old = JSON.parse(JSON.stringify(createInitialState()));
    delete old.pan.by;
    delete old.pan.reward;
    for (const d of old.dogs) delete d.socialReady;
    const data = JSON.stringify(old);
    const r = await deserialize(JSON.stringify({ version: 1, checksum: sha256Hex(data), data }));
    expect(r.status).toBe('ok');
    if (r.status === 'ok') {
      expect(r.state.pan.by).toBe('sofia');
      expect(r.state.dogs.every((d) => d.socialReady === 0)).toBe(true);
    }
  });

  it('migra un guardado antiguo de 3 perros a los 7 actuales', async () => {
    const old = JSON.parse(JSON.stringify(createInitialState()));
    // Simula un guardado previo: solo los 3 perros del parque.
    old.dogs = old.dogs.filter((d: { id: string }) => ['toby', 'luna', 'coco'].includes(d.id));
    old.stats.dogsMet = { toby: true, luna: false, coco: false };
    const data = JSON.stringify(old);
    const r = await deserialize(JSON.stringify({ version: 1, checksum: sha256Hex(data), data }));
    expect(r.status).toBe('ok');
    if (r.status === 'ok') {
      expect(r.state.dogs).toHaveLength(7);
      expect(r.state.dogs.every((d) => d.socialReady === 0)).toBe(true);
      expect(r.state.stats.dogsMet.toby).toBe(true);
      expect(r.state.stats.dogsMet.coral).toBe(false);
    }
  });

  it('migra un guardado antiguo sin necesidades fisiológicas', async () => {
    const old = JSON.parse(JSON.stringify(createInitialState()));
    delete old.needs.bladder;
    delete old.needs.bowels;
    delete old.zeroTimers.bladder;
    delete old.zeroTimers.bowels;
    const data = JSON.stringify(old);
    const r = await deserialize(JSON.stringify({ version: 1, checksum: sha256Hex(data), data }));
    expect(r.status).toBe('ok');
    if (r.status === 'ok') {
      expect(r.state.needs.bladder).toBe(80);
      expect(r.state.needs.bowels).toBe(80);
      expect(r.state.zeroTimers.bladder).toBe(0);
    }
  });

  it('guarda y carga un estado válido', async () => {
    const store = new MemoryStore();
    const state = { ...createInitialState(), score: 42 };
    expect(await saveGame(store, state)).toBe(true);
    const r = await loadGame(store);
    expect(r.status).toBe('ok');
    if (r.status === 'ok') expect(r.state).toEqual(state);
  });

  it('reporta vacío', async () => {
    expect((await loadGame(new MemoryStore())).status).toBe('empty');
    expect((await deserialize('')).status).toBe('empty');
  });

  it('descarta datos corruptos y los borra', async () => {
    const store = new MemoryStore();
    store.setItem(SAVE_KEY, '{no es json');
    expect((await loadGame(store)).status).toBe('corrupt');
    expect(store.getItem(SAVE_KEY)).toBeNull();
  });

  it('detecta checksum alterado', async () => {
    const raw = JSON.parse(await serialize(createInitialState()));
    raw.data = raw.data.replace('"score":0', '"score":9999');
    const r = await deserialize(JSON.stringify(raw));
    expect(r).toEqual({ status: 'corrupt', reason: 'checksum no coincide' });
  });

  it('rechaza versión, tamaño y datos fuera de rango', async () => {
    expect(
      (await deserialize(JSON.stringify({ version: 99, checksum: 'x', data: '' }))).status,
    ).toBe('corrupt');
    expect((await deserialize('x'.repeat(200_000))).status).toBe('corrupt');
    const bad = JSON.stringify({ ...createInitialState(), score: -5 });
    const env = JSON.stringify({ version: 1, checksum: await sha256Hex(bad), data: bad });
    expect(await deserialize(env)).toEqual({ status: 'corrupt', reason: 'datos fuera de rango' });
    const notJson = 'hola';
    const env2 = JSON.stringify({ version: 1, checksum: await sha256Hex(notJson), data: notJson });
    expect(await deserialize(env2)).toEqual({
      status: 'corrupt',
      reason: 'datos internos inválidos',
    });
  });

  it('tolera almacenamiento inaccesible', async () => {
    expect(await saveGame(brokenStore, createInitialState())).toBe(false);
    expect((await loadGame(brokenStore)).status).toBe('empty');
    const corruptButLocked: KeyValueStore = { ...brokenStore, getItem: () => 'basura' };
    expect((await loadGame(corruptButLocked)).status).toBe('corrupt');
  });

  it('opciones: carga, valida y usa valores por defecto', () => {
    const store = new MemoryStore();
    const def = defaultOptions(true);
    expect(def.reducedMotion).toBe(true);
    expect(loadOptions(store, def)).toBe(def);
    saveOptions(store, { ...def, muted: true });
    expect(loadOptions(store, def).muted).toBe(true);
    store.setItem(OPTIONS_KEY, '{"musicVolume": 9}');
    expect(loadOptions(store, def)).toBe(def);
    store.setItem(OPTIONS_KEY, '{malo');
    expect(loadOptions(store, def)).toBe(def);
    expect(() => saveOptions(brokenStore, def)).not.toThrow();
  });
});
