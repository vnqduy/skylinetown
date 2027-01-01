/**
 * SkylineTown — Update 1.3: Industrial Building Archetypes (18 Designs)
 * Nordic / Coastal Pastel cozy diorama industry across Low (6), Mid (6), and High (6) density.
 * Pure zero-build Canvas 2D, 100% save-compatible, deterministic per-tile variety.
 */
(function () {
  // 8 curated coastal-industrial facade palettes: [top, leftSunlit, rightShaded]
  const FACADE_PALETTES = [
    ['#e8ecee', '#c6d0d6', '#a4b2ba'], // Harbour concrete
    ['#e2e8ec', '#b8c6ce', '#94a5b0'], // Weathered zinc
    ['#efe7dc', '#d8c5b2', '#b9a38e'], // Warm limestone-brick
    ['#e2ebe4', '#b8cbb8', '#96ad98'], // Faded sage cladding
    ['#dde6ed', '#acc0cf', '#89a0b2'], // Coastal slate-blue
    ['#efe3dc', '#d9bfb0', '#ba9c8c'], // Soft clay terracotta
    ['#f2f6f8', '#d6e1e6', '#b6c5cc'], // Clean lab pearl
    ['#f2eee6', '#dfd7c8', '#c2b8a6']  // Cream stucco depot
  ];

  // 6 curated maritime/industrial accent palettes: [primary, lightTrim, glowHint]
  const ACCENT_PALETTES = [
    ['#c86d52', '#f3eae4', 'rgba(232, 138, 108, 0.42)'], // Maritime rust
    ['#568e86', '#e6f2ef', 'rgba(116, 198, 186, 0.38)'], // Seafoam steel
    ['#d49b4b', '#f8f0df', 'rgba(255, 206, 118, 0.44)'], // Ochre safety amber
    ['#4b657e', '#e5ecf2', 'rgba(142, 192, 224, 0.38)'], // Harbour navy
    ['#688f6e', '#eaf2eb', 'rgba(154, 212, 166, 0.38)'], // Botanical sage
    ['#b87c6a', '#f5ebe7', 'rgba(224, 162, 138, 0.40)']  // Dusty copper
  ];

  const ARCHETYPES = {
    1: [
      { id: 'timber_workshop', name: 'Timber Workshop' },
      { id: 'mini_warehouse', name: 'Mini Warehouse' },
      { id: 'fishery_shed', name: 'Fishery Shed' },
      { id: 'bakery_depot', name: 'Bakery Depot' },
      { id: 'glass_greenhouse', name: 'Glass Greenhouse' },
      { id: 'craft_studio', name: 'Craft Studio' }
    ],
    2: [
      { id: 'sawtooth_factory', name: 'Sawtooth Factory' },
      { id: 'logistics_hub', name: 'Logistics Hub' },
      { id: 'coastal_brewery', name: 'Coastal Brewery' },
      { id: 'printing_plant', name: 'Printing Plant' },
      { id: 'cold_storage', name: 'Cold Storage' },
      { id: 'solar_depot', name: 'Solar Depot' }
    ],
    3: [
      { id: 'clean_lab', name: 'Clean Lab' },
      { id: 'coastal_refinery', name: 'Coastal Refinery' },
      { id: 'automated_fulfillment', name: 'Automated Fulfillment' },
      { id: 'robotic_plant', name: 'Robotic Plant' },
      { id: 'research_campus', name: 'Research Campus' },
      { id: 'energy_storage', name: 'Energy Storage Complex' }
    ]
  };

  function getIndArchetype(b, tx, ty) {
    const d = Math.max(1, Math.min(3, b.density || 1));
    const list = ARCHETYPES[d];
    const v = b.variant || 0;
    // Distinct hash constants and avalanche mixing from buildings_res.js and buildings_com.js
    let h = (Math.imul(tx + 53, 3266489917) + Math.imul(ty + 41, 2246822507) + Math.imul(v + 17, 1597334637)) >>> 0;
    h = (h ^ (h >>> 15)) >>> 0;
    h = Math.imul(h, 2048144777) >>> 0;
    h = (h ^ (h >>> 13)) >>> 0;
    h = Math.imul(h, 374761397) >>> 0;
    h = (h ^ (h >>> 16)) >>> 0;
    const index = h % list.length;
    return { index, density: d, ...list[index] };
  }

  function getRoadFacing(tx, ty) {
    const st = window.SkylineState;
    if (!st || !st.getTile) return 'both';
    const hasS = !!st.getTile(tx, ty + 1)?.road;
    const hasE = !!st.getTile(tx + 1, ty)?.road;
    if (hasS && hasE) return 'both';
    if (hasS) return 'left';
    if (hasE) return 'right';
    return 'both';
  }

  function getSimTick(H) {
    if (H && typeof H.simTick === 'number') return H.simTick;
    return (window.SkylineState && window.SkylineState.State && window.SkylineState.State.simTick) || 0;
  }

  function drawShrub(ctx, x, y, r = 2.6, col = '#689371') {
    ctx.fillStyle = 'rgba(32,48,42,0.16)';
    ctx.beginPath(); ctx.ellipse(x + 0.8, y + 1.2, r * 1.1, r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(x, y - r * 0.4, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(208, 236, 202, 0.48)';
    ctx.beginPath(); ctx.arc(x - r * 0.25, y - r * 0.65, r * 0.42, 0, Math.PI * 2); ctx.fill();
  }

  function drawCrate(ctx, x, y, w, h, colTop, colL, colR) {
    ctx.fillStyle = colL;
    ctx.beginPath();
    ctx.moveTo(x - w, y);
    ctx.lineTo(x, y + w * 0.5);
    ctx.lineTo(x, y + w * 0.5 - h);
    ctx.lineTo(x - w, y - h);
    ctx.closePath(); ctx.fill();

    ctx.fillStyle = colR;
    ctx.beginPath();
    ctx.moveTo(x, y + w * 0.5);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y - h);
    ctx.lineTo(x, y + w * 0.5 - h);
    ctx.closePath(); ctx.fill();

    ctx.fillStyle = colTop;
    ctx.beginPath();
    ctx.moveTo(x, y - w * 0.5 - h);
    ctx.lineTo(x + w, y - h);
    ctx.lineTo(x, y + w * 0.5 - h);
    ctx.lineTo(x - w, y - h);
    ctx.closePath(); ctx.fill();
  }

  function drawCylinderTank(ctx, x, y, r, h, colBody, colShade, colTop, night) {
    const ry = r * 0.5;
    // Soft ground shadow
    ctx.fillStyle = 'rgba(28, 38, 48, 0.16)';
    ctx.beginPath(); ctx.ellipse(x + r * 0.35, y + 1.4, r * 1.15, ry * 1.1, 0, 0, Math.PI * 2); ctx.fill();

    // Body cylinder
    const grad = ctx.createLinearGradient(x - r, y, x + r, y);
    grad.addColorStop(0, colBody);
    grad.addColorStop(0.6, colBody);
    grad.addColorStop(1, colShade);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x - r, y);
    ctx.lineTo(x - r, y - h);
    ctx.ellipse(x, y - h, r, ry, 0, Math.PI, 0, true);
    ctx.lineTo(x + r, y);
    ctx.ellipse(x, y, r, ry, 0, 0, Math.PI, false);
    ctx.closePath();
    ctx.fill();

    // Subtle tank rim bands
    ctx.strokeStyle = 'rgba(40, 56, 70, 0.18)';
    ctx.lineWidth = 0.65;
    ctx.beginPath(); ctx.ellipse(x, y - h * 0.5, r, ry, 0, 0, Math.PI); ctx.stroke();

    // Top cap
    ctx.fillStyle = night > 0.3 ? 'rgba(210, 224, 232, 0.92)' : colTop;
    ctx.beginPath(); ctx.ellipse(x, y - h, r, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.38)';
    ctx.lineWidth = 0.65;
    ctx.beginPath(); ctx.ellipse(x, y - h, r * 0.72, ry * 0.72, 0, Math.PI, Math.PI * 2); ctx.stroke();
  }

  function drawSteamWisp(ctx, x, y, tick, seed, scale = 1, night = 0) {
    const baseAlpha = night > 0.25 ? 0.32 : 0.44;
    for (let i = 0; i < 2; i++) {
      const p = (tick * 0.55 + seed + i * 0.5) % 1;
      const px = x + p * 7.5 * scale + Math.sin(tick * 1.4 + seed * 6 + i * 2) * 1.4;
      const py = y - p * 12 * scale;
      const r = (1.8 + p * 3.1) * scale;
      ctx.fillStyle = `rgba(246, 250, 252, ${(baseAlpha * (1 - p)).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawCorrugatedLines(ctx, wx, wy, fw, fh, h, count, col, H) {
    const { HALF_W, HALF_H } = H;
    const rx = wx + fw * HALF_W;
    const ry = wy + fw * HALF_H - h;
    const lx = wx - fh * HALF_W;
    const ly = wy + fh * HALF_H - h;
    const bx = wx + (fw - fh) * HALF_W;
    const by = wy + (fw + fh) * HALF_H - h;
    const tx = wx;
    const ty = wy - h;

    ctx.strokeStyle = col;
    ctx.lineWidth = 0.65;
    for (let i = 1; i < count; i++) {
      const f = i / count;
      const ax = tx + (rx - tx) * f;
      const ay = ty + (ry - ty) * f;
      const ex = lx + (bx - lx) * f;
      const ey = ly + (by - ly) * f;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }
  }

  function drawSawtoothRoof(ctx, wx, wy, fw, fh, baseH, bays, peakH, colSlope, colGlass, colEnd, night, H) {
    const { HALF_W, HALF_H } = H;
    const rx = wx + fw * HALF_W;
    const ry = wy + fw * HALF_H - baseH;
    const lx = wx - fh * HALF_W;
    const ly = wy + fh * HALF_H - baseH;
    const bx = wx + (fw - fh) * HALF_W;
    const by = wy + (fw + fh) * HALF_H - baseH;
    const tx = wx;
    const ty = wy - baseH;

    for (let i = 0; i < bays; i++) {
      const t0 = i / bays;
      const t1 = (i + 1) / bays;
      // Back-top edge points along left-axis (t -> tx..lx, r -> rx..bx)
      const p0x = tx + (lx - tx) * t0;
      const p0y = ty + (ly - ty) * t0;
      const p1x = tx + (lx - tx) * t1;
      const p1y = ty + (ly - ty) * t1;
      const q0x = rx + (bx - rx) * t0;
      const q0y = ry + (by - ry) * t0;
      const q1x = rx + (bx - rx) * t1;
      const q1y = ry + (by - ry) * t1;

      // Vertical skylight face
      ctx.fillStyle = night > 0.25 ? `rgba(255, 224, 150, ${0.65 + 0.25 * night})` : colGlass;
      ctx.beginPath();
      ctx.moveTo(p0x, p0y);
      ctx.lineTo(q0x, q0y);
      ctx.lineTo(q0x, q0y - peakH);
      ctx.lineTo(p0x, p0y - peakH);
      ctx.closePath();
      ctx.fill();

      // Sloped corrugated roof face
      ctx.fillStyle = colSlope;
      ctx.beginPath();
      ctx.moveTo(p0x, p0y - peakH);
      ctx.lineTo(q0x, q0y - peakH);
      ctx.lineTo(q1x, q1y);
      ctx.lineTo(p1x, p1y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(42, 58, 72, 0.16)';
      ctx.lineWidth = 0.6;
      ctx.stroke();

      // Right-facing triangular gable cap
      ctx.fillStyle = colEnd;
      ctx.beginPath();
      ctx.moveTo(q0x, q0y);
      ctx.lineTo(q0x, q0y - peakH);
      ctx.lineTo(q1x, q1y);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawLoadingBay(ctx, wx, wy, fw, fh, doorH, count, facing, night, accentCol, H) {
    const { HALF_W, HALF_H } = H;
    const rx = wx + fw * HALF_W;
    const ry = wy + fw * HALF_H;
    const lx = wx - fh * HALF_W;
    const ly = wy + fh * HALF_H;
    const bx = wx + (fw - fh) * HALF_W;
    const by = wy + (fw + fh) * HALF_H;

    const drawSide = (ax, ay, ex, ey) => {
      for (let i = 0; i < count; i++) {
        const s0 = 0.12 + (0.76 * i) / count + 0.03;
        const s1 = 0.12 + (0.76 * (i + 1)) / count - 0.03;
        const x0 = ax + (ex - ax) * s0;
        const y0 = ay + (ey - ay) * s0;
        const x1 = ax + (ex - ax) * s1;
        const y1 = ay + (ey - ay) * s1;

        ctx.fillStyle = night > 0.25 && i % 2 === 0 ? 'rgba(248, 214, 146, 0.72)' : '#5f6f7a';
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.lineTo(x1, y1 - doorH);
        ctx.lineTo(x0, y0 - doorH);
        ctx.closePath();
        ctx.fill();

        // Roll-up shutter horizontal slats
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.moveTo(x0, y0 - doorH * 0.35); ctx.lineTo(x1, y1 - doorH * 0.35);
        ctx.moveTo(x0, y0 - doorH * 0.68); ctx.lineTo(x1, y1 - doorH * 0.68);
        ctx.stroke();

        // Accent lintel trim
        ctx.strokeStyle = accentCol;
        ctx.lineWidth = 1.05;
        ctx.beginPath();
        ctx.moveTo(x0, y0 - doorH - 0.5);
        ctx.lineTo(x1, y1 - doorH - 0.5);
        ctx.stroke();
      }
    };

    if (facing === 'left' || facing === 'both') drawSide(lx, ly, bx, by);
    if (facing === 'right' || facing === 'both') drawSide(bx, by, rx, ry);
  }

  function drawSolarStrip(ctx, wx, wy, fw, fh, yOff, rows, cols, H) {
    const { HALF_W, HALF_H } = H;
    const tx = wx;
    const ty = wy - yOff;
    const rx = wx + fw * HALF_W;
    const ry = wy + fw * HALF_H - yOff;
    const lx = wx - fh * HALF_W;
    const ly = wy + fh * HALF_H - yOff;

    for (let r = 0; r < rows; r++) {
      const v0 = 0.14 + (0.72 * r) / rows + 0.03;
      const v1 = 0.14 + (0.72 * (r + 1)) / rows - 0.03;
      for (let c = 0; c < cols; c++) {
        const u0 = 0.14 + (0.72 * c) / cols + 0.03;
        const u1 = 0.14 + (0.72 * (c + 1)) / cols - 0.03;

        const pt = (u, v) => [
          tx + (rx - tx) * u + (lx - tx) * v,
          ty + (ry - ty) * u + (ly - ty) * v
        ];
        const [x0, y0] = pt(u0, v0);
        const [x1, y1] = pt(u1, v0);
        const [x2, y2] = pt(u1, v1);
        const [x3, y3] = pt(u0, v1);

        ctx.fillStyle = (r + c) % 2 === 0 ? '#406a92' : '#4d7ba6';
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.lineTo(x3, y3);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(220, 236, 248, 0.45)';
        ctx.lineWidth = 0.45;
        ctx.stroke();
      }
    }
  }

  function drawLamp(ctx, x, y, night, glowCol, drawGlow, r = 1.6) {
    if (night > 0.22) {
      drawGlow(x, y, 10 + r * 2, glowCol);
      ctx.fillStyle = '#fff4c8';
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#c88c66';
      ctx.beginPath(); ctx.arc(x, y, r * 0.72, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawLow(ctx, H, id, fp, fp2, ac, ac2, lv, scaleY, wx, wy, night, facing, tick, seed) {
    const { drawIsoBox, drawGableRoof, drawDiamond, drawFootprint, drawGlow, HALF_W, HALF_H, showMicro } = H;
    drawFootprint(wx, wy + 2, 0.94, 0.94, '#d9d8d0', 'rgba(42, 54, 62, 0.14)', 0.7);

    switch (id) {
      case 'timber_workshop': {
        const h = (11 + lv * 3.2) * scaleY;
        drawIsoBox(wx - 2, wy + 2, 0.68, 0.74, h, fp[0], fp[1], fp[2], night, { rows: 1, cols: 2 });
        drawGableRoof(wx - 2, wy + 2 - h, 0.72, 0.78, 6.2 + lv * 0.7, ac[0], '#9e5c48');
        if (showMicro) {
          drawLoadingBay(ctx, wx - 2, wy + 2, 0.68, 0.74, 5.4, 1, facing === 'both' ? 'left' : facing, night, ac[0], H);
          drawCrate(ctx, wx + 13, wy + 12, 4.0, 3.0, '#d8b48a', '#be966c', '#a17c57');
          if (lv >= 2) drawCrate(ctx, wx + 13, wy + 8.5, 3.6, 2.6, '#e2c298', '#c6a074', '#a8845d');
          drawLamp(ctx, wx - 11, wy + 12 - h * 0.6, night, ac[2], drawGlow, 1.5);
        }
        break;
      }
      case 'mini_warehouse': {
        const h = (12 + lv * 3.6) * scaleY;
        drawIsoBox(wx, wy + 2, 0.84, 0.80, h, fp[0], fp[1], fp[2], night, null);
        if (showMicro) {
          drawCorrugatedLines(ctx, wx, wy + 2, 0.84, 0.80, h, 5, 'rgba(60,78,92,0.2)', H);
          drawLoadingBay(ctx, wx, wy + 2, 0.84, 0.80, 6.5, lv >= 3 ? 2 : 1, facing, night, ac[0], H);
          if (lv >= 2) drawSolarStrip(ctx, wx, wy + 2, 0.78, 0.42, h + 0.4, 1, 2, H);
          drawLamp(ctx, wx, wy + 2 - h + 0.84 * HALF_H, night, 'rgba(255, 212, 128, 0.42)', drawGlow, 1.6);
        }
        break;
      }
      case 'fishery_shed': {
        const h = (10 + lv * 3.0) * scaleY;
        drawIsoBox(wx, wy + 2, 0.78, 0.74, h, fp[0], '#9db8ca', '#7e9ab0', night, { rows: 1, cols: 2 });
        drawGableRoof(wx, wy + 2 - h, 0.82, 0.78, 6.6 + lv * 0.6, '#5f7e94', '#4d687d');
        if (showMicro) {
          drawLoadingBay(ctx, wx, wy + 2, 0.78, 0.74, 5.2, 1, facing === 'both' ? 'right' : facing, night, ac2[0], H);
          drawCrate(ctx, wx - 13, wy + 13, 3.6, 2.8, '#dce8ef', '#b8cddb', '#98b2c4');
          drawCrate(ctx, wx - 9, wy + 16, 3.2, 2.4, '#e6d5be', '#ccb69c', '#b09980');
          drawLamp(ctx, wx + 12, wy + 11 - h * 0.5, night, 'rgba(255, 218, 138, 0.45)', drawGlow, 1.6);
        }
        break;
      }
      case 'bakery_depot': {
        const h = (11 + lv * 3.4) * scaleY;
        drawIsoBox(wx, wy + 2, 0.80, 0.80, h, '#f4ece2', '#e4d3be', '#c7b39b', night, { rows: 1, cols: 2 });
        drawGableRoof(wx, wy + 2 - h, 0.84, 0.84, 6.0, ac[0], '#9b5f4d');
        // Small vent stack with soft baking steam
        const sx = wx + 8, sy = wy + 1 - h;
        drawIsoBox(sx, sy, 0.14, 0.14, 8 + lv * 1.5, '#ede8e0', '#d4cbc0', '#b8aea2', 0, null, { noShadow: true });
        if (showMicro) {
          drawSteamWisp(ctx, sx, sy - 9 - lv * 1.5, tick, seed, 0.85, night);
          drawLoadingBay(ctx, wx, wy + 2, 0.80, 0.80, 5.5, 1, facing === 'both' ? 'left' : facing, night, ac[0], H);
          drawShrub(ctx, wx + 14, wy + 15, 2.5);
        }
        break;
      }
      case 'glass_greenhouse': {
        const h = (8.5 + lv * 2.4) * scaleY;
        drawIsoBox(wx, wy + 2, 0.84, 0.78, 2.6, '#d9e0d6', '#bfc9bc', '#a2afa0', night, null);
        // Interior planter rows
        drawDiamond(wx, wy + 2 - 2.6 + (0.84 - 0.62) * HALF_H, HALF_W * 0.62, HALF_H * 0.62, '#6fa074');
        const glassCol = night > 0.25 ? `rgba(255, 224, 152, ${0.65 + 0.2 * night})` : 'rgba(196, 232, 238, 0.72)';
        const glassShade = night > 0.25 ? `rgba(240, 198, 122, ${0.58 + 0.2 * night})` : 'rgba(164, 210, 222, 0.66)';
        drawIsoBox(wx, wy + 2 - 2.6, 0.80, 0.74, h, 'rgba(228,244,246,0.72)', glassCol, glassShade, night, { rows: 1, cols: 3 }, { noShadow: true });
        drawGableRoof(wx, wy + 2 - 2.6 - h, 0.80, 0.74, 5.4, 'rgba(218, 238, 244, 0.78)', 'rgba(178, 212, 222, 0.72)');
        if (showMicro && night > 0.25) {
          drawGlow(wx, wy - h * 0.3, 18, `rgba(255, 218, 134, ${0.34 * night})`);
        }
        break;
      }
      default: { // craft_studio
        const h = (12 + lv * 3.8) * scaleY;
        drawIsoBox(wx, wy + 2, 0.76, 0.78, h, fp2[0], fp2[1], fp2[2], night, { rows: 1 + (lv >= 2 ? 1 : 0), cols: 2 });
        if (showMicro) {
          drawSawtoothRoof(ctx, wx, wy + 2, 0.76, 0.78, h, 2, 4.2, fp[0], '#b8d9e6', fp[2], night, H);
          drawLoadingBay(ctx, wx, wy + 2, 0.76, 0.78, 5.2, 1, facing === 'both' ? 'right' : facing, night, ac2[0], H);
          drawShrub(ctx, wx - 14, wy + 15, 2.7, '#64926c');
          drawLamp(ctx, wx - 11, wy + 13 - h * 0.45, night, ac[2], drawGlow, 1.5);
        }
        break;
      }
    }
  }

  function drawMid(ctx, H, id, fp, fp2, ac, ac2, lv, scaleY, wx, wy, night, facing, tick, seed) {
    const { drawIsoBox, drawGableRoof, drawDiamond, drawFootprint, drawGlow, HALF_W, HALF_H, showMicro } = H;
    drawFootprint(wx, wy + 2, 0.96, 0.96, '#d3d5cf', 'rgba(38, 50, 58, 0.16)', 0.75);

    switch (id) {
      case 'sawtooth_factory': {
        const h = (16 + lv * 5.2) * scaleY;
        drawIsoBox(wx, wy + 2, 0.88, 0.86, h, fp[0], fp[1], fp[2], night, { rows: 1 + (lv >= 2 ? 1 : 0), cols: 3 });
        drawSawtoothRoof(ctx, wx, wy + 2, 0.88, 0.86, h, lv >= 3 ? 3 : 2, 5.2, fp2[0], '#b9dce8', fp2[2], night, H);
        // Neat vent stack
        const sx = wx + 12, sy = wy + 1 - h;
        drawIsoBox(sx, sy, 0.15, 0.15, 13 + lv * 3, '#e8e2d8', '#cbc0b2', '#b0a396', 0, null, { noShadow: true });
        if (showMicro) {
          drawLoadingBay(ctx, wx, wy + 2, 0.88, 0.86, 6.2, 2, facing, night, ac[0], H);
          drawSteamWisp(ctx, sx, sy - 14 - lv * 3, tick, seed, 1.0, night);
        }
        break;
      }
      case 'logistics_hub': {
        const h = (14 + lv * 4.5) * scaleY;
        drawIsoBox(wx, wy + 2, 0.90, 0.88, h, fp[0], fp[1], fp[2], night, { rows: 1, cols: 4 });
        if (showMicro) {
          drawCorrugatedLines(ctx, wx, wy + 2, 0.90, 0.88, h, 6, 'rgba(54,72,86,0.2)', H);
          drawLoadingBay(ctx, wx, wy + 2, 0.90, 0.88, 6.6, 3, facing, night, ac2[0], H);
          // Rooftop HVAC & solar patch
          drawIsoBox(wx - 7, wy + 1 - h + 0.35 * HALF_H, 0.24, 0.22, 3.8, '#e8eef2', '#c8d4dc', '#a9b8c2', 0, null, { noShadow: true });
          if (lv >= 2) drawSolarStrip(ctx, wx + 2, wy + 2, 0.44, 0.42, h + 0.5, 2, 2, H);
          drawLamp(ctx, wx - 16, wy + 12, night, 'rgba(255, 224, 150, 0.4)', drawGlow, 1.6);
          drawLamp(ctx, wx + 16, wy + 12, night, 'rgba(255, 224, 150, 0.4)', drawGlow, 1.6);
        }
        break;
      }
      case 'coastal_brewery': {
        const h = (15 + lv * 4.6) * scaleY;
        drawIsoBox(wx - 5, wy + 2, 0.62, 0.78, h, '#f2e8dc', '#dcc4ae', '#be9f88', night, { rows: 2, cols: 2 });
        drawGableRoof(wx - 5, wy + 2 - h, 0.66, 0.82, 6.0, ac[0], '#965948');
        // Gleaming copper/steel fermentation silos
        drawCylinderTank(ctx, wx + 12, wy + 10, 4.6, 16 + lv * 3.5, '#d6b192', '#b38b6b', '#ead0b8', night);
        if (lv >= 2) drawCylinderTank(ctx, wx + 17, wy + 6, 4.0, 14 + lv * 3, '#d8dfe2', '#b2c0c8', '#eef3f5', night);
        if (showMicro) {
          drawLoadingBay(ctx, wx - 5, wy + 2, 0.62, 0.78, 5.4, 1, 'left', night, ac[2], H);
          drawSteamWisp(ctx, wx + 12, wy - 7 - lv * 3.5, tick, seed, 0.85, night);
        }
        break;
      }
      case 'printing_plant': {
        const h = (18 + lv * 5.2) * scaleY;
        drawIsoBox(wx, wy + 2, 0.86, 0.84, h, fp[0], fp[1], fp[2], night, { rows: 2, cols: 3 });
        drawIsoBox(wx - 4, wy + 2 - h + (0.86 - 0.56) * HALF_H, 0.56, 0.60, 6.5 * scaleY, '#f0f5f7', fp2[1], fp2[2], night, { rows: 1, cols: 2, glass: true }, { noShadow: true });
        if (showMicro) {
          drawLoadingBay(ctx, wx, wy + 2, 0.86, 0.84, 6.0, 2, facing, night, ac[0], H);
          drawCylinderTank(ctx, wx + 14, wy + 11, 3.6, 12 + lv * 2, '#eceef0', '#c2ccd4', '#f8fafc', night);
          drawLamp(ctx, wx - 4, wy + 2 - h - 6.5 * scaleY + 0.56 * HALF_H, night, ac2[2], drawGlow, 1.5);
        }
        break;
      }
      case 'cold_storage': {
        const h = (19 + lv * 5.5) * scaleY;
        drawIsoBox(wx, wy + 2, 0.88, 0.86, h, '#e8f1f6', '#c2d6e4', '#9cb6c8', night, { rows: 1, cols: 2 });
        if (showMicro) {
          drawLoadingBay(ctx, wx, wy + 2, 0.88, 0.86, 6.8, 2, facing, night, '#4f86a8', H);
          // Rooftop condenser chillers
          drawIsoBox(wx - 8, wy + 2 - h + 0.44 * HALF_H, 0.24, 0.24, 4.4, '#eef4f8', '#cbd8e2', '#a8b8c4', 0, null, { noShadow: true });
          drawIsoBox(wx + 6, wy + 2 - h + 0.48 * HALF_H, 0.24, 0.24, 4.4, '#eef4f8', '#cbd8e2', '#a8b8c4', 0, null, { noShadow: true });
          drawLamp(ctx, wx, wy + 2 - h + 0.88 * HALF_H, night, 'rgba(130, 206, 238, 0.44)', drawGlow, 1.7);
        }
        break;
      }
      default: { // solar_depot
        const h = (15 + lv * 4.5) * scaleY;
        drawIsoBox(wx, wy + 2, 0.88, 0.86, h, '#edf1f2', '#c8d4da', '#a6b6bf', night, { rows: 1, cols: 3 });
        drawSolarStrip(ctx, wx, wy + 2, 0.84, 0.82, h + 0.4, lv >= 3 ? 3 : 2, 3, H);
        if (showMicro) {
          drawLoadingBay(ctx, wx, wy + 2, 0.88, 0.86, 5.8, 2, facing, night, '#568e86', H);
          drawLamp(ctx, wx + 13, wy + 13, night, 'rgba(116, 212, 198, 0.44)', drawGlow, 1.6);
          drawShrub(ctx, wx - 16, wy + 14, 2.4, '#5e8e6e');
        }
        break;
      }
    }
  }

  function drawHigh(ctx, H, id, fp, fp2, ac, ac2, lv, scaleY, wx, wy, night, facing, tick, seed) {
    const { drawIsoBox, drawDiamond, drawFootprint, drawGlow, HALF_W, HALF_H, showMicro } = H;
    drawFootprint(wx, wy + 2, 0.96, 0.96, '#cfd4d2', 'rgba(34, 46, 56, 0.18)', 0.8);

    switch (id) {
      case 'clean_lab': {
        const h1 = (24 + lv * 8) * scaleY;
        const h2 = (14 + lv * 5) * scaleY;
        drawIsoBox(wx, wy + 2, 0.88, 0.88, h1, '#f2f6f8', '#d2e0e8', '#b0c4d0', night, { rows: Math.floor(h1 / 7.5), cols: 3, glass: true });
        drawIsoBox(wx - 2, wy + 2 - h1 + (0.88 - 0.62) * HALF_H, 0.62, 0.62, h2, '#f6fafc', '#c6dce6', '#9eb8c6', night, { rows: 2, cols: 2, glass: true }, { noShadow: true });
        if (showMicro) {
          const topY = wy + 2 - h1 - h2 + 0.88 * HALF_H;
          ctx.fillStyle = '#e8f1f5';
          ctx.beginPath(); ctx.ellipse(wx - 2, topY, 6.2, 3.8, 0, Math.PI, 0); ctx.closePath(); ctx.fill();
          drawLamp(ctx, wx - 2, topY - 4.2, night, 'rgba(130, 218, 206, 0.48)', drawGlow, 1.8);
        }
        break;
      }
      case 'coastal_refinery': {
        const h = (18 + lv * 5.5) * scaleY;
        drawIsoBox(wx - 5, wy + 2, 0.66, 0.72, h, fp[0], fp[1], fp[2], night, { rows: 2, cols: 2 });
        // Twin storage tanks
        drawCylinderTank(ctx, wx + 11, wy + 12, 5.2, 18 + lv * 4, '#e6edf0', '#b8c6ce', '#f2f6f8', night);
        drawCylinderTank(ctx, wx + 15, wy + 4, 4.4, 15 + lv * 3.5, '#dfe6ea', '#afbfc8', '#edf2f4', night);
        // Twin slender stacks with soft steam wisps
        const s1x = wx - 11, s1y = wy + 1 - h;
        const s2x = wx - 3, s2y = wy - 2 - h;
        drawIsoBox(s1x, s1y, 0.14, 0.14, 18 + lv * 5, '#edf1f2', '#c8d2d8', '#a6b4bc', 0, null, { noShadow: true });
        drawIsoBox(s2x, s2y, 0.12, 0.12, 14 + lv * 4, '#edf1f2', '#c8d2d8', '#a6b4bc', 0, null, { noShadow: true });
        if (showMicro) {
          drawSteamWisp(ctx, s1x, s1y - 19 - lv * 5, tick, seed, 1.1, night);
          drawSteamWisp(ctx, s2x, s2y - 15 - lv * 4, tick, seed + 0.35, 0.9, night);
          drawLamp(ctx, s1x, s1y - 18 - lv * 5, night, 'rgba(255, 194, 118, 0.5)', drawGlow, 1.6);
        }
        break;
      }
      case 'automated_fulfillment': {
        const h = (26 + lv * 9) * scaleY;
        drawIsoBox(wx, wy + 2, 0.90, 0.88, h, fp[0], fp[1], fp[2], night, { rows: 2, cols: 4 });
        if (showMicro) {
          drawLoadingBay(ctx, wx, wy + 2, 0.90, 0.88, 7.2, 3, facing, night, ac[0], H);
          drawSolarStrip(ctx, wx, wy + 2, 0.82, 0.80, h + 0.4, 3, 3, H);
          drawLamp(ctx, wx, wy + 2 - h + 0.90 * HALF_H, night, 'rgba(255, 214, 128, 0.48)', drawGlow, 1.9);
        }
        break;
      }
      case 'robotic_plant': {
        const h1 = (22 + lv * 7) * scaleY;
        const h2 = (16 + lv * 5) * scaleY;
        drawIsoBox(wx, wy + 2, 0.88, 0.86, h1, fp[0], fp[1], fp[2], night, { rows: 2, cols: 3, glass: true });
        drawIsoBox(wx + 5, wy + 2 - h1, 0.62, 0.58, h2, '#eef4f6', '#b8ccd6', '#94abb8', night, { rows: 2, cols: 2, glass: true }, { noShadow: true });
        if (showMicro) {
          drawSawtoothRoof(ctx, wx - 4, wy + 2, 0.54, 0.72, h1, 2, 4.8, fp2[0], '#a8d6e4', fp2[2], night, H);
          drawLoadingBay(ctx, wx, wy + 2, 0.88, 0.86, 6.2, 2, facing, night, ac2[0], H);
          drawLamp(ctx, wx + 5, wy + 2 - h1 - h2 + 0.62 * HALF_H, night, 'rgba(130, 212, 232, 0.5)', drawGlow, 1.8);
        }
        break;
      }
      case 'research_campus': {
        const hL = (24 + lv * 8) * scaleY;
        const hR = (20 + lv * 6.5) * scaleY;
        drawIsoBox(wx - 8, wy + 6, 0.46, 0.68, hL, '#f2f6f8', '#cbdbe4', '#a8bdc9', night, { rows: 3, cols: 2, glass: true });
        drawIsoBox(wx + 9, wy, 0.46, 0.68, hR, '#eef4f2', '#c0d6cf', '#9cb6ae', night, { rows: 3, cols: 2, glass: true });
        // Glass skybridge
        drawIsoBox(wx, wy + 3 - Math.min(hL, hR) * 0.62, 0.34, 0.24, 5.4, '#e6f2f6', '#b6d4e0', '#92b4c2', night, null, { noShadow: true });
        if (showMicro) {
          drawDiamond(wx, wy + 3, HALF_W * 0.30, HALF_H * 0.30, '#78b084');
          drawLamp(ctx, wx - 8, wy + 6 - hL + 0.46 * HALF_H, night, 'rgba(146, 224, 210, 0.46)', drawGlow, 1.8);
        }
        break;
      }
      default: { // energy_storage
        const h = (18 + lv * 5.5) * scaleY;
        // Base control pavilion
        drawIsoBox(wx, wy + 2, 0.88, 0.88, 6.5 * scaleY, '#e6ecee', '#c2ced4', '#a0b0b8', night, null);
        // Neat rows of modular battery monoliths
        const cols = lv >= 3 ? 3 : 2;
        for (let i = 0; i < cols; i++) {
          const ox = -11 + i * 10;
          const oy = 6 - i * 4.5;
          drawIsoBox(wx + ox, wy + oy - 6.5 * scaleY, 0.24, 0.46, h - 6, '#edf3f6', '#bfd2dc', '#99b2be', night, null, { noShadow: true });
        }
        if (showMicro) {
          drawCylinderTank(ctx, wx + 13, wy + 8, 3.8, 12 + lv * 2.5, '#dde6eb', '#b4c4ce', '#f2f6f8', night);
          drawLamp(ctx, wx - 11, wy + 6 - h + 4, night, 'rgba(116, 222, 206, 0.52)', drawGlow, 1.7);
          drawLamp(ctx, wx + 9, wy - 3 - h + 4, night, 'rgba(255, 214, 128, 0.46)', drawGlow, 1.7);
        }
        break;
      }
    }
  }

  function drawIndustrial(ctx, H, b, tx, ty, wx, wy, night) {
    const bounce = b.popBounce ? Math.sin(b.popBounce * Math.PI) * 0.18 : 0;
    const scaleY = 1 + bounce;
    const lv = Math.max(1, Math.min(3, b.level || 1));
    const arch = getIndArchetype(b, tx, ty);
    const v = b.variant || 0;
    const fp = FACADE_PALETTES[(v + arch.index) % FACADE_PALETTES.length];
    const fp2 = FACADE_PALETTES[(v + arch.index + 3) % FACADE_PALETTES.length];
    const ac = ACCENT_PALETTES[(v + arch.index + arch.density) % ACCENT_PALETTES.length];
    const ac2 = ACCENT_PALETTES[(v + arch.index + arch.density + 2) % ACCENT_PALETTES.length];
    const facing = getRoadFacing(tx, ty);
    const tick = getSimTick(H);
    const seed = (tx * 0.37 + ty * 0.61 + v * 0.19) % 1;

    if (arch.density === 1) {
      drawLow(ctx, H, arch.id, fp, fp2, ac, ac2, lv, scaleY, wx, wy, night, facing, tick, seed);
    } else if (arch.density === 2) {
      drawMid(ctx, H, arch.id, fp, fp2, ac, ac2, lv, scaleY, wx, wy, night, facing, tick, seed);
    } else {
      drawHigh(ctx, H, arch.id, fp, fp2, ac, ac2, lv, scaleY, wx, wy, night, facing, tick, seed);
    }
  }

  window.SkylineInd = {
    getIndArchetype,
    drawIndustrial,
    ARCHETYPES
  };
})();
