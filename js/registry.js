/**
 * SkylineTown — Data-Driven Registry & Plugin API
 * Add new roads, buildings, zones, or overlays here (or via window.SkylineAPI).
 */
(function () {
  const LINE_COLORS = [
    '#e05a47', '#3b82f6', '#2aa876', '#f59e0b',
    '#8b5cf6', '#ec4899', '#14b8a6', '#ef4444'
  ];

  const CATEGORIES = [
    { id: 'basic', label: 'Cơ bản' },
    { id: 'roads', label: 'Đường' },
    { id: 'zones', label: 'Khu vực' },
    { id: 'transit', label: 'Giao thông' },
    { id: 'civic', label: 'Dịch vụ' },
    { id: 'parks', label: 'Công viên' },
    { id: 'utility', label: 'Hạ tầng' }
  ];

  const OVERLAYS = [
    { id: 'none', name: 'Mặc định', icon: '🗺' },
    { id: 'traffic', name: 'Giao thông', icon: '🚦' },
    { id: 'tunnel', name: 'Hầm ngầm', icon: '🚇' },
    { id: 'power', name: 'Điện', icon: '⚡' },
    { id: 'water', name: 'Nước', icon: '💧' },
    { id: 'transit', name: 'Công cộng', icon: '🚌' },
    { id: 'happiness', name: 'Hạnh phúc', icon: '😊' },
    { id: 'landvalue', name: 'Giá đất', icon: '💎' },
    { id: 'pollution', name: 'Ô nhiễm', icon: '🏭' },
    { id: 'civic', name: 'Dịch vụ', icon: '🏫' }
  ];

  const ROADS = {
    road_1way: {
      id: 'road_1way', name: '1 chiều', icon: '➡', category: 'roads',
      lanes: 2, capacity: 16, speed: 1.05, cost: 15, upkeep: 1,
      noise: 2, oneWay: true, color: '#6b7582', sidewalk: '#d8dad6',
      desc: 'Đường 1 chiều (nhấn R để xoay hướng)'
    },
    road_local: {
      id: 'road_local', name: 'Phố 2 làn', icon: '🛣', category: 'roads',
      lanes: 2, capacity: 18, speed: 0.95, cost: 20, upkeep: 1,
      noise: 2, color: '#66707c', sidewalk: '#dcded9',
      desc: 'Đường phố khu dân cư 2 làn'
    },
    road_avenue: {
      id: 'road_avenue', name: 'Đại lộ 4', icon: '═', category: 'roads',
      lanes: 4, capacity: 36, speed: 1.25, cost: 45, upkeep: 2,
      noise: 6, median: true, color: '#56606d', sidewalk: '#d4d8d2',
      desc: 'Đại lộ 4 làn có dải phân cách cây xanh'
    },
    road_boulevard: {
      id: 'road_boulevard', name: 'Đại lộ 6', icon: '≡', category: 'roads',
      lanes: 6, capacity: 56, speed: 1.45, cost: 70, upkeep: 3,
      noise: 10, median: true, color: '#4d5663', sidewalk: '#cfd4ce',
      desc: 'Đại lộ 6 làn lưu lượng rất lớn'
    },
    road_highway: {
      id: 'road_highway', name: 'Cao tốc', icon: '⚡', category: 'roads',
      lanes: 6, capacity: 80, speed: 2.0, cost: 90, upkeep: 4,
      noise: 16, highway: true, color: '#3f4752', sidewalk: '#9aa4b0',
      desc: 'Cao tốc liên vùng tốc độ cao'
    },
    road_tunnel: {
      id: 'road_tunnel', name: 'Hầm chui', icon: '🕳', category: 'roads',
      lanes: 4, capacity: 45, speed: 1.4, cost: 110, upkeep: 3,
      noise: 0, tunnel: true, color: '#4f5d75',
      desc: 'Đi ngầm dưới đường, nhà và sông'
    }
  };

  const BUILDINGS = {
    road_roundabout: {
      id: 'road_roundabout', name: 'Vòng xuyến', icon: '🔄', category: 'roads',
      size: [2, 2], cost: 180, upkeep: 4, isRoundabout: true,
      desc: 'Vòng xuyến 2×2 giúp xoay vòng giao thông mượt'
    },
    bus_stop: {
      id: 'bus_stop', name: 'Trạm buýt', icon: '🚏', category: 'transit',
      size: [1, 1], cost: 80, upkeep: 4, radius: 5, transitBonus: 28,
      stopType: 'bus', desc: 'Đặt cạnh đường để mở trạm xe buýt'
    },
    metro_station: {
      id: 'metro_station', name: 'Ga Metro', icon: '🚉', category: 'transit',
      size: [1, 1], cost: 350, upkeep: 12, radius: 8, transitBonus: 55,
      stopType: 'metro', connectsRail: true, desc: 'Ga tàu điện trên cao 1×1'
    },
    grand_station: {
      id: 'grand_station', name: 'Ga Trung tâm', icon: '🏛', category: 'transit',
      size: [2, 2], cost: 900, upkeep: 28, radius: 13, transitBonus: 80,
      landValue: 18, stopType: 'metro', connectsRail: true,
      desc: 'Ga Metro lớn 2×2 phủ sóng rộng'
    },
    park_small: {
      id: 'park_small', name: 'Công viên', icon: '🌳', category: 'parks',
      size: [1, 1], cost: 60, upkeep: 2, radius: 5, happy: 18, landValue: 12,
      pollution: -14, desc: 'Công viên nhỏ giảm ô nhiễm & tăng giá đất'
    },
    park_central: {
      id: 'park_central', name: 'CV Trung tâm', icon: '🏞', category: 'parks',
      size: [2, 2], cost: 320, upkeep: 8, radius: 10, happy: 32, landValue: 26,
      pollution: -28, desc: 'Công viên hồ nước trung tâm 2×2'
    },
    stadium: {
      id: 'stadium', name: 'Sân vận động', icon: '🏟', category: 'parks',
      size: [3, 3], cost: 1600, upkeep: 45, radius: 16, happy: 40, landValue: 30,
      civic: 25, noise: 18, desc: 'Biểu tượng 3×3 tăng mạnh hạnh phúc'
    },
    school: {
      id: 'school', name: 'Trường học', icon: '🏫', category: 'civic',
      size: [1, 1], cost: 280, upkeep: 10, radius: 7, civic: 24, happy: 10,
      desc: 'Trường phổ thông phục vụ khu dân cư'
    },
    university: {
      id: 'university', name: 'Đại học', icon: '🎓', category: 'civic',
      size: [2, 2], cost: 950, upkeep: 30, radius: 14, civic: 42, landValue: 22,
      happy: 16, desc: 'Khuôn viên đại học 2×2'
    },
    clinic: {
      id: 'clinic', name: 'Phòng khám', icon: '🏥', category: 'civic',
      size: [1, 1], cost: 240, upkeep: 9, radius: 7, civic: 22, happy: 10,
      desc: 'Chăm sóc y tế cơ bản'
    },
    hospital: {
      id: 'hospital', name: 'Bệnh viện', icon: '🏨', category: 'civic',
      size: [2, 2], cost: 920, upkeep: 32, radius: 14, civic: 46, happy: 18,
      desc: 'Bệnh viện đa khoa 2×2 có sân trực thăng'
    },
    library: {
      id: 'library', name: 'Thư viện', icon: '📚', category: 'civic',
      size: [1, 1], cost: 220, upkeep: 7, radius: 6, civic: 18, landValue: 14,
      happy: 10, desc: 'Thư viện cộng đồng yên tĩnh'
    },
    market: {
      id: 'market', name: 'Chợ / TTTM', icon: '🛍', category: 'civic',
      size: [1, 1], cost: 260, upkeep: 8, radius: 7, civic: 20, happy: 12,
      landValue: 14, desc: 'Chợ trung tâm & mua sắm'
    },
    cultural_center: {
      id: 'cultural_center', name: 'TT Văn hóa', icon: '🎭', category: 'civic',
      size: [2, 2], cost: 880, upkeep: 24, radius: 12, civic: 38, landValue: 28,
      happy: 24, desc: 'Trung tâm văn hóa mái vòm 2×2'
    },
    police: {
      id: 'police', name: 'Công an', icon: '🚓', category: 'civic',
      size: [1, 1], cost: 260, upkeep: 11, radius: 9, civic: 18, safety: 35,
      desc: 'Đảm bảo an ninh & giảm tội phạm'
    },
    fire: {
      id: 'fire', name: 'Cứu hỏa', icon: '🚒', category: 'civic',
      size: [1, 1], cost: 260, upkeep: 11, radius: 9, civic: 18, safety: 35,
      desc: 'Trạm PCCC bảo vệ khu dân cư & công nghiệp'
    },
    wind_solar: {
      id: 'wind_solar', name: 'Điện xanh', icon: '🌬', category: 'utility',
      size: [1, 1], cost: 180, upkeep: 4, radius: 9, powerOut: 40, pollution: 0,
      desc: 'Tua-bin gió / mặt trời sạch'
    },
    power_plant: {
      id: 'power_plant', name: 'NM Điện', icon: '⚡', category: 'utility',
      size: [2, 2], cost: 720, upkeep: 22, radius: 16, powerOut: 180, pollution: 34,
      noise: 12, desc: 'Nhà máy điện công suất lớn 2×2'
    },
    water_tower: {
      id: 'water_tower', name: 'Tháp nước', icon: '💧', category: 'utility',
      size: [1, 1], cost: 160, upkeep: 5, radius: 9, waterOut: 55,
      desc: 'Cung cấp nước sạch khu vực'
    },
    water_pump: {
      id: 'water_pump', name: 'Trạm bơm', icon: '🚰', category: 'utility',
      size: [1, 1], cost: 240, upkeep: 7, radius: 14, waterOut: 120,
      desc: 'Nên đặt gần sông/hồ để hiệu quả nhất'
    },
    waste_recycle: {
      id: 'waste_recycle', name: 'Tái chế', icon: '♻', category: 'utility',
      size: [1, 1], cost: 260, upkeep: 9, radius: 10, pollution: -22, happy: 6,
      desc: 'Xử lý rác & giảm ô nhiễm toàn vùng'
    }
  };

  const BASE_TOOLS = [
    { id: 'inspect', name: 'Xem', icon: '🔍', category: 'basic', meta: 'Inspect', desc: 'Nhấn ô để xem chi tiết, kéo để di chuyển' },
    { id: 'bulldoze', name: 'Xóa', icon: '🧹', category: 'basic', meta: 'Phá dỡ', desc: 'Xóa đường, hầm, ray hoặc công trình' },
    { id: 'tree', name: 'Cây xanh', icon: '🌲', category: 'basic', meta: 'Giảm bụi', desc: 'Trồng cây trang trí & giảm ô nhiễm' },
    { id: 'water', name: 'Nước', icon: '🌊', category: 'basic', meta: 'Sông/Hồ', desc: 'Tạo sông hồ (đường bắc cầu tự động)' },
    { id: 'grass', name: 'Lấp đất', icon: '🟩', category: 'basic', meta: 'Cỏ', desc: 'Biến ô nước thành đất liền' },

    { id: 'metro_rail', name: 'Ray Metro', icon: '🚝', category: 'transit', meta: 'Trên cao', cost: 40, desc: 'Đường ray trên cao vượt đường & sông' },

    { id: 'zone_r_1', name: 'Nhà ở (T)', icon: '🏡', category: 'zones', zone: 'R', density: 1, cost: 25, meta: 'Thấp', desc: 'Dân cư mật độ thấp' },
    { id: 'zone_r_2', name: 'Nhà ở (M)', icon: '🏘', category: 'zones', zone: 'R', density: 2, cost: 55, meta: 'Trung', desc: 'Căn hộ tầm trung' },
    { id: 'zone_r_3', name: 'Nhà ở (C)', icon: '🏙', category: 'zones', zone: 'R', density: 3, cost: 110, meta: 'Cao tầng', desc: 'Chung cư & tháp cao tầng' },
    { id: 'zone_c_1', name: 'TMại (T)', icon: '☕', category: 'zones', zone: 'C', density: 1, cost: 30, meta: 'Thấp', desc: 'Cửa hàng, quán cà phê' },
    { id: 'zone_c_2', name: 'TMại (M)', icon: '🏬', category: 'zones', zone: 'C', density: 2, cost: 65, meta: 'Trung', desc: 'Văn phòng & phố mua sắm' },
    { id: 'zone_c_3', name: 'TMại (C)', icon: '🏢', category: 'zones', zone: 'C', density: 3, cost: 125, meta: 'Chọc trời', desc: 'Tòa tháp thương mại kính' },
    { id: 'zone_i_1', name: 'Xưởng (T)', icon: '🧰', category: 'zones', zone: 'I', density: 1, cost: 30, meta: 'Thấp', desc: 'Xưởng thủ công nhỏ' },
    { id: 'zone_i_2', name: 'Xưởng (M)', icon: '🏭', category: 'zones', zone: 'I', density: 2, cost: 65, meta: 'Trung', desc: 'Kho vận & công nghệ sạch' },
    { id: 'zone_i_3', name: 'Xưởng (C)', icon: '🏗', category: 'zones', zone: 'I', density: 3, cost: 120, meta: 'Lớn', desc: 'Tổ hợp công nghiệp mái solar' }
  ];

  function getToolDef(id) {
    if (!id) return null;
    if (ROADS[id]) return { ...ROADS[id], kind: 'road' };
    if (BUILDINGS[id]) return { ...BUILDINGS[id], kind: 'building' };
    const b = BASE_TOOLS.find(t => t.id === id);
    if (b) {
      if (b.zone) return { ...b, kind: 'zone' };
      return { ...b, kind: b.id === 'metro_rail' ? 'rail' : b.id };
    }
    return null;
  }

  function getToolsByCategory(catId) {
    const list = [];
    for (const t of BASE_TOOLS) if (t.category === catId) list.push(getToolDef(t.id));
    for (const id in ROADS) if (ROADS[id].category === catId) list.push(getToolDef(id));
    for (const id in BUILDINGS) if (BUILDINGS[id].category === catId) list.push(getToolDef(id));
    return list;
  }

  const customDrawers = {};
  const SkylineAPI = {
    registerBuilding(def, drawFn) {
      if (!def || !def.id) return false;
      BUILDINGS[def.id] = { size: [1, 1], category: 'civic', cost: 100, upkeep: 4, ...def };
      if (typeof drawFn === 'function') customDrawers[def.id] = drawFn;
      if (window.SkylineEvents) window.SkylineEvents.emit('registryChanged');
      return true;
    },
    registerRoad(def) {
      if (!def || !def.id) return false;
      ROADS[def.id] = { category: 'roads', lanes: 2, capacity: 20, speed: 1, cost: 25, upkeep: 1, ...def };
      if (window.SkylineEvents) window.SkylineEvents.emit('registryChanged');
      return true;
    },
    registerOverlay(def) {
      if (!def || !def.id) return false;
      OVERLAYS.push(def);
      if (window.SkylineEvents) window.SkylineEvents.emit('registryChanged');
      return true;
    },
    getCustomDrawer(id) {
      return customDrawers[id] || null;
    }
  };

  window.SkylineRegistry = {
    LINE_COLORS,
    CATEGORIES,
    OVERLAYS,
    ROADS,
    BUILDINGS,
    BASE_TOOLS,
    getToolDef,
    getToolsByCategory
  };
  window.SkylineAPI = SkylineAPI;
})();
