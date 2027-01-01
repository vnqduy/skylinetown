/**
 * SkylineTown — Culled Isometric Canvas 2D Renderer
 * Pastel diorama aesthetic, road hierarchy, tunnels, elevated metro viaducts,
 * multi-density skyscrapers, 2x2/3x3 landmarks, 10 data overlays, weather, minimap.
 */
(function () {
  const { State, getTile, getAnchorTile, inBounds } = window.SkylineState;
  const { ROADS, BUILDINGS, getToolDef } = window.SkylineRegistry;

  const TILE_W = 64;
  const TILE_H = 32;
  const HALF_W = TILE_W / 2;
  const HALF_H = TILE_H / 2;

  let canvas = null;
  let ctx = null;
  let miniCanvas = null;
  let miniCtx = null;
  let miniBgCanvas = null;
  let miniBgCtx = null;
  let hoverTile = null;
  let selectedTile = null;
  let rainDrops = [];

  function init(mainCanvas, minimapCanvas) {
    canvas = mainCanvas;
    ctx = canvas.getContext('2d');
    miniCanvas = minimapCanvas;
    miniCtx = minimapCanvas.getContext('2d');
    if (typeof document !== 'undefined' && document.createElement) {
      miniBgCanvas = document.createElement('canvas');
      miniBgCanvas.width = miniCanvas.width || 144;
      miniBgCanvas.height = miniCanvas.height || 144;
      miniBgCtx = miniBgCanvas.getContext ? miniBgCanvas.getContext('2d') : null;
    }
    resize();
    for (let i = 0; i < 120; i++) {
      rainDrops.push({ x: Math.random(), y: Math.random(), l: 10 + Math.random() * 14, s: 0.7 + Math.random() * 0.5 });
    }
  }

  function resize() {
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    canvas.style.width = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function isoToWorld(gx, gy) {
    return {
      x: (gx - gy) * HALF_W,
      y: (gx + gy) * HALF_H
    };
  }

  function worldToScreen(wx, wy) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    return {
      x: (wx - State.cam.x) * State.cam.zoom + w / 2,
      y: (wy - State.cam.y) * State.cam.zoom + h / 2
    };
  }

  function screenToIso(sx, sy) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const wx = (sx - w / 2) / State.cam.zoom + State.cam.x;
    const wy = (sy - h / 2) / State.cam.zoom + State.cam.y;
    const gx = Math.floor((wx / HALF_W + wy / HALF_H) / 2);
    const gy = Math.floor((wy / HALF_H - wx / HALF_W) / 2);
    return { x: gx, y: gy };
  }

  function isNightFactor() {
    const t = State.timeOfDay;
    if (t >= 0.78 || t < 0.14) return Math.min(1, t >= 0.78 ? (t - 0.78) / 0.12 : 1 - t / 0.14);
    return 0;
  }

  function isSunsetFactor() {
    const t = State.timeOfDay;
    if (t >= 0.62 && t <= 0.84) return Math.sin(((t - 0.62) / 0.22) * Math.PI);
    return 0;
  }

  function drawDiamond(wx, wy, w = HALF_W, h = HALF_H, fill, stroke = null, lw = 1) {
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.lineTo(wx + w, wy + h);
    ctx.lineTo(wx, wy + h * 2);
    ctx.lineTo(wx - w, wy + h);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
  }

  // Draw extruded isometric box anchored at front-bottom diamond of footprint (fw x fh tiles)
  function drawIsoBox(wx, wy, fw, fh, height, topCol, leftCol, rightCol, night = 0, windows = null) {
    const rx = wx + fw * HALF_W;
    const ry = wy + fw * HALF_H;
    const lx = wx - fh * HALF_W;
    const ly = wy + fh * HALF_H;
    const bx = wx + (fw - fh) * HALF_W;
    const by = wy + (fw + fh) * HALF_H;

    // Left face
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(bx, by);
    ctx.lineTo(bx, by - height);
    ctx.lineTo(lx, ly - height);
    ctx.closePath();
    ctx.fillStyle = leftCol;
    ctx.fill();

    // Right face
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(rx, ry);
    ctx.lineTo(rx, ry - height);
    ctx.lineTo(bx, by - height);
    ctx.closePath();
    ctx.fillStyle = rightCol;
    ctx.fill();

    // Top face
    ctx.beginPath();
    ctx.moveTo(wx, wy - height);
    ctx.lineTo(rx, ry - height);
    ctx.lineTo(bx, by - height);
    ctx.lineTo(lx, ly - height);
    ctx.closePath();
    ctx.fillStyle = topCol;
    ctx.fill();

    // Subtle crisp architectural outline
    ctx.strokeStyle = 'rgba(30,42,56,0.12)';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // Simple procedural windows on front faces
    if (windows && height >= 14) {
      const rows = Math.max(1, Math.min(windows.rows || Math.floor(height / 8), 10));
      const colsL = Math.max(1, windows.cols || Math.round(fh * 2));
      const colsR = Math.max(1, windows.cols || Math.round(fw * 2));
      const litCol = night > 0.25 ? '#ffe79a' : (windows.dayColor || 'rgba(235,248,255,0.68)');
      const darkCol = night > 0.25 ? 'rgba(38,48,68,0.65)' : 'rgba(55,78,104,0.28)';

      for (let r = 0; r < rows; r++) {
        const yFrac = (r + 0.55) / (rows + 0.4);
        const hOff = height * yFrac;
        for (let c = 0; c < colsL; c++) {
          const u = (c + 0.5) / colsL;
          const px = lx + (bx - lx) * u;
          const py = ly + (by - ly) * u - hOff;
          const isLit = ((r * 7 + c * 13 + Math.round(wx)) % 5 !== 0) || night > 0.6;
          ctx.fillStyle = isLit ? litCol : darkCol;
          ctx.fillRect(px - 1.4, py - 1.8, 2.8, 3.2);
        }
        for (let c = 0; c < colsR; c++) {
          const u = (c + 0.5) / colsR;
          const px = bx + (rx - bx) * u;
          const py = by + (ry - by) * u - hOff;
          const isLit = ((r * 11 + c * 5 + Math.round(wy)) % 4 !== 0);
          ctx.fillStyle = isLit ? litCol : darkCol;
          ctx.fillRect(px - 1.4, py - 1.8, 2.8, 3.2);
        }
      }
    }
  }

  function getOverlayTint(t) {
    const ov = State.overlay;
    if (ov === 'none') return null;
    if (ov === 'power') return t.power ? 'rgba(250,204,21,0.38)' : 'rgba(30,41,59,0.28)';
    if (ov === 'water') return t.water ? 'rgba(56,189,248,0.4)' : 'rgba(30,41,59,0.25)';
    if (ov === 'transit') {
      if (t.transit > 60) return 'rgba(34,197,94,0.45)';
      if (t.transit > 25) return 'rgba(134,239,172,0.38)';
      if (t.transit > 0) return 'rgba(253,224,71,0.3)';
      return null;
    }
    if (ov === 'happiness') {
      const h = t.happiness;
      return h >= 72 ? 'rgba(34,197,94,0.42)' : h >= 50 ? 'rgba(250,204,21,0.36)' : 'rgba(239,68,68,0.38)';
    }
    if (ov === 'landvalue') {
      const v = t.landValue;
      return v >= 70 ? 'rgba(168,85,247,0.45)' : v >= 45 ? 'rgba(59,130,246,0.36)' : 'rgba(148,163,184,0.2)';
    }
    if (ov === 'pollution') {
      if (t.pollution > 45) return 'rgba(185,28,28,0.5)';
      if (t.pollution > 20) return 'rgba(249,115,22,0.4)';
      if (t.pollution > 5) return 'rgba(250,204,21,0.25)';
      return null;
    }
    if (ov === 'civic') {
      const c = t.civic + t.safety * 0.5;
      if (c > 55) return 'rgba(14,165,233,0.42)';
      if (c > 20) return 'rgba(125,211,252,0.34)';
      return null;
    }
    return null;
  }

  function drawRoadTile(t, wx, wy, night) {
    const rd = ROADS[t.road];
    if (!rd) return;
    const isBridge = t.terrain === 'water';
    const cx = wx, cy = wy + HALF_H;

    // Neighbor connections (including adjacent roundabouts)
    const hasRoadLink = (nx, ny) => {
      const nt = getTile(nx, ny);
      if (!nt) return false;
      if (nt.road) return true;
      const anc = getAnchorTile(nx, ny);
      return !!(anc && anc.building && BUILDINGS[anc.building.id]?.isRoundabout);
    };
    const hasE = hasRoadLink(t.x + 1, t.y);
    const hasS = hasRoadLink(t.x, t.y + 1);
    const hasW = hasRoadLink(t.x - 1, t.y);
    const hasN = hasRoadLink(t.x, t.y - 1);

    // Base sidewalk / bridge deck
    drawDiamond(wx, wy, HALF_W, HALF_H, isBridge ? '#c8c3b8' : (rd.sidewalk || '#d8dad6'));

    const widthFrac = rd.lanes >= 6 ? 0.72 : rd.lanes >= 4 ? 0.58 : 0.44;
    ctx.strokeStyle = rd.color;
    ctx.lineCap = 'butt';
    ctx.lineWidth = TILE_H * widthFrac;

    const drawArm = (dx, dy) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + dx, cy + dy);
      ctx.stroke();
    };

    // Center hub
    drawDiamond(wx, wy + HALF_H * (1 - widthFrac), HALF_W * widthFrac, HALF_H * widthFrac, rd.color);
    if (hasE) drawArm(HALF_W * 0.5, HALF_H * 0.5);
    if (hasS) drawArm(-HALF_W * 0.5, HALF_H * 0.5);
    if (hasW) drawArm(-HALF_W * 0.5, -HALF_H * 0.5);
    if (hasN) drawArm(HALF_W * 0.5, -HALF_H * 0.5);

    // Median / lane markings
    if (rd.median && (hasE || hasW || hasN || hasS)) {
      ctx.strokeStyle = '#6da67e';
      ctx.lineWidth = 2.6;
      if (hasE || hasW) {
        if (hasE) drawArm(HALF_W * 0.5, HALF_H * 0.5);
        if (hasW) drawArm(-HALF_W * 0.5, -HALF_H * 0.5);
      }
      if (hasN || hasS) {
        if (hasS) drawArm(-HALF_W * 0.5, HALF_H * 0.5);
        if (hasN) drawArm(HALF_W * 0.5, -HALF_H * 0.5);
      }
    } else if (rd.highway) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 4]);
      if (hasE) drawArm(HALF_W * 0.5, HALF_H * 0.5);
      if (hasS) drawArm(-HALF_W * 0.5, HALF_H * 0.5);
      if (hasW) drawArm(-HALF_W * 0.5, -HALF_H * 0.5);
      if (hasN) drawArm(HALF_W * 0.5, -HALF_H * 0.5);
      ctx.setLineDash([]);
    }

    // One-way directional chevron
    if (rd.oneWay) {
      const vecs = [
        [HALF_W * 0.25, HALF_H * 0.25],
        [-HALF_W * 0.25, HALF_H * 0.25],
        [-HALF_W * 0.25, -HALF_H * 0.25],
        [HALF_W * 0.25, -HALF_H * 0.25]
      ];
      const v = vecs[t.roadDir || 0];
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(cx + v[0], cy + v[1]);
      ctx.lineTo(cx - v[1] * 0.5, cy + v[0] * 0.5);
      ctx.lineTo(cx + v[1] * 0.5, cy - v[0] * 0.5);
      ctx.closePath();
      ctx.fill();
    }

    // Bridge side rails
    if (isBridge) {
      ctx.strokeStyle = '#ebe6dc';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(wx - HALF_W, wy + HALF_H);
      ctx.lineTo(wx, wy + TILE_H);
      ctx.lineTo(wx + HALF_W, wy + HALF_H);
      ctx.stroke();
    }

    // Traffic heatmap overlay on roads
    if (State.overlay === 'traffic') {
      const load = t.trafficLoad / (rd.capacity || 20);
      const col = load > 0.75 ? 'rgba(239,68,68,0.75)' : load > 0.35 ? 'rgba(245,158,11,0.7)' : 'rgba(34,197,94,0.65)';
      drawDiamond(wx, wy + HALF_H * 0.25, HALF_W * 0.75, HALF_H * 0.75, col);
    }

    // Subtle streetlights at night
    if (night > 0.35 && ((t.x + t.y) % 2 === 0)) {
      ctx.fillStyle = `rgba(255, 224, 150, ${0.42 * night})`;
      ctx.beginPath();
      ctx.arc(cx, cy - 3, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawTunnelSegment(t, wx, wy, xray) {
    const cx = wx, cy = wy + HALF_H;
    const hasE = !!getTile(t.x + 1, t.y)?.tunnel;
    const hasS = !!getTile(t.x, t.y + 1)?.tunnel;
    const hasW = !!getTile(t.x - 1, t.y)?.tunnel;
    const hasN = !!getTile(t.x, t.y - 1)?.tunnel;

    ctx.save();
    ctx.strokeStyle = xray ? '#38bdf8' : 'rgba(71,85,105,0.55)';
    ctx.lineWidth = xray ? 10 : 7;
    ctx.setLineDash([5, 4]);
    const arm = (dx, dy) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + dx, cy + dy);
      ctx.stroke();
    };
    if (hasE) arm(HALF_W * 0.5, HALF_H * 0.5);
    if (hasS) arm(-HALF_W * 0.5, HALF_H * 0.5);
    if (hasW) arm(-HALF_W * 0.5, -HALF_H * 0.5);
    if (hasN) arm(HALF_W * 0.5, -HALF_H * 0.5);
    ctx.setLineDash([]);

    // Portal ring when connecting directly to surface road
    if (t.road) {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 8, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawTree(wx, wy, dense = false) {
    const cx = wx, cy = wy + HALF_H;
    const offsets = dense ? [[-7, -1], [7, 2], [0, -5]] : [[0, 0]];
    for (const [ox, oy] of offsets) {
      ctx.fillStyle = 'rgba(30,50,40,0.16)';
      ctx.beginPath();
      ctx.ellipse(cx + ox + 2, cy + oy + 2, 6, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7c5c43';
      ctx.fillRect(cx + ox - 1.2, cy + oy - 6, 2.4, 7);
      ctx.fillStyle = dense ? '#4e9b6f' : '#63b37d';
      ctx.beginPath();
      ctx.arc(cx + ox, cy + oy - 10, dense ? 6.5 : 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#84cfa0';
      ctx.beginPath();
      ctx.arc(cx + ox - 2, cy + oy - 12, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawZoneBuilding(b, wx, wy, night) {
    const bounce = b.popBounce ? Math.sin(b.popBounce * Math.PI) * 0.22 : 0;
    const scaleY = 1 + bounce;
    const d = b.density || 1;
    const lv = b.level || 1;
    const v = b.variant || 0;

    if (b.zoneType === 'R') {
      const palettes = [
        ['#f6e6d9', '#e5c9b8', '#cfb09f'],
        ['#e6eff5', '#c5d7e5', '#aec4d6'],
        ['#f3ecd8', '#e0d3b2', '#c8b895'],
        ['#f4e1e6', '#e0c0ca', '#c9a6b1']
      ];
      const p = palettes[v % palettes.length];
      const baseH = d === 3 ? (42 + lv * 24) : d === 2 ? (22 + lv * 12) : (12 + lv * 5);
      const h = baseH * scaleY;
      drawIsoBox(wx, wy + 2, 0.84, 0.84, h, p[0], p[1], p[2], night, { rows: Math.floor(h / 7), cols: d >= 2 ? 3 : 2 });
      // Rooftop garden or pitched roof (properly centered on 0.84 box top)
      if (d >= 2 && lv >= 2) {
        drawDiamond(wx, wy + 2 - h + (0.84 - 0.56) * HALF_H, HALF_W * 0.56, HALF_H * 0.56, '#7bc48a');
      } else if (d === 1) {
        drawDiamond(wx, wy + 2 - h + (0.84 - 0.68) * HALF_H, HALF_W * 0.68, HALF_H * 0.68, '#d87d63');
      }
    } else if (b.zoneType === 'C') {
      const palettes = [
        ['#d7ecfa', '#99c4e6', '#72a3cb'],
        ['#d9f0ee', '#91ccc6', '#6cb0a9'],
        ['#ebe3fb', '#c0aee8', '#9c88ca'],
        ['#fce7d2', '#f0be8e', '#d69f6b']
      ];
      const p = palettes[v % palettes.length];
      const baseH = d === 3 ? (56 + lv * 28) : d === 2 ? (26 + lv * 14) : (14 + lv * 6);
      const h = baseH * scaleY;
      drawIsoBox(wx, wy + 2, 0.86, 0.86, h, p[0], p[1], p[2], night, { rows: Math.floor(h / 7), cols: 3, dayColor: 'rgba(235,250,255,0.85)' });
      // Setback crown centered on skyscraper roof
      if (d === 3 && lv >= 2) {
        drawIsoBox(wx, wy + 2 - h + (0.86 - 0.52) * HALF_H, 0.52, 0.52, 16 * scaleY, '#f0f7ff', '#9fc8ea', '#76a4cc', night, { rows: 2, cols: 2 });
      }
      if (night > 0.3 && d >= 2) {
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(wx, wy + 2 - h + 0.86 * HALF_H - (d === 3 && lv >= 2 ? 18 : 2), 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Clean industrial / solar workshop
      const h = (d === 3 ? 28 : d === 2 ? 20 : 14) * scaleY;
      drawIsoBox(wx, wy + 2, 0.88, 0.88, h, '#d7dee3', '#b8c3cc', '#98a6b2', night, { rows: 1, cols: 2 });
      // Solar panels centered on roof
      drawDiamond(wx, wy + 2 - h + (0.88 - 0.54) * HALF_H, HALF_W * 0.54, HALF_H * 0.54, '#3b6fa8');
      if (d >= 2) {
        // Clean small vent stack
        drawIsoBox(wx + 8, wy - h + 8, 0.16, 0.16, 12, '#e2e8f0', '#cbd5e1', '#94a3b8');
      }
    }
  }

  function drawSpecialBuilding(t, wx, wy, night) {
    const b = t.building;
    const def = BUILDINGS[b.id];
    const fw = b.w || 1;
    const fh = b.h || 1;
    const custom = window.SkylineAPI.getCustomDrawer(b.id);
    if (custom) { custom(ctx, wx, wy, fw, fh, night); return; }

    // Footprint base plaza
    const plazaCol = b.id.includes('park') ? '#8fd19a' : b.id === 'road_roundabout' ? '#cfd4ce' : '#e6e8e4';
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.lineTo(wx + fw * HALF_W, wy + fw * HALF_H);
    ctx.lineTo(wx + (fw - fh) * HALF_W, wy + (fw + fh) * HALF_H);
    ctx.lineTo(wx - fh * HALF_W, wy + fh * HALF_H);
    ctx.closePath();
    ctx.fillStyle = plazaCol;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.08)';
    ctx.stroke();

    const cx = wx + (fw - fh) * HALF_W * 0.5;
    const cy = wy + (fw + fh) * HALF_H * 0.5;

    switch (b.id) {
      case 'road_roundabout': {
        ctx.fillStyle = '#5c6672';
        ctx.beginPath(); ctx.ellipse(cx, cy, 44, 22, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#73be84';
        ctx.beginPath(); ctx.ellipse(cx, cy, 20, 10, 0, 0, Math.PI * 2); ctx.fill();
        drawTree(cx, cy - 10, false);
        break;
      }
      case 'bus_stop': {
        drawIsoBox(wx, wy + 8, 0.48, 0.48, 11, '#fbbf24', '#f59e0b', '#d97706');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx - 2, cy - 16, 4, 4);
        break;
      }
      case 'metro_station': {
        drawIsoBox(wx, wy + 2, 0.85, 0.85, 22, '#93c5fd', '#60a5fa', '#3b82f6', night, { rows: 2, cols: 3 });
        drawIsoBox(wx, wy + 2 - 22 + (0.85 - 0.55) * HALF_H, 0.55, 0.55, 5, '#1e3a8a', '#2563eb', '#1d4ed8');
        break;
      }
      case 'grand_station': {
        drawIsoBox(wx, wy + 4, 1.85, 1.85, 32, '#dbeafe', '#93c5fd', '#60a5fa', night, { rows: 3, cols: 5 });
        ctx.fillStyle = '#3b82f6';
        ctx.beginPath(); ctx.ellipse(cx, cy - 26, 32, 16, 0, Math.PI, Math.PI * 2); ctx.fill();
        break;
      }
      case 'park_small': {
        drawTree(cx - 8, cy - 6, false);
        drawTree(cx + 8, cy - 4, false);
        ctx.fillStyle = '#7dd3fc';
        ctx.beginPath(); ctx.ellipse(cx, cy + 4, 7, 3.5, 0, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'park_central': {
        ctx.fillStyle = '#6ec8e8';
        ctx.beginPath(); ctx.ellipse(cx, cy + 2, 28, 14, 0, 0, Math.PI * 2); ctx.fill();
        drawTree(cx - 26, cy - 10, true);
        drawTree(cx + 26, cy - 8, true);
        drawTree(cx - 4, cy - 24, false);
        drawTree(cx + 10, cy + 8, false);
        break;
      }
      case 'stadium': {
        // Big 3x3 oval arena with night floodlights
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath(); ctx.ellipse(cx, cy, 78, 39, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath(); ctx.ellipse(cx, cy - 12, 78, 39, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#4ade80';
        ctx.beginPath(); ctx.ellipse(cx, cy - 12, 46, 22, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.ellipse(cx, cy - 12, 40, 19, 0, 0, Math.PI * 2); ctx.stroke();
        // Floodlights
        if (night > 0.25) {
          ctx.fillStyle = `rgba(255,250,200,${0.32 * night})`;
          ctx.beginPath(); ctx.ellipse(cx, cy - 12, 56, 28, 0, 0, Math.PI * 2); ctx.fill();
        }
        break;
      }
      case 'school':
        drawIsoBox(wx, wy + 2, 0.85, 0.85, 22, '#fde68a', '#f5c678', '#d9a452', night, { rows: 2, cols: 3 });
        break;
      case 'university':
        drawIsoBox(wx, wy + 4, 1.8, 1.8, 28, '#f5d0a9', '#e2b07e', '#c9935f', night, { rows: 3, cols: 4 });
        drawIsoBox(cx, cy - 30, 0.4, 0.4, 24, '#cbd5e1', '#94a3b8', '#64748b');
        break;
      case 'clinic':
        drawIsoBox(wx, wy + 2, 0.85, 0.85, 20, '#fef2f2', '#fee2e2', '#fecaca', night, { rows: 2, cols: 2 });
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(cx - 2, cy - 28, 4, 10);
        ctx.fillRect(cx - 5, cy - 25, 10, 4);
        break;
      case 'hospital':
        drawIsoBox(wx, wy + 4, 1.85, 1.85, 44, '#f8fafc', '#e2e8f0', '#cbd5e1', night, { rows: 5, cols: 4 });
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(cx - 3, cy - 52, 6, 16);
        ctx.fillRect(cx - 8, cy - 47, 16, 6);
        // Helipad H
        ctx.strokeStyle = '#334155'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(cx + 12, cy - 40, 9, 4.5, 0, 0, Math.PI * 2); ctx.stroke();
        break;
      case 'library':
        drawIsoBox(wx, wy + 2, 0.85, 0.85, 24, '#ddd6fe', '#c4b5fd', '#a78bfa', night, { rows: 2, cols: 3 });
        break;
      case 'market':
        drawIsoBox(wx, wy + 2, 0.88, 0.88, 22, '#fed7aa', '#fdba74', '#fb923c', night, { rows: 2, cols: 3 });
        break;
      case 'cultural_center':
        drawIsoBox(wx, wy + 4, 1.8, 1.8, 24, '#fce7f3', '#f9a8d4', '#ec4899', night, { rows: 2, cols: 4 });
        ctx.fillStyle = '#fdf2f8';
        ctx.beginPath(); ctx.ellipse(cx, cy - 20, 26, 15, 0, Math.PI, Math.PI * 2); ctx.fill();
        break;
      case 'police':
        drawIsoBox(wx, wy + 2, 0.85, 0.85, 24, '#dbeafe', '#60a5fa', '#2563eb', night, { rows: 2, cols: 2 });
        break;
      case 'fire':
        drawIsoBox(wx, wy + 2, 0.85, 0.85, 22, '#fee2e2', '#f87171', '#dc2626', night, { rows: 2, cols: 2 });
        break;
      case 'wind_solar': {
        drawDiamond(wx, wy + 6, HALF_W * 0.65, HALF_H * 0.65, '#3b82f6');
        ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - 36); ctx.stroke();
        const ang = State.simTick * 2.2 + t.x;
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.2;
        for (let k = 0; k < 3; k++) {
          const a = ang + (k * Math.PI * 2) / 3;
          ctx.beginPath();
          ctx.moveTo(cx, cy - 36);
          ctx.lineTo(cx + Math.cos(a) * 14, cy - 36 + Math.sin(a) * 14);
          ctx.stroke();
        }
        break;
      }
      case 'power_plant':
        drawIsoBox(wx, wy + 4, 1.85, 1.85, 30, '#e2e8f0', '#cbd5e1', '#94a3b8', night, { rows: 2, cols: 3 });
        drawIsoBox(cx - 10, cy - 28, 0.45, 0.45, 28, '#fef08a', '#facc15', '#eab308');
        drawIsoBox(cx + 12, cy - 24, 0.35, 0.35, 34, '#e2e8f0', '#cbd5e1', '#94a3b8');
        break;
      case 'water_tower':
        ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - 6, cy + 2); ctx.lineTo(cx - 4, cy - 18);
        ctx.moveTo(cx + 6, cy + 2); ctx.lineTo(cx + 4, cy - 18);
        ctx.stroke();
        drawIsoBox(wx, wy + 8 - 18, 0.5, 0.5, 14, '#7dd3fc', '#38bdf8', '#0284c7');
        break;
      case 'water_pump':
        drawIsoBox(wx, wy + 2, 0.84, 0.84, 18, '#bae6fd', '#38bdf8', '#0369a1');
        break;
      case 'waste_recycle':
        drawIsoBox(wx, wy + 2, 0.86, 0.86, 18, '#bbf7d0', '#4ade80', '#16a34a');
        break;
      default:
        drawIsoBox(wx, wy + 2, fw * 0.85, fh * 0.85, 24, '#e2e8f0', '#cbd5e1', '#94a3b8', night);
    }
  }

  function drawElevatedRail(t, wx, wy) {
    const cx = wx, cy = wy + HALF_H;
    const elev = 22;
    const hasRailAt = (nx, ny) => {
      const nt = getTile(nx, ny);
      if (!nt) return false;
      if (nt.rail) return true;
      const anc = getAnchorTile(nx, ny);
      return !!(anc && anc.building?.stopType === 'metro');
    };
    const hasE = hasRailAt(t.x + 1, t.y);
    const hasS = hasRailAt(t.x, t.y + 1);
    const hasW = hasRailAt(t.x - 1, t.y);
    const hasN = hasRailAt(t.x, t.y - 1);

    // Pillar
    if ((t.x + t.y) % 2 === 0 || t.terrain === 'water') {
      ctx.strokeStyle = '#b4bcc4';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx, cy + 2);
      ctx.lineTo(cx, cy - elev + 2);
      ctx.stroke();
    }

    ctx.strokeStyle = '#9aa5b1';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    const arm = (dx, dy) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy - elev);
      ctx.lineTo(cx + dx, cy - elev + dy);
      ctx.stroke();
    };
    if (hasE) arm(HALF_W * 0.52, HALF_H * 0.52);
    if (hasS) arm(-HALF_W * 0.52, HALF_H * 0.52);
    if (hasW) arm(-HALF_W * 0.52, -HALF_H * 0.52);
    if (hasN) arm(HALF_W * 0.52, -HALF_H * 0.52);

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    if (hasE) arm(HALF_W * 0.52, HALF_H * 0.52);
    if (hasS) arm(-HALF_W * 0.52, HALF_H * 0.52);
    if (hasW) arm(-HALF_W * 0.52, -HALF_H * 0.52);
    if (hasN) arm(HALF_W * 0.52, -HALF_H * 0.52);
  }

  function drawTransitLineRoutes() {
    if (State.overlay !== 'transit' && !State.editingLineId) return;
    ctx.save();
    for (const line of State.transitLines) {
      if (line.stops.length === 0) continue;
      ctx.strokeStyle = line.color;
      ctx.lineWidth = State.editingLineId === line.id ? 5 : 3.5;
      ctx.beginPath();
      line.stops.forEach((s, idx) => {
        const w = isoToWorld(s.x, s.y);
        const yOff = line.type === 'metro' ? -10 : 12;
        if (idx === 0) ctx.moveTo(w.x, w.y + yOff);
        else ctx.lineTo(w.x, w.y + yOff);
      });
      ctx.stroke();

      for (const s of line.stops) {
        const w = isoToWorld(s.x, s.y);
        const yOff = line.type === 'metro' ? -10 : 12;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(w.x, w.y + yOff, 6, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = line.color; ctx.lineWidth = 2.5; ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawCoverageRing(tx, ty, radius, color = 'rgba(63,138,124,0.22)') {
    const w = isoToWorld(tx, ty);
    ctx.save();
    ctx.fillStyle = color;
    ctx.strokeStyle = 'rgba(63,138,124,0.65)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(w.x, w.y + HALF_H, radius * HALF_W * 0.95, radius * HALF_H * 0.95, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function draw() {
    if (!ctx) return;
    const W = window.innerWidth;
    const H = window.innerHeight;
    const night = isNightFactor();
    const sunset = isSunsetFactor();

    // Smooth sky background
    const sky = night > 0.5 ? '#1b2436' : sunset > 0.35 ? '#f2c6a9' : '#d6ebe6';
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(State.cam.zoom, State.cam.zoom);
    ctx.translate(-State.cam.x, -State.cam.y);

    // Compute visible tile bounds (frustum culling for 60fps on 64x64–128x128)
    const c1 = screenToIso(0, 0);
    const c2 = screenToIso(W, 0);
    const c3 = screenToIso(0, H);
    const c4 = screenToIso(W, H);
    const pad = 6;
    const minX = Math.max(0, Math.min(c1.x, c2.x, c3.x, c4.x) - pad);
    const maxX = Math.min(State.size - 1, Math.max(c1.x, c2.x, c3.x, c4.x) + pad);
    const minY = Math.max(0, Math.min(c1.y, c2.y, c3.y, c4.y) - pad);
    const maxY = Math.min(State.size - 1, Math.max(c1.y, c2.y, c3.y, c4.y) + pad);

    const tunnelOverlay = State.overlay === 'tunnel';

    // 1. Ground terrain + roads + tunnels (painter's order)
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const t = State.tiles[y][x];
        const w = isoToWorld(x, y);

        let fill;
        if (t.terrain === 'water') {
          const wave = Math.sin(State.simTick * 2.1 + x * 0.8 + y * 0.5) * 6;
          fill = `rgb(${115 + wave}, ${191 + wave}, ${212 + wave * 0.5})`;
        } else if (t.terrain === 'sand') {
          fill = '#ead9b7';
        } else {
          const g = Math.round(t.elev * 9);
          fill = `rgb(${168 + g}, ${213 + g}, ${156 + g})`;
        }

        drawDiamond(w.x, w.y, HALF_W, HALF_H, fill, 'rgba(0,0,0,0.035)', 0.6);

        // Subtle zone tint when empty
        if (t.zone && !t.building && !t.road) {
          const zCol = t.zone.type === 'R' ? 'rgba(74,222,128,0.34)' : t.zone.type === 'C' ? 'rgba(96,165,250,0.36)' : 'rgba(251,191,36,0.36)';
          drawDiamond(w.x, w.y, HALF_W, HALF_H, zCol);
        }

        if (t.road) {
          if (tunnelOverlay) ctx.globalAlpha = 0.35;
          drawRoadTile(t, w.x, w.y, night);
          ctx.globalAlpha = 1;
        }
        if (t.tunnel) {
          drawTunnelSegment(t, w.x, w.y, tunnelOverlay);
        }

        const ovCol = getOverlayTint(t);
        if (ovCol) drawDiamond(w.x, w.y, HALF_W, HALF_H, ovCol);
      }
    }

    // 2. Cars & Buses on ground roads
    for (const c of State.cars) {
      if (c.inTunnel && !tunnelOverlay) continue;
      const w = isoToWorld(c.x, c.y);
      ctx.fillStyle = c.inTunnel ? '#38bdf8' : c.color;
      ctx.beginPath();
      ctx.ellipse(w.x, w.y + HALF_H, 4.4, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
      if (night > 0.35 && !c.inTunnel) {
        ctx.fillStyle = 'rgba(255,244,180,0.75)';
        ctx.beginPath();
        ctx.arc(w.x + 2, w.y + HALF_H, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (const b of State.buses) {
      const w = isoToWorld(b.x, b.y);
      ctx.fillStyle = b.color;
      ctx.fillRect(w.x - 5.5, w.y + HALF_H - 4.5, 11, 6.2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(w.x - 3.5, w.y + HALF_H - 3.5, 7, 2);
    }

    // Pedestrians
    for (const p of State.peds) {
      const w = isoToWorld(p.x, p.y);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(w.x + p.side * 9, w.y + HALF_H - 1, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Trees & Buildings (proper front-corner depth sort for 1x1, 2x2 & 3x3 structures)
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const t = State.tiles[y][x];
        const w = isoToWorld(x, y);
        if (tunnelOverlay) ctx.globalAlpha = 0.22;

        if (!t.road && !t.building && !t.partOf && t.decor) {
          if (t.decor === 'tree') drawTree(w.x, w.y, false);
          else if (t.decor === 'trees') drawTree(w.x, w.y, true);
          else if (t.decor === 'flower') {
            ctx.fillStyle = '#fda4af';
            ctx.beginPath(); ctx.arc(w.x - 4, w.y + HALF_H, 2, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#fde047';
            ctx.beginPath(); ctx.arc(w.x + 5, w.y + HALF_H - 2, 2, 0, Math.PI * 2); ctx.fill();
          }
        }
        // Single-tile building draws at its own tile; multi-tile draws when reaching its frontmost corner (ax+w-1, ay+h-1)
        const anc = t.partOf ? getTile(t.partOf.ax, t.partOf.ay) : t;
        if (anc && anc.building) {
          const b = anc.building;
          const bw = b.w || 1;
          const bh = b.h || 1;
          if (x === anc.x + bw - 1 && y === anc.y + bh - 1) {
            const aw = isoToWorld(anc.x, anc.y);
            if (b.kind === 'zone') drawZoneBuilding(b, aw.x, aw.y, night);
            else drawSpecialBuilding(anc, aw.x, aw.y, night);
          }
        }
        ctx.globalAlpha = 1;
      }
    }

    // 4. Elevated Metro Rail viaducts & multi-car trains (drawn above ground!)
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const t = State.tiles[y][x];
        const anc = getAnchorTile(x, y);
        if (!t.rail && anc?.building?.stopType !== 'metro') continue;
        const w = isoToWorld(x, y);
        drawElevatedRail(t, w.x, w.y);
      }
    }
    for (const tr of State.trains) {
      const w = isoToWorld(tr.x, tr.y);
      for (let car = 0; car < 3; car++) {
        const ox = (car - 1) * 7;
        ctx.fillStyle = tr.color;
        ctx.fillRect(w.x - 5 + ox, w.y + HALF_H - 26, 10, 6);
        ctx.fillStyle = night > 0.25 ? '#fef08a' : '#e0f2fe';
        ctx.fillRect(w.x - 3 + ox, w.y + HALF_H - 24, 6, 2);
      }
    }

    // 5. Transit route overlay lines
    drawTransitLineRoutes();

    // 6. Selected tile / Hover ghost + coverage halo
    if (selectedTile && inBounds(selectedTile.x, selectedTile.y)) {
      const w = isoToWorld(selectedTile.x, selectedTile.y);
      drawDiamond(w.x, w.y, HALF_W, HALF_H, 'rgba(63,138,124,0.18)', '#3f8a7c', 2.2);
    }
    if (hoverTile && inBounds(hoverTile.x, hoverTile.y)) {
      const def = getToolDef(State.activeTool);
      const [fw, fh] = def?.size || [1, 1];
      if (def?.radius) drawCoverageRing(hoverTile.x + fw * 0.5 - 0.5, hoverTile.y + fh * 0.5 - 0.5, def.radius);
      const w = isoToWorld(hoverTile.x, hoverTile.y);
      ctx.beginPath();
      ctx.moveTo(w.x, w.y);
      ctx.lineTo(w.x + fw * HALF_W, w.y + fw * HALF_H);
      ctx.lineTo(w.x + (fw - fh) * HALF_W, w.y + (fw + fh) * HALF_H);
      ctx.lineTo(w.x - fh * HALF_W, w.y + fh * HALF_H);
      ctx.closePath();
      ctx.fillStyle = State.activeTool === 'bulldoze' ? 'rgba(239,68,68,0.28)' : 'rgba(63,138,124,0.28)';
      ctx.fill();
      ctx.strokeStyle = State.activeTool === 'bulldoze' ? '#ef4444' : '#3f8a7c';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.restore();

    // 7. Ambient sunset/night tint & weather (screen space)
    if (sunset > 0.05) {
      ctx.fillStyle = `rgba(255, 145, 77, ${0.14 * sunset})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (night > 0.05) {
      ctx.fillStyle = `rgba(18, 28, 56, ${0.34 * night})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (State.weather === 'rain') {
      ctx.strokeStyle = 'rgba(210,235,255,0.45)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (const r of rainDrops) {
        r.y = (r.y + 0.022 * r.s) % 1;
        r.x = (r.x - 0.004 * r.s + 1) % 1;
        const rx = r.x * W;
        const ry = r.y * H;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 4, ry + r.l);
      }
      ctx.stroke();
    } else if (State.weather === 'fog') {
      ctx.fillStyle = 'rgba(226, 236, 240, 0.28)';
      ctx.fillRect(0, 0, W, H);
    }

    renderMinimap();
  }

  function renderMinimap() {
    if (!miniCtx || !miniCanvas) return;
    const MW = miniCanvas.width;
    const MH = miniCanvas.height;
    const N = State.size;
    const step = MW / N;

    if (State.dirtyMinimap) {
      const target = miniBgCtx || miniCtx;
      target.clearRect(0, 0, MW, MH);
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const t = State.tiles[y][x];
          let col = '#a2d39c';
          if (t.terrain === 'water') col = '#6bbcd4';
          else if (t.terrain === 'sand') col = '#e8d6b2';
          const anc = t.partOf ? getTile(t.partOf.ax, t.partOf.ay) : t;
          if (anc && anc.building) {
            if (anc.building.kind === 'zone') {
              col = anc.building.zoneType === 'R' ? '#49b870' : anc.building.zoneType === 'C' ? '#4a90d9' : '#e0a54a';
            } else {
              col = '#8b5cf6';
            }
          } else if (t.road) {
            col = '#525e6b';
          } else if (t.rail) {
            col = '#1d4ed8';
          }
          target.fillStyle = col;
          target.fillRect(Math.floor(x * step), Math.floor(y * step), Math.ceil(step), Math.ceil(step));
        }
      }
      State.dirtyMinimap = false;
    }

    if (miniBgCanvas && miniBgCtx) {
      miniCtx.clearRect(0, 0, MW, MH);
      miniCtx.drawImage(miniBgCanvas, 0, 0);
    }

    // Draw subtle viewport marker
    const c = screenToIso(window.innerWidth / 2, window.innerHeight / 2);
    const px = Math.max(0, Math.min(MW, c.x * step));
    const py = Math.max(0, Math.min(MH, c.y * step));
    miniCtx.save();
    miniCtx.strokeStyle = '#ffffff';
    miniCtx.lineWidth = 1.6;
    miniCtx.strokeRect(px - 8, py - 8, 16, 16);
    miniCtx.restore();
  }

  function exportPNG() {
    if (!canvas) return;
    const link = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    link.download = `${State.cityName.replace(/\s+/g, '_')}-${stamp}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  window.SkylineRender = {
    init,
    resize,
    draw,
    isoToWorld,
    worldToScreen,
    screenToIso,
    setHover(tile) { hoverTile = tile; },
    setSelected(tile) { selectedTile = tile; },
    exportPNG
  };
})();
