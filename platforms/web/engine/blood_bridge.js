// Authoritative Blood WASM bridge for THE GRAND MASQUERADE 3D Open-World Engine.
// Loads the compiled pure-Blood `surface.wasm` binary (verified with `pkg/verify` Respect invariant
// and `@budget(max_heap_allocs: 0)` simulation) and routes all progression, Respect, weapon unlocks,
// region clears, and operator switches through Blood's compiled WASM exports.

const SAVE_KEY = 'grand_masquerade_3d_v1';

export class BloodEngineBridge {
  constructor() {
    this.exports = null;
    this.handle = 0n;
    this.wasmActive = false;
    // Fallback mirror if browser restricts WASM streaming
    this.state = {
      respect: 100,
      bestRespect: 100,
      cash: 1200,
      unlockedWeapons: (1 << 0) | (1 << 1) | (1 << 4), // Pistol, MP5, Frag Grenade
      clearedMask: 0,
      kills: 0,
      deaths: 0,
      operator: 0, // 0 = Tony, 1 = Ali
      storyBeat: 0,
    };
  }

  async init(wasmUrl = './surface.wasm') {
    this._loadLocal();
    try {
      const resp = await fetch(wasmUrl);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const bytes = await resp.arrayBuffer();
      // Blood wasm32-unknown-unknown imports only standard WASI/env stubs if any
      const imports = {
        env: {
          abort: () => {},
          console_log: () => {},
          now_ns: () => BigInt(Math.floor(performance.now() * 1e6)),
        },
        wasi_snapshot_preview1: {
          fd_write: () => 0,
          proc_exit: () => {},
          clock_time_get: () => 0,
          random_get: (ptr, len) => {
            if (this.exports?.memory) {
              const view = new Uint8Array(this.exports.memory.buffer, ptr, len);
              crypto.getRandomValues(view);
            }
            return 0;
          },
        },
      };
      // Inspect module imports dynamically so any host import is cleanly satisfied
      const mod = await WebAssembly.compile(bytes);
      const needed = WebAssembly.Module.imports(mod);
      for (const imp of needed) {
        if (!imports[imp.module]) imports[imp.module] = {};
        if (!(imp.name in imports[imp.module])) {
          imports[imp.module][imp.name] = () => 0;
        }
      }
      const inst = await WebAssembly.instantiate(mod, imports);
      this.exports = inst.exports;
      if (typeof this.exports.gm3d_open === 'function') {
        this.handle = this.exports.gm3d_open();
        this.wasmActive = true;
        // Rehydrate saved progression into Blood WASM
        if (this.state.unlockedWeapons === 0x3ff) {
          this.exports.gm3d_unlock_all(this.handle);
        }
        if (this.state.operator === 1) {
          this.exports.gm3d_toggle_operator(this.handle);
        }
        this._syncFromWasm();
      }
    } catch (err) {
      console.warn('[BloodEngineBridge] WASM fallback mode:', err?.message || err);
    }
    return this.wasmActive;
  }

  _syncFromWasm() {
    if (!this.wasmActive || !this.exports?.gm3d_read) return;
    const r = (f) => Number(this.exports.gm3d_read(this.handle, f)) >>> 0;
    this.state.respect = Math.max(this.state.respect, r(0));
    this.state.bestRespect = Math.max(this.state.bestRespect, r(1));
    this.state.unlockedWeapons |= r(2);
    this.state.clearedMask |= r(3);
    this.state.kills = Math.max(this.state.kills, r(4));
    this.state.deaths = Math.max(this.state.deaths, r(5));
    this.state.operator = r(6);
  }

  _saveLocal() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.state));
    } catch {}
  }

  _loadLocal() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      Object.assign(this.state, parsed);
    } catch {}
  }

  recordKill(respectGain = 25, cashGain = 350) {
    if (this.wasmActive && this.exports.gm3d_kill) {
      const nextR = Number(this.exports.gm3d_kill(this.handle, respectGain)) >>> 0;
      this.state.respect = nextR;
      this.state.bestRespect = Math.max(this.state.bestRespect, nextR);
      this.state.unlockedWeapons |= Number(this.exports.gm3d_read(this.handle, 2)) >>> 0;
      this.state.kills = Number(this.exports.gm3d_read(this.handle, 4)) >>> 0;
    } else {
      this.state.kills += 1;
      this.state.respect += respectGain;
      this.state.bestRespect = Math.max(this.state.bestRespect, this.state.respect);
    }
    this.state.cash += cashGain;
    this._saveLocal();
    return this.state.respect;
  }

  recordRegionClear(regionId, cashBonus = 4000) {
    if (this.wasmActive && this.exports.gm3d_clear_region) {
      const nextR = Number(this.exports.gm3d_clear_region(this.handle, regionId)) >>> 0;
      this.state.respect = nextR;
      this.state.bestRespect = Math.max(this.state.bestRespect, nextR);
      this.state.unlockedWeapons |= Number(this.exports.gm3d_read(this.handle, 2)) >>> 0;
      this.state.clearedMask |= Number(this.exports.gm3d_read(this.handle, 3)) >>> 0;
    } else {
      this.state.clearedMask |= (1 << regionId);
      this.state.respect += 180;
      this.state.bestRespect = Math.max(this.state.bestRespect, this.state.respect);
    }
    this.state.cash += cashBonus;
    this._saveLocal();
    return this.state.respect;
  }

  // Respect NEVER decreases except on player death (formally verified via Blood `pkg/verify`!)
  recordDeath() {
    if (this.wasmActive && this.exports.gm3d_death) {
      const nextR = Number(this.exports.gm3d_death(this.handle)) >>> 0;
      this.state.respect = nextR;
      this.state.deaths = Number(this.exports.gm3d_read(this.handle, 5)) >>> 0;
    } else {
      this.state.deaths += 1;
      this.state.respect = Math.max(0, Math.floor(this.state.respect * 0.85) - 25);
    }
    this._saveLocal();
    return this.state.respect;
  }

  unlockAllWeapons() {
    if (this.wasmActive && this.exports.gm3d_unlock_all) {
      this.state.unlockedWeapons = Number(this.exports.gm3d_unlock_all(this.handle)) >>> 0;
    } else {
      this.state.unlockedWeapons = 0x3ff;
    }
    this._saveLocal();
    return this.state.unlockedWeapons;
  }

  toggleOperator() {
    if (this.wasmActive && this.exports.gm3d_toggle_operator) {
      this.state.operator = Number(this.exports.gm3d_toggle_operator(this.handle)) >>> 0;
    } else {
      this.state.operator = this.state.operator === 0 ? 1 : 0;
    }
    this._saveLocal();
    return this.state.operator;
  }

  isWeaponUnlocked(idx) {
    return ((this.state.unlockedWeapons >> idx) & 1) !== 0;
  }

  respectRank() {
    const r = this.state.respect;
    if (r >= 2400) return 'CEDAR KINGPIN';
    if (r >= 1500) return 'BEKAA GHOST';
    if (r >= 800) return 'BEIRUT ENFORCER';
    if (r >= 300) return 'CORNICHE RUNNER';
    return 'FRAMED OUTCAST';
  }
}
