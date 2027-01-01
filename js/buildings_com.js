/**
 * SkylineTown — Update 1.2: Commercial Building Archetypes (18 Designs)
 * Nordic / Coastal Pastel cozy diorama commerce across Low (6), Mid (6), and High (6) density.
 * Pure zero-build Canvas 2D, 100% save-compatible, deterministic per-tile variety.
 */
(function () {
  // 8 curated coastal-commercial facade palettes: [top, leftSunlit, rightShaded]
  const FACADE_PALETTES = [
    ['#e6f2f6', '#a8cadb', '#81a8be'], // Sea-glass blue
    ['#e5f2ee', '#9ccbc0', '#77ab9f'], // Coastal mint glass
    ['#f4ece4', '#dec4ad', '#bfa28a'], // Warm limestone
    ['#ede9f5', '#c8bee0', '#a79ac2'], // Soft lavender glass
    ['#f5efe4', '#e5d8c2', '#c8b89d'], // Sandstone plaster
    ['#e4edf2', '#b2c8d8', '#8ea6b8'], // Harbour slate-blue
    ['#f6f2ec', '#e7dfd4', '#ccc1b2'], // Oyster stucco
    ['#f3e4de', '#e2c5b9', '#c4a294']  // Blush terracotta stone
  ];

  // 6 curated awning / signage / trim palettes: [primary, secondary/stripe, glowHint]
  const ACCENT_PALETTES = [
    ['#dc7f63', '#f7efe6', 'rgba(244, 158, 126, 0.42)'], // Coral terracotta
    ['#57988d', '#edf5f2', 'rgba(122, 206, 192, 0.38)'], // Seafoam teal
    ['#d4a359', '#faf3e4', 'rgba(255, 214, 130, 0.42)'], // Muted mustard amber
    ['#526d88', '#e8eef2', 'rgba(154, 198, 224, 0.36)'], // Nordic navy
    ['#75987f', '#eff4ee', 'rgba(162, 214, 174, 0.36)'], // Sage olive
    ['#c67e8b', '#f8eef0', 'rgba(232, 166, 178, 0.38)']  // Dusty rose
  ];

  const ARCHETYPES = {
    1: [
      { id: 'corner_cafe', name: 'Corner Cafe' },
      { id: 'artisan_bakery', name: 'Artisan Bakery' },
      { id: 'coastal_boutique', name: 'Coastal Boutique' },
      { id: 'harbor_bookshop', name: 'Harbor Bookshop' },
      { id: 'open_market', name: 'Open Market' },
      { id: 'terrace_bistro', name: 'Terrace Bistro' }
    ],
    2: [
      { id: 'glass_office', name: 'Glass Office' },
      { id: 'seaside_hotel', name: 'Seaside Hotel' },
      { id: 'art_gallery', name: 'Art Gallery' },
      { id: 'retro_cinema', name: 'Retro Cinema' },
      { id: 'shopping_arcade', name: 'Shopping Arcade' },
      { id: 'department_store', name: 'Department Store' }
    ],
    3: [
      { id: 'sea_glass_tower', name: 'Sea-Glass Tower' },
      { id: 'twin_finance_towers', name: 'Twin Finance Towers' },
      { id: 'cantilever_tower', name: 'Cantilever Tower' },
      { id: 'twisted_stepped_tower', name: 'Twisted-Stepped Tower' },
      { id: 'landmark_spire', name: 'Landmark Spire' },
      { id: 'skyline_atrium', name: 'Skyline Atrium' }
    ]
  };

  function getComArchetype(b, tx, ty) {
    const d = Math.max(1, Math.min(3, b.density || 1));
    const list = ARCHETYPES[d];
    const v = b.variant || 0;
    // Distinct hash constants/offsets from buildings_res.js with avalanche mixing
    let h = (Math.imul(tx + 29, 2654435761) + Math.imul(ty + 19, 1597334677) + Math.imul(v + 7, 2246822519)) >>> 0;
    h = (h ^ (h >>> 16)) >>> 0;
    h = Math.imul(h, 1274126177) >>> 0;
    h = (h ^ (h >>> 13)) >>> 0;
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

  function drawShrub(ctx, x, y, r = 2.8, col = '#5d986f') {
    ctx.fillStyle = 'rgba(32,52,44,0.16)';
    ctx.beginPath(); ctx.ellipse(x + 1, y + 1.4, r * 1.1, r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(x, y - r * 0.4, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(206, 238, 198, 0.5)';
    ctx.beginPath(); ctx.arc(x - r * 0.25, y - r * 0.65, r * 0.45, 0, Math.PI * 2); ctx.fill();
  }

  function drawUmbrella(ctx, x, y, colA, colB) {
    ctx.fillStyle = 'rgba(30,42,54,0.18)';
    ctx.beginPath(); ctx.ellipse(x + 0.8, y + 1.2, 4.2, 2.0, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#9c8b78'; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(x, y + 0.6); ctx.lineTo(x, y - 4.0); ctx.stroke();
    ctx.fillStyle = colA;
    ctx.beginPath(); ctx.ellipse(x, y - 4.2, 4.3, 2.3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = colB;
    ctx.beginPath();
    ctx.moveTo(x, y - 6.0);
    ctx.lineTo(x + 3.8, y - 3.6);
    ctx.lineTo(x + 0.2, y - 2.2);
    ctx.closePath();
    ctx.fill();
  }

  function drawStripedAwning(ctx, wx, wy, fw, fh, yOff, colA, colB, facing, H) {
    const { HALF_W, HALF_H } = H;
    const rx = wx + fw * HALF_W;
    const ry = wy + fw * HALF_H - yOff;
    const lx = wx - fh * HALF_W;
    const ly = wy + fh * HALF_H - yOff;
    const bx = wx + (fw - fh) * HALF_W;
    const by = wy + (fw + fh) * HALF_H - yOff;

    const drawSide = (ax, ay, ex, ey, dx, dy) => {
      const segs = 4;
      for (let i = 0; i < segs; i++) {
        const t0 = i / segs;
        const t1 = (i + 1) / segs;
        const x0 = ax + (ex - ax) * t0;
        const y0 = ay + (ey - ay) * t0;
        const x1 = ax + (ex - ax) * t1;
        const y1 = ay + (ey - ay) * t1;
        ctx.fillStyle = i % 2 === 0 ? colA : colB;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.lineTo(x1 + dx, y1 + dy);
        ctx.lineTo(x0 + dx, y0 + dy);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(30,42,54,0.14)';
      ctx.lineWidth = 0.55;
      ctx.beginPath();
      ctx.moveTo(ax + dx, ay + dy);
      ctx.lineTo(ex + dx, ey + dy);
      ctx.stroke();
    };

    if (facing === 'left' || facing === 'both') {
      drawSide(lx, ly, bx, by, -1.8, 3.3);
    }
    if (facing === 'right' || facing === 'both') {
      drawSide(bx, by, rx, ry, 1.8, 3.3);
    }
  }

  function drawStorefrontGlow(ctx, wx, wy, fw, fh, yOff, bandH, facing, night, H) {
    const { HALF_W, HALF_H } = H;
    const rx = wx + fw * HALF_W;
    const ry = wy + fw * HALF_H - yOff;
    const lx = wx - fh * HALF_W;
    const ly = wy + fh * HALF_H - yOff;
    const bx = wx + (fw - fh) * HALF_W;
    const by = wy + (fw + fh) * HALF_H - yOff;
    const fill = night > 0.22 ? `rgba(255, 224, 148, ${0.75 + 0.2 * night})` : 'rgba(218, 240, 248, 0.72)';

    const strip = (ax, ay, ex, ey) => {
      const x0 = ax + (ex - ax) * 0.14;
      const y0 = ay + (ey - ay) * 0.14;
      const x1 = ax + (ex - ax) * 0.86;
      const y1 = ay + (ey - ay) * 0.86;
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x1, y1 - bandH);
      ctx.lineTo(x0, y0 - bandH);
      ctx.closePath();
      ctx.fill();
    };

    if (facing === 'left' || facing === 'both') strip(lx, ly, bx, by);
    if (facing === 'right' || facing === 'both') strip(bx, by, rx, ry);
  }

  function drawSignBlade(ctx, wx, wy, fw, fh, yOff, col, night, facing, glowCol, H) {
    const { HALF_W, HALF_H, drawGlow } = H;
    const isRight = facing === 'right';
    const sx = isRight ? wx + fw * HALF_W * 0.92 : wx - fh * HALF_W * 0.92;
    const sy = (isRight ? wy + fw * HALF_H * 0.92 : wy + fh * HALF_H * 0.92) - yOff;
    const out = isRight ? 4.2 : -4.2;

    ctx.strokeStyle = 'rgba(44, 58, 70, 0.55)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + out, sy + 1.0);
    ctx.stroke();

    ctx.fillStyle = night > 0.25 ? '#ffe7ae' : col;
    ctx.beginPath();
    ctx.arc(sx + out, sy + 1.8, 2.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = 0.7;
    ctx.stroke();

    if (night > 0.28) {
      drawGlow(sx + out, sy + 1.8, 9, glowCol);
    }
  }

  function drawBandLines(ctx, wx, wy, fw, fh, height, floors, col, lw, H) {
    const { HALF_W, HALF_H } = H;
    const rx = wx + fw * HALF_W;
    const ry = wy + fw * HALF_H;
    const lx = wx - fh * HALF_W;
    const ly = wy + fh * HALF_H;
    const bx = wx + (fw - fh) * HALF_W;
    const by = wy + (fw + fh) * HALF_H;
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    for (let i = 1; i < floors; i++) {
      const yOff = (height * i) / floors;
      ctx.beginPath();
      ctx.moveTo(lx, ly - yOff);
      ctx.lineTo(bx, by - yOff);
      ctx.lineTo(rx, ry - yOff);
      ctx.stroke();
    }
  }

  function drawHelipad(ctx, cx, cy, rx = 7.5, ry = 3.7) {
    ctx.fillStyle = '#5c6b78';
    ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#efe9d4'; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.ellipse(cx, cy, rx * 0.78, ry * 0.78, 0, 0, Math.PI * 2); ctx.stroke();
    // Tiny stylized "H"
    ctx.strokeStyle = '#f8f4e8'; ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(cx - 2.2, cy - 1.3); ctx.lineTo(cx - 2.2, cy + 1.3);
    ctx.moveTo(cx + 2.2, cy - 1.3); ctx.lineTo(cx + 2.2, cy + 1.3);
    ctx.moveTo(cx - 2.2, cy); ctx.lineTo(cx + 2.2, cy);
    ctx.stroke();
  }

  function drawBeacon(ctx, x, y, night, col, drawGlow) {
    if (night > 0.22) {
      drawGlow(x, y, 13, col);
      ctx.fillStyle = '#fff5c8';
      ctx.beginPath();
      ctx.arc(x, y, 1.9, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#c87f6f';
      ctx.beginPath();
      ctx.arc(x, y, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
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

    ctx.fillStyle = lightCol;
    ctx.beginPath(); ctx.moveTo(wx, wy - baseH); ctx.lineTo(rx, ry); ctx.lineTo(cx, cy); ctx.closePath(); ctx.fill();
    ctx.fillStyle = darkCol;
    ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(bx, by); ctx.lineTo(cx, cy); ctx.closePath(); ctx.fill();
    ctx.fillStyle = lightCol;
    ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(bx, by); ctx.lineTo(cx, cy); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(30,40,48,0.16)'; ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(bx, by); ctx.lineTo(rx, ry); ctx.stroke();
  }

  // ---- LOW DENSITY (6 Archetypes) ----
  function drawLow(ctx, H, id, fp, fp2, ac, ac2, lv, scaleY, wx, wy, night, facing) {
    const { drawIsoBox, drawGableRoof, drawDiamond, drawFootprint, drawGlow, HALF_W, HALF_H, showMicro } = H;
    // Paved coastal plaza lot
    drawFootprint(wx, wy + 1, 0.94, 0.94, lv >= 3 ? '#e2dfd5' : '#e7e4dc', 'rgba(72,78,84,0.12)', 0.6);

    switch (id) {
      case 'corner_cafe': {
        const h = (12.5 + lv * 4.2) * scaleY;
        drawIsoBox(wx, wy + 2, 0.78, 0.78, h, fp[0], fp[1], fp[2], night, { rows: lv >= 2 ? 2 : 1, cols: 2 });
        if (showMicro) {
          drawStorefrontGlow(ctx, wx, wy + 2, 0.78, 0.78, 1.2, 4.2, facing, night, H);
          drawStripedAwning(ctx, wx, wy + 2, 0.78, 0.78, 5.8, ac[0], ac[1], facing, H);
          drawSignBlade(ctx, wx, wy + 2, 0.78, 0.78, h * 0.72, ac[0], night, facing, ac[2], H);
          if (lv >= 2) {
            drawUmbrella(ctx, wx - 16, wy + HALF_H + 5, ac[0], ac[1]);
          }
          if (lv >= 3) {
            drawUmbrella(ctx, wx + 15, wy + HALF_H + 4, ac2[0], ac2[1]);
            drawDiamond(wx, wy + 2 - h + (0.78 - 0.44) * HALF_H, HALF_W * 0.44, HALF_H * 0.44, '#8db892');
          }
          if (night > 0.28) drawGlow(wx, wy + HALF_H + 2, 13, `rgba(255,222,146,${0.32 * night})`);
        }
        break;
      }
      case 'artisan_bakery': {
        const h = (12 + lv * 4.0) * scaleY;
        drawIsoBox(wx, wy + 2, 0.74, 0.74, h, fp[0], fp[1], fp[2], night, { rows: lv >= 2 ? 2 : 1, cols: 2 });
        drawGableRoof(wx, wy + 2, 0.74, 0.74, h, 7.8 * scaleY, '#d17c62', '#b36149', fp[2]);
        if (showMicro) {
          // Warm oven chimney
          drawIsoBox(wx + 7, wy - h + 1, 0.16, 0.16, 7.5, '#e8ddd0', '#cbb9a4', '#ae9b86', 0, null, { noShadow: true });
          drawStorefrontGlow(ctx, wx, wy + 2, 0.74, 0.74, 1.0, 4.0, facing, night, H);
          drawStripedAwning(ctx, wx, wy + 2, 0.74, 0.74, 5.4, ac[0], ac[1], facing, H);
          drawSignBlade(ctx, wx, wy + 2, 0.74, 0.74, h * 0.65, ac[0], night, facing, ac[2], H);
          if (night > 0.28) drawGlow(wx - 3, wy + HALF_H + 1, 11, `rgba(255,220,140,${0.28 * night})`);
        }
        break;
      }
      case 'coastal_boutique': {
        const h = (15 + lv * 4.8) * scaleY;
        drawIsoBox(wx, wy + 2, 0.68, 0.76, h, fp2[0], fp2[1], fp2[2], night, { rows: Math.min(3, 1 + lv), cols: 2 });
        // Crisp parapet cornice cap
        drawIsoBox(wx, wy + 2 - h, 0.72, 0.80, 2.6, '#faf8f4', ac[0], ac[0], 0, null, { noShadow: true });
        if (showMicro) {
          drawStorefrontGlow(ctx, wx, wy + 2, 0.68, 0.76, 1.2, 5.0, facing, night, H);
          drawStripedAwning(ctx, wx, wy + 2, 0.68, 0.76, 6.4, ac[0], ac[1], facing, H);
          drawSignBlade(ctx, wx, wy + 2, 0.68, 0.76, h * 0.78, ac2[0], night, facing, ac2[2], H);
          drawShrub(ctx, wx + 15, wy + HALF_H + 3, 2.6, '#5c9871');
          if (lv >= 2) drawShrub(ctx, wx - 16, wy + HALF_H + 4, 2.5, '#72ab84');
          if (night > 0.28) drawGlow(wx + 2, wy + HALF_H, 12, ac[2]);
        }
        break;
      }
      case 'harbor_bookshop': {
        const h = (12.5 + lv * 3.8) * scaleY;
        drawIsoBox(wx, wy + 2, 0.74, 0.72, h, '#e8dfd4', fp[1], fp[2], night, { rows: lv >= 2 ? 2 : 1, cols: 2 });
        drawHipRoof(ctx, wx, wy + 2, 0.74, 0.72, h, 8.2 * scaleY, '#5b7184', '#435668', H);
        if (showMicro) {
          drawStorefrontGlow(ctx, wx, wy + 2, 0.74, 0.72, 1.0, 4.2, facing, night, H);
          drawStripedAwning(ctx, wx, wy + 2, 0.74, 0.72, 5.5, '#526d88', '#eef1f3', facing, H);
          drawSignBlade(ctx, wx, wy + 2, 0.74, 0.72, h * 0.7, '#d4a359', night, facing, 'rgba(255,214,130,0.4)', H);
          if (lv >= 3) {
            drawIsoBox(wx - 4, wy - h - 2, 0.28, 0.28, 4.5, '#faf5ec', fp[1], fp[2], night, null, { noShadow: true });
          }
          if (night > 0.28) drawGlow(wx, wy + HALF_H + 2, 12, `rgba(255,224,148,${0.32 * night})`);
        }
        break;
      }
      case 'open_market': {
        const baseH = (5.5 + lv * 1.4) * scaleY;
        drawIsoBox(wx, wy + 3, 0.88, 0.88, baseH, '#ebe5da', '#d8cfbf', '#c2b6a4', 0, null);
        // Twin pitched canopy stalls
        const stallH = (5.8 + lv * 2.0) * scaleY;
        drawIsoBox(wx - 9, wy + 4 - baseH, 0.36, 0.72, stallH, fp[0], ac[0], ac[0], 0, null, { noShadow: true });
        drawGableRoof(wx - 9, wy + 4 - baseH, 0.36, 0.72, stallH, 4.5 * scaleY, ac[0], ac[1], ac[0]);
        drawIsoBox(wx + 9, wy + 3 - baseH, 0.36, 0.72, stallH * 0.94, fp2[0], ac2[0], ac2[0], 0, null, { noShadow: true });
        drawGableRoof(wx + 9, wy + 3 - baseH, 0.36, 0.72, stallH * 0.94, 4.5 * scaleY, ac2[0], ac2[1], ac2[0]);
        if (showMicro) {
          if (lv >= 2) drawUmbrella(ctx, wx, wy + HALF_H + 8, ac[0], ac[1]);
          if (night > 0.24) {
            drawGlow(wx - 8, wy + HALF_H - 1, 10, `rgba(255,222,144,${0.34 * night})`);
            drawGlow(wx + 8, wy + HALF_H - 2, 10, `rgba(255,222,144,${0.34 * night})`);
          }
        }
        break;
      }
      default: { // terrace_bistro
        const h1 = (10 + lv * 2.6) * scaleY;
        const h2 = (6.5 + lv * 2.8) * scaleY;
        drawIsoBox(wx, wy + 2, 0.84, 0.84, h1, '#ece5d8', fp[1], fp[2], night, { rows: 1, cols: 3 });
        // Recessed upper dining pavilion
        drawIsoBox(wx - 4, wy + 1 - h1, 0.50, 0.50, h2, fp2[0], fp2[1], fp2[2], night, { rows: 1, cols: 2 }, { noShadow: true });
        if (showMicro) {
          drawStorefrontGlow(ctx, wx, wy + 2, 0.84, 0.84, 1.0, 4.0, facing, night, H);
          drawStripedAwning(ctx, wx, wy + 2, 0.84, 0.84, 5.2, ac[0], ac[1], facing, H);
          drawUmbrella(ctx, wx + 12, wy + 2 - h1 + 0.84 * HALF_H, ac2[0], ac2[1]);
          if (lv >= 2) {
            drawShrub(ctx, wx - 13, wy + 2 - h1 + 0.84 * HALF_H, 2.4, '#5e9b71');
          }
          if (night > 0.26) {
            drawGlow(wx + 10, wy + 2 - h1 + 0.84 * HALF_H - 2, 11, `rgba(255,222,148,${0.34 * night})`);
          }
        }
        break;
      }
    }
  }

  // ---- MID DENSITY (6 Archetypes) ----
  function drawMid(ctx, H, id, fp, fp2, ac, ac2, lv, scaleY, wx, wy, night, facing) {
    const { drawIsoBox, drawGableRoof, drawDiamond, drawFootprint, drawGlow, HALF_W, HALF_H, showMicro } = H;
    drawFootprint(wx, wy + 1, 0.95, 0.95, '#dcdad3', 'rgba(66,74,82,0.12)', 0.6);

    switch (id) {
      case 'glass_office': {
        const h = (28 + lv * 11) * scaleY;
        drawIsoBox(wx, wy + 2, 0.86, 0.86, h, fp[0], fp[1], fp[2], night, { rows: Math.floor(h / 7), cols: 3, glass: true });
        if (showMicro) {
          drawBandLines(ctx, wx, wy + 2, 0.86, 0.86, h, 3 + lv, 'rgba(255,255,255,0.28)', 1.0, H);
          drawDiamond(wx, wy + 2 - h + (0.86 - 0.56) * HALF_H, HALF_W * 0.56, HALF_H * 0.56, '#c8d6de');
          // Rooftop mechanical unit + skylight
          drawIsoBox(wx - 4, wy + 2 - h + 3, 0.28, 0.28, 5.5, '#e8eef2', '#b9c8d2', '#99acb8', 0, null, { noShadow: true });
          if (lv >= 2) {
            drawDiamond(wx + 6, wy + 2 - h + 10, HALF_W * 0.24, HALF_H * 0.24, '#a6d2e2');
          }
        }
        break;
      }
      case 'seaside_hotel': {
        const podH = (11 + lv * 2) * scaleY;
        const tH = (22 + lv * 10) * scaleY;
        drawIsoBox(wx, wy + 2, 0.88, 0.88, podH, '#f0eae0', '#ddd0bc', '#c4b59e', night, { rows: 1, cols: 3 });
        drawIsoBox(wx, wy + 2 - podH + (0.88 - 0.72) * HALF_H, 0.72, 0.72, tH, fp[0], fp[1], fp[2], night, { rows: Math.floor(tH / 7.2), cols: 3 }, { noShadow: true });
        if (showMicro) {
          drawStripedAwning(ctx, wx, wy + 2, 0.88, 0.88, 5.4, ac[0], ac[1], facing, H);
          drawBandLines(ctx, wx, wy + 2 - podH + (0.88 - 0.72) * HALF_H, 0.72, 0.72, tH, 2 + lv, 'rgba(255,252,246,0.42)', 1.4, H);
          drawDiamond(wx, wy + 2 - podH - tH + (0.88 - 0.42) * HALF_H, HALF_W * 0.42, HALF_H * 0.42, '#7ab8c8');
          if (night > 0.28) drawGlow(wx, wy + 2 - podH - tH + 10, 12, `rgba(255,224,150,${0.28 * night})`);
        }
        break;
      }
      case 'art_gallery': {
        const h1 = (16 + lv * 5) * scaleY;
        const h2 = (12 + lv * 4.5) * scaleY;
        drawIsoBox(wx, wy + 2, 0.84, 0.84, h1, '#f5f2ec', '#e5e0d6', '#cfc9be', night, { rows: 2, cols: 2 });
        // Slightly cantilevered upper gallery box
        drawIsoBox(wx + 4, wy + 2 - h1, 0.70, 0.56, h2, '#faf8f4', fp[1], fp[2], night, { rows: 1, cols: 2, glass: true }, { noShadow: true });
        if (showMicro) {
          // Skylight glass ribbon on top
          drawDiamond(wx + 4, wy + 2 - h1 - h2 + (0.70 - 0.36) * HALF_H, HALF_W * 0.36, HALF_H * 0.36, '#bde0ec');
          // Subtle gallery banner accent
          const bx = facing === 'right' ? wx + 13 : wx - 13;
          ctx.fillStyle = ac[0];
          ctx.fillRect(bx, wy + HALF_H - h1 + 5, 3.2, 8.5);
          if (night > 0.28) drawGlow(wx + 4, wy + 2 - h1 - h2 + 8, 12, ac[2]);
        }
        break;
      }
      case 'retro_cinema': {
        const h = (20 + lv * 7.5) * scaleY;
        drawIsoBox(wx, wy + 2, 0.84, 0.84, h, fp[0], fp[1], fp[2], night, { rows: Math.max(2, Math.floor(h / 8)), cols: 2 });
        // Stepped art-deco crown
        drawIsoBox(wx, wy + 2 - h + (0.84 - 0.58) * HALF_H, 0.58, 0.58, 6 * scaleY, '#f6efe4', ac[0], '#b46a55', 0, null, { noShadow: true });
        if (showMicro) {
          // Marquee canopy facing road
          drawStripedAwning(ctx, wx, wy + 2, 0.84, 0.84, 7.6, '#d4a359', '#f7efe0', facing, H);
          drawStorefrontGlow(ctx, wx, wy + 2, 0.84, 0.84, 1.4, 5.2, facing, night, H);
          drawSignBlade(ctx, wx, wy + 2, 0.84, 0.84, h * 0.82, ac[0], night, facing, 'rgba(255,204,120,0.48)', H);
          if (night > 0.24) {
            drawGlow(wx, wy + HALF_H + 1, 16, `rgba(255,214,132,${0.38 * night})`);
          }
        }
        break;
      }
      case 'shopping_arcade': {
        const h = (18 + lv * 7.5) * scaleY;
        drawIsoBox(wx - 9, wy + 4, 0.42, 0.82, h, fp[0], fp[1], fp[2], night, { rows: Math.floor(h / 7.5), cols: 2, glass: true });
        drawIsoBox(wx + 9, wy + 4, 0.42, 0.82, h, fp2[0], fp2[1], fp2[2], night, { rows: Math.floor(h / 7.5), cols: 2, glass: true });
        // Central glass atrium bridge
        drawGableRoof(wx, wy + 4, 0.54, 0.80, h * 0.88, 6.2 * scaleY, '#cde8f2', '#9ec7d8', '#eaf5f8');
        if (showMicro) {
          drawStripedAwning(ctx, wx - 9, wy + 4, 0.42, 0.82, 5.6, ac[0], ac[1], facing, H);
          drawStripedAwning(ctx, wx + 9, wy + 4, 0.42, 0.82, 5.6, ac2[0], ac2[1], facing, H);
          if (night > 0.26) drawGlow(wx, wy + 4 - h * 0.8, 13, `rgba(255,228,158,${0.30 * night})`);
        }
        break;
      }
      default: { // department_store
        const h = (26 + lv * 9.5) * scaleY;
        drawIsoBox(wx, wy + 2, 0.88, 0.88, h, '#ece7de', fp[1], fp[2], night, { rows: Math.floor(h / 7.2), cols: 3 });
        if (showMicro) {
          drawStorefrontGlow(ctx, wx, wy + 2, 0.88, 0.88, 1.0, 5.0, facing, night, H);
          drawBandLines(ctx, wx, wy + 2, 0.88, 0.88, h, 3, 'rgba(255,255,255,0.34)', 1.2, H);
          drawDiamond(wx, wy + 2 - h + (0.88 - 0.58) * HALF_H, HALF_W * 0.58, HALF_H * 0.58, '#80b688');
          if (lv >= 3) {
            drawIsoBox(wx, wy + 2 - h + 4, 0.34, 0.34, 5.5, '#faf7f0', ac[0], ac[0], night, null, { noShadow: true });
            drawBeacon(ctx, wx, wy + 2 - h - 2 + 4, night, ac[2], drawGlow);
          }
        }
        break;
      }
    }
  }

  // ---- HIGH DENSITY (6 Archetypes) ----
  function drawHigh(ctx, H, id, fp, fp2, ac, ac2, lv, scaleY, wx, wy, night) {
    const { drawIsoBox, drawDiamond, drawFootprint, drawGlow, HALF_W, HALF_H, showMicro } = H;
    drawFootprint(wx, wy + 1, 0.96, 0.96, '#d6d9da', 'rgba(58,68,78,0.14)', 0.6);

    switch (id) {
      case 'sea_glass_tower': {
        const h1 = (50 + lv * 22) * scaleY;
        const crownH = (14 + lv * 5) * scaleY;
        drawIsoBox(wx, wy + 2, 0.86, 0.86, h1, fp[0], fp[1], fp[2], night, { rows: Math.floor(h1 / 7.5), cols: 4, glass: true });
        drawIsoBox(wx, wy + 2 - h1 + (0.86 - 0.56) * HALF_H, 0.56, 0.56, crownH, '#f4f9fc', fp2[1], fp2[2], night, { rows: 2, cols: 2, glass: true }, { noShadow: true });
        drawBeacon(ctx, wx, wy + 2 - h1 - crownH + 0.86 * HALF_H, night, 'rgba(255,224,150,0.44)', drawGlow);
        break;
      }
      case 'twin_finance_towers': {
        const podH = 12 * scaleY;
        const tH = (44 + lv * 20) * scaleY;
        drawIsoBox(wx, wy + 2, 0.88, 0.88, podH, '#e8ecee', fp[1], fp[2], night, { rows: 1, cols: 3, glass: true });
        drawIsoBox(wx - 11, wy + 4 - podH, 0.38, 0.56, tH, fp[0], fp[1], fp[2], night, { rows: Math.floor(tH / 7.2), cols: 2, glass: true }, { noShadow: true });
        drawIsoBox(wx + 11, wy + 2 - podH, 0.38, 0.56, tH * 0.90, fp2[0], fp2[1], fp2[2], night, { rows: Math.floor(tH / 7.5), cols: 2, glass: true }, { noShadow: true });
        if (lv >= 2 && showMicro) {
          drawIsoBox(wx, wy + 4 - podH - tH * 0.58, 0.44, 0.24, 5.2, '#e2eff5', '#aacbd9', '#82a7b8', night, null, { noShadow: true });
        }
        if (showMicro) {
          drawHelipad(ctx, wx - 11, wy + 4 - podH - tH + 0.48 * HALF_H, 5.8, 2.9);
          drawBeacon(ctx, wx + 11, wy + 2 - podH - tH * 0.90 + 0.48 * HALF_H, night, ac[2], drawGlow);
        }
        break;
      }
      case 'cantilever_tower': {
        const coreH = (32 + lv * 14) * scaleY;
        const topH = (24 + lv * 11) * scaleY;
        drawIsoBox(wx, wy + 2, 0.88, 0.88, 9 * scaleY, '#ebe7de', fp[1], fp[2], night, { rows: 1, cols: 3 });
        drawIsoBox(wx - 4, wy + 2 - 9 * scaleY, 0.54, 0.58, coreH, fp[0], fp[1], fp[2], night, { rows: Math.floor(coreH / 7.5), cols: 2, glass: true }, { noShadow: true });
        // Overhanging upper cantilevered volume
        drawIsoBox(wx + 6, wy + 2 - 9 * scaleY - coreH, 0.72, 0.62, topH, '#f4f9fc', fp2[1], fp2[2], night, { rows: 3, cols: 3, glass: true }, { noShadow: true });
        if (showMicro) {
          drawDiamond(wx + 6, wy + 2 - 9 * scaleY - coreH - topH + (0.72 - 0.38) * HALF_H, HALF_W * 0.38, HALF_H * 0.38, '#7db68c');
          drawBeacon(ctx, wx + 6, wy + 2 - 9 * scaleY - coreH - topH + 10, night, ac2[2], drawGlow);
        }
        break;
      }
      case 'twisted_stepped_tower': {
        const h1 = (24 + lv * 10) * scaleY;
        const h2 = (20 + lv * 9) * scaleY;
        const h3 = (16 + lv * 7) * scaleY;
        drawIsoBox(wx, wy + 2, 0.84, 0.84, h1, fp[0], fp[1], fp[2], night, { rows: 3, cols: 3, glass: true });
        drawIsoBox(wx - 3, wy + 2 - h1, 0.68, 0.68, h2, fp2[0], fp2[1], fp2[2], night, { rows: 3, cols: 3, glass: true }, { noShadow: true });
        drawIsoBox(wx + 2, wy + 2 - h1 - h2, 0.50, 0.50, h3, '#f6fafc', fp[1], fp[2], night, { rows: 2, cols: 2, glass: true }, { noShadow: true });
        if (showMicro) {
          drawBandLines(ctx, wx - 3, wy + 2 - h1, 0.68, 0.68, h2, 3, 'rgba(255,255,255,0.34)', 0.9, H);
          drawBeacon(ctx, wx + 2, wy + 2 - h1 - h2 - h3 + 8, night, 'rgba(255,226,154,0.45)', drawGlow);
        }
        break;
      }
      case 'landmark_spire': {
        const podH = 12 * scaleY;
        const h1 = (40 + lv * 18) * scaleY;
        const h2 = (14 + lv * 6) * scaleY;
        const spireH = (16 + lv * 8) * scaleY;
        drawIsoBox(wx, wy + 2, 0.88, 0.88, podH, '#ece7de', fp[1], fp[2], night, { rows: 1, cols: 3 });
        drawIsoBox(wx, wy + 2 - podH + (0.88 - 0.66) * HALF_H, 0.66, 0.66, h1, fp[0], fp[1], fp[2], night, { rows: Math.floor(h1 / 7.5), cols: 3, glass: true }, { noShadow: true });
        drawIsoBox(wx, wy + 2 - podH - h1 + (0.88 - 0.42) * HALF_H, 0.42, 0.42, h2, '#f5fafc', fp2[1], fp2[2], night, { rows: 2, cols: 2, glass: true }, { noShadow: true });
        const baseY = wy + 2 - podH - h1 - h2 + 0.88 * HALF_H - 4;
        ctx.strokeStyle = '#dde6ec'; ctx.lineWidth = 2.1;
        ctx.beginPath(); ctx.moveTo(wx, baseY); ctx.lineTo(wx, baseY - spireH); ctx.stroke();
        drawBeacon(ctx, wx, baseY - spireH, night, 'rgba(248, 168, 138, 0.55)', drawGlow);
        break;
      }
      default: { // skyline_atrium
        const h1 = (24 + lv * 11) * scaleY;
        const gapH = (10 + lv * 3) * scaleY;
        const h2 = (22 + lv * 10) * scaleY;
        drawIsoBox(wx, wy + 2, 0.86, 0.86, h1, fp[0], fp[1], fp[2], night, { rows: 3, cols: 4, glass: true });
        // Recessed sky atrium with green terrace
        drawIsoBox(wx, wy + 2 - h1 + (0.86 - 0.64) * HALF_H, 0.64, 0.64, gapH, '#88be90', '#6f9f7d', '#588264', night, null, { noShadow: true });
        drawIsoBox(wx, wy + 2 - h1 - gapH, 0.84, 0.84, h2, fp2[0], fp2[1], fp2[2], night, { rows: 3, cols: 4, glass: true }, { noShadow: true });
        if (showMicro) {
          const topY = wy + 2 - h1 - gapH - h2 + 0.84 * HALF_H;
          if (lv >= 3) drawHelipad(ctx, wx, topY, 7.2, 3.5);
          else drawDiamond(wx, wy + 2 - h1 - gapH - h2 + (0.84 - 0.44) * HALF_H, HALF_W * 0.44, HALF_H * 0.44, '#c2d8e2');
          if (night > 0.25) {
            drawGlow(wx, wy + 2 - h1 + 6, 14, `rgba(176, 232, 206, ${0.32 * night})`);
          }
        }
        break;
      }
    }
  }

  function drawCommercial(ctx, H, b, tx, ty, wx, wy, night) {
    const bounce = b.popBounce ? Math.sin(b.popBounce * Math.PI) * 0.18 : 0;
    const scaleY = 1 + bounce;
    const lv = Math.max(1, Math.min(3, b.level || 1));
    const arch = getComArchetype(b, tx, ty);
    const v = b.variant || 0;
    const fp = FACADE_PALETTES[(v + arch.index) % FACADE_PALETTES.length];
    const fp2 = FACADE_PALETTES[(v + arch.index + 3) % FACADE_PALETTES.length];
    const ac = ACCENT_PALETTES[(v + arch.index + arch.density) % ACCENT_PALETTES.length];
    const ac2 = ACCENT_PALETTES[(v + arch.index + arch.density + 2) % ACCENT_PALETTES.length];
    const facing = getRoadFacing(tx, ty);

    if (arch.density === 1) {
      drawLow(ctx, H, arch.id, fp, fp2, ac, ac2, lv, scaleY, wx, wy, night, facing);
    } else if (arch.density === 2) {
      drawMid(ctx, H, arch.id, fp, fp2, ac, ac2, lv, scaleY, wx, wy, night, facing);
    } else {
      drawHigh(ctx, H, arch.id, fp, fp2, ac, ac2, lv, scaleY, wx, wy, night);
    }
  }

  window.SkylineCom = {
    getComArchetype,
    drawCommercial,
    ARCHETYPES
  };
})();
