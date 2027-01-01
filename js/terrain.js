/**
 * SkylineTown — Procedural Terrain Generator, Starter Town & Dynamic Map Expansion
 */
(function () {
  const { State, createTile, MAX_MAP_SIZE, CHUNK_SIZE } = window.SkylineState;
  const { BUILDINGS } = window.SkylineRegistry;

  function hash(x, y, seed) {
    let n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
    return n - Math.floor(n);
  }

  function noise2(x, y, seed) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi, seed);
    const b = hash(xi + 1, yi, seed);
    const c = hash(xi, yi + 1, seed);
    const d = hash(xi + 1, yi + 1, seed);
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  }

  function fbm(x, y, seed) {
    return noise2(x, y, seed) * 0.6 + noise2(x * 2, y * 2, seed + 13) * 0.28 + noise2(x * 4, y * 4, seed + 29) * 0.12;
  }

  function computeTerrain(x, y, size, preset, seed) {
    const nx = x / size;
    const ny = y / size;
    const cx = nx - 0.5;
    const cy = ny - 0.5;
    const elev = Math.sin(x * 0.24 + seed) * Math.cos(y * 0.21 - seed) * 0.55;
    let terrain = 'grass';

    if (preset === 'river_valley') {
      const riverCenter = 0.5 + Math.sin(nx * Math.PI * 2.1 + seed * 0.4) * 0.12 + (fbm(x * 0.08, y * 0.08, seed) - 0.5) * 0.08;
      const dist = Math.abs(ny - riverCenter);
      if (dist < 0.048) terrain = 'water';
      else if (dist < 0.062) terrain = 'sand';
    } else if (preset === 'coastal_bay') {
      const edge = 0.72 + Math.sin(nx * Math.PI * 2.2 + seed) * 0.09 + (fbm(x * 0.07, y * 0.07, seed) - 0.5) * 0.1;
      if (ny > edge) terrain = 'water';
      else if (ny > edge - 0.032) terrain = 'sand';
    } else if (preset === 'twin_islands') {
      const d1 = Math.hypot((nx - 0.34) * 1.15, ny - 0.45);
      const d2 = Math.hypot((nx - 0.68) * 1.15, ny - 0.56);
      const n = (fbm(x * 0.09, y * 0.09, seed) - 0.5) * 0.12;
      const d = Math.min(d1, d2) + n;
      if (d > 0.29) terrain = 'water';
      else if (d > 0.25) terrain = 'sand';
    } else {
      // flat_plain with a small scenic pond
      const d = Math.hypot(cx + 0.18, cy - 0.16) + (fbm(x * 0.12, y * 0.12, seed) - 0.5) * 0.05;
      if (d < 0.08) terrain = 'water';
      else if (d < 0.098) terrain = 'sand';
    }

    let decor = null;
    if (terrain === 'grass') {
      const forest = fbm(x * 0.14, y * 0.14, seed + 55);
      const r = hash(x, y, seed + 99);
      if (forest > 0.58 && r > 0.45) decor = r > 0.78 ? 'trees' : 'tree';
      else if (r > 0.94) decor = 'flower';
    }

    return { terrain, elev, decor };
  }

  function placeBuildingHelper(x, y, id, ensureDry = false) {
    const def = BUILDINGS[id];
    if (!def) return false;
    const [w, h] = def.size || [1, 1];
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        const t = State.tiles[y + dy]?.[x + dx];
        if (!t || t.building || t.partOf) return false;
        if (t.terrain === 'water' && !ensureDry) return false;
      }
    }
    const anchor = State.tiles[y][x];
    if (ensureDry && anchor.terrain === 'water') anchor.terrain = 'grass';
    anchor.decor = null;
    anchor.zone = null;
    anchor.building = {
      kind: 'building',
      id,
      level: 1,
      variant: Math.floor(Math.random() * 3),
      w, h,
      isStop: !!def.stopType,
      stopType: def.stopType || null,
      popBounce: 0
    };
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        if (dx === 0 && dy === 0) continue;
        const sub = State.tiles[y + dy][x + dx];
        if (ensureDry && sub.terrain === 'water') sub.terrain = 'grass';
        sub.decor = null;
        sub.zone = null;
        sub.partOf = { ax: x, ay: y };
      }
    }
    return true;
  }

  function buildStarterTown() {
    const mid = Math.floor(State.size / 2);
    const ox = mid - 10;
    const oy = mid - 9;

    // Main horizontal avenue + vertical local roads + bridge over river
    for (let x = ox - 4; x <= ox + 22; x++) {
      const t = State.tiles[oy + 8]?.[x];
      if (t) { t.road = 'road_avenue'; t.decor = null; }
    }
    for (const rx of [ox + 2, ox + 7, ox + 12, ox + 17]) {
      for (let y = oy - 2; y <= oy + 18; y++) {
        const t = State.tiles[y]?.[rx];
        if (t && !t.road) { t.road = rx === ox + 12 ? 'road_avenue' : 'road_local'; t.decor = null; }
      }
    }
    // Cross street above and below
    for (const ry of [oy + 2, oy + 14]) {
      for (let x = ox + 2; x <= ox + 17; x++) {
        const t = State.tiles[ry]?.[x];
        if (t && !t.road) { t.road = 'road_local'; t.decor = null; }
      }
    }

    // Elevated metro line running north-south right across the avenue
    for (let x = ox - 2; x <= ox + 19; x++) {
      const t = State.tiles[oy + 5]?.[x];
      if (t) t.rail = true;
    }

    // Utilities
    placeBuildingHelper(ox - 1, oy + 9, 'wind_solar', true);
    placeBuildingHelper(ox + 0, oy + 9, 'water_tower', true);
    placeBuildingHelper(ox + 18, oy + 9, 'waste_recycle', true);

    // Civic & Landmarks
    placeBuildingHelper(ox + 8, oy + 9, 'park_central', true);
    placeBuildingHelper(ox + 8, oy + 3, 'school', true);
    placeBuildingHelper(ox + 13, oy + 3, 'hospital', true);
    placeBuildingHelper(ox + 10, oy + 3, 'library', true);

    // Transit stops (guaranteed dry so starter bus & metro lines always operate)
    const busStops = [
      { x: ox + 3, y: oy + 7 },
      { x: ox + 16, y: oy + 7 }
    ].filter(s => placeBuildingHelper(s.x, s.y, 'bus_stop', true));

    const metroStops = [
      { x: ox + 6, y: oy + 5 },
      { x: ox + 14, y: oy + 5 }
    ].filter(s => placeBuildingHelper(s.x, s.y, 'metro_station', true));

    // Starter Zones (R / C / I)
    const paintZone = (x1, y1, x2, y2, type, density) => {
      for (let y = y1; y <= y2; y++) {
        for (let x = x1; x <= x2; x++) {
          const t = State.tiles[y]?.[x];
          if (!t || t.terrain === 'water' || t.road || t.building || t.partOf) continue;
          t.decor = null;
          t.zone = { type, density };
          t.building = {
            kind: 'zone',
            id: `zone_${type}_${density}`,
            zoneType: type,
            density,
            level: (type === 'C' && density >= 2) ? 2 : 1,
            variant: Math.floor(Math.random() * 4),
            w: 1, h: 1,
            popBounce: 0
          };
        }
      }
    };

    paintZone(ox + 3, oy + 9, ox + 6, oy + 13, 'R', 1);
    paintZone(ox + 3, oy + 3, ox + 6, oy + 6, 'R', 2);
    paintZone(ox + 13, oy + 9, ox + 16, oy + 12, 'C', 2);
    paintZone(ox + 13, oy + 13, ox + 16, oy + 13, 'C', 3);
    paintZone(ox + 18, oy + 3, ox + 20, oy + 6, 'I', 1);

    // Starter sample colored bus & metro lines
    State.transitLines = [];
    if (busStops.length >= 2) {
      State.transitLines.push({
        id: 'line_bus_1',
        type: 'bus',
        name: 'Bus 01 (Trung tâm)',
        color: '#f59e0b',
        stops: busStops
      });
    }
    if (metroStops.length >= 2) {
      State.transitLines.push({
        id: 'line_metro_1',
        type: 'metro',
        name: 'Metro M1',
        color: '#3b82f6',
        stops: metroStops
      });
    }
  }

  function generateNewMap(preset = 'river_valley', size = 64, withStarter = true) {
    const seed = Math.random() * 1000;
    State.preset = preset;
    State.size = size;
    State.tiles = [];
    State.cars = [];
    State.buses = [];
    State.trains = [];
    State.peds = [];
    State.transitLines = [];
    State.editingLineId = null;
    State.money = 250000;
    State.history = { pop: [], happiness: [], pollution: [], riders: [] };
    State.day = 1;
    State.month = 1;
    State.year = 2027;

    for (let y = 0; y < size; y++) {
      const row = [];
      for (let x = 0; x < size; x++) {
        const info = computeTerrain(x, y, size, preset, seed);
        const t = createTile(x, y, info.terrain);
        t.elev = info.elev;
        t.decor = info.decor;
        row.push(t);
      }
      State.tiles.push(row);
    }

    if (withStarter) {
      buildStarterTown();
    }

    // Center camera nicely on map middle
    State.cam.x = 0;
    State.cam.y = size * 16; // midpoint in iso space (TILE_H/2 = 16)
    State.cam.zoom = size >= 80 ? 0.72 : 0.92;
    State.cam.targetZoom = State.cam.zoom;

    State.dirtyStats = true;
    State.dirtySave = true;
    State.dirtyMinimap = true;
    window.SkylineEvents.emit('mapGenerated');
  }

  /**
   * Expandable Map: grows map by +CHUNK_SIZE (16 tiles total, +8 each side)
   * preserving every existing tile, building, road, tunnel, rail, vehicle, and transit line!
   */
  function expandMap() {
    if (State.size >= MAX_MAP_SIZE) return { ok: false, reason: 'Đã đạt kích thước tối đa 128×128.' };
    const oldSize = State.size;
    const pad = CHUNK_SIZE / 2; // 8 tiles added on every border
    const newSize = oldSize + CHUNK_SIZE;
    const seed = Math.random() * 1000;

    const newTiles = [];
    for (let y = 0; y < newSize; y++) {
      const row = [];
      for (let x = 0; x < newSize; x++) {
        const ox = x - pad;
        const oy = y - pad;
        if (ox >= 0 && oy >= 0 && ox < oldSize && oy < oldSize) {
          const old = State.tiles[oy][ox];
          old.x = x;
          old.y = y;
          if (old.partOf) {
            old.partOf = { ax: old.partOf.ax + pad, ay: old.partOf.ay + pad };
          }
          row.push(old);
        } else {
          const info = computeTerrain(x, y, newSize, State.preset, seed);
          const t = createTile(x, y, info.terrain);
          t.elev = info.elev;
          t.decor = info.decor;
          row.push(t);
        }
      }
      newTiles.push(row);
    }

    // Shift transit line stop coordinates & active agents
    for (const line of State.transitLines) {
      for (const s of line.stops) { s.x += pad; s.y += pad; }
    }
    for (const c of State.cars) {
      c.x += pad; c.y += pad;
      if (c.path) for (const p of c.path) { p.x += pad; p.y += pad; }
    }
    for (const b of State.buses) {
      b.x += pad; b.y += pad;
      if (b.path) for (const p of b.path) { p.x += pad; p.y += pad; }
    }
    for (const tr of State.trains) {
      tr.x += pad; tr.y += pad;
      if (tr.path) for (const p of tr.path) { p.x += pad; p.y += pad; }
    }
    for (const pd of State.peds) {
      pd.x += pad; pd.y += pad;
    }

    State.tiles = newTiles;
    State.size = newSize;
    // Keep camera visually anchored on the same city center
    State.cam.y += pad * 32;
    State.dirtyStats = true;
    State.dirtySave = true;
    State.dirtyMinimap = true;
    window.SkylineAudio.expand();
    window.SkylineEvents.emit('mapExpanded', { oldSize, newSize });
    return { ok: true, oldSize, newSize };
  }

  window.SkylineTerrain = {
    generateNewMap,
    expandMap
  };
})();
