/**
 * SkylineTown — Simulation Engine
 * Spatial coverage, pollution, BFS commuter routing (respects 1-way & tunnels),
 * custom colored Bus/Metro lines, pedestrians, evolution, economy & history charts.
 */
(function () {
  const { State, inBounds, getTile, getAnchorTile } = window.SkylineState;
  const { ROADS, BUILDINGS } = window.SkylineRegistry;

  const DIRS = [
    { dx: 1, dy: 0 },  // 0: E
    { dx: 0, dy: 1 },  // 1: S
    { dx: -1, dy: 0 }, // 2: W
    { dx: 0, dy: -1 }  // 3: N
  ];

  function isRoadPassable(t) {
    if (!t) return false;
    if (t.road || t.tunnel) return true;
    if (t.partOf) {
      const a = getTile(t.partOf.ax, t.partOf.ay);
      if (a && a.building && BUILDINGS[a.building.id]?.isRoundabout) return true;
    }
    if (t.building && BUILDINGS[t.building.id]?.isRoundabout) return true;
    return false;
  }

  function hasAdjacentRoad(x, y, radius = 2) {
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (Math.abs(dx) + Math.abs(dy) > radius) continue;
        const t = getTile(x + dx, y + dy);
        if (t && isRoadPassable(t)) return true;
      }
    }
    return false;
  }

  function addRadial(cx, cy, radius, fn) {
    const r2 = radius * radius;
    const minY = Math.max(0, cy - radius);
    const maxY = Math.min(State.size - 1, cy + radius);
    const minX = Math.max(0, cx - radius);
    const maxX = Math.min(State.size - 1, cx + radius);
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const d2 = (x - cx) * (x - cx) + (y - cy) * (y - cy);
        if (d2 <= r2) {
          const falloff = 1 - Math.sqrt(d2) / (radius + 0.01);
          fn(State.tiles[y][x], falloff);
        }
      }
    }
  }

  function recomputeFields() {
    const N = State.size;
    // Reset fields
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const t = State.tiles[y][x];
        t.power = false;
        t.water = false;
        t.transit = 0;
        t.civic = 0;
        t.safety = 0;
        t.happiness = 52;
        t.landValue = t.terrain === 'sand' ? 42 : 28;
        t.pollution = 0;
      }
    }

    let totalPop = 0;
    let totalJobs = 0;
    let totalUpkeep = 0;
    let rCount = 0, cCount = 0, iCount = 0;
    let sumHappy = 0, happyCount = 0;
    let sumTransit = 0;
    let sumPoll = 0, pollCount = 0;

    // 1. Apply buildings, roads, water proximity, trees
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const t = State.tiles[y][x];
        if (t.terrain === 'water') {
          addRadial(x, y, 2, (nt, f) => { nt.landValue += 10 * f; nt.happiness += 3 * f; });
        }
        if (t.decor === 'tree' || t.decor === 'trees') {
          addRadial(x, y, 2, (nt, f) => { nt.pollution -= (t.decor === 'trees' ? 5 : 3) * f; nt.landValue += 2 * f; });
        }
        if (t.road) {
          const rd = ROADS[t.road];
          if (rd) {
            totalUpkeep += rd.upkeep || 0;
            if (rd.noise > 3) addRadial(x, y, 2, (nt, f) => { nt.pollution += rd.noise * 0.65 * f; });
          }
        }
        if (t.tunnel) totalUpkeep += 2;
        if (t.rail) totalUpkeep += 1;

        const b = t.building;
        if (!b) continue;
        if (b.kind === 'building') {
          const def = BUILDINGS[b.id];
          if (!def) continue;
          totalUpkeep += def.upkeep || 0;
          const cx = x + Math.floor((b.w || 1) / 2);
          const cy = y + Math.floor((b.h || 1) / 2);
          const rad = def.radius || 0;
          if (rad > 0) {
            addRadial(cx, cy, rad, (nt, f) => {
              if (def.powerOut) nt.power = true;
              if (def.waterOut) nt.water = true;
              if (def.transitBonus) nt.transit += def.transitBonus * (0.4 + 0.6 * f);
              if (def.civic) nt.civic += def.civic * (0.4 + 0.6 * f);
              if (def.safety) nt.safety += def.safety * (0.4 + 0.6 * f);
              if (def.happy) nt.happiness += def.happy * (0.35 + 0.65 * f);
              if (def.landValue) nt.landValue += def.landValue * (0.35 + 0.65 * f);
              if (def.pollution) nt.pollution += def.pollution * (0.35 + 0.65 * f);
              if (def.noise) nt.pollution += def.noise * 0.55 * f;
            });
          }
        } else if (b.kind === 'zone') {
          if (b.zoneType === 'I') {
            addRadial(x, y, 4, (nt, f) => {
              nt.pollution += (8 + b.density * 5 + b.level * 2) * f;
            });
          }
        }
      }
    }

    // 2. Clamp, tally pop/jobs/happiness/pollution
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const t = State.tiles[y][x];
        t.pollution = Math.max(0, Math.min(100, t.pollution));
        t.transit = Math.max(0, Math.min(100, t.transit));
        t.civic = Math.max(0, Math.min(100, t.civic));
        t.safety = Math.max(0, Math.min(100, t.safety));
        const utilityBonus = (t.power ? 10 : -12) + (t.water ? 10 : -12);
        t.happiness = Math.max(5, Math.min(100, t.happiness + utilityBonus + t.transit * 0.14 + t.civic * 0.16 - t.pollution * 0.42));
        t.landValue = Math.max(5, Math.min(100, t.landValue + t.transit * 0.2 + t.civic * 0.22 - t.pollution * 0.35));

        const b = t.building;
        if (b && b.kind === 'zone') {
          const mult = b.density === 3 ? 62 : b.density === 2 ? 26 : 10;
          const val = Math.round(mult * b.level * (0.75 + t.happiness / 200));
          if (b.zoneType === 'R') { totalPop += val; rCount++; sumHappy += t.happiness; happyCount++; sumTransit += t.transit; }
          if (b.zoneType === 'C') { totalJobs += val; cCount++; }
          if (b.zoneType === 'I') { totalJobs += val; iCount++; }
          sumPoll += t.pollution;
          pollCount++;
        }
      }
    }

    // Calculate traffic flow average across road tiles
    let roadSum = 0, roadCnt = 0;
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const t = State.tiles[y][x];
        if (t.road) {
          const rd = ROADS[t.road];
          const cap = rd ? rd.capacity : 20;
          roadSum += Math.max(0, 100 - (t.trafficLoad / cap) * 100);
          roadCnt++;
        }
      }
    }

    // Economy calculation
    const rTax = State.taxes.R / 9;
    const cTax = State.taxes.C / 9;
    const iTax = State.taxes.I / 9;
    const grossIncome = Math.round(totalPop * 0.9 * rTax + cCount * 28 * cTax + iCount * 22 * iTax);
    State.income = grossIncome;
    State.upkeep = Math.round(totalUpkeep);

    // Demand (gentle & positive in sandbox)
    State.demand.R = Math.max(15, Math.min(100, Math.round(62 + (totalJobs - totalPop) * 0.03 + (9 - State.taxes.R) * 4)));
    State.demand.C = Math.max(15, Math.min(100, Math.round(52 + (totalPop * 0.5 - cCount * 22) * 0.04 + (9 - State.taxes.C) * 4)));
    State.demand.I = Math.max(15, Math.min(100, Math.round(48 + (totalPop * 0.35 - iCount * 20) * 0.04 + (9 - State.taxes.I) * 4)));

    const avgHappy = happyCount > 0 ? Math.round(sumHappy / happyCount) : 82;
    const avgTransit = rCount > 0 ? Math.round(sumTransit / rCount) : 0;
    const avgPoll = pollCount > 0 ? Math.round(sumPoll / pollCount) : 0;
    const transitRiders = Math.round(totalPop * (avgTransit / 160) + State.transitLines.length * 18);

    State.stats = {
      pop: totalPop,
      jobs: totalJobs,
      happiness: avgHappy,
      trafficFlow: roadCnt > 0 ? Math.round(roadSum / roadCnt) : 100,
      transitCov: avgTransit,
      transitRiders,
      envScore: Math.max(0, 100 - avgPoll),
      avgPollution: avgPoll
    };

    State.dirtyStats = false;
  }

  /**
   * Bounded BFS pathfinder across surface roads + tunnels (respects one-way arrows)
   */
  function findRoadPath(sx, sy, gx, gy, maxNodes = 260, useRail = false) {
    const startKey = sy * State.size + sx;
    const goalKey = gy * State.size + gx;
    if (startKey === goalKey) return [{ x: sx, y: sy }];

    const queue = [{ x: sx, y: sy }];
    const cameFrom = new Map();
    cameFrom.set(startKey, -1);
    let visited = 0;

    while (queue.length > 0 && visited < maxNodes) {
      const cur = queue.shift();
      visited++;
      const curTile = getTile(cur.x, cur.y);
      const curKey = cur.y * State.size + cur.x;

      if (curKey === goalKey) {
        const path = [];
        let k = curKey;
        while (k !== -1) {
          const py = Math.floor(k / State.size);
          const px = k % State.size;
          path.push({ x: px, y: py });
          k = cameFrom.get(k);
        }
        path.reverse();
        return path;
      }

      for (let d = 0; d < 4; d++) {
        // Respect one-way road direction
        if (!useRail && curTile && curTile.road === 'road_1way' && !curTile.tunnel) {
          if (d !== curTile.roadDir) continue;
        }
        const nx = cur.x + DIRS[d].dx;
        const ny = cur.y + DIRS[d].dy;
        if (!inBounds(nx, ny)) continue;
        const nt = State.tiles[ny][nx];
        const ok = useRail
          ? (nt.rail || getAnchorTile(nx, ny)?.building?.stopType === 'metro')
          : isRoadPassable(nt);
        if (!ok) continue;
        const nk = ny * State.size + nx;
        if (cameFrom.has(nk)) continue;
        cameFrom.set(nk, curKey);
        queue.push({ x: nx, y: ny });
      }
    }
    return null;
  }

  function findNearestRoadTile(x, y, maxR = 2) {
    for (let r = 0; r <= maxR; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const t = getTile(x + dx, y + dy);
          if (t && isRoadPassable(t)) return { x: t.x, y: t.y };
        }
      }
    }
    return null;
  }

  function spawnCommuterCar() {
    const N = State.size;
    // Sample random R tile and C/I tile
    let home = null, dest = null;
    for (let i = 0; i < 24; i++) {
      const rx = Math.floor(Math.random() * N);
      const ry = Math.floor(Math.random() * N);
      const t = State.tiles[ry][rx];
      if (!t.building || t.building.kind !== 'zone') continue;
      if (!home && t.building.zoneType === 'R') home = findNearestRoadTile(rx, ry, 2);
      if (!dest && (t.building.zoneType === 'C' || t.building.zoneType === 'I')) dest = findNearestRoadTile(rx, ry, 2);
      if (home && dest) break;
    }
    if (!home || !dest) return;
    const path = findRoadPath(home.x, home.y, dest.x, dest.y, 240, false);
    if (!path || path.length < 2) return;

    const palette = ['#e76f51', '#2a9d8f', '#457b9d', '#e9c46a', '#f4a261', '#7c6cf0', '#f1f5f9'];
    State.cars.push({
      x: path[0].x,
      y: path[0].y,
      path,
      idx: 0,
      prog: 0,
      speed: 1.5 + Math.random() * 0.9,
      color: palette[Math.floor(Math.random() * palette.length)],
      inTunnel: !!getTile(path[0].x, path[0].y)?.tunnel && !getTile(path[0].x, path[0].y)?.road
    });
  }

  function syncTransitVehicles() {
    // Keep 1 bus per active bus line with >=2 stops, and 1 multi-car train per metro line
    const activeIds = new Set(State.transitLines.map(l => l.id));
    State.buses = State.buses.filter(b => activeIds.has(b.lineId));
    State.trains = State.trains.filter(t => activeIds.has(t.lineId));

    for (const line of State.transitLines) {
      if (line.stops.length < 2) continue;
      if (line.type === 'bus' && !State.buses.some(b => b.lineId === line.id)) {
        const s0 = findNearestRoadTile(line.stops[0].x, line.stops[0].y, 2);
        const s1 = findNearestRoadTile(line.stops[1].x, line.stops[1].y, 2);
        if (!s0 || !s1) continue;
        const path = findRoadPath(s0.x, s0.y, s1.x, s1.y, 380, false) || [s0, s1];
        State.buses.push({
          lineId: line.id, color: line.color, stopIdx: 1,
          x: path[0].x, y: path[0].y, path, idx: 0, prog: 0,
          speed: 1.35, dwell: 0
        });
      }
      if (line.type === 'metro' && !State.trains.some(t => t.lineId === line.id)) {
        const s0 = line.stops[0];
        const s1 = line.stops[1];
        const path = findRoadPath(s0.x, s0.y, s1.x, s1.y, 380, true) || [s0, s1];
        State.trains.push({
          lineId: line.id, color: line.color, stopIdx: 1,
          x: path[0].x, y: path[0].y, path, idx: 0, prog: 0,
          speed: 2.35, dwell: 0
        });
      }
    }
  }

  function advanceTransitAgent(agent, line, isMetro, dt) {
    if (!line || line.stops.length < 2) return;
    if (agent.dwell > 0) {
      agent.dwell -= dt;
      return;
    }
    const pA = agent.path[agent.idx];
    const pB = agent.path[agent.idx + 1];
    if (!pA || !pB) {
      // Pick next stop in loop
      agent.stopIdx = (agent.stopIdx + 1) % line.stops.length;
      const curStop = line.stops[(agent.stopIdx - 1 + line.stops.length) % line.stops.length];
      const nextStop = line.stops[agent.stopIdx];
      const a = isMetro ? curStop : (findNearestRoadTile(curStop.x, curStop.y, 2) || curStop);
      const b = isMetro ? nextStop : (findNearestRoadTile(nextStop.x, nextStop.y, 2) || nextStop);
      agent.path = findRoadPath(a.x, a.y, b.x, b.y, 400, isMetro) || [a, b];
      agent.idx = 0;
      agent.prog = 0;
      agent.dwell = 0.7;
      return;
    }
    agent.prog += agent.speed * dt;
    while (agent.prog >= 1 && agent.idx < agent.path.length - 1) {
      agent.prog -= 1;
      agent.idx++;
      const passed = getTile(agent.path[agent.idx].x, agent.path[agent.idx].y);
      if (!isMetro && passed && passed.road) passed.trafficLoad = Math.min(100, passed.trafficLoad + 1.5);
    }
    const cA = agent.path[agent.idx];
    const cB = agent.path[Math.min(agent.idx + 1, agent.path.length - 1)];
    agent.x = cA.x + (cB.x - cA.x) * agent.prog;
    agent.y = cA.y + (cB.y - cA.y) * agent.prog;
  }

  function spawnPedestrian() {
    const N = State.size;
    for (let i = 0; i < 16; i++) {
      const rx = Math.floor(Math.random() * N);
      const ry = Math.floor(Math.random() * N);
      const t = State.tiles[ry][rx];
      if (!t.road || t.road === 'road_highway') continue;
      State.peds.push({
        x: rx, y: ry,
        tx: rx, ty: ry,
        life: 8 + Math.random() * 10,
        color: ['#f472b6', '#60a5fa', '#fbbf24', '#34d399', '#f87171', '#a78bfa'][Math.floor(Math.random() * 6)],
        side: Math.random() > 0.5 ? 1 : -1
      });
      return;
    }
  }

  function evolveBuildings() {
    const N = State.size;
    let upgraded = false;
    for (let i = 0; i < 12; i++) {
      const x = Math.floor(Math.random() * N);
      const y = Math.floor(Math.random() * N);
      const t = State.tiles[y][x];
      const b = t.building;
      if (!b || b.kind !== 'zone') continue;
      if (!hasAdjacentRoad(x, y, 2)) continue;
      if (b.level < 3) {
        const neededHappy = b.level === 1 ? 56 : 74;
        const neededUtil = b.level === 1 ? (t.power || t.water) : (t.power && t.water);
        if (neededUtil && t.happiness >= neededHappy && t.pollution < 65) {
          b.level++;
          b.popBounce = 1.0;
          upgraded = true;
        }
      }
    }
    if (upgraded) {
      State.dirtyStats = true;
      State.dirtySave = true;
      State.dirtyMinimap = true;
      window.SkylineAudio.upgrade();
    }
  }

  function pushHistory() {
    const maxPts = 40;
    const h = State.history;
    h.pop.push(State.stats.pop);
    h.happiness.push(State.stats.happiness);
    h.pollution.push(State.stats.avgPollution);
    h.riders.push(State.stats.transitRiders);
    for (const k of ['pop', 'happiness', 'pollution', 'riders']) {
      if (h[k].length > maxPts) h[k].shift();
    }
  }

  let dayAccum = 0;
  let evolveAccum = 0;
  let decayAccum = 0;

  function stepSimulation(dt) {
    // Decay building popBounce animations regardless of speed
    for (let i = 0; i < State.size; i++) {
      const row = State.tiles[i];
      for (let j = 0; j < State.size; j++) {
        const b = row[j].building;
        if (b && b.popBounce > 0) {
          b.popBounce = Math.max(0, b.popBounce - dt * 3.2);
        }
      }
    }

    if (State.dirtyStats) {
      recomputeFields();
      syncTransitVehicles();
    }

    if (State.speed === 0) return;
    const sDt = dt * State.speed;
    State.simTick += sDt;

    // Day/Sunset/Night cycle
    if (State.timeMode === 'auto') {
      State.timeOfDay = (State.timeOfDay + sDt * 0.008) % 1;
    } else if (State.timeMode === 'day') {
      State.timeOfDay = 0.3;
    } else if (State.timeMode === 'sunset') {
      State.timeOfDay = 0.72;
    } else if (State.timeMode === 'night') {
      State.timeOfDay = 0.9;
    }

    // Weather cycle
    if (State.weatherMode === 'auto') {
      State.weatherTimer += sDt;
      if (State.weatherTimer > 38) {
        State.weatherTimer = 0;
        const r = Math.random();
        State.weather = r < 0.65 ? 'clear' : r < 0.85 ? 'rain' : 'fog';
      }
    } else {
      State.weather = State.weatherMode;
    }

    // Calendar & Economy ticks
    dayAccum += sDt;
    if (dayAccum >= 2.2) {
      dayAccum = 0;
      State.day++;
      if (State.day > 30) {
        State.day = 1;
        State.month++;
        if (State.month > 12) { State.month = 1; State.year++; }
        if (State.mode === 'economy') {
          State.money += (State.income - State.upkeep);
        }
        pushHistory();
        State.dirtyStats = true;
        window.SkylineEvents.emit('monthTick');
      }
    }

    // Decay traffic load gently every ~1s
    decayAccum += sDt;
    if (decayAccum >= 1.0) {
      decayAccum = 0;
      for (let y = 0; y < State.size; y++) {
        for (let x = 0; x < State.size; x++) {
          const t = State.tiles[y][x];
          if (t.trafficLoad > 0) t.trafficLoad = Math.max(0, t.trafficLoad * 0.86 - 0.15);
        }
      }
    }

    // Building evolution
    evolveAccum += sDt;
    if (evolveAccum >= 1.6) {
      evolveAccum = 0;
      evolveBuildings();
    }

    // Spawn commuter cars (scaled to city size)
    const maxCars = Math.min(75, Math.max(10, Math.floor(State.stats.pop / 28)));
    if (State.cars.length < maxCars && Math.random() < sDt * 2.5) {
      spawnCommuterCar();
    }

    // Update cars
    for (let i = State.cars.length - 1; i >= 0; i--) {
      const c = State.cars[i];
      const curTile = getTile(Math.round(c.x), Math.round(c.y));
      const rd = curTile && curTile.road ? ROADS[curTile.road] : null;
      const mult = rd ? rd.speed : (curTile?.tunnel ? 1.35 : 1);
      c.prog += c.speed * mult * sDt;
      while (c.prog >= 1 && c.idx < c.path.length - 1) {
        c.prog -= 1;
        c.idx++;
        const passed = getTile(c.path[c.idx].x, c.path[c.idx].y);
        if (passed && passed.road) passed.trafficLoad = Math.min(100, passed.trafficLoad + 1.8);
      }
      if (c.idx >= c.path.length - 1) {
        State.cars.splice(i, 1);
        continue;
      }
      const pA = c.path[c.idx];
      const pB = c.path[c.idx + 1];
      c.x = pA.x + (pB.x - pA.x) * c.prog;
      c.y = pA.y + (pB.y - pA.y) * c.prog;
      c.dx = pB.x - pA.x;
      c.dy = pB.y - pA.y;
      const tileNow = getTile(Math.round(c.x), Math.round(c.y));
      c.inTunnel = !!(tileNow && tileNow.tunnel && !tileNow.road);
    }

    // Update buses & metro trains
    for (const b of State.buses) {
      const line = State.transitLines.find(l => l.id === b.lineId);
      advanceTransitAgent(b, line, false, sDt);
    }
    for (const tr of State.trains) {
      const line = State.transitLines.find(l => l.id === tr.lineId);
      advanceTransitAgent(tr, line, true, sDt);
    }

    // Pedestrians
    const maxPeds = Math.min(55, Math.max(8, Math.floor(State.stats.pop / 35)));
    if (State.peds.length < maxPeds && Math.random() < sDt * 2) spawnPedestrian();
    for (let i = State.peds.length - 1; i >= 0; i--) {
      const p = State.peds[i];
      p.life -= sDt;
      if (p.life <= 0) { State.peds.splice(i, 1); continue; }
      const d = Math.hypot(p.tx - p.x, p.ty - p.y);
      if (d < 0.08) {
        const dir = DIRS[Math.floor(Math.random() * 4)];
        const nt = getTile(Math.round(p.x) + dir.dx, Math.round(p.y) + dir.dy);
        if (nt && nt.road && nt.road !== 'road_highway') {
          p.tx = nt.x; p.ty = nt.y;
        }
      } else {
        p.x += ((p.tx - p.x) / d) * 0.42 * sDt;
        p.y += ((p.ty - p.y) / d) * 0.42 * sDt;
      }
    }
  }

  window.SkylineSim = {
    recomputeFields,
    syncTransitVehicles,
    stepSimulation,
    findRoadPath,
    hasAdjacentRoad,
    isRoadPassable,
    pushHistory
  };
})();
