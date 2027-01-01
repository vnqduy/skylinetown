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
      btn.innerHTML = `<span class="tool-ico">${t.icon || '🏗'}</span><span class="tool-label">${t.name}</span>${meta ? `<span class="tool-meta">${meta}</span>` : ''}`;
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
      btn.innerHTML = `<span>${ov.icon}</span><span>${ov.name}</span>`;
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
      el.textContent = line ? `Đang chọn trạm cho "${line.name}" — nhấn vào ${line.type === 'metro' ? 'Ga Metro' : 'Trạm buýt'} trên bản đồ` : '';
      el.classList.toggle('hidden', !line);
      return;
    }
    if (State.activeTool === 'road_1way') {
      const names = ['Đông (→)', 'Nam (↓)', 'Tây (←)', 'Bắc (↑)'];
      el.textContent = `Đường 1 chiều: ${names[State.roadDir]} — Nhấn R để xoay hướng`;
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

    let name = t.terrain === 'water' ? 'Sông / Hồ' : t.terrain === 'sand' ? 'Bờ cát' : 'Đất trống';
    const rows = [];

    if (t.building) {
      if (t.building.kind === 'zone') {
        const zNames = { R: 'Khu Dân cư', C: 'Khu Thương mại', I: 'Khu Công nghiệp' };
        const dNames = { 1: 'Thấp', 2: 'Trung', 3: 'Cao' };
        name = `${zNames[t.building.zoneType]} (${dNames[t.building.density]})`;
        rows.push(['Cấp độ', `Lv ${t.building.level} / 3`]);
      } else {
        const def = BUILDINGS[t.building.id];
        name = def ? `${def.icon} ${def.name}` : t.building.id;
        if (def?.size) rows.push(['Kích thước', `${def.size[0]}×${def.size[1]}`]);
        if (def?.radius) rows.push(['Bán kính phủ sóng', `${def.radius} ô`]);
      }
    } else if (t.road) {
      const rd = ROADS[t.road];
      name = rd ? `${rd.icon} ${rd.name}` : t.road;
      rows.push(['Lưu lượng', `${Math.round(t.trafficLoad)} / ${rd?.capacity || 20}`]);
    }
    if (t.tunnel) rows.push(['Hầm ngầm', 'Có']);
    if (t.rail) rows.push(['Metro trên cao', 'Có']);

    rows.push(['Tọa độ', `${t.x}, ${t.y}`]);
    rows.push(['Điện / Nước', `${t.power ? '✅' : '❌'} / ${t.water ? '✅' : '❌'}`]);
    rows.push(['Hạnh phúc', `${Math.round(t.happiness)}%`]);
    rows.push(['Giao thông CC', `${Math.round(t.transit)}%`]);
    rows.push(['Dịch vụ / An ninh', `${Math.round(t.civic)}% / ${Math.round(t.safety)}%`]);
    rows.push(['Giá đất', `${Math.round(t.landValue)}`]);
    rows.push(['Ô nhiễm', `${Math.round(t.pollution)}%`]);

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
        banner.textContent = `Đang nối trạm cho "${active.name}" (${active.stops.length} trạm). Nhấn trực tiếp vào ${active.type === 'metro' ? 'Ga Metro' : 'Trạm buýt'} trên bản đồ.`;
        banner.classList.remove('hidden');
      } else {
        banner.classList.add('hidden');
      }
    } else {
      banner.classList.add('hidden');
    }

    if (State.transitLines.length === 0) {
      listEl.innerHTML = '<p class="muted">Chưa có tuyến nào. Tạo tuyến Bus hoặc Metro ở trên rồi chọn các trạm trên bản đồ!</p>';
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
          <span class="muted">${line.stops.length} trạm</span>
        </div>
        <div class="line-actions">
          <button class="btn-xs" data-edit="${line.id}">${State.editingLineId === line.id ? '✓ Xong' : '📍 Chọn trạm'}</button>
          <button class="btn-xs danger" data-del="${line.id}">Xóa</button>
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
      ctx.fillText('Chờ thêm dữ liệu...', 12, H / 2 + 4);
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
    if (btn) btn.textContent = State.mode === 'sandbox' ? 'Bật chế độ Kinh tế' : 'Quay về Sandbox';
    const net = State.income - State.upkeep;
    if (sum) {
      sum.innerHTML = `
        <div class="kv-row"><span>Thuế / tháng</span><b>+$${State.income.toLocaleString()}</b></div>
        <div class="kv-row"><span>Duy trì / tháng</span><b>-$${State.upkeep.toLocaleString()}</b></div>
        <div class="kv-row"><span>Cân đối</span><b style="color:${net >= 0 ? '#16a34a' : '#dc2626'}">${net >= 0 ? '+' : ''}$${net.toLocaleString()}</b></div>
        <div class="kv-row"><span>Thời gian</span><b>Tháng ${State.month}/${State.year}</b></div>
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
    badge.textContent = State.mode === 'sandbox' ? 'Sandbox' : 'Kinh tế';
    badge.className = 'badge ' + (State.mode === 'sandbox' ? 'badge-sandbox' : 'badge-economy');

    // Sync glass theme with time of day
    const t = State.timeOfDay;
    const cls = (t >= 0.78 || t < 0.14) ? 'theme-night' : (t >= 0.62 && t <= 0.84) ? 'theme-sunset' : 'theme-day';
    document.body.className = cls;

    const saveEl = document.getElementById('saveIndicator');
    if (saveEl) saveEl.textContent = State.dirtySave ? '○ Chưa lưu' : '● Đã lưu';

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
      showToast(State.mode === 'economy' ? 'Đã bật chế độ Kinh tế!' : 'Đã chuyển về Sandbox (vô hạn tiền)');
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
      info.textContent = `Hiện tại: ${State.size}×${State.size} (${chunks}×${chunks} chunk). Tối đa: ${MAX_MAP_SIZE}×${MAX_MAP_SIZE}.`;
      document.getElementById('expandModal').classList.remove('hidden');
      SFX.ui();
    };
    document.getElementById('btnConfirmExpand').onclick = () => {
      const res = window.SkylineTerrain.expandMap();
      document.getElementById('expandModal').classList.add('hidden');
      if (res.ok) showToast(`Đã mở rộng bản đồ: ${res.oldSize}×${res.oldSize} → ${res.newSize}×${res.newSize}!`);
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
      showToast('Đã tạo bản đồ mới!');
      syncTopHUD();
    };

    // Export PNG & Audio Mute
    document.getElementById('btnExport').onclick = () => {
      window.SkylineRender.exportPNG();
      showToast('Đã xuất ảnh PNG thành phố!');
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
