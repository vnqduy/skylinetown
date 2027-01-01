/**
 * SkylineTown — Main Bootstrap, Input Controller & Game Loop
 */
(function () {
  const { State, getTile, getAnchorTile, inBounds, clearBuildingAt, saveToStorage, loadFromStorage } = window.SkylineState;
  const { getToolDef, BUILDINGS } = window.SkylineRegistry;
  const Render = window.SkylineRender;
  const Sim = window.SkylineSim;
  const UI = window.SkylineUI;
  const SFX = window.SkylineAudio;

  let isPanning = false;
  let isPainting = false;
  let lastPtr = { x: 0, y: 0 };
  let lastPaintedKey = '';

  function spend(cost) {
    if (State.mode !== 'economy') return true;
    if (State.money < cost) {
      UI.showToast('Not enough funds!');
      return false;
    }
    State.money -= cost;
    return true;
  }

  function applyToolAt(gx, gy) {
    if (!inBounds(gx, gy)) return;
    const t = getTile(gx, gy);
    if (!t) return;

    // Transit line stop selection mode takes priority
    if (State.editingLineId) {
      const line = State.transitLines.find(l => l.id === State.editingLineId);
      const anchor = getAnchorTile(gx, gy);
      if (line && anchor && anchor.building?.isStop) {
        if (anchor.building.stopType !== line.type) {
          UI.showToast(`Please select a ${line.type === 'metro' ? 'Metro Station' : 'Bus Stop'}!`);
          return;
        }
        const exists = line.stops.some(s => s.x === anchor.x && s.y === anchor.y);
        if (!exists) {
          line.stops.push({ x: anchor.x, y: anchor.y });
          State.dirtyStats = true;
          State.dirtySave = true;
          SFX.place();
          UI.renderTransitDrawer();
        }
      }
      return;
    }

    const def = getToolDef(State.activeTool);
    if (!def) return;

    if (def.id === 'inspect') {
      Render.setSelected({ x: gx, y: gy });
      UI.showInspect(gx, gy);
      SFX.ui();
      return;
    }

    if (def.id === 'bulldoze') {
      const anchor = getAnchorTile(gx, gy);
      let changed = false;
      if (anchor && anchor.building) { clearBuildingAt(anchor.x, anchor.y); changed = true; }
      if (t.road) { t.road = null; changed = true; }
      if (t.tunnel && State.overlay === 'tunnel') { t.tunnel = false; changed = true; }
      else if (t.tunnel && !t.road) { t.tunnel = false; changed = true; }
      if (t.rail) { t.rail = false; changed = true; }
      if (t.zone) { t.zone = null; changed = true; }
      if (t.decor) { t.decor = null; changed = true; }
      if (changed) {
        State.dirtyStats = true;
        State.dirtySave = true;
        State.dirtyMinimap = true;
        SFX.bulldoze();
      }
      return;
    }

    if (def.id === 'tree') {
      if (t.terrain === 'grass' && !t.road && !t.building && !t.partOf) {
        t.decor = t.decor === 'tree' ? 'trees' : 'tree';
        State.dirtyStats = true;
        State.dirtySave = true;
        SFX.place();
      }
      return;
    }

    if (def.id === 'water') {
      if (!t.building && !t.partOf) {
        t.terrain = 'water';
        t.decor = null;
        t.zone = null;
        State.dirtyStats = true;
        State.dirtySave = true;
        State.dirtyMinimap = true;
        SFX.water();
      }
      return;
    }

    if (def.id === 'grass') {
      t.terrain = 'grass';
      State.dirtyStats = true;
      State.dirtySave = true;
      State.dirtyMinimap = true;
      SFX.road();
      return;
    }

    if (def.kind === 'rail') {
      if (!t.rail && spend(def.cost || 40)) {
        t.rail = true;
        State.dirtyStats = true;
        State.dirtySave = true;
        State.dirtyMinimap = true;
        SFX.rail();
      }
      return;
    }

    if (def.kind === 'road') {
      if (def.tunnel) {
        if (!t.tunnel && spend(def.cost || 110)) {
          t.tunnel = true;
          State.dirtyStats = true;
          State.dirtySave = true;
          State.dirtyMinimap = true;
          SFX.tunnel();
        }
        return;
      }
      if (t.building || t.partOf) return;
      if (t.road !== def.id || (def.oneWay && t.roadDir !== State.roadDir)) {
        if (!spend(def.cost || 20)) return;
        t.road = def.id;
        t.roadDir = def.oneWay ? State.roadDir : 0;
        t.decor = null;
        t.zone = null;
        State.dirtyStats = true;
        State.dirtySave = true;
        State.dirtyMinimap = true;
        SFX.road();
      }
      return;
    }

    if (def.kind === 'zone') {
      if (t.terrain === 'water' || t.road || t.partOf) return;
      if (t.building && t.building.kind === 'building') return;
      if (t.zone && t.zone.type === def.zone && t.zone.density === def.density) return;
      if (!spend(def.cost || 30)) return;
      t.decor = null;
      t.zone = { type: def.zone, density: def.density };
      t.building = {
        kind: 'zone',
        id: def.id,
        zoneType: def.zone,
        density: def.density,
        level: 1,
        variant: Math.floor(Math.random() * 4),
        w: 1, h: 1,
        popBounce: 1.0
      };
      State.dirtyStats = true;
      State.dirtySave = true;
      State.dirtyMinimap = true;
      SFX.place();
      return;
    }

    if (def.kind === 'building') {
      const [fw, fh] = def.size || [1, 1];
      for (let dy = 0; dy < fh; dy++) {
        for (let dx = 0; dx < fw; dx++) {
          const sub = getTile(gx + dx, gy + dy);
          if (!sub || sub.terrain === 'water' || sub.building || sub.partOf) {
            UI.showToast(`Needs ${fw}×${fh} clear land tiles!`);
            return;
          }
          if (sub.road && !def.isRoundabout) {
            UI.showToast('Cannot place on top of a road!');
            return;
          }
        }
      }
      if (!spend(def.cost || 100)) return;
      const anchor = getTile(gx, gy);
      anchor.decor = null;
      anchor.zone = null;
      anchor.road = null;
      anchor.building = {
        kind: 'building',
        id: def.id,
        level: 1,
        variant: Math.floor(Math.random() * 3),
        w: fw, h: fh,
        isStop: !!def.stopType,
        stopType: def.stopType || null,
        popBounce: 1.0
      };
      for (let dy = 0; dy < fh; dy++) {
        for (let dx = 0; dx < fw; dx++) {
          if (dx === 0 && dy === 0) continue;
          const sub = getTile(gx + dx, gy + dy);
          sub.decor = null;
          sub.zone = null;
          sub.road = null;
          sub.partOf = { ax: gx, ay: gy };
        }
      }
      State.dirtyStats = true;
      State.dirtySave = true;
      State.dirtyMinimap = true;
      SFX.place();
    }
  }

  function setupInput(canvas, miniCanvas) {
    canvas.addEventListener('contextmenu', e => e.preventDefault());

    canvas.addEventListener('pointerdown', e => {
      canvas.setPointerCapture(e.pointerId);
      lastPtr = { x: e.clientX, y: e.clientY };

      const usePan = e.button === 1 || e.button === 2 || (State.activeTool === 'inspect' && !State.editingLineId);
      if (usePan) {
        isPanning = true;
        canvas.classList.add('panning');
        // Record click start so short clicks still inspect
        canvas._downPos = { x: e.clientX, y: e.clientY };
        return;
      }

      isPainting = true;
      lastPaintedKey = '';
      const iso = Render.screenToIso(e.clientX, e.clientY);
      applyToolAt(iso.x, iso.y);
      lastPaintedKey = `${iso.x},${iso.y}`;
    });

    canvas.addEventListener('pointermove', e => {
      const iso = Render.screenToIso(e.clientX, e.clientY);
      Render.setHover(inBounds(iso.x, iso.y) ? iso : null);

      if (isPanning) {
        const dx = e.clientX - lastPtr.x;
        const dy = e.clientY - lastPtr.y;
        State.cam.x -= dx / State.cam.zoom;
        State.cam.y -= dy / State.cam.zoom;
        lastPtr = { x: e.clientX, y: e.clientY };
        return;
      }

      if (isPainting) {
        const key = `${iso.x},${iso.y}`;
        if (key !== lastPaintedKey) {
          lastPaintedKey = key;
          const def = getToolDef(State.activeTool);
          // Only drag-paint continuous tools (roads, tunnels, rails, zones, basic brushes)
          if (def && def.kind !== 'building') {
            applyToolAt(iso.x, iso.y);
          }
        }
      }
    });

    canvas.addEventListener('pointerup', e => {
      if (isPanning && canvas._downPos) {
        const dist = Math.hypot(e.clientX - canvas._downPos.x, e.clientY - canvas._downPos.y);
        if (dist < 5 && State.activeTool === 'inspect') {
          const iso = Render.screenToIso(e.clientX, e.clientY);
          if (inBounds(iso.x, iso.y)) applyToolAt(iso.x, iso.y);
        }
        canvas._downPos = null;
      }
      isPanning = false;
      isPainting = false;
      canvas.classList.remove('panning');
    });

    canvas.addEventListener('wheel', e => {
      e.preventDefault();
      const factor = e.deltaY > 0 ? 0.88 : 1.12;
      State.cam.targetZoom = Math.max(0.28, Math.min(2.2, State.cam.targetZoom * factor));
    }, { passive: false });

    // Minimap click/drag to jump camera
    let miniDrag = false;
    const jumpMini = (e) => {
      const rect = miniCanvas.getBoundingClientRect();
      const gx = ((e.clientX - rect.left) / rect.width) * State.size;
      const gy = ((e.clientY - rect.top) / rect.height) * State.size;
      const w = Render.isoToWorld(gx, gy);
      State.cam.x = w.x;
      State.cam.y = w.y;
    };
    miniCanvas.addEventListener('pointerdown', e => { miniDrag = true; jumpMini(e); });
    window.addEventListener('pointermove', e => { if (miniDrag) jumpMini(e); });
    window.addEventListener('pointerup', () => { miniDrag = false; });

    // Keyboard shortcuts
    window.addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
      if (e.key === 'r' || e.key === 'R') {
        State.roadDir = (State.roadDir + 1) % 4;
        UI.updateToolHint();
        SFX.ui();
      } else if (e.key === ' ') {
        e.preventDefault();
        State.speed = State.speed === 0 ? 1 : 0;
        document.querySelectorAll('#speedGroup button').forEach(b => b.classList.toggle('active', Number(b.dataset.speed) === State.speed));
      } else if (e.key === 'Escape') {
        State.activeTool = 'inspect';
        State.editingLineId = null;
        UI.renderDock();
        UI.updateToolHint();
      }
    });

    window.addEventListener('resize', () => Render.resize());
    window.addEventListener('beforeunload', () => { if (State.dirtySave) saveToStorage(); });
  }

  function bootstrap() {
    const canvas = document.getElementById('gameCanvas');
    const miniCanvas = document.getElementById('minimapCanvas');
    Render.init(canvas, miniCanvas);

    const loaded = loadFromStorage();
    if (!loaded) {
      window.SkylineTerrain.generateNewMap('river_valley', 64, true);
    }

    UI.init();
    setupInput(canvas, miniCanvas);
    Sim.recomputeFields();
    Sim.syncTransitVehicles();
    Sim.pushHistory();
    UI.syncTopHUD();

    let lastTime = performance.now();
    let hudTimer = 0;
    let saveTimer = 0;

    function frame(now) {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      // Smooth zoom interpolation
      State.cam.zoom += (State.cam.targetZoom - State.cam.zoom) * Math.min(1, dt * 10);

      Sim.stepSimulation(dt);
      Render.draw();

      hudTimer += dt;
      if (hudTimer >= 0.4) {
        hudTimer = 0;
        UI.syncTopHUD();
      }

      saveTimer += dt;
      if (saveTimer >= 6.0 && State.dirtySave) {
        saveTimer = 0;
        saveToStorage();
      }

      requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);
  }

  window.addEventListener('DOMContentLoaded', bootstrap);
})();
