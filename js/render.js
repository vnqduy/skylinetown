/**
 * SkylineTown — Cozy Isometric Diorama Canvas 2D Renderer
 * Nordic / Coastal Pastel palette inspired by Townscaper, Dorfromantik & Mini Motorways.
 * Features: floating diorama island cutaway slab, directional cast shadows,
 * shoreline foam & layered water, architectural gable/terrace/glass buildings,
 * seamless roads with curbs/crosswalks/piers, miniature isometric vehicles,
 * gradient day/sunset/night skies with warm additive light bloom, weather & clouds.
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
  let clouds = [];
  let stars = [];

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

    rainDrops = [];
    for (let i = 0; i < 140; i++) {
      rainDrops.push({
        x: Math.random(),
        y: Math.random(),
        l: 10 + Math.random() * 14,
        s: 0.72 + Math.random() * 0.55
      });
    }

    clouds = [];
    for (let i = 0; i < 9; i++) {
      clouds.push({
        x: Math.random() * 1.4 - 0.2,
        y: 0.06 + Math.random() * 0.78,
        w: 110 + Math.random() * 150,
        h: 34 + Math.random() * 34,
        speed: 0.004 + Math.random() * 0.005,
        alpha: 0.22 + Math.random() * 0.22
      });
    }

    stars = [];
    for (let i = 0; i < 65; i++) {
      stars.push({
        x: Math.random(),
        y: Math.random() * 0.85,
        r: 0.7 + Math.random() * 1.3,
        phase: Math.random() * Math.PI * 2
      });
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

  // Deterministic tile hash in [0, 1)
  function tileHash(x, y, salt = 0) {
    let n = Math.imul(x + 37, 374761393) + Math.imul(y + 17, 668265263) + Math.imul(salt + 11, 2147483647);
    n = (n ^ (n >>> 13)) >>> 0;
    n = Math.imul(n, 1274126177) >>> 0;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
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
    if (t >= 0.60 && t <= 0.84) return Math.sin(((t - 0.60) / 0.24) * Math.PI);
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

  function drawFootprint(wx, wy, fw, fh, fill, stroke = null, lw = 1) {
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.lineTo(wx + fw * HALF_W, wy + fw * HALF_H);
    ctx.lineTo(wx + (fw - fh) * HALF_W, wy + (fw + fh) * HALF_H);
    ctx.lineTo(wx - fh * HALF_W, wy + fh * HALF_H);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
  }

  // Soft directional cast shadow toward east-southeast
  function drawCastShadow(wx, wy, fw, fh, height, alpha = 0.14) {
    if (height <= 1) return;
    const shX = Math.min(height * 0.42, 34);
    const shY = shX * 0.26;
    const rx = wx + fw * HALF_W;
    const ry = wy + fw * HALF_H;
    const lx = wx - fh * HALF_W;
    const ly = wy + fh * HALF_H;
    const bx = wx + (fw - fh) * HALF_W;
    const by = wy + (fw + fh) * HALF_H;

    ctx.fillStyle = `rgba(34, 52, 68, ${alpha})`;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx + shX, ry + shY);
    ctx.lineTo(bx + shX, by + shY);
    ctx.lineTo(lx + shX * 0.4, ly + shY * 0.4);
    ctx.lineTo(lx, ly);
    ctx.lineTo(bx, by);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle warm radial glow helper for night lights
  function drawGlow(x, y, radius, color = 'rgba(255, 224, 148, 0.35)') {
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(255, 224, 148, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw extruded isometric box with subtle base AO, cornice trim, and detailed windows
  function drawIsoBox(wx, wy, fw, fh, height, topCol, leftCol, rightCol, night = 0, windows = null, opts = null) {
    const rx = wx + fw * HALF_W;
    const ry = wy + fw * HALF_H;
    const lx = wx - fh * HALF_W;
    const ly = wy + fh * HALF_H;
    const bx = wx + (fw - fh) * HALF_W;
    const by = wy + (fw + fh) * HALF_H;

    const showMicro = State.cam.zoom >= 0.62;

    if (!opts?.noShadow) {
      drawCastShadow(wx, wy, fw, fh, height, night > 0.4 ? 0.1 : 0.13);
    }

    // Left face (warmer sunlit face)
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(bx, by);
    ctx.lineTo(bx, by - height);
    ctx.lineTo(lx, ly - height);
    ctx.closePath();
    ctx.fillStyle = leftCol;
    ctx.fill();

    // Right face (cooler shaded face)
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(rx, ry);
    ctx.lineTo(rx, ry - height);
    ctx.lineTo(bx, by - height);
    ctx.closePath();
    ctx.fillStyle = rightCol;
    ctx.fill();

    // Subtle ground ambient occlusion along building base
    if (showMicro && height >= 8) {
      const aoH = Math.min(8, height * 0.35);
      ctx.fillStyle = 'rgba(32, 46, 58, 0.12)';
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(bx, by);
      ctx.lineTo(rx, ry);
      ctx.lineTo(rx, ry - aoH);
      ctx.lineTo(bx, by - aoH);
      ctx.lineTo(lx, ly - aoH);
      ctx.closePath();
      ctx.fill();
    }

    // Top face
    ctx.beginPath();
    ctx.moveTo(wx, wy - height);
    ctx.lineTo(rx, ry - height);
    ctx.lineTo(bx, by - height);
    ctx.lineTo(lx, ly - height);
    ctx.closePath();
    ctx.fillStyle = topCol;
    ctx.fill();

    // Crisp parapet / cornice line along top edge
    if (showMicro && !opts?.noOutline) {
      ctx.strokeStyle = 'rgba(36, 48, 60, 0.14)';
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(lx, ly - height);
      ctx.lineTo(bx, by - height);
      ctx.lineTo(rx, ry - height);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(lx, ly - height);
      ctx.lineTo(wx, wy - height);
      ctx.lineTo(rx, ry - height);
      ctx.stroke();
    }

    // Subtle edge vertical seam
    if (showMicro) {
      ctx.strokeStyle = 'rgba(30, 42, 54, 0.10)';
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx, by - height);
      ctx.stroke();
    }

    // Architectural windows (perspective-aligned parallelograms)
    if (windows && height >= 12 && showMicro) {
      const rows = Math.max(1, Math.min(windows.rows || Math.floor(height / 8), 11));
      const colsL = Math.max(1, windows.colsL || windows.cols || Math.round(fh * 2));
      const colsR = Math.max(1, windows.colsR || windows.cols || Math.round(fw * 2));
      const winH = Math.min(3.8, (height * 0.62) / rows);
      const isGlass = !!windows.glass;

      const litDay = windows.dayColor || (isGlass ? 'rgba(218, 240, 250, 0.78)' : 'rgba(232, 244, 250, 0.76)');
      const litNight = windows.nightColor || '#ffe399';
      const darkDay = isGlass ? 'rgba(78, 118, 148, 0.42)' : 'rgba(72, 92, 112, 0.36)';
      const darkNight = 'rgba(36, 48, 68, 0.68)';

      const drawPane = (cx, cy, dx, dy, fill) => {
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.moveTo(cx - dx, cy - dy - winH * 0.5);
        ctx.lineTo(cx + dx, cy + dy - winH * 0.5);
        ctx.lineTo(cx + dx, cy + dy + winH * 0.5);
        ctx.lineTo(cx - dx, cy - dy + winH * 0.5);
        ctx.closePath();
        ctx.fill();
      };

      const stepLX = (bx - lx) / colsL;
      const stepLY = (by - ly) / colsL;
      const stepRX = (rx - bx) / colsR;
      const stepRY = (ry - by) / colsR;

      const seed = Math.round(wx * 3 + wy * 7);
      for (let r = 0; r < rows; r++) {
        const yFrac = (r + 0.55) / (rows + 0.35);
        const hOff = height * yFrac;

        for (let c = 0; c < colsL; c++) {
          const u = (c + 0.5) / colsL;
          const px = lx + (bx - lx) * u;
          const py = ly + (by - ly) * u - hOff;
          const isLit = night > 0.2
            ? (((r * 7 + c * 13 + seed) % 5 !== 0) || night > 0.72)
            : ((r * 3 + c * 5 + seed) % 3 !== 0);
          const col = night > 0.2 ? (isLit ? litNight : darkNight) : (isLit ? litDay : darkDay);
          drawPane(px, py, stepLX * (isGlass ? 0.38 : 0.24), stepLY * (isGlass ? 0.38 : 0.24), col);
        }

        for (let c = 0; c < colsR; c++) {
          const u = (c + 0.5) / colsR;
          const px = bx + (rx - bx) * u;
          const py = by + (ry - by) * u - hOff;
          const isLit = night > 0.2
            ? (((r * 11 + c * 5 + seed) % 4 !== 0) || night > 0.75)
            : ((r * 5 + c * 7 + seed) % 3 !== 0);
          const col = night > 0.2 ? (isLit ? litNight : darkNight) : (isLit ? litDay : darkDay);
          drawPane(px, py, stepRX * (isGlass ? 0.38 : 0.24), stepRY * (isGlass ? 0.38 : 0.24), col);
        }
      }
    }
  }

  // Pitched Nordic / Terracotta gable roof centered on top of an isometric box
  function drawGableRoof(wx, wy, fw, fh, baseH, peakH, lightCol, darkCol, gableCol) {
    const rx = wx + fw * HALF_W;
    const ry = wy + fw * HALF_H - baseH;
    const lx = wx - fh * HALF_W;
    const ly = wy + fh * HALF_H - baseH;
    const bx = wx + (fw - fh) * HALF_W;
    const by = wy + (fw + fh) * HALF_H - baseH;

    // Ridge runs along the X-axis (top-left to bottom-right)
    const rStartX = (wx + lx) * 0.5;
    const rStartY = (wy - baseH + ly) * 0.5 - peakH;
    const rEndX = (rx + bx) * 0.5;
    const rEndY = (ry + by) * 0.5 - peakH;

    // Back/right sunlit slope
    ctx.beginPath();
    ctx.moveTo(wx, wy - baseH);
    ctx.lineTo(rx, ry);
    ctx.lineTo(rEndX, rEndY);
    ctx.lineTo(rStartX, rStartY);
    ctx.closePath();
    ctx.fillStyle = lightCol;
    ctx.fill();

    // Front/left shaded slope
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(bx, by);
    ctx.lineTo(rEndX, rEndY);
    ctx.lineTo(rStartX, rStartY);
    ctx.closePath();
    ctx.fillStyle = darkCol;
    ctx.fill();

    // Front triangular gable wall
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(rx, ry);
    ctx.lineTo(rEndX, rEndY);
    ctx.closePath();
    ctx.fillStyle = gableCol;
    ctx.fill();

    // Crisp ridge highlight
    ctx.strokeStyle = 'rgba(255, 250, 240, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rStartX, rStartY);
    ctx.lineTo(rEndX, rEndY);
    ctx.stroke();

    // Subtle eave shadow
    ctx.strokeStyle = 'rgba(30, 38, 48, 0.16)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(bx, by);
    ctx.lineTo(rx, ry);
    ctx.stroke();
  }

  // Soft layered cozy tree with organic puff canopy and elliptical ground shadow
  function drawTree(wx, wy, variant = 'single', seed = 0) {
    const cx = wx;
    const cy = wy + HALF_H;
    const isPine = (seed % 3 === 0);
    const palette = [
      ['#568f70', '#6ca985', '#92c9a2'], // Nordic sage
      ['#639669', '#7bb37e', '#a4d19c'], // Meadow green
      ['#b98a5f', '#d4a36e', '#e7c18a'], // Warm birch/autumn accent (rare)
      ['#4b7f6e', '#5f9c85', '#82be9f']  // Deep coastal pine
    ];
    const pIdx = variant === 'autumn' ? 2 : (isPine ? 3 : (seed % 2));
    const [darkC, midC, lightC] = palette[pIdx];

    const spots = variant === 'dense'
      ? [[-8, -2, 0.85], [8, 2, 0.9], [0, -6, 1.0]]
      : [[0, 0, 1.0]];

    for (const [ox, oy, sc] of spots) {
      const tx = cx + ox;
      const ty = cy + oy;

      // Ground cast shadow
      ctx.fillStyle = 'rgba(32, 54, 48, 0.16)';
      ctx.beginPath();
      ctx.ellipse(tx + 4 * sc, ty + 2 * sc, 7.5 * sc, 3.6 * sc, 0.15, 0, Math.PI * 2);
      ctx.fill();

      // Trunk
      ctx.fillStyle = '#7d624a';
      ctx.fillRect(tx - 1.3 * sc, ty - 7 * sc, 2.6 * sc, 8 * sc);

      if (isPine) {
        // Cozy tiered conifer
        for (let k = 0; k < 2; k++) {
          const ly = ty - (6 + k * 5.5) * sc;
          const rw = (8 - k * 1.8) * sc;
          const rh = (9 - k * 1) * sc;
          ctx.fillStyle = k === 0 ? darkC : midC;
          ctx.beginPath();
          ctx.moveTo(tx, ly - rh);
          ctx.lineTo(tx + rw, ly + 1);
          ctx.lineTo(tx - rw, ly + 1);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = lightC;
          ctx.beginPath();
          ctx.moveTo(tx, ly - rh);
          ctx.lineTo(tx - rw * 0.15, ly);
          ctx.lineTo(tx - rw * 0.85, ly + 1);
          ctx.closePath();
          ctx.fill();
        }
      } else {
        // Layered rounded canopy
        ctx.fillStyle = darkC;
        ctx.beginPath();
        ctx.arc(tx + 1.5 * sc, ty - 10 * sc, 6.8 * sc, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = midC;
        ctx.beginPath();
        ctx.arc(tx - 1 * sc, ty - 11.5 * sc, 6.4 * sc, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = lightC;
        ctx.beginPath();
        ctx.arc(tx - 2.6 * sc, ty - 13.5 * sc, 3.6 * sc, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function getOverlayTint(t) {
    const ov = State.overlay;
    if (ov === 'none') return null;
    if (ov === 'power') return t.power ? 'rgba(250,204,21,0.34)' : 'rgba(30,41,59,0.28)';
    if (ov === 'water') return t.water ? 'rgba(56,189,248,0.36)' : 'rgba(30,41,59,0.24)';
    if (ov === 'transit') {
      if (t.transit > 60) return 'rgba(42,168,118,0.42)';
      if (t.transit > 25) return 'rgba(110,214,168,0.34)';
      if (t.transit > 0) return 'rgba(250,214,96,0.28)';
      return null;
    }
    if (ov === 'happiness') {
      const h = t.happiness;
      return h >= 72 ? 'rgba(42,168,118,0.38)' : h >= 50 ? 'rgba(245,198,84,0.34)' : 'rgba(220,96,86,0.38)';
    }
    if (ov === 'landvalue') {
      const v = t.landValue;
      return v >= 70 ? 'rgba(148,108,214,0.42)' : v >= 45 ? 'rgba(84,148,214,0.34)' : 'rgba(148,163,184,0.18)';
    }
    if (ov === 'pollution') {
      if (t.pollution > 45) return 'rgba(190,62,56,0.48)';
      if (t.pollution > 20) return 'rgba(232,126,64,0.38)';
      if (t.pollution > 5) return 'rgba(244,204,92,0.24)';
      return null;
    }
    if (ov === 'civic') {
      const c = t.civic + t.safety * 0.5;
      if (c > 55) return 'rgba(42,158,204,0.38)';
      if (c > 20) return 'rgba(130,204,234,0.32)';
      return null;
    }
    return null;
  }

  function drawRoadTile(t, wx, wy, night) {
    const rd = ROADS[t.road];
    if (!rd) return;
    const isBridge = t.terrain === 'water';
    const cx = wx, cy = wy + HALF_H;
    const showMicro = State.cam.zoom >= 0.65;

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
    const linkCount = (hasE ? 1 : 0) + (hasS ? 1 : 0) + (hasW ? 1 : 0) + (hasN ? 1 : 0);

    // Bridge concrete piers extending into water
    if (isBridge) {
      ctx.fillStyle = '#9aa3aa';
      ctx.fillRect(cx - 4, cy + 8, 8, 12);
      ctx.fillStyle = 'rgba(65, 118, 134, 0.25)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 20, 12, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Warm stone sidewalk / bridge deck with subtle curb outline
    const sidewalkCol = isBridge ? '#ded8cd' : '#e6e2d8';
    drawDiamond(wx, wy, HALF_W, HALF_H, sidewalkCol, 'rgba(92, 96, 98, 0.14)', 0.7);

    // Seamless rounded asphalt ribbon
    const widthFrac = rd.lanes >= 6 ? 0.70 : rd.lanes >= 4 ? 0.58 : 0.46;
    const asphaltCol = rd.highway ? '#4a535e' : rd.lanes >= 4 ? '#5c6670' : '#6c757d';

    ctx.strokeStyle = asphaltCol;
    ctx.lineCap = 'round';
    ctx.lineWidth = TILE_H * widthFrac;

    const drawArm = (dx, dy) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + dx, cy + dy);
      ctx.stroke();
    };

    // Core asphalt diamond so joins never show triangular gaps
    drawDiamond(wx, wy + HALF_H * (1 - widthFrac), HALF_W * widthFrac, HALF_H * widthFrac, asphaltCol);
    if (hasE) drawArm(HALF_W * 0.5, HALF_H * 0.5);
    if (hasS) drawArm(-HALF_W * 0.5, HALF_H * 0.5);
    if (hasW) drawArm(-HALF_W * 0.5, -HALF_H * 0.5);
    if (hasN) drawArm(HALF_W * 0.5, -HALF_H * 0.5);

    if (showMicro) {
      // Planted Nordic green median on avenues / boulevards
      if (rd.median && (hasE || hasW || hasN || hasS)) {
        ctx.strokeStyle = '#7bb288';
        ctx.lineWidth = 3.0;
        ctx.lineCap = 'round';
        if (hasE) drawArm(HALF_W * 0.48, HALF_H * 0.48);
        if (hasW) drawArm(-HALF_W * 0.48, -HALF_H * 0.48);
        if (hasS) drawArm(-HALF_W * 0.48, HALF_H * 0.48);
        if (hasN) drawArm(HALF_W * 0.48, -HALF_H * 0.48);
      } else if (rd.highway) {
        // Warm amber dashed highway divider
        ctx.strokeStyle = '#f5d273';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        if (hasE) drawArm(HALF_W * 0.5, HALF_H * 0.5);
        if (hasS) drawArm(-HALF_W * 0.5, HALF_H * 0.5);
        if (hasW) drawArm(-HALF_W * 0.5, -HALF_H * 0.5);
        if (hasN) drawArm(HALF_W * 0.5, -HALF_H * 0.5);
        ctx.setLineDash([]);
      } else if (linkCount <= 2) {
        // Crisp cream dashed centerline on local streets
        ctx.strokeStyle = 'rgba(248, 245, 236, 0.58)';
        ctx.lineWidth = 1.1;
        ctx.setLineDash([3, 4]);
        if (hasE) drawArm(HALF_W * 0.5, HALF_H * 0.5);
        if (hasS) drawArm(-HALF_W * 0.5, HALF_H * 0.5);
        if (hasW) drawArm(-HALF_W * 0.5, -HALF_H * 0.5);
        if (hasN) drawArm(HALF_W * 0.5, -HALF_H * 0.5);
        ctx.setLineDash([]);
      }

      // Subtle zebra crosswalk bars at 3-way / 4-way intersections
      if (linkCount >= 3 && !rd.highway) {
        ctx.strokeStyle = 'rgba(248, 245, 236, 0.65)';
        ctx.lineWidth = 1.3;
        const bar = (bx, by, ox, oy) => {
          ctx.beginPath();
          ctx.moveTo(bx - ox, by - oy);
          ctx.lineTo(bx + ox, by + oy);
          ctx.stroke();
        };
        if (hasE) { bar(cx + 12, cy + 6, -3, 1.5); }
        if (hasS) { bar(cx - 12, cy + 6, 3, 1.5); }
        if (hasW) { bar(cx - 12, cy - 6, -3, 1.5); }
        if (hasN) { bar(cx + 12, cy - 6, 3, 1.5); }
      }
    }

    // One-way directional chevron
    if (rd.oneWay) {
      const vecs = [
        [HALF_W * 0.24, HALF_H * 0.24],
        [-HALF_W * 0.24, HALF_H * 0.24],
        [-HALF_W * 0.24, -HALF_H * 0.24],
        [HALF_W * 0.24, -HALF_H * 0.24]
      ];
      const v = vecs[t.roadDir || 0];
      ctx.fillStyle = '#f8f5ec';
      ctx.beginPath();
      ctx.moveTo(cx + v[0], cy + v[1]);
      ctx.lineTo(cx - v[1] * 0.45, cy + v[0] * 0.45);
      ctx.lineTo(cx + v[1] * 0.45, cy - v[0] * 0.45);
      ctx.closePath();
      ctx.fill();
    }

    // Bridge side parapets
    if (isBridge) {
      ctx.strokeStyle = '#f2ede2';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(wx - HALF_W, wy + HALF_H);
      ctx.lineTo(wx, wy + TILE_H);
      ctx.lineTo(wx + HALF_W, wy + HALF_H);
      ctx.stroke();
    }

    // Traffic heatmap overlay on roads
    if (State.overlay === 'traffic') {
      const load = t.trafficLoad / (rd.capacity || 20);
      const col = load > 0.75 ? 'rgba(220,76,72,0.72)' : load > 0.35 ? 'rgba(242,168,58,0.68)' : 'rgba(54,178,118,0.62)';
      drawDiamond(wx, wy + HALF_H * 0.25, HALF_W * 0.72, HALF_H * 0.72, col);
    }

    // Cozy warm streetlights at dusk/night
    if (night > 0.28 && ((t.x + t.y) % 2 === 0)) {
      if (showMicro) {
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(cx + 9, cy - 1);
        ctx.lineTo(cx + 9, cy - 8);
        ctx.stroke();
      }
      drawGlow(cx + 9, cy - 8, 12, `rgba(255, 224, 146, ${0.42 * night})`);
      ctx.fillStyle = '#fff5c8';
      ctx.beginPath();
      ctx.arc(cx + 9, cy - 8, 1.5, 0, Math.PI * 2);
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
    ctx.strokeStyle = xray ? '#38bdf8' : 'rgba(71, 85, 105, 0.45)';
    ctx.lineWidth = xray ? 10 : 6.5;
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

    if (t.road) {
      ctx.fillStyle = '#253142';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 8, 4.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d8d4c8';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawZoneBuilding(b, wx, wy, night) {
    const bounce = b.popBounce ? Math.sin(b.popBounce * Math.PI) * 0.18 : 0;
    const scaleY = 1 + bounce;
    const d = b.density || 1;
    const lv = b.level || 1;
    const v = b.variant || 0;
    const showMicro = State.cam.zoom >= 0.65;

    if (b.zoneType === 'R') {
      // Nordic / Coastal Pastel residential palettes (top, left sunlit, right shaded)
      const wallPalettes = [
        ['#faf5ec', '#f0e5d5', '#d8cbb8'], // Warm cream plaster
        ['#f5e4d8', '#e8cfc0', '#d0b5a4'], // Soft blush stucco
        ['#e9eff1', '#d6e2e6', '#bacbd2'], // Mist coastal blue
        ['#f2ebd9', '#e5dabf', '#cbbda0']  // Butter sandstone
      ];
      const roofPalettes = [
        ['#db8569', '#c46f53', '#eadcca'], // Terracotta
        ['#6c8194', '#55697c', '#e6ecee'], // Nordic slate
        ['#cf7b66', '#b5634f', '#f0e4d6'], // Burnt clay
        ['#7a9b88', '#628170', '#eef0e8']  // Sage copper
      ];
      const wp = wallPalettes[v % wallPalettes.length];
      const rp = roofPalettes[(v + d) % roofPalettes.length];

      if (d === 1) {
        // Cozy cottage with pitched gable roof & tiny chimney
        const h = (11 + lv * 3.8) * scaleY;
        drawFootprint(wx, wy + 1, 0.90, 0.90, '#c8d6be', 'rgba(72,96,74,0.12)', 0.6);
        drawIsoBox(wx, wy + 2, 0.72, 0.72, h, wp[0], wp[1], wp[2], night, { rows: 1 + (lv >= 2 ? 1 : 0), cols: 2 });
        drawGableRoof(wx, wy + 2, 0.72, 0.72, h, 8.5 * scaleY, rp[0], rp[1], wp[2]);
        if (showMicro && v % 2 === 0) {
          drawIsoBox(wx + 6, wy - h + 2, 0.14, 0.14, 7, '#e2d7c8', '#c8b8a4', '#ad9c89', 0, null, { noShadow: true });
        }
        if (showMicro && night > 0.35) {
          drawGlow(wx, wy - h * 0.45 + 14, 10, `rgba(255, 224, 146, ${0.22 * night})`);
        }
      } else if (d === 2) {
        // Nordic townhouse / mid-rise apartments with cornice & rooftop garden
        const h = (24 + lv * 10) * scaleY;
        drawIsoBox(wx, wy + 2, 0.84, 0.84, h, wp[0], wp[1], wp[2], night, { rows: Math.floor(h / 7.5), cols: 3 });
        // Roof parapet + garden terrace
        drawDiamond(wx, wy + 2 - h + (0.84 - 0.58) * HALF_H, HALF_W * 0.58, HALF_H * 0.58, '#87b88d');
        if (showMicro && lv >= 2) {
          drawIsoBox(wx, wy + 2 - h + (0.84 - 0.34) * HALF_H, 0.34, 0.34, 6 * scaleY, rp[0], rp[1], rp[2], 0, null, { noShadow: true });
        }
      } else {
        // Sleek pastel coastal tower with stepped terrace & greenery
        const h = (44 + lv * 21) * scaleY;
        drawIsoBox(wx, wy + 2, 0.86, 0.86, h, wp[0], wp[1], wp[2], night, { rows: Math.floor(h / 7.5), cols: 3 });
        const topH = 14 * scaleY;
        drawIsoBox(wx, wy + 2 - h + (0.86 - 0.58) * HALF_H, 0.58, 0.58, topH, '#faf7f2', wp[1], wp[2], night, { rows: 2, cols: 2 }, { noShadow: true });
        drawDiamond(wx, wy + 2 - h - topH + (0.86 - 0.38) * HALF_H, HALF_W * 0.38, HALF_H * 0.38, '#83b88d');
      }
    } else if (b.zoneType === 'C') {
      const palettes = [
        ['#e6f2f6', '#a8cadb', '#81a8be'], // Sea glass
        ['#e5f2ee', '#9ccbc0', '#77ab9f'], // Coastal mint glass
        ['#f4ece4', '#dec4ad', '#bfa28a'], // Warm limestone
        ['#ede9f5', '#c8bee0', '#a79ac2']  // Soft lavender glass
      ];
      const p = palettes[v % palettes.length];
      if (d === 1) {
        // Corner boutique shop with striped awning
        const h = (13 + lv * 4.5) * scaleY;
        drawIsoBox(wx, wy + 2, 0.84, 0.84, h, p[0], p[1], p[2], night, { rows: 1 + (lv >= 2 ? 1 : 0), cols: 2 });
        if (showMicro) {
          const awningCol = v % 2 === 0 ? '#dc7f63' : '#57988d';
          ctx.fillStyle = awningCol;
          ctx.beginPath();
          ctx.moveTo(wx - 0.84 * HALF_W, wy + 2 + 0.84 * HALF_H - 5.5);
          ctx.lineTo(wx, wy + 2 + 1.68 * HALF_H - 5.5);
          ctx.lineTo(wx, wy + 2 + 1.68 * HALF_H - 2.5);
          ctx.lineTo(wx - 0.84 * HALF_W - 2, wy + 2 + 0.84 * HALF_H - 2.5);
          ctx.closePath();
          ctx.fill();
        }
      } else if (d === 2) {
        // Mid-rise curtain-wall office
        const h = (28 + lv * 12) * scaleY;
        drawIsoBox(wx, wy + 2, 0.86, 0.86, h, p[0], p[1], p[2], night, { rows: Math.floor(h / 7), cols: 3, glass: true });
        if (showMicro) {
          drawDiamond(wx, wy + 2 - h + (0.86 - 0.44) * HALF_H, HALF_W * 0.44, HALF_H * 0.44, '#c7d2d9');
        }
      } else {
        // Sculpted high-rise skyscraper with crown & warm night beacon
        const h = (56 + lv * 26) * scaleY;
        drawIsoBox(wx, wy + 2, 0.86, 0.86, h, p[0], p[1], p[2], night, { rows: Math.floor(h / 7.5), cols: 4, glass: true });
        const crownH = 16 * scaleY;
        drawIsoBox(wx, wy + 2 - h + (0.86 - 0.56) * HALF_H, 0.56, 0.56, crownH, '#f4f9fc', p[1], p[2], night, { rows: 2, cols: 2, glass: true }, { noShadow: true });
        if (night > 0.25) {
          drawGlow(wx, wy + 2 - h - crownH + 0.86 * HALF_H, 14, `rgba(255, 224, 150, ${0.42 * night})`);
          ctx.fillStyle = '#fff3b8';
          ctx.beginPath();
          ctx.arc(wx, wy + 2 - h - crownH + 0.86 * HALF_H, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else {
      // Clean Nordic Workshop / Solar Studio
      const h = (d === 3 ? 28 : d === 2 ? 20 : 14) * scaleY;
      drawIsoBox(wx, wy + 2, 0.88, 0.88, h, '#dfe4e6', '#c1cbd0', '#a3b0b8', night, { rows: 1, cols: 3 });
      // Crisp solar panel strip on roof
      drawDiamond(wx, wy + 2 - h + (0.88 - 0.56) * HALF_H, HALF_W * 0.56, HALF_H * 0.56, '#48749e');
      if (d >= 2) {
        // Neat vent chimney with gentle white steam puff
        const stackX = wx + 8;
        const stackY = wy - h + 6;
        drawIsoBox(stackX, stackY, 0.16, 0.16, 12, '#edf1f2', '#d2dade', '#b4c0c7', 0, null, { noShadow: true });
        if (showMicro) {
          const puff = (State.simTick * 0.9 + wx * 0.05) % 1;
          ctx.fillStyle = `rgba(248, 250, 252, ${0.48 * (1 - puff)})`;
          ctx.beginPath();
          ctx.arc(stackX + puff * 6, stackY - 14 - puff * 10, 2.2 + puff * 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  function drawSpecialBuilding(t, wx, wy, night) {
    const b = t.building;
    const fw = b.w || 1;
    const fh = b.h || 1;
    const custom = window.SkylineAPI.getCustomDrawer(b.id);
    if (custom) { custom(ctx, wx, wy, fw, fh, night); return; }

    // Footprint base plaza
    const isPark = b.id.includes('park');
    const plazaCol = isPark ? '#95c794' : b.id === 'road_roundabout' ? '#d9d6cc' : '#eae6dc';
    drawFootprint(wx, wy, fw, fh, plazaCol, 'rgba(54, 66, 60, 0.1)', 0.7);

    const cx = wx + (fw - fh) * HALF_W * 0.5;
    const cy = wy + (fw + fh) * HALF_H * 0.5;

    switch (b.id) {
      case 'road_roundabout': {
        ctx.fillStyle = '#606a73';
        ctx.beginPath(); ctx.ellipse(cx, cy, 46, 23, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(248, 245, 236, 0.55)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath(); ctx.ellipse(cx, cy, 34, 17, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#e6e2d8';
        ctx.beginPath(); ctx.ellipse(cx, cy, 22, 11, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#7bb484';
        ctx.beginPath(); ctx.ellipse(cx, cy, 18, 9, 0, 0, Math.PI * 2); ctx.fill();
        drawTree(cx, cy - 10, 'single', t.x);
        break;
      }
      case 'bus_stop': {
        drawIsoBox(wx, wy + 7, 0.52, 0.44, 10, '#e8b664', '#d89b44', '#b87d2e', night, null);
        ctx.fillStyle = '#5c93b5';
        ctx.fillRect(cx - 4, cy - 7, 8, 3);
        if (night > 0.3) drawGlow(cx, cy - 10, 12, `rgba(255, 228, 150, ${0.38 * night})`);
        break;
      }
      case 'metro_station': {
        drawIsoBox(wx, wy + 2, 0.86, 0.86, 22, '#9ec4d9', '#6e9eb8', '#4f7f9a', night, { rows: 2, cols: 3, glass: true });
        drawGableRoof(wx, wy + 2, 0.86, 0.86, 22, 6, '#3b6d8c', '#29516b', '#4f7f9a');
        if (night > 0.25) drawGlow(cx, cy - 18, 18, `rgba(255, 228, 156, ${0.32 * night})`);
        break;
      }
      case 'grand_station': {
        drawIsoBox(wx, wy + 4, 1.86, 1.86, 30, '#e5f0f5', '#a6c6d8', '#7fa4ba', night, { rows: 3, cols: 5, glass: true });
        ctx.fillStyle = '#4c7e9c';
        ctx.beginPath(); ctx.ellipse(cx, cy - 26, 38, 19, 0, Math.PI, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(220, 244, 255, 0.55)';
        ctx.beginPath(); ctx.ellipse(cx, cy - 26, 26, 13, 0, Math.PI, Math.PI * 2); ctx.fill();
        if (night > 0.25) drawGlow(cx, cy - 26, 34, `rgba(255, 226, 156, ${0.34 * night})`);
        break;
      }
      case 'park_small': {
        // Cozy pocket pond + trees
        ctx.fillStyle = '#7fc2d4';
        ctx.beginPath(); ctx.ellipse(cx, cy + 3, 9, 4.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.ellipse(cx - 2, cy + 2, 4, 2, 0, 0, Math.PI * 2); ctx.stroke();
        drawTree(cx - 9, cy - 6, 'single', t.x + 1);
        drawTree(cx + 9, cy - 4, 'single', t.y + 2);
        break;
      }
      case 'park_central': {
        // Curved pond with shore & rich tree clusters
        ctx.fillStyle = '#dcd4be';
        ctx.beginPath(); ctx.ellipse(cx, cy + 2, 33, 16.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#74bccf';
        ctx.beginPath(); ctx.ellipse(cx, cy + 2, 29, 14.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1;
        const rPulse = 10 + Math.sin(State.simTick * 2) * 2;
        ctx.beginPath(); ctx.ellipse(cx - 4, cy + 1, rPulse, rPulse * 0.45, 0, 0, Math.PI * 2); ctx.stroke();
        drawTree(cx - 28, cy - 10, 'dense', t.x + 1);
        drawTree(cx + 28, cy - 8, 'dense', t.y + 3);
        drawTree(cx - 4, cy - 26, 'single', t.x + 5);
        drawTree(cx + 12, cy + 10, 'autumn', t.y + 7);
        break;
      }
      case 'stadium': {
        drawCastShadow(wx, wy, fw, fh, 18, 0.14);
        // Tiered oval arena bowl
        ctx.fillStyle = '#d3d9dc';
        ctx.beginPath(); ctx.ellipse(cx, cy, 80, 40, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#edeff0';
        ctx.beginPath(); ctx.ellipse(cx, cy - 14, 80, 40, 0, 0, Math.PI * 2); ctx.fill();
        // Field turf with stripes
        ctx.fillStyle = '#5fa875';
        ctx.beginPath(); ctx.ellipse(cx, cy - 14, 48, 24, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#6db582';
        ctx.beginPath(); ctx.ellipse(cx, cy - 14, 34, 17, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.ellipse(cx, cy - 14, 42, 20, 0, 0, Math.PI * 2); ctx.stroke();
        // Night floodlights
        if (night > 0.25) {
          drawGlow(cx, cy - 14, 72, `rgba(255, 248, 204, ${0.28 * night})`);
        }
        break;
      }
      case 'school':
        drawIsoBox(wx, wy + 2, 0.85, 0.85, 20, '#f5e1a8', '#e8cb84', '#cfa95c', night, { rows: 2, cols: 3 });
        drawGableRoof(wx, wy + 2, 0.85, 0.85, 20, 8, '#cf7659', '#b56045', '#cfa95c');
        break;
      case 'university':
        drawIsoBox(wx, wy + 4, 1.82, 1.82, 26, '#f2dbc1', '#e0bfa0', '#c7a281', night, { rows: 3, cols: 4 });
        drawGableRoof(wx, wy + 4, 1.82, 1.82, 26, 9, '#bd6a54', '#a15440', '#c7a281');
        // Clocktower
        drawIsoBox(cx, cy - 28, 0.42, 0.42, 26, '#ece9e1', '#d6d1c6', '#b8b2a5', night, null, { noShadow: true });
        break;
      case 'clinic':
        drawIsoBox(wx, wy + 2, 0.85, 0.85, 20, '#faf6f5', '#ede3e2', '#d6c9c7', night, { rows: 2, cols: 2 });
        ctx.fillStyle = '#d95b58';
        ctx.fillRect(cx - 2, cy - 28, 4, 10);
        ctx.fillRect(cx - 5, cy - 25, 10, 4);
        break;
      case 'hospital':
        drawIsoBox(wx, wy + 4, 1.86, 1.86, 44, '#f7fafb', '#e3eaed', '#c7d3d9', night, { rows: 5, cols: 4 });
        ctx.fillStyle = '#d95b58';
        ctx.fillRect(cx - 3, cy - 52, 6, 16);
        ctx.fillRect(cx - 8, cy - 47, 16, 6);
        ctx.strokeStyle = '#475569'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.ellipse(cx + 16, cy - 40, 10, 5, 0, 0, Math.PI * 2); ctx.stroke();
        break;
      case 'library':
        drawIsoBox(wx, wy + 2, 0.85, 0.85, 22, '#e2dce8', '#cbc2d6', '#b0a4bf', night, { rows: 2, cols: 3 });
        drawGableRoof(wx, wy + 2, 0.85, 0.85, 22, 7, '#6d7c94', '#57657a', '#b0a4bf');
        break;
      case 'market':
        drawIsoBox(wx, wy + 2, 0.88, 0.88, 20, '#f5dfc8', '#e6c5a3', '#cca680', night, { rows: 2, cols: 3 });
        drawGableRoof(wx, wy + 2, 0.88, 0.88, 20, 6.5, '#d67c5c', '#bc6446', '#cca680');
        break;
      case 'cultural_center':
        drawIsoBox(wx, wy + 4, 1.82, 1.82, 24, '#f5e4ea', '#e3c3cf', '#c9a1b0', night, { rows: 2, cols: 4 });
        ctx.fillStyle = '#faf0f4';
        ctx.beginPath(); ctx.ellipse(cx, cy - 20, 28, 15, 0, Math.PI, Math.PI * 2); ctx.fill();
        break;
      case 'police':
        drawIsoBox(wx, wy + 2, 0.85, 0.85, 22, '#dce9f5', '#8cb1d4', '#638ab0', night, { rows: 2, cols: 2 });
        break;
      case 'fire':
        drawIsoBox(wx, wy + 2, 0.85, 0.85, 22, '#f5dedc', '#d97e75', '#ba5d54', night, { rows: 2, cols: 2 });
        break;
      case 'wind_solar': {
        drawDiamond(wx, wy + 6, HALF_W * 0.62, HALF_H * 0.62, '#48749e');
        ctx.strokeStyle = 'rgba(32, 54, 48, 0.16)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + 16, cy + 5); ctx.stroke();
        ctx.strokeStyle = '#f8f9fa'; ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - 38); ctx.stroke();
        const ang = State.simTick * 2.1 + t.x;
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
        for (let k = 0; k < 3; k++) {
          const a = ang + (k * Math.PI * 2) / 3;
          ctx.beginPath();
          ctx.moveTo(cx, cy - 38);
          ctx.lineTo(cx + Math.cos(a) * 15, cy - 38 + Math.sin(a) * 15);
          ctx.stroke();
        }
        ctx.fillStyle = '#dfe6ea';
        ctx.beginPath(); ctx.arc(cx, cy - 38, 2.5, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'power_plant':
        drawIsoBox(wx, wy + 4, 1.86, 1.86, 28, '#e3e8eb', '#cbd3d8', '#acb7be', night, { rows: 2, cols: 3 });
        drawIsoBox(cx - 10, cy - 26, 0.45, 0.45, 26, '#f2dfa2', '#e0c065', '#c4a246', 0, null, { noShadow: true });
        drawIsoBox(cx + 12, cy - 22, 0.35, 0.35, 34, '#e7ecef', '#cfd7dc', '#b1bcc2', 0, null, { noShadow: true });
        break;
      case 'water_tower':
        ctx.strokeStyle = '#8b98a2'; ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(cx - 7, cy + 2); ctx.lineTo(cx - 4, cy - 19);
        ctx.moveTo(cx + 7, cy + 2); ctx.lineTo(cx + 4, cy - 19);
        ctx.stroke();
        drawIsoBox(wx, wy + 8 - 19, 0.52, 0.52, 14, '#a2d5e6', '#6eb4cc', '#4b92ab', 0, null, { noShadow: true });
        break;
      case 'water_pump':
        drawIsoBox(wx, wy + 2, 0.84, 0.84, 18, '#c5e4ef', '#6cb2cb', '#498fa8');
        break;
      case 'waste_recycle':
        drawIsoBox(wx, wy + 2, 0.86, 0.86, 18, '#c9e6cd', '#78bc85', '#559c64');
        break;
      default:
        drawIsoBox(wx, wy + 2, fw * 0.85, fh * 0.85, 24, '#e6ebed', '#cdd5d9', '#aeb9bf', night);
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

    // Subtle ground shadow directly underneath viaduct
    ctx.strokeStyle = 'rgba(34, 52, 68, 0.14)';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    const shArm = (dx, dy) => {
      ctx.beginPath(); ctx.moveTo(cx + 3, cy + 2); ctx.lineTo(cx + 3 + dx, cy + 2 + dy); ctx.stroke();
    };
    if (hasE) shArm(HALF_W * 0.52, HALF_H * 0.52);
    if (hasS) shArm(-HALF_W * 0.52, HALF_H * 0.52);
    if (hasW) shArm(-HALF_W * 0.52, -HALF_H * 0.52);
    if (hasN) shArm(HALF_W * 0.52, -HALF_H * 0.52);

    // Tapered concrete pillar
    if ((t.x + t.y) % 2 === 0 || t.terrain === 'water') {
      ctx.strokeStyle = '#c2c8cc';
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.moveTo(cx, cy + 2);
      ctx.lineTo(cx, cy - elev + 2);
      ctx.stroke();
    }

    // Viaduct concrete deck
    ctx.strokeStyle = '#e1dfd8';
    ctx.lineWidth = 10;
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

    // Track rail bed
    ctx.strokeStyle = '#4f5d6b';
    ctx.lineWidth = 3.2;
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
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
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

  function drawCoverageRing(tx, ty, radius, color = 'rgba(47,127,115,0.20)') {
    const w = isoToWorld(tx, ty);
    ctx.save();
    ctx.fillStyle = color;
    ctx.strokeStyle = 'rgba(47,127,115,0.68)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(w.x, w.y + HALF_H, radius * HALF_W * 0.95, radius * HALF_H * 0.95, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Thick cutaway earth & limestone slab around the two frontmost edges of the island
  function drawDioramaSlab(night) {
    const N = State.size;
    const soilDepth = 18;
    const rockDepth = 26;
    const totalDepth = soilDepth + rockDepth;

    const topCorner = isoToWorld(0, 0);
    const rightCorner = isoToWorld(N, 0);
    const bottomCorner = isoToWorld(N, N);
    const leftCorner = isoToWorld(0, N);

    // Floating island drop shadow beneath slab
    ctx.save();
    ctx.fillStyle = night > 0.4 ? 'rgba(6, 10, 20, 0.46)' : 'rgba(54, 78, 86, 0.14)';
    ctx.beginPath();
    ctx.moveTo(leftCorner.x - 16, leftCorner.y + totalDepth + 26);
    ctx.lineTo(bottomCorner.x, bottomCorner.y + totalDepth + 44);
    ctx.lineTo(rightCorner.x + 16, rightCorner.y + totalDepth + 26);
    ctx.lineTo(topCorner.x, topCorner.y + totalDepth + 14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Per-tile front-left edge (x = 0..N-1, y = N-1)
    for (let x = 0; x < N; x++) {
      const t = State.tiles[N - 1][x];
      const p1 = isoToWorld(x, N);
      const p2 = isoToWorld(x + 1, N);

      const isWater = t.terrain === 'water';
      const isSand = t.terrain === 'sand';

      // Soil / water upper layer
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p2.x, p2.y + soilDepth);
      ctx.lineTo(p1.x, p1.y + soilDepth);
      ctx.closePath();
      ctx.fillStyle = isWater ? '#5da6ba' : isSand ? '#d8c29a' : '#a98967';
      ctx.fill();

      // Rock base layer
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y + soilDepth);
      ctx.lineTo(p2.x, p2.y + soilDepth);
      ctx.lineTo(p2.x, p2.y + totalDepth);
      ctx.lineTo(p1.x, p1.y + totalDepth);
      ctx.closePath();
      ctx.fillStyle = isWater ? '#4d7a89' : '#7a838a';
      ctx.fill();
    }

    // Per-tile front-right edge (x = N-1, y = 0..N-1) — slightly cooler shaded side
    for (let y = 0; y < N; y++) {
      const t = State.tiles[y][N - 1];
      const p1 = isoToWorld(N, y);
      const p2 = isoToWorld(N, y + 1);

      const isWater = t.terrain === 'water';
      const isSand = t.terrain === 'sand';

      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p2.x, p2.y + soilDepth);
      ctx.lineTo(p1.x, p1.y + soilDepth);
      ctx.closePath();
      ctx.fillStyle = isWater ? '#498fa3' : isSand ? '#bea67f' : '#8c6f52';
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y + soilDepth);
      ctx.lineTo(p2.x, p2.y + soilDepth);
      ctx.lineTo(p2.x, p2.y + totalDepth);
      ctx.lineTo(p1.x, p1.y + totalDepth);
      ctx.closePath();
      ctx.fillStyle = isWater ? '#3b6270' : '#636c73';
      ctx.fill();
    }
  }

  function drawSkyBackdrop(W, H, night, sunset) {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    if (night > 0.5) {
      grad.addColorStop(0, '#121a2d');
      grad.addColorStop(0.55, '#1d2b45');
      grad.addColorStop(1, '#263956');
    } else if (sunset > 0.3) {
      grad.addColorStop(0, '#d89d8a');
      grad.addColorStop(0.52, '#f0c3a4');
      grad.addColorStop(1, '#fae5ce');
    } else {
      grad.addColorStop(0, '#c6e3ea');
      grad.addColorStop(0.55, '#dceee9');
      grad.addColorStop(1, '#eef5ee');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle stars at night
    if (night > 0.35) {
      for (const s of stars) {
        const twinkle = 0.5 + 0.5 * Math.sin(State.simTick * 1.4 + s.phase);
        ctx.fillStyle = `rgba(240, 246, 255, ${(night - 0.25) * 0.75 * twinkle})`;
        ctx.beginPath();
        ctx.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Soft drifting cozy clouds
    const cloudCol = night > 0.5 ? 'rgba(130, 152, 186, ' : sunset > 0.3 ? 'rgba(255, 224, 200, ' : 'rgba(255, 255, 255, ';
    for (const c of clouds) {
      c.x += c.speed * 0.016;
      if (c.x > 1.25) c.x = -0.25;
      const cx = c.x * W;
      const cy = c.y * H;
      ctx.fillStyle = cloudCol + (c.alpha * (night > 0.5 ? 0.35 : 0.75)) + ')';
      ctx.beginPath();
      ctx.ellipse(cx, cy, c.w * 0.45, c.h * 0.5, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - c.w * 0.24, cy + c.h * 0.08, c.w * 0.28, c.h * 0.38, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + c.w * 0.25, cy + c.h * 0.1, c.w * 0.3, c.h * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function draw() {
    if (!ctx) return;
    const W = window.innerWidth;
    const H = window.innerHeight;
    const night = isNightFactor();
    const sunset = isSunsetFactor();
    const showMicro = State.cam.zoom >= 0.65;

    // 0. Atmospheric gradient sky + drifting clouds
    drawSkyBackdrop(W, H, night, sunset);

    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(State.cam.zoom, State.cam.zoom);
    ctx.translate(-State.cam.x, -State.cam.y);

    // Floating diorama slab beneath the map
    drawDioramaSlab(night);

    // Compute visible tile bounds (frustum culling for smooth 60 FPS)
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

    // 1. Ground terrain + shoreline foam + roads + tunnels
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const t = State.tiles[y][x];
        const w = isoToWorld(x, y);
        const h = tileHash(x, y);

        let fill;
        if (t.terrain === 'water') {
          const wave = Math.sin(State.simTick * 1.9 + x * 0.75 + y * 0.55) * 5;
          const adjLand =
            (getTile(x + 1, y)?.terrain !== 'water') ||
            (getTile(x - 1, y)?.terrain !== 'water') ||
            (getTile(x, y + 1)?.terrain !== 'water') ||
            (getTile(x, y - 1)?.terrain !== 'water');
          if (adjLand) {
            fill = `rgb(${128 + wave}, ${200 + wave}, ${212 + wave * 0.4})`;
          } else {
            fill = `rgb(${98 + wave * 0.8}, ${176 + wave * 0.8}, ${198 + wave * 0.4})`;
          }
        } else if (t.terrain === 'sand') {
          const s = Math.round((h - 0.5) * 10);
          fill = `rgb(${236 + s}, ${219 + s}, ${184 + s})`;
        } else {
          // Warm Nordic sage grass with gentle organic variation
          const g = Math.round(t.elev * 10 + (h - 0.5) * 10);
          fill = `rgb(${164 + g}, ${203 + g}, ${152 + g})`;
        }

        drawDiamond(w.x, w.y, HALF_W, HALF_H, fill, showMicro ? 'rgba(42,64,56,0.032)' : null, 0.5);

        // Animated shoreline foam highlight when water touches land
        if (t.terrain === 'water' && showMicro) {
          const foamAlpha = 0.28 + 0.14 * Math.sin(State.simTick * 2.2 + x + y);
          ctx.strokeStyle = `rgba(245, 252, 252, ${foamAlpha})`;
          ctx.lineWidth = 1.6;
          if (getTile(x, y - 1)?.terrain && getTile(x, y - 1).terrain !== 'water') {
            ctx.beginPath(); ctx.moveTo(w.x, w.y + 1.5); ctx.lineTo(w.x + HALF_W - 2, w.y + HALF_H); ctx.stroke();
          }
          if (getTile(x - 1, y)?.terrain && getTile(x - 1, y).terrain !== 'water') {
            ctx.beginPath(); ctx.moveTo(w.x, w.y + 1.5); ctx.lineTo(w.x - HALF_W + 2, w.y + HALF_H); ctx.stroke();
          }
        }

        // Subtle zone tint when empty
        if (t.zone && !t.building && !t.road) {
          const zCol = t.zone.type === 'R' ? 'rgba(84,188,124,0.34)' : t.zone.type === 'C' ? 'rgba(92,158,214,0.36)' : 'rgba(232,178,76,0.36)';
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

    // 2. Miniature Isometric Vehicles & Pedestrians
    for (const c of State.cars) {
      if (c.inTunnel && !tunnelOverlay) continue;
      const w = isoToWorld(c.x, c.y);
      const cy = w.y + HALF_H;
      if (c.inTunnel) {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath(); ctx.ellipse(w.x, cy, 4.2, 2.5, 0, 0, Math.PI * 2); ctx.fill();
      } else {
        // Soft ground contact shadow
        ctx.fillStyle = 'rgba(26, 38, 48, 0.24)';
        ctx.beginPath(); ctx.ellipse(w.x + 1, cy + 1.5, 4.8, 2.4, 0, 0, Math.PI * 2); ctx.fill();
        // Car body
        ctx.fillStyle = c.color;
        ctx.fillRect(w.x - 4.2, cy - 3.6, 8.4, 4.2);
        // Cabin roof highlight
        ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.fillRect(w.x - 2.6, cy - 5.2, 5.2, 2.2);
        // Warm headlight glow at night
        if (night > 0.32) {
          drawGlow(w.x + 3, cy - 1, 7, `rgba(255, 238, 170, ${0.42 * night})`);
        }
      }
    }

    for (const b of State.buses) {
      const w = isoToWorld(b.x, b.y);
      const cy = w.y + HALF_H;
      ctx.fillStyle = 'rgba(26, 38, 48, 0.26)';
      ctx.beginPath(); ctx.ellipse(w.x + 1, cy + 2, 7.2, 3.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = b.color;
      ctx.fillRect(w.x - 6.2, cy - 5.8, 12.4, 6.8);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(w.x - 4.8, cy - 4.4, 9.6, 2.4);
      if (night > 0.32) {
        drawGlow(w.x + 5, cy - 2, 9, `rgba(255, 238, 170, ${0.42 * night})`);
      }
    }

    if (showMicro) {
      for (const p of State.peds) {
        const w = isoToWorld(p.x, p.y);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(w.x + p.side * 9, w.y + HALF_H - 1.5, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 3. Trees, Wildflowers & Buildings (depth-sorted)
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const t = State.tiles[y][x];
        const w = isoToWorld(x, y);
        if (tunnelOverlay) ctx.globalAlpha = 0.2;

        if (!t.road && !t.building && !t.partOf && t.decor) {
          if (t.decor === 'tree') drawTree(w.x, w.y, 'single', x * 3 + y);
          else if (t.decor === 'trees') drawTree(w.x, w.y, 'dense', x * 5 + y);
          else if (t.decor === 'flower' && showMicro) {
            ctx.fillStyle = '#e89ca8';
            ctx.beginPath(); ctx.arc(w.x - 4, w.y + HALF_H, 1.9, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#f5dc78';
            ctx.beginPath(); ctx.arc(w.x + 5, w.y + HALF_H - 2, 1.8, 0, Math.PI * 2); ctx.fill();
          }
        }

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

    // 4. Elevated Metro Rail viaducts & sleek multi-car trains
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
        const ox = (car - 1) * 8;
        ctx.fillStyle = tr.color;
        ctx.fillRect(w.x - 5 + ox, w.y + HALF_H - 27, 11, 6.2);
        ctx.fillStyle = night > 0.25 ? '#ffeaa6' : '#e6f5fc';
        ctx.fillRect(w.x - 3.5 + ox, w.y + HALF_H - 25, 8, 2.3);
      }
    }

    // 5. Transit route overlay lines
    drawTransitLineRoutes();

    // 6. Selected tile / Hover ghost + coverage halo
    if (selectedTile && inBounds(selectedTile.x, selectedTile.y)) {
      const w = isoToWorld(selectedTile.x, selectedTile.y);
      drawDiamond(w.x, w.y, HALF_W, HALF_H, 'rgba(47,127,115,0.18)', '#2f7f73', 2.2);
    }
    if (hoverTile && inBounds(hoverTile.x, hoverTile.y)) {
      const def = getToolDef(State.activeTool);
      const [fw, fh] = def?.size || [1, 1];
      if (def?.radius) drawCoverageRing(hoverTile.x + fw * 0.5 - 0.5, hoverTile.y + fh * 0.5 - 0.5, def.radius);
      const w = isoToWorld(hoverTile.x, hoverTile.y);
      drawFootprint(
        w.x, w.y, fw, fh,
        State.activeTool === 'bulldoze' ? 'rgba(218,86,82,0.26)' : 'rgba(47,127,115,0.24)',
        State.activeTool === 'bulldoze' ? '#da5652' : '#2f7f73',
        2
      );
    }

    ctx.restore();

    // 7. Ambient sunset/night atmospheric wash & weather
    if (sunset > 0.05) {
      ctx.fillStyle = `rgba(245, 152, 92, ${0.11 * sunset})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (night > 0.05) {
      ctx.fillStyle = `rgba(18, 30, 56, ${0.28 * night})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (State.weather === 'rain') {
      ctx.strokeStyle = 'rgba(220, 238, 248, 0.42)';
      ctx.lineWidth = 1.1;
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
      const fogG = ctx.createLinearGradient(0, 0, 0, H);
      fogG.addColorStop(0, 'rgba(232, 240, 240, 0.34)');
      fogG.addColorStop(1, 'rgba(226, 236, 236, 0.16)');
      ctx.fillStyle = fogG;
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
          let col = '#a4cc9a';
          if (t.terrain === 'water') col = '#6bb4c7';
          else if (t.terrain === 'sand') col = '#e8d7b5';
          const anc = t.partOf ? getTile(t.partOf.ax, t.partOf.ay) : t;
          if (anc && anc.building) {
            if (anc.building.kind === 'zone') {
              col = anc.building.zoneType === 'R' ? '#5ea878' : anc.building.zoneType === 'C' ? '#5e96ba' : '#cfa35e';
            } else {
              col = '#8c7aa8';
            }
          } else if (t.road) {
            col = '#5c6670';
          } else if (t.rail) {
            col = '#386c8c';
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

    const c = screenToIso(window.innerWidth / 2, window.innerHeight / 2);
    const px = Math.max(0, Math.min(MW, c.x * step));
    const py = Math.max(0, Math.min(MH, c.y * step));
    miniCtx.save();
    miniCtx.strokeStyle = 'rgba(255,255,255,0.92)';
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
