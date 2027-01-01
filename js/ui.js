/**
 * SkylineTown — UI Controller
 * Auto-generated dock from registry.js, overlay switcher, Inspect card,
 * Transit Line Builder, History Charts, Economy Drawer, Expand & New Map Modals.
 */
(function () {
  const { State, getAnchorTile, MAX_MAP_SIZE, CHUNK_SIZE } = window.SkylineState;
  const { CATEGORIES, OVERLAYS, ROADS, BUILDINGS, LINE_COLORS, getToolDef, getToolsByCategory } = window.SkylineRegistry;
  const SFX = window.SkylineAudio;

  let toastTimer = null;

  const SVG_ICONS = {
    // Overlays
    none: '<polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" y1="3" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="21"/>',
    traffic: '<path d="M5 17h14v-5l-2-5H7l-2 5z"/><circle cx="7.5" cy="17.5" r="1.5"/><circle cx="16.5" cy="17.5" r="1.5"/><path d="M5 12h14"/>',
    tunnel: '<path d="M4 20V11a8 8 0 0 1 16 0v9"/><path d="M9 20v-5a3 3 0 0 1 6 0v5"/>',
    power: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
    water: '<path d="M12 2.7l5.7 5.7a8 8 0 1 1-11.3 0z"/>',
    transit: '<rect x="5" y="4" width="14" height="13" rx="3"/><path d="M5 10h14"/><path d="M8 17l-2 3"/><path d="M16 17l2 3"/>',
    happiness: '<circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/>',
    landvalue: '<polygon points="6 3 18 3 22 9 12 22 2 9 6 3"/>',
    pollution: '<path d="M2 20h20"/><path d="M5 20V10l5 3V10l5 3V6h4v14"/>',
    civic: '<path d="M3 21h18"/><path d="M5 21V9l7-4 7 4v12"/><path d="M9 21v-6h6v6"/>',

    // Basic tools
    inspect: '<circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    bulldoze: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M6 6l1 14h10l1-14"/>',
    tree: '<path d="M12 3l-5 7h3l-4 6h12l-4-6h3z"/><line x1="12" y1="16" x2="12" y2="21"/>',
    grass: '<path d="M4 20h16"/><path d="M7 20c0-4 1-7 2-10"/><path d="M12 20c0-5 .5-8 1-11"/><path d="M17 20c0-3-1-6-2-8"/>',

    // Roads
    road_1way: '<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>',
    road_local: '<path d="M6 21L9 3"/><path d="M18 21L15 3"/><line x1="12" y1="7" x2="12" y2="10"/><line x1="12" y1="14" x2="12" y2="17"/>',
    road_avenue: '<path d="M4 21L8 3"/><path d="M20 21L16 3"/><line x1="12" y1="4" x2="12" y2="20"/>',
    road_boulevard: '<path d="M3 21L7 3"/><path d="M21 21L17 3"/><line x1="10.5" y1="4" x2="10.5" y2="20"/><line x1="13.5" y1="4" x2="13.5" y2="20"/>',
    road_highway: '<path d="M4 20L9 4"/><path d="M20 20L15 4"/><path d="M12 6v2M12 11v2M12 16v2"/>',
    road_tunnel: '<path d="M4 20V11a8 8 0 0 1 16 0v9"/><path d="M9 20v-5a3 3 0 0 1 6 0v5"/>',
    road_roundabout: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/>',

    // Zones
    zone_R_1: '<path d="M4 11l8-6 8 6v9H4z"/>',
    zone_R_2: '<rect x="5" y="6" width="14" height="15" rx="1"/><path d="M9 10h2M13 10h2M9 14h2M13 14h2"/>',
    zone_R_3: '<rect x="6" y="3" width="12" height="18" rx="1"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2"/>',
    zone_C_1: '<path d="M4 10h16v11H4z"/><path d="M3 10l2-5h14l2 5"/>',
    zone_C_2: '<rect x="5" y="5" width="14" height="16" rx="1"/><path d="M5 10h14M5 15h14"/>',
    zone_C_3: '<path d="M7 21V5l5-3 5 3v16"/><path d="M7 10h10M7 14h10M7 18h10"/>',
    zone_I_1: '<path d="M3 20V10l6 4v-4l6 4V8h6v12z"/>',
    zone_I_2: '<path d="M3 20V11l5 3v-3l5 3V6h4v5l4-2v11z"/>',
    zone_I_3: '<path d="M2 20h20"/><path d="M5 20V9l5 3V9l5 3V5h4v15"/>',

    // Transit / Parks / Civic / Utility
    bus_stop: '<rect x="5" y="4" width="14" height="12" rx="2"/><path d="M5 10h14M8 16v3M16 16v3"/>',
    metro_rail: '<path d="M3 16h18"/><path d="M6 16v4M18 16v4"/><path d="M4 12h16"/>',
    metro_station: '<rect x="5" y="4" width="14" height="13" rx="3"/><path d="M5 10h14"/><path d="M8 17l-2 3"/><path d="M16 17l2 3"/>',
    grand_station: '<path d="M3 20h18"/><path d="M4 20v-7a8 8 0 0 1 16 0v7"/><path d="M10 20v-5h4v5"/>',
    park_small: '<path d="M12 4l-4.5 6.5h2.5L6.5 16h11L14 10.5h2.5z"/><line x1="12" y1="16" x2="12" y2="21"/>',
    park_central: '<circle cx="8" cy="10" r="4"/><circle cx="16" cy="11" r="3.5"/><path d="M4 20c3-2 13-2 16 0"/>',
    stadium: '<ellipse cx="12" cy="12" rx="9" ry="5.5"/><ellipse cx="12" cy="12" rx="4.5" ry="2.5"/>',
    school: '<path d="M3 20h18"/><path d="M5 20V10l7-4 7 4v10"/><path d="M10 20v-5h4v5"/>',
    university: '<path d="M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c0 1.5 3 3 6 3s6-1.5 6-3v-5"/>',
    clinic: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M12 9v8M8 13h8"/>',
    hospital: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M12 7v6M9 10h6M9 17h6"/>',
    library: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    market: '<path d="M6 7h12l1 13H5z"/><path d="M9 7a3 3 0 0 1 6 0"/>',
    cultural_center: '<path d="M3 21h18"/><path d="M5 21V11"/><path d="M9 21V11"/><path d="M15 21V11"/><path d="M19 21V11"/><path d="M3 11l9-7 9 7"/>',
    police: '<path d="M12 2l7 4v6c0 5-3.5 8-7 10-3.5-2-7-5-7-10V6z"/>',
    fire: '<path d="M12 2c2 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-5 3-7 0 2 1 3 2 3-1-3 0-5 1-7z"/>',
    wind_solar: '<path d="M12 12v9"/><path d="M12 12L6 8"/><path d="M12 12l6-4"/><path d="M12 12V4"/><circle cx="12" cy="12" r="1.5"/>',
    power_plant: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
    water_tower: '<path d="M7 21l2-9h6l2 9"/><rect x="6" y="4" width="12" height="8" rx="3"/>',
    water_pump: '<path d="M12 2.7l5.7 5.7a8 8 0 1 1-11.3 0z"/>',
    waste_recycle: '<path d="M7 19H4.8a2 2 0 0 1-1.7-3L6 11"/><path d="M17 19h2.2a2 2 0 0 0 1.7-3L18 11"/><path d="M9 5l3-3 3 3"/><path d="M12 2v7"/>'
  };

  function iconMarkup(id, fallback = '') {
    const path = SVG_ICONS[id];
    if (path) return `<svg class="ui-ico" viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;
    return fallback || '•';
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
  }

  function renderDock() {
    const tabsEl = document.getElementById('dockTabs');
    const toolsEl = document.getElementById('dockTools');
    if (!tabsEl || !toolsEl) return;

    tabsEl.innerHTML = '';
    for (const cat of CATEGORIES) {
      const btn = document.createElement('button');
      btn.className = 'dock-tab' + (State.activeCategory === cat.id ? ' active' : '');
      btn.textContent = cat.label;
      btn.onclick = () => {
        State.activeCategory = cat.id;
        SFX.ui();
        renderDock();
      };
      tabsEl.appendChild(btn);
    }

    toolsEl.innerHTML = '';
    const tools = getToolsByCategory(State.activeCategory);
    for (const t of tools) {
      const btn = document.createElement('button');
      btn.className = 'tool-btn' + (State.activeTool === t.id ? ' active' : '');
      btn.title = t.desc || t.name;
      const meta = t.size && (t.size[0] > 1 || t.size[1] > 1)
        ? `${t.size[0]}×${t.size[1]}`
        : (t.meta || (t.cost && State.mode === 'economy' ? `$${t.cost}` : ''));
      btn.innerHTML = `<span class="tool-ico">${iconMarkup(t.id, t.icon || '🏗')}</span><span class="tool-label">${t.name}</span>${meta ? `<span class="tool-meta">${meta}</span>` : ''}`;
      btn.onclick = () => {
        State.activeTool = t.id;
        State.editingLineId = null;
        SFX.ui();
        updateToolHint();
        renderDock();
        const c = document.getElementById('gameCanvas');
        c.classList.toggle('tool-paint', t.id !== 'inspect');
      };
      toolsEl.appendChild(btn);
    }
  }

  function renderOverlayBar() {
    const el = document.getElementById('overlayBar');
    if (!el) return;
    el.innerHTML = '';
    for (const ov of OVERLAYS) {
      const btn = document.createElement('button');
      btn.className = 'overlay-btn' + (State.overlay === ov.id ? ' active' : '');
      btn.innerHTML = `${iconMarkup(ov.id, ov.icon)}<span>${ov.name}</span>`;
      btn.onclick = () => {
        State.overlay = ov.id;
        SFX.ui();
        renderOverlayBar();
      };
      el.appendChild(btn);
    }
  }

  function updateToolHint() {
    const el = document.getElementById('toolHint');
    if (!el) return;
    if (State.editingLineId) {
      const line = State.transitLines.find(l => l.id === State.editingLineId);
      el.textContent = line ? `Selecting stops for "${line.name}" — click a ${line.type === 'metro' ? 'Metro Station' : 'Bus Stop'} on the map` : '';
      el.classList.toggle('hidden', !line);
      return;
    }
    if (State.activeTool === 'road_1way') {
      const names = ['East (→)', 'South (↓)', 'West (←)', 'North (↑)'];
      el.textContent = `One-way road: ${names[State.roadDir]} — Press R to rotate`;
      el.classList.remove('hidden');
      return;
    }
    const def = getToolDef(State.activeTool);
    if (def && def.id !== 'inspect') {
      el.textContent = def.desc || def.name;
      el.classList.remove('hidden');
    } else {
      el.classList.add('hidden');
    }
  }

  function showInspect(x, y) {
    const card = document.getElementById('inspectCard');
    const title = document.getElementById('inspectTitle');
    const body = document.getElementById('inspectBody');
    const t = getAnchorTile(x, y);
    if (!t) return;

    let name = t.terrain === 'water' ? 'Water' : t.terrain === 'sand' ? 'Beach / Sand' : 'Empty Land';
    const rows = [];

    if (t.building) {
      if (t.building.kind === 'zone') {
        const zNames = { R: 'Residential', C: 'Commercial', I: 'Industrial' };
        const dNames = { 1: 'Low', 2: 'Mid', 3: 'High' };
        if (t.building.zoneType === 'R' && window.SkylineRes && window.SkylineRes.getResArchetype) {
          const arch = window.SkylineRes.getResArchetype(t.building, t.x, t.y);
          name = `${arch.name} (${dNames[t.building.density]})`;
          rows.push(['Zone', 'Residential']);
        } else if (t.building.zoneType === 'C' && window.SkylineCom && window.SkylineCom.getComArchetype) {
          const arch = window.SkylineCom.getComArchetype(t.building, t.x, t.y);
          name = `${arch.name} (${dNames[t.building.density]})`;
          rows.push(['Zone', 'Commercial']);
        } else if (t.building.zoneType === 'I' && window.SkylineInd && window.SkylineInd.getIndArchetype) {
          const arch = window.SkylineInd.getIndArchetype(t.building, t.x, t.y);
          name = `${arch.name} (${dNames[t.building.density]})`;
          rows.push(['Zone', 'Industrial']);
        } else {
          name = `${zNames[t.building.zoneType]} (${dNames[t.building.density]})`;
        }
        rows.push(['Level', `Lv ${t.building.level} / 3`]);
      } else {
        const def = BUILDINGS[t.building.id];
        name = def ? def.name : t.building.id;
        if (def?.size) rows.push(['Footprint', `${def.size[0]}×${def.size[1]}`]);
        if (def?.radius) rows.push(['Coverage Radius', `${def.radius} tiles`]);
      }
    } else if (t.road) {
      const rd = ROADS[t.road];
      name = rd ? rd.name : t.road;
      rows.push(['Traffic Load', `${Math.round(t.trafficLoad)} / ${rd?.capacity || 20}`]);
    }
    if (t.tunnel) rows.push(['Underground Tunnel', 'Yes']);
    if (t.rail) rows.push(['Elevated Metro', 'Yes']);

    rows.push(['Coordinates', `${t.x}, ${t.y}`]);
    rows.push(['Power / Water', `${t.power ? 'Yes' : 'No'} / ${t.water ? 'Yes' : 'No'}`]);
    rows.push(['Happiness', `${Math.round(t.happiness)}%`]);
    rows.push(['Transit Access', `${Math.round(t.transit)}%`]);
    rows.push(['Services / Safety', `${Math.round(t.civic)}% / ${Math.round(t.safety)}%`]);
    rows.push(['Land Value', `${Math.round(t.landValue)}`]);
    rows.push(['Pollution', `${Math.round(t.pollution)}%`]);

    title.textContent = name;
    body.innerHTML = rows.map(([k, v]) => `<div class="kv-row"><span>${k}</span><b>${v}</b></div>`).join('');
    card.classList.remove('hidden');
  }

  function renderTransitDrawer() {
    const listEl = document.getElementById('transitLinesList');
    const banner = document.getElementById('lineBuildBanner');
    if (!listEl) return;

    if (State.editingLineId) {
      const active = State.transitLines.find(l => l.id === State.editingLineId);
      if (active) {
        banner.textContent = `Adding stops for "${active.name}" (${active.stops.length} stops). Click any ${active.type === 'metro' ? 'Metro Station' : 'Bus Stop'} on the map.`;
        banner.classList.remove('hidden');
      } else {
        banner.classList.add('hidden');
      }
    } else {
      banner.classList.add('hidden');
    }

    if (State.transitLines.length === 0) {
      listEl.innerHTML = '<p class="muted">No transit lines yet. Create a Bus or Metro line above and pick stops on the map.</p>';
      return;
    }

    listEl.innerHTML = '';
    for (const line of State.transitLines) {
      const div = document.createElement('div');
      div.className = 'line-item';
      div.innerHTML = `
        <div class="line-item-head">
          <div style="display:flex;align-items:center;gap:6px">
            <span class="line-swatch" style="background:${line.color}"></span>
            <b>${line.name}</b>
          </div>
          <span class="muted">${line.stops.length} stops</span>
        </div>
        <div class="line-actions">
          <button class="btn-xs" data-edit="${line.id}">${State.editingLineId === line.id ? 'Done' : 'Pick Stops'}</button>
          <button class="btn-xs danger" data-del="${line.id}">Delete</button>
        </div>
      `;
      div.querySelector('[data-edit]').onclick = () => {
        State.editingLineId = State.editingLineId === line.id ? null : line.id;
        if (State.editingLineId) {
          State.overlay = 'transit';
          renderOverlayBar();
        }
        updateToolHint();
        renderTransitDrawer();
      };
      div.querySelector('[data-del]').onclick = () => {
        State.transitLines = State.transitLines.filter(l => l.id !== line.id);
        if (State.editingLineId === line.id) State.editingLineId = null;
        State.dirtyStats = true;
        State.dirtySave = true;
        updateToolHint();
        renderTransitDrawer();
      };
      listEl.appendChild(div);
    }
  }

  function drawSparkline(canvasId, data, color, maxFixed = null) {
    const c = document.getElementById(canvasId);
    if (!c) return;
    const ctx = c.getContext('2d');
    const W = c.width, H = c.height;
    ctx.clearRect(0, 0, W, H);
    if (!data || data.length < 2) {
      ctx.fillStyle = 'rgba(128,145,160,0.6)';
      ctx.font = '11px sans-serif';
      ctx.fillText('Waiting for data...', 12, H / 2 + 4);
      return;
    }
    const maxVal = maxFixed || Math.max(10, ...data) * 1.1;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    data.forEach((v, i) => {
      const x = (i / (data.length - 1)) * (W - 8) + 4;
      const y = H - 6 - Math.min(1, v / maxVal) * (H - 14);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText(String(data[data.length - 1]), 6, 13);
  }

  function renderCharts() {
    drawSparkline('chartPop', State.history.pop, '#2aa876');
    drawSparkline('chartHappy', State.history.happiness, '#f59e0b', 100);
    drawSparkline('chartPoll', State.history.pollution, '#ef4444', 100);
    drawSparkline('chartRiders', State.history.riders, '#3b82f6');
  }

  function renderEconomyDrawer() {
    const btn = document.getElementById('btnToggleEconomy');
    const sum = document.getElementById('econSummary');
    if (btn) btn.textContent = State.mode === 'sandbox' ? 'Enable Economy Mode' : 'Back to Sandbox';
    const net = State.income - State.upkeep;
    if (sum) {
      sum.innerHTML = `
        <div class="kv-row"><span>Tax / month</span><b>+$${State.income.toLocaleString()}</b></div>
        <div class="kv-row"><span>Upkeep / month</span><b>-$${State.upkeep.toLocaleString()}</b></div>
        <div class="kv-row"><span>Net balance</span><b style="color:${net >= 0 ? '#16a34a' : '#dc2626'}">${net >= 0 ? '+' : ''}$${net.toLocaleString()}</b></div>
        <div class="kv-row"><span>Date</span><b>${State.year}-${String(State.month).padStart(2, '0')}</b></div>
      `;
    }
    document.getElementById('demR').style.width = `${State.demand.R}%`;
    document.getElementById('demC').style.width = `${State.demand.C}%`;
    document.getElementById('demI').style.width = `${State.demand.I}%`;
  }

  function syncTopHUD() {
    document.getElementById('statPop').textContent = State.stats.pop.toLocaleString();
    document.getElementById('statHappy').textContent = `${State.stats.happiness}%`;
    document.getElementById('statTraffic').textContent = `${State.stats.trafficFlow}%`;
    document.getElementById('statTransit').textContent = `${State.stats.transitCov}%`;
    document.getElementById('statEnv').textContent = `${State.stats.envScore}%`;
    document.getElementById('statMoney').textContent = State.mode === 'sandbox' ? '∞' : `$${Math.round(State.money).toLocaleString()}`;
    document.getElementById('mapSizeLabel').textContent = `${State.size}×${State.size}`;

    const badge = document.getElementById('modeBadge');
    badge.textContent = State.mode === 'sandbox' ? 'Sandbox' : 'Economy';
    badge.className = 'badge ' + (State.mode === 'sandbox' ? 'badge-sandbox' : 'badge-economy');

    // Sync glass theme with time of day
    const t = State.timeOfDay;
    const cls = (t >= 0.78 || t < 0.14) ? 'theme-night' : (t >= 0.62 && t <= 0.84) ? 'theme-sunset' : 'theme-day';
    document.body.className = cls;

    const saveEl = document.getElementById('saveIndicator');
    if (saveEl) saveEl.textContent = State.dirtySave ? '○ Unsaved' : '● Saved';

    if (!document.getElementById('economyDrawer').classList.contains('hidden')) renderEconomyDrawer();
    if (!document.getElementById('chartsDrawer').classList.contains('hidden')) renderCharts();
  }

  function closeAllDrawers() {
    for (const id of ['transitDrawer', 'chartsDrawer', 'economyDrawer', 'inspectCard']) {
      document.getElementById(id)?.classList.add('hidden');
    }
  }

  function bindEvents() {
    // City name
    const nameInput = document.getElementById('cityNameInput');
    nameInput.value = State.cityName;
    nameInput.addEventListener('change', () => {
      State.cityName = nameInput.value.trim() || 'SkylineTown';
      State.dirtySave = true;
    });

    // Mode badge quick toggle
    document.getElementById('modeBadge').onclick = () => {
      document.getElementById('btnEconomy').click();
    };

    // Speed, Time, Weather segmented groups
    const bindSeg = (groupId, attr, fn) => {
      const grp = document.getElementById(groupId);
      grp.querySelectorAll('button').forEach(btn => {
        btn.onclick = () => {
          grp.querySelectorAll('button').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          SFX.ui();
          fn(btn.getAttribute(attr));
        };
      });
    };
    bindSeg('speedGroup', 'data-speed', v => { State.speed = Number(v); });
    bindSeg('timeGroup', 'data-time', v => { State.timeMode = v; });
    bindSeg('weatherGroup', 'data-weather', v => { State.weatherMode = v; });

    // Drawers
    document.getElementById('btnTransit').onclick = () => {
      const el = document.getElementById('transitDrawer');
      const willOpen = el.classList.contains('hidden');
      closeAllDrawers();
      if (willOpen) { el.classList.remove('hidden'); renderTransitDrawer(); }
      SFX.ui();
    };
    document.getElementById('btnCharts').onclick = () => {
      const el = document.getElementById('chartsDrawer');
      const willOpen = el.classList.contains('hidden');
      closeAllDrawers();
      if (willOpen) { el.classList.remove('hidden'); renderCharts(); }
      SFX.ui();
    };
    document.getElementById('btnEconomy').onclick = () => {
      const el = document.getElementById('economyDrawer');
      const willOpen = el.classList.contains('hidden');
      closeAllDrawers();
      if (willOpen) { el.classList.remove('hidden'); renderEconomyDrawer(); }
      SFX.ui();
    };

    document.getElementById('btnToggleEconomy').onclick = () => {
      State.mode = State.mode === 'sandbox' ? 'economy' : 'sandbox';
      State.dirtySave = true;
      SFX.ui();
      renderDock();
      renderEconomyDrawer();
      syncTopHUD();
      showToast(State.mode === 'economy' ? 'Economy mode enabled!' : 'Switched to Sandbox (unlimited funds)');
    };

    // Tax sliders
    for (const z of ['R', 'C', 'I']) {
      const inp = document.getElementById(`tax${z}`);
      inp.value = State.taxes[z];
      inp.oninput = () => {
        State.taxes[z] = Number(inp.value);
        document.getElementById(`tax${z}Val`).textContent = `${inp.value}%`;
        State.dirtyStats = true;
        State.dirtySave = true;
      };
    }

    // Create Transit Line
    document.getElementById('btnCreateLine').onclick = () => {
      const type = document.getElementById('newLineType').value;
      const nameRaw = document.getElementById('newLineName').value.trim();
      const idx = State.transitLines.length;
      const id = `line_${Date.now()}`;
      const color = LINE_COLORS[idx % LINE_COLORS.length];
      State.transitLines.push({
        id,
        type,
        name: nameRaw || `${type === 'metro' ? 'Metro' : 'Bus'} ${idx + 1}`,
        color,
        stops: []
      });
      document.getElementById('newLineName').value = '';
      State.editingLineId = id;
      State.overlay = 'transit';
      State.dirtySave = true;
      renderOverlayBar();
      renderTransitDrawer();
      updateToolHint();
      SFX.place();
    };

    // Expand map modal
    document.getElementById('btnExpand').onclick = () => {
      const chunks = State.size / CHUNK_SIZE;
      const info = document.getElementById('expandInfo');
      info.textContent = `Current: ${State.size}×${State.size} (${chunks}×${chunks} chunks). Max: ${MAX_MAP_SIZE}×${MAX_MAP_SIZE}.`;
      document.getElementById('expandModal').classList.remove('hidden');
      SFX.ui();
    };
    document.getElementById('btnConfirmExpand').onclick = () => {
      const res = window.SkylineTerrain.expandMap();
      document.getElementById('expandModal').classList.add('hidden');
      if (res.ok) showToast(`Map expanded: ${res.oldSize}×${res.oldSize} → ${res.newSize}×${res.newSize}!`);
      else showToast(res.reason);
      syncTopHUD();
    };

    // New map modal
    document.getElementById('btnNewMap').onclick = () => {
      document.getElementById('newMapModal').classList.remove('hidden');
      SFX.ui();
    };
    document.getElementById('btnConfirmNewMap').onclick = () => {
      const preset = document.getElementById('presetSelect').value;
      const size = Number(document.getElementById('sizeSelect').value);
      const starter = document.getElementById('chkStarterTown').checked;
      window.SkylineTerrain.generateNewMap(preset, size, starter);
      document.getElementById('newMapModal').classList.add('hidden');
      showToast('New map created!');
      syncTopHUD();
    };

    // Export PNG & Audio Mute
    document.getElementById('btnExport').onclick = () => {
      window.SkylineRender.exportPNG();
      showToast('Exported PNG snapshot!');
    };
    document.getElementById('btnAudio').onclick = (e) => {
      State.audioMuted = !State.audioMuted;
      e.currentTarget.textContent = State.audioMuted ? '🔇' : '🔊';
    };

    // Close buttons
    document.getElementById('inspectClose').onclick = () => {
      document.getElementById('inspectCard').classList.add('hidden');
      window.SkylineRender.setSelected(null);
    };
    document.querySelectorAll('[data-close]').forEach(btn => {
      btn.onclick = () => document.getElementById(btn.getAttribute('data-close')).classList.add('hidden');
    });

    // Listen to plugin registry updates
    window.SkylineEvents.on('registryChanged', () => {
      renderDock();
      renderOverlayBar();
    });
  }

  function init() {
    renderDock();
    renderOverlayBar();
    updateToolHint();
    bindEvents();
    syncTopHUD();
  }

  window.SkylineUI = {
    init,
    showToast,
    showInspect,
    renderDock,
    renderOverlayBar,
    renderTransitDrawer,
    syncTopHUD,
    updateToolHint
  };
})();
