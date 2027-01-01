/**
 * SkylineTown — State, Event Bus, Expandable Map & Versioned Save Schema
 */
(function () {
  const SAVE_KEY = 'skylinetown_save_v1';
  const SAVE_VERSION = 1;
  const CHUNK_SIZE = 16;
  const MAX_MAP_SIZE = 128;

  const listeners = {};
  const Events = {
    on(event, fn) {
      if (!listeners[event]) listeners[event] = [];
      listeners[event].push(fn);
    },
    emit(event, payload) {
      const list = listeners[event];
      if (!list) return;
      for (const fn of list) fn(payload);
    }
  };

  function createTile(x, y, terrain = 'grass') {
    return {
      x, y,
      terrain,
      elev: 0,
      decor: null,
      road: null,
      roadDir: 0,       // 0:E (+x), 1:S (+y), 2:W (-x), 3:N (-y)
      tunnel: false,
      rail: false,
      zone: null,
      building: null,
      partOf: null,
      power: false,
      water: false,
      transit: 0,
      civic: 0,
      safety: 0,
      happiness: 50,
      landValue: 30,
      pollution: 0,
      trafficLoad: 0
    };
  }

  const State = {
    cityName: 'SkylineTown',
    size: 64,
    preset: 'river_valley',
    tiles: [],
    mode: 'sandbox',
    money: 250000,
    taxes: { R: 9, C: 9, I: 9 },
    demand: { R: 70, C: 55, I: 50 },
    income: 0,
    upkeep: 0,
    speed: 1,
    timeMode: 'auto',
    timeOfDay: 0.32,
    weatherMode: 'auto',
    weather: 'clear',
    weatherTimer: 0,
    overlay: 'none',
    activeCategory: 'basic',
    activeTool: 'inspect',
    roadDir: 0,
    audioMuted: false,

    cars: [],
    buses: [],
    trains: [],
    peds: [],
    transitLines: [],
    editingLineId: null,

    stats: {
      pop: 0,
      jobs: 0,
      happiness: 80,
      trafficFlow: 100,
      transitCov: 0,
      transitRiders: 0,
      envScore: 100,
      avgPollution: 0
    },

    history: {
      pop: [],
      happiness: [],
      pollution: [],
      riders: []
    },

    cam: {
      x: 0,
      y: 0,
      zoom: 0.85,
      targetZoom: 0.85
    },

    simTick: 0,
    day: 1,
    month: 1,
    year: 2027,
    dirtyStats: true,
    dirtySave: false,
    dirtyMinimap: true,
    lastSavedAt: Date.now()
  };

  function inBounds(x, y) {
    return x >= 0 && y >= 0 && x < State.size && y < State.size;
  }

  function getTile(x, y) {
    if (!inBounds(x, y)) return null;
    return State.tiles[y][x];
  }

  function getAnchorTile(x, y) {
    const t = getTile(x, y);
    if (!t) return null;
    if (t.partOf) return getTile(t.partOf.ax, t.partOf.ay);
    return t;
  }

  function clearBuildingAt(ax, ay) {
    const t = getTile(ax, ay);
    if (!t || !t.building) return;
    const b = t.building;
    const w = b.w || 1;
    const h = b.h || 1;
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        const sub = getTile(ax + dx, ay + dy);
        if (sub) {
          sub.partOf = null;
          if (dx === 0 && dy === 0) sub.building = null;
        }
      }
    }
    if (b.isStop) {
      for (const line of State.transitLines) {
        line.stops = line.stops.filter(s => !(s.x === ax && s.y === ay));
      }
    }
  }

  function serializeState() {
    const rows = [];
    for (let y = 0; y < State.size; y++) {
      const row = [];
      for (let x = 0; x < State.size; x++) {
        const t = State.tiles[y][x];
        const flags =
          (t.terrain === 'water' ? 1 : t.terrain === 'sand' ? 2 : 0) |
          (t.tunnel ? 4 : 0) |
          (t.rail ? 8 : 0);
        const rec = [
          flags,
          t.decor || 0,
          t.road || 0,
          t.roadDir || 0,
          t.zone ? `${t.zone.type}${t.zone.density}` : 0,
          t.building ? {
            k: t.building.kind,
            id: t.building.id,
            z: t.building.zoneType || 0,
            d: t.building.density || 0,
            l: t.building.level || 1,
            v: t.building.variant || 0,
            w: t.building.w || 1,
            h: t.building.h || 1,
            s: t.building.isStop ? 1 : 0,
            st: t.building.stopType || 0
          } : 0
        ];
        while (rec.length > 1 && rec[rec.length - 1] === 0) rec.pop();
        row.push(rec.length === 1 ? rec[0] : rec);
      }
      rows.push(row);
    }
    return {
      v: SAVE_VERSION,
      name: State.cityName,
      size: State.size,
      preset: State.preset,
      mode: State.mode,
      money: Math.round(State.money),
      taxes: State.taxes,
      day: State.day,
      month: State.month,
      year: State.year,
      timeMode: State.timeMode,
      weatherMode: State.weatherMode,
      lines: State.transitLines,
      history: State.history,
      cam: { x: State.cam.x, y: State.cam.y, zoom: State.cam.zoom },
      rows
    };
  }

  function migrateSave(data) {
    if (!data || typeof data !== 'object') return null;
    if (!data.v) data.v = 1;
    return data;
  }

  function saveToStorage() {
    try {
      const payload = JSON.stringify(serializeState());
      localStorage.setItem(SAVE_KEY, payload);
      State.dirtySave = false;
      State.lastSavedAt = Date.now();
      Events.emit('saved');
      return true;
    } catch (e) {
      console.warn('Save failed:', e);
      return false;
    }
  }

  function loadFromStorage() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const data = migrateSave(JSON.parse(raw));
      if (!data || !data.rows || !data.size) return false;

      State.cityName = data.name || 'SkylineTown';
      State.size = data.size;
      State.preset = data.preset || 'river_valley';
      State.mode = data.mode || 'sandbox';
      State.money = typeof data.money === 'number' ? data.money : 250000;
      State.taxes = data.taxes || { R: 9, C: 9, I: 9 };
      State.day = data.day || 1;
      State.month = data.month || 1;
      State.year = data.year || 2027;
      State.timeMode = data.timeMode || 'auto';
      State.weatherMode = data.weatherMode || 'auto';
      State.transitLines = Array.isArray(data.lines) ? data.lines : [];
      State.history = data.history || { pop: [], happiness: [], pollution: [], riders: [] };

      const tiles = [];
      for (let y = 0; y < State.size; y++) {
        const row = [];
        for (let x = 0; x < State.size; x++) {
          const item = data.rows[y]?.[x];
          const arr = Array.isArray(item) ? item : [item || 0];
          const flags = arr[0] || 0;
          const terrain = (flags & 1) ? 'water' : (flags & 2) ? 'sand' : 'grass';
          const t = createTile(x, y, terrain);
          t.elev = Math.sin(x * 0.27) * Math.cos(y * 0.23) * 0.5;
          t.tunnel = !!(flags & 4);
          t.rail = !!(flags & 8);
          t.decor = arr[1] || null;
          t.road = arr[2] || null;
          t.roadDir = arr[3] || 0;
          if (arr[4] && typeof arr[4] === 'string') {
            t.zone = { type: arr[4][0], density: parseInt(arr[4][1], 10) || 1 };
          }
          if (arr[5] && typeof arr[5] === 'object') {
            const b = arr[5];
            t.building = {
              kind: b.k,
              id: b.id,
              zoneType: b.z || (t.zone ? t.zone.type : undefined),
              density: b.d || (t.zone ? t.zone.density : 1),
              level: b.l || 1,
              variant: b.v || 0,
              w: b.w || 1,
              h: b.h || 1,
              isStop: !!b.s,
              stopType: b.st || null,
              popBounce: 0
            };
          }
          row.push(t);
        }
        tiles.push(row);
      }

      for (let y = 0; y < State.size; y++) {
        for (let x = 0; x < State.size; x++) {
          const b = tiles[y][x].building;
          if (b && (b.w > 1 || b.h > 1)) {
            for (let dy = 0; dy < b.h; dy++) {
              for (let dx = 0; dx < b.w; dx++) {
                if (dx === 0 && dy === 0) continue;
                if (tiles[y + dy]?.[x + dx]) {
                  tiles[y + dy][x + dx].partOf = { ax: x, ay: y };
                }
              }
            }
          }
        }
      }

      State.tiles = tiles;
      State.cars = [];
      State.buses = [];
      State.trains = [];
      State.peds = [];
      if (data.cam) {
        State.cam.x = data.cam.x || 0;
        State.cam.y = data.cam.y || 0;
        State.cam.zoom = data.cam.zoom || 0.85;
        State.cam.targetZoom = State.cam.zoom;
      }
      State.dirtyStats = true;
      State.dirtyMinimap = true;
      Events.emit('loaded');
      return true;
    } catch (e) {
      console.warn('Load failed:', e);
      return false;
    }
  }

  window.SkylineEvents = Events;
  window.SkylineState = {
    SAVE_VERSION,
    CHUNK_SIZE,
    MAX_MAP_SIZE,
    State,
    createTile,
    inBounds,
    getTile,
    getAnchorTile,
    clearBuildingAt,
    saveToStorage,
    loadFromStorage
  };
})();
