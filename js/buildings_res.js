/**
 * SkylineTown — Update 1.1: Residential Building Archetypes (18 Designs)
 * Nordic / Coastal Pastel cozy diorama houses across Low (6), Mid (6), and High (6) density.
 * Pure zero-build Canvas 2D, 100% save-compatible, deterministic per-tile variety.
 */
(function () {
  // 8 curated TRMNL Architectural Ink wall palettes: [top, leftSunlit, rightShaded]
  const WALL_PALETTES = [
    ['#fbfaf6', '#ece8de', '#d1ccc0'], // Paper white
    ['#f5f2eb', '#e4dfd3', '#c6c0b2'], // Warm vellum
    ['#eef0ef', '#dde1e0', '#bec4c2'], // Cool drafting grey
    ['#f3ede4', '#e3d8c9', '#c7baaa'], // Limestone wash
    ['#edf0ec', '#dae0d8', '#bcc4ba'], // Pale sage paper
    ['#f4efe8', '#e2dbd0', '#c4bcb0'], // Oyster matte
    ['#f3eae4', '#e3d3c8', '#c6b3a6'], // Blush ink wash
    ['#f8f8f6', '#e8e8e2', '#cbcbc3']  // Crisp Bristol board
  ];

  // 6 curated TRMNL Architectural Ink roof palettes: [lightSlope, darkSlope, trim]
  const ROOF_PALETTES = [
    ['#c4684b', '#9e4f36', '#f2eee6'], // Architectural terracotta
    ['#54626e', '#3e4953', '#ebecea'], // Slate graphite
    ['#2c4257', '#1f3040', '#eaeef0'], // Harbour ink navy
    ['#5e7464', '#46584b', '#eef0ec'], // Muted sage / HU tint
    ['#7a746a', '#5e5950', '#f0ece4'], // Warm charcoal stone
    ['#a67b56', '#856041', '#f2ece2']  // Kraft timber
  ];

  const ARCHETYPES = {
    1: [
      { id: 'nordic_cottage', name: 'Nordic Cottage' },
      { id: 'l_villa', name: 'Courtyard Villa' },
      { id: 'gable_duplex', name: 'Twin Duplex' },
      { id: 'a_frame', name: 'Coastal A-Frame' },
      { id: 'hip_bungalow', name: 'Garden Bungalow' },
      { id: 'meadow_chalet', name: 'Two-Tone Chalet' }
    ],
    2: [
      { id: 'rowhouse_trio', name: 'Canal Rowhouses' },
      { id: 'corner_walkup', name: 'Corner Walk-Up' },
      { id: 'courtyard_block', name: 'Courtyard Block' },
      { id: 'stepped_terrace', name: 'Terraced Flats' },
      { id: 'mansard_apt', name: 'Mansard Apartment' },
      { id: 'brick_loft', name: 'Nordic Loft Block' }
    ],
    3: [
      { id: 'setback_tower', name: 'Terraced Tower' },
      { id: 'twin_towers', name: 'Twin Towers' },
      { id: 'vertical_forest', name: 'Green High-Rise' },
      { id: 'coastal_sail', name: 'Harbor Tower' },
      { id: 'slender_point', name: 'Slender Point' },
      { id: 'grand_residence', name: 'Grand Residence' }
    ]
  };

  function getResArchetype(b, tx, ty) {
    const d = Math.max(1, Math.min(3, b.density || 1));
    const list = ARCHETYPES[d];
    const v = b.variant || 0;
    const h = Math.abs(Math.imul(tx + 13, 374761393) + Math.imul(ty + 7, 668265263) + Math.imul(v + 3, 2246822519)) >>> 0;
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

  function drawShrub(ctx, x, y, r = 3.2, col = '#5d986f') {
    ctx.fillStyle = 'rgba(32,52,44,0.16)';
    ctx.beginPath(); ctx.ellipse(x + 1, y + 1.5, r * 1.1, r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(x, y - r * 0.4, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(206, 238, 198, 0.55)';
    ctx.beginPath(); ctx.arc(x - r * 0.25, y - r * 0.65, r * 0.48, 0, Math.PI * 2); ctx.fill();
  }

  function drawHipRoof(ctx, wx, wy, fw, fh, baseH, peakH, lightCol, darkCol, H) {
    const { HALF_W, HALF_H } = H;
    const rx = wx + fw * HALF_W;
    const ry = wy + fw * HALF_H - baseH;
    const lx = wx - fh * HALF_W;
    const ly = wy + fh * HALF_H - baseH;
    const bx = wx + (fw - fh) * HALF_W;
    const by = wy + (fw + fh) * HALF_H - baseH;
    const cx = (wx + bx) * 0.5;
    const cy = (wy - baseH + by) * 0.5 - peakH;

    // Back-right slope
    ctx.fillStyle = lightCol;
    ctx.beginPath(); ctx.moveTo(wx, wy - baseH); ctx.lineTo(rx, ry); ctx.lineTo(cx, cy); ctx.closePath(); ctx.fill();
    // Front-right slope
    ctx.fillStyle = darkCol;
    ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(bx, by); ctx.lineTo(cx, cy); ctx.closePath(); ctx.fill();
    // Front-left slope
    ctx.fillStyle = lightCol;
    ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(bx, by); ctx.lineTo(cx, cy); ctx.closePath(); ctx.fill();
    // Subtle eave line
    ctx.strokeStyle = 'rgba(30,40,48,0.16)'; ctx.lineWidth = 0.75;
    ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(bx, by); ctx.lineTo(rx, ry); ctx.stroke();
  }

  function drawFenceRim(ctx, wx, wy, fw, fh, H) {
    const { HALF_W, HALF_H } = H;
    const rx = wx + fw * HALF_W;
    const ry = wy + fw * HALF_H;
    const lx = wx - fh * HALF_W;
    const ly = wy + fh * HALF_H;
    const bx = wx + (fw - fh) * HALF_W;
    const by = wy + (fw + fh) * HALF_H;
    ctx.strokeStyle = 'rgba(244, 239, 228, 0.85)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(bx, by);
    ctx.lineTo(rx, ry);
    ctx.stroke();
  }

  function drawAwning(ctx, wx, wy, fw, fh, yOff, col, H) {
    const { HALF_W, HALF_H } = H;
    const lx = wx - fh * HALF_W;
    const ly = wy + fh * HALF_H - yOff;
    const bx = wx + (fw - fh) * HALF_W;
    const by = wy + (fw + fh) * HALF_H - yOff;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(bx, by);
    ctx.lineTo(bx - 1.5, by + 3.2);
    ctx.lineTo(lx - 1.5, ly + 3.2);
    ctx.closePath();
    ctx.fill();
  }

  function drawBalconyBands(ctx, wx, wy, fw, fh, height, floors, col, H) {
    const { HALF_W, HALF_H } = H;
    const rx = wx + fw * HALF_W;
    const ry = wy + fw * HALF_H;
    const lx = wx - fh * HALF_W;
    const ly = wy + fh * HALF_H;
    const bx = wx + (fw - fh) * HALF_W;
    const by = wy + (fw + fh) * HALF_H;
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.0;
    for (let i = 1; i < floors; i++) {
      const yOff = (height * i) / floors;
      ctx.beginPath();
      ctx.moveTo(lx, ly - yOff);
      ctx.lineTo(bx, by - yOff);
      ctx.lineTo(rx, ry - yOff);
      ctx.stroke();
    }
  }

  function drawMiniPool(ctx, cx, cy, rx = 6.5, ry = 3.2) {
    ctx.fillStyle = '#e8e4da';
    ctx.beginPath(); ctx.ellipse(cx, cy, rx + 1.4, ry + 0.9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#73c2d4';
    ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.ellipse(cx - 1.2, cy - 0.5, rx * 0.45, ry * 0.4, 0, 0, Math.PI * 2); ctx.stroke();
  }

  // ---- LOW DENSITY (6 Archetypes) ----
  function drawLow(ctx, H, id, wp, rp, wp2, lv, scaleY, wx, wy, night, facing) {
    const { drawIsoBox, drawGableRoof, drawFootprint, drawGlow, HALF_W, HALF_H, showMicro } = H;
    // Soft garden lot
    drawFootprint(wx, wy + 1, 0.92, 0.92, lv >= 3 ? '#b5cfac' : '#c6d6bc', 'rgba(66,92,68,0.12)', 0.6);
    if (showMicro && lv >= 2) drawFenceRim(ctx, wx, wy + 1, 0.92, 0.92, H);

    // Subtle stone front walkway facing road
    if (showMicro) {
      ctx.fillStyle = '#dfd9cc';
      if (facing === 'right') {
        ctx.fillRect(wx + 6, wy + HALF_H + 1, 5, 4);
      } else {
        ctx.fillRect(wx - 9, wy + HALF_H + 2, 5, 4);
      }
    }

    switch (id) {
      case 'nordic_cottage': {
        const h = (10.5 + lv * 3.8) * scaleY;
        drawIsoBox(wx, wy + 2, 0.68, 0.68, h, wp[0], wp[1], wp[2], night, { rows: lv >= 2 ? 2 : 1, cols: 2 });
        drawGableRoof(wx, wy + 2, 0.68, 0.68, h, 8.5 * scaleY, rp[0], rp[1], wp[2]);
        if (showMicro) {
          drawIsoBox(wx + 6, wy - h + 2, 0.14, 0.14, 7.5, '#e6ddd0', '#cabaa6', '#ad9c89', 0, null, { noShadow: true });
          drawShrub(ctx, wx - 16, wy + HALF_H + 4, 3.2);
          if (lv >= 2) drawShrub(ctx, wx + 15, wy + HALF_H + 3, 2.8, '#6ca87a');
          if (night > 0.32) drawGlow(wx - 4, wy + HALF_H - 3, 11, `rgba(255,224,146,${0.26 * night})`);
        }
        break;
      }
      case 'l_villa': {
        const h1 = (11 + lv * 4) * scaleY;
        const h2 = (8.5 + lv * 2.5) * scaleY;
        // Back main wing
        drawIsoBox(wx, wy + 1, 0.72, 0.40, h1, wp[0], wp[1], wp[2], night, { rows: lv >= 2 ? 2 : 1, cols: 2 });
        drawGableRoof(wx, wy + 1, 0.72, 0.40, h1, 6.5 * scaleY, rp[0], rp[1], wp[2]);
        // Side wing forming L-courtyard
        drawIsoBox(wx - 11, wy + 7, 0.36, 0.56, h2, wp[0], wp[1], wp[2], night, { rows: 1, cols: 2 });
        drawGableRoof(wx - 11, wy + 7, 0.36, 0.56, h2, 5.2 * scaleY, rp[0], rp[1], wp[2]);
        if (showMicro) {
          if (lv >= 2) drawMiniPool(ctx, wx + 7, wy + HALF_H + 4, 6, 3);
          else drawShrub(ctx, wx + 8, wy + HALF_H + 4, 3.0);
        }
        break;
      }
      case 'gable_duplex': {
        const h = (12 + lv * 3.8) * scaleY;
        drawIsoBox(wx - 9, wy + 5, 0.42, 0.68, h, wp[0], wp[1], wp[2], night, { rows: 2, cols: 2 });
        drawGableRoof(wx - 9, wy + 5, 0.42, 0.68, h, 7.5 * scaleY, rp[0], rp[1], wp[2]);
        drawIsoBox(wx + 9, wy + 5, 0.42, 0.68, h * 0.94, wp2[0], wp2[1], wp2[2], night, { rows: 2, cols: 2 });
        drawGableRoof(wx + 9, wy + 5, 0.42, 0.68, h * 0.94, 7.5 * scaleY, rp[0], rp[1], wp2[2]);
        if (showMicro) drawShrub(ctx, wx, wy + HALF_H + 10, 2.5, '#548e66');
        break;
      }
      case 'a_frame': {
        // Steep triangular coastal cabin on warm timber deck
        drawFootprint(wx, wy + 4, 0.72, 0.72, '#c8a682', 'rgba(92,66,44,0.2)', 0.6);
        const h = (2 + lv * 1.5) * scaleY;
        const peak = (19 + lv * 4.5) * scaleY;
        drawIsoBox(wx, wy + 4, 0.62, 0.64, h, '#b88f68', '#9c7552', '#825f40', 0, null, { noShadow: true });
        drawGableRoof(wx, wy + 4, 0.62, 0.64, h, peak, '#627688', '#4a5c6c', night > 0.25 ? '#ffe39a' : '#d8ecf2');
        if (showMicro) {
          drawShrub(ctx, wx - 17, wy + HALF_H + 3, 3.4, '#4d8267');
          drawShrub(ctx, wx + 16, wy + HALF_H + 1, 3.0, '#5a9475');
          if (night > 0.25) drawGlow(wx + 2, wy + HALF_H - 4, 13, `rgba(255,228,154,${0.32 * night})`);
        }
        break;
      }
      case 'hip_bungalow': {
        const h = (9.5 + lv * 2.8) * scaleY;
        drawIsoBox(wx, wy + 2, 0.78, 0.76, h, wp[0], wp[1], wp[2], night, { rows: lv >= 3 ? 2 : 1, cols: 3 });
        drawHipRoof(ctx, wx, wy + 2, 0.78, 0.76, h, 9 * scaleY, rp[0], rp[1], H);
        if (showMicro) {
          drawAwning(ctx, wx, wy + 2, 0.78, 0.76, h * 0.48, rp[1], H);
          if (lv >= 2) {
            drawIsoBox(wx + 15, wy - 1, 0.22, 0.22, 6.5, '#e8dcc8', '#c8b69d', '#ad9b82', 0, null, { noShadow: true });
          }
          drawShrub(ctx, wx - 17, wy + HALF_H + 5, 2.8, '#e396a6');
        }
        break;
      }
      default: { // meadow_chalet
        const h1 = 6.5 * scaleY;
        const h2 = (8 + lv * 3.8) * scaleY;
        // Warm timber ground floor
        drawIsoBox(wx, wy + 2, 0.64, 0.64, h1, '#c9a682', '#b08b66', '#94714f', night, { rows: 1, cols: 2 });
        // Slightly overhanging plaster upper floor
        drawIsoBox(wx, wy + 2 - h1, 0.70, 0.70, h2, wp[0], wp[1], wp[2], night, { rows: lv >= 2 ? 2 : 1, cols: 2 }, { noShadow: true });
        drawGableRoof(wx, wy + 2 - h1, 0.70, 0.70, h2, 8.5 * scaleY, rp[0], rp[1], wp[2]);
        if (showMicro) {
          drawIsoBox(wx - 4, wy - h1 - h2 + 4, 0.14, 0.14, 7, '#e2d7c8', '#c8b8a4', '#ad9c89', 0, null, { noShadow: true });
          drawShrub(ctx, wx + 16, wy + HALF_H + 4, 3.0);
        }
        break;
      }
    }
  }

  // ---- MID DENSITY (6 Archetypes) ----
  function drawMid(ctx, H, id, wp, rp, wp2, lv, scaleY, wx, wy, night) {
    const { drawIsoBox, drawGableRoof, drawDiamond, drawFootprint, drawGlow, HALF_W, HALF_H, showMicro } = H;
    drawFootprint(wx, wy + 1, 0.94, 0.94, '#dcdad2', 'rgba(72,78,76,0.1)', 0.6);

    switch (id) {
      case 'rowhouse_trio': {
        const hBase = (21 + lv * 8.5) * scaleY;
        drawIsoBox(wx - 10, wy + 5, 0.42, 0.80, hBase * 0.95, wp[0], wp[1], wp[2], night, { rows: Math.floor(hBase / 7.5), cols: 2 });
        drawGableRoof(wx - 10, wy + 5, 0.42, 0.80, hBase * 0.95, 6.2 * scaleY, rp[0], rp[1], wp[2]);
        drawIsoBox(wx + 8, wy + 4, 0.42, 0.80, hBase * 1.06, wp2[0], wp2[1], wp2[2], night, { rows: Math.floor(hBase / 7.2), cols: 2 });
        drawGableRoof(wx + 8, wy + 4, 0.42, 0.80, hBase * 1.06, 6.8 * scaleY, '#667a8c', '#4f6273', wp2[2]);
        break;
      }
      case 'corner_walkup': {
        const h = (24 + lv * 9.5) * scaleY;
        drawIsoBox(wx, wy + 2, 0.86, 0.86, h, wp[0], wp[1], wp[2], night, { rows: Math.floor(h / 7.5), cols: 3 });
        if (showMicro) {
          drawAwning(ctx, wx, wy + 2, 0.86, 0.86, 6.5, rp[1], H);
          drawBalconyBands(ctx, wx, wy + 2, 0.86, 0.86, h, lv + 2, 'rgba(255,252,244,0.42)', H);
          drawDiamond(wx, wy + 2 - h + (0.86 - 0.54) * HALF_H, HALF_W * 0.54, HALF_H * 0.54, '#84b88c');
        }
        break;
      }
      case 'courtyard_block': {
        const h = (20 + lv * 8.5) * scaleY;
        drawIsoBox(wx, wy + 2, 0.86, 0.86, h, '#e8e4da', wp[1], wp[2], night, { rows: Math.floor(h / 7.5), cols: 3 });
        // Recessed lush inner courtyard garden on top
        drawDiamond(wx, wy + 2 - h + (0.86 - 0.52) * HALF_H, HALF_W * 0.52, HALF_H * 0.52, '#7db384');
        if (showMicro) {
          drawShrub(ctx, wx, wy + 2 - h + 0.86 * HALF_H, 3.2, '#5a946b');
          if (lv >= 2) drawIsoBox(wx - 7, wy + 2 - h + 2, 0.24, 0.24, 5, rp[0], rp[1], rp[2], 0, null, { noShadow: true });
        }
        break;
      }
      case 'stepped_terrace': {
        const h1 = (16 + lv * 5) * scaleY;
        const h2 = (11 + lv * 4) * scaleY;
        drawIsoBox(wx, wy + 2, 0.86, 0.86, h1, wp[0], wp[1], wp[2], night, { rows: 2 + lv, cols: 3 });
        drawIsoBox(wx, wy + 2 - h1 + (0.86 - 0.62) * HALF_H, 0.62, 0.62, h2, wp2[0], wp2[1], wp2[2], night, { rows: 2, cols: 2 }, { noShadow: true });
        if (showMicro) {
          drawDiamond(wx, wy + 2 - h1 - h2 + (0.86 - 0.42) * HALF_H, HALF_W * 0.42, HALF_H * 0.42, '#86ba8d');
          drawBalconyBands(ctx, wx, wy + 2, 0.86, 0.86, h1, lv + 1, 'rgba(122,176,128,0.65)', H);
        }
        break;
      }
      case 'mansard_apt': {
        const h = (22 + lv * 8.5) * scaleY;
        drawIsoBox(wx, wy + 2, 0.84, 0.84, h, wp[0], wp[1], wp[2], night, { rows: Math.floor(h / 7.5), cols: 3 });
        // Sloped zinc/slate mansard cap
        drawHipRoof(ctx, wx, wy + 2, 0.84, 0.84, h, 8.5 * scaleY, '#5f7488', '#485b6d', H);
        if (showMicro) {
          drawDiamond(wx, wy + 2 - h - 5 + (0.84 - 0.48) * HALF_H, HALF_W * 0.48, HALF_H * 0.48, '#d4dce0');
          if (night > 0.32) drawGlow(wx, wy + 2 - h + 6, 12, `rgba(255,226,154,${0.25 * night})`);
        }
        break;
      }
      default: { // brick_loft
        const h = (25 + lv * 9.5) * scaleY;
        drawIsoBox(wx, wy + 2, 0.85, 0.85, h, '#e8dfd6', wp[1], wp[2], night, { rows: Math.floor(h / 7.5), cols: 4 });
        if (showMicro) {
          // Timber rooftop pergola & skylight
          drawDiamond(wx, wy + 2 - h + (0.85 - 0.56) * HALF_H, HALF_W * 0.56, HALF_H * 0.56, '#c4a482');
          drawDiamond(wx, wy + 2 - h + (0.85 - 0.32) * HALF_H, HALF_W * 0.32, HALF_H * 0.32, '#c8e4f0');
        }
        break;
      }
    }
  }

  // ---- HIGH DENSITY (6 Archetypes) ----
  function drawHigh(ctx, H, id, wp, rp, wp2, lv, scaleY, wx, wy, night) {
    const { drawIsoBox, drawDiamond, drawFootprint, drawGlow, HALF_W, HALF_H, showMicro } = H;
    drawFootprint(wx, wy + 1, 0.96, 0.96, '#d8d9d4', 'rgba(68,74,78,0.12)', 0.6);

    switch (id) {
      case 'setback_tower': {
        const h1 = (42 + lv * 18) * scaleY;
        const h2 = (14 + lv * 5) * scaleY;
        drawIsoBox(wx, wy + 2, 0.86, 0.86, h1, wp[0], wp[1], wp[2], night, { rows: Math.floor(h1 / 7.5), cols: 3 });
        drawIsoBox(wx, wy + 2 - h1 + (0.86 - 0.58) * HALF_H, 0.58, 0.58, h2, '#faf7f2', wp2[1], wp2[2], night, { rows: 2, cols: 2 }, { noShadow: true });
        drawDiamond(wx, wy + 2 - h1 - h2 + (0.86 - 0.38) * HALF_H, HALF_W * 0.38, HALF_H * 0.38, '#83b88d');
        break;
      }
      case 'twin_towers': {
        const podH = 12 * scaleY;
        const tH = (38 + lv * 18) * scaleY;
        drawIsoBox(wx, wy + 2, 0.88, 0.88, podH, '#eceae3', wp[1], wp[2], night, { rows: 1, cols: 3 });
        drawIsoBox(wx - 11, wy + 4 - podH, 0.38, 0.56, tH, wp[0], wp[1], wp[2], night, { rows: Math.floor(tH / 7.5), cols: 2 }, { noShadow: true });
        drawIsoBox(wx + 11, wy + 2 - podH, 0.38, 0.56, tH * 0.88, wp2[0], wp2[1], wp2[2], night, { rows: Math.floor(tH / 8), cols: 2 }, { noShadow: true });
        // Skybridge on Lv 2+
        if (lv >= 2 && showMicro) {
          drawIsoBox(wx, wy + 4 - podH - tH * 0.55, 0.44, 0.24, 5, '#d9e8f0', '#a9c8d8', '#83a8bc', night, null, { noShadow: true });
        }
        break;
      }
      case 'vertical_forest': {
        const h = (46 + lv * 20) * scaleY;
        drawIsoBox(wx, wy + 2, 0.84, 0.84, h, wp[0], wp[1], wp[2], night, { rows: Math.floor(h / 7.5), cols: 3 });
        if (showMicro) {
          drawBalconyBands(ctx, wx, wy + 2, 0.84, 0.84, h, 4 + lv, '#6db07e', H);
          drawDiamond(wx, wy + 2 - h + (0.84 - 0.62) * HALF_H, HALF_W * 0.62, HALF_H * 0.62, '#7ab887');
          drawShrub(ctx, wx, wy + 2 - h + 0.84 * HALF_H, 3.6, '#569467');
        }
        break;
      }
      case 'coastal_sail': {
        const h1 = (30 + lv * 12) * scaleY;
        const h2 = (18 + lv * 8) * scaleY;
        const h3 = (12 + lv * 5) * scaleY;
        drawIsoBox(wx, wy + 2, 0.86, 0.86, h1, '#e8f1f4', '#b4d0dc', '#8fb1c0', night, { rows: Math.floor(h1 / 7.5), cols: 3, glass: true });
        drawIsoBox(wx - 4, wy + 2 - h1, 0.64, 0.72, h2, '#eef5f7', '#a8c8d6', '#83a7b8', night, { rows: 3, cols: 3, glass: true }, { noShadow: true });
        drawIsoBox(wx - 6, wy + 2 - h1 - h2, 0.42, 0.50, h3, '#f7fbfc', '#a2c6d6', '#7ba2b5', night, { rows: 2, cols: 2, glass: true }, { noShadow: true });
        if (night > 0.25) {
          drawGlow(wx - 6, wy + 2 - h1 - h2 - h3 + 8, 13, `rgba(255,228,154,${0.38 * night})`);
        }
        break;
      }
      case 'slender_point': {
        const podH = 10 * scaleY;
        const tH = (50 + lv * 22) * scaleY;
        drawIsoBox(wx, wy + 2, 0.88, 0.88, podH, '#ebe7de', wp[1], wp[2], night, { rows: 1, cols: 3 });
        drawIsoBox(wx, wy + 2 - podH + (0.88 - 0.56) * HALF_H, 0.56, 0.56, tH, wp[0], wp[1], wp[2], night, { rows: Math.floor(tH / 7.2), cols: 2 }, { noShadow: true });
        if (showMicro) {
          drawDiamond(wx, wy + 2 - podH - tH + (0.88 - 0.36) * HALF_H, HALF_W * 0.36, HALF_H * 0.36, rp[0]);
        }
        break;
      }
      default: { // grand_residence
        const podH = 14 * scaleY;
        const tH = (42 + lv * 18) * scaleY;
        drawIsoBox(wx, wy + 2, 0.88, 0.88, podH, '#ebe6dc', wp[1], wp[2], night, { rows: 2, cols: 3 });
        drawIsoBox(wx, wy + 2 - podH + (0.88 - 0.70) * HALF_H, 0.70, 0.70, tH, wp2[0], wp2[1], wp2[2], night, { rows: Math.floor(tH / 7.5), cols: 3 }, { noShadow: true });
        if (showMicro) {
          const topY = wy + 2 - podH - tH + 0.88 * HALF_H;
          drawMiniPool(ctx, wx, topY, 7, 3.4);
          if (lv >= 3) {
            ctx.strokeStyle = '#d4b895'; ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.moveTo(wx, topY - 4); ctx.lineTo(wx, topY - 14); ctx.stroke();
            if (night > 0.25) drawGlow(wx, topY - 14, 12, `rgba(255,226,148,${0.42 * night})`);
          }
        }
        break;
      }
    }
  }

  function drawResidential(ctx, H, b, tx, ty, wx, wy, night) {
    const bounce = b.popBounce ? Math.sin(b.popBounce * Math.PI) * 0.18 : 0;
    const scaleY = 1 + bounce;
    const lv = Math.max(1, Math.min(3, b.level || 1));
    const arch = getResArchetype(b, tx, ty);
    const v = b.variant || 0;
    const wp = WALL_PALETTES[(v + arch.index) % WALL_PALETTES.length];
    const wp2 = WALL_PALETTES[(v + arch.index + 3) % WALL_PALETTES.length];
    const rp = ROOF_PALETTES[(v + arch.index + arch.density) % ROOF_PALETTES.length];
    const facing = getRoadFacing(tx, ty);

    if (arch.density === 1) {
      drawLow(ctx, H, arch.id, wp, rp, wp2, lv, scaleY, wx, wy, night, facing);
    } else if (arch.density === 2) {
      drawMid(ctx, H, arch.id, wp, rp, wp2, lv, scaleY, wx, wy, night);
    } else {
      drawHigh(ctx, H, arch.id, wp, rp, wp2, lv, scaleY, wx, wy, night);
    }
  }

  window.SkylineRes = {
    getResArchetype,
    drawResidential,
    ARCHETYPES
  };
})();
