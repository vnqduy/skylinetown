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
    { id: 'basic', label: 'Basic' },
    { id: 'roads', label: 'Roads' },
    { id: 'zones', label: 'Zones' },
    { id: 'transit', label: 'Transit' },
    { id: 'civic', label: 'Civic' },
    { id: 'parks', label: 'Parks' },
    { id: 'utility', label: 'Utilities' }
  ];

  const OVERLAYS = [
    { id: 'none', name: 'Default', icon: '🗺' },
    { id: 'traffic', name: 'Traffic', icon: '🚦' },
    { id: 'tunnel', name: 'Tunnels', icon: '🚇' },
    { id: 'power', name: 'Power', icon: '⚡' },
    { id: 'water', name: 'Water', icon: '💧' },
    { id: 'transit', name: 'Transit', icon: '🚌' },
    { id: 'happiness', name: 'Happiness', icon: '😊' },
    { id: 'landvalue', name: 'Land Value', icon: '💎' },
    { id: 'pollution', name: 'Pollution', icon: '🏭' },
    { id: 'civic', name: 'Services', icon: '🏫' }
  ];

  const ROADS = {
    road_1way: {
      id: 'road_1way', name: 'One-Way', icon: '➡', category: 'roads',
      lanes: 2, capacity: 16, speed: 1.05, cost: 15, upkeep: 1,
      noise: 2, oneWay: true, color: '#6b7582', sidewalk: '#d8dad6',
      desc: 'One-way street (press R to rotate)'
    },
    road_local: {
      id: 'road_local', name: 'Street', icon: '🛣', category: 'roads',
      lanes: 2, capacity: 18, speed: 0.95, cost: 20, upkeep: 1,
      noise: 2, color: '#66707c', sidewalk: '#dcded9',
      desc: '2-lane neighborhood street'
    },
    road_avenue: {
      id: 'road_avenue', name: 'Avenue', icon: '═', category: 'roads',
      lanes: 4, capacity: 36, speed: 1.25, cost: 45, upkeep: 2,
      noise: 6, median: true, color: '#56606d', sidewalk: '#d4d8d2',
      desc: '4-lane avenue with planted median'
    },
    road_boulevard: {
      id: 'road_boulevard', name: 'Boulevard', icon: '≡', category: 'roads',
      lanes: 6, capacity: 56, speed: 1.45, cost: 70, upkeep: 3,
      noise: 10, median: true, color: '#4d5663', sidewalk: '#cfd4ce',
      desc: '6-lane high-capacity boulevard'
    },
    road_highway: {
      id: 'road_highway', name: 'Highway', icon: '⚡', category: 'roads',
      lanes: 6, capacity: 80, speed: 2.0, cost: 90, upkeep: 4,
      noise: 16, highway: true, color: '#3f4752', sidewalk: '#9aa4b0',
      desc: 'High-speed express highway'
    },
    road_tunnel: {
      id: 'road_tunnel', name: 'Tunnel', icon: '🕳', category: 'roads',
      lanes: 4, capacity: 45, speed: 1.4, cost: 110, upkeep: 3,
      noise: 0, tunnel: true, color: '#4f5d75',
      desc: 'Runs underground beneath roads, buildings & rivers'
    }
  };

  const BUILDINGS = {
    road_roundabout: {
      id: 'road_roundabout', name: 'Roundabout', icon: '🔄', category: 'roads',
      size: [2, 2], cost: 180, upkeep: 4, isRoundabout: true,
      desc: '2×2 roundabout for smooth traffic flow'
    },
    bus_stop: {
      id: 'bus_stop', name: 'Bus Stop', icon: '🚏', category: 'transit',
      size: [1, 1], cost: 80, upkeep: 4, radius: 5, transitBonus: 28,
      stopType: 'bus', desc: 'Place beside roads to open a bus stop'
    },
    metro_station: {
      id: 'metro_station', name: 'Metro Stn', icon: '🚉', category: 'transit',
      size: [1, 1], cost: 350, upkeep: 12, radius: 8, transitBonus: 55,
      stopType: 'metro', connectsRail: true, desc: '1×1 elevated metro station'
    },
    grand_station: {
      id: 'grand_station', name: 'Grand Stn', icon: '🏛', category: 'transit',
      size: [2, 2], cost: 900, upkeep: 28, radius: 13, transitBonus: 80,
      landValue: 18, stopType: 'metro', connectsRail: true,
      desc: '2×2 central metro hub with wide coverage'
    },
    park_small: {
      id: 'park_small', name: 'Park', icon: '🌳', category: 'parks',
      size: [1, 1], cost: 60, upkeep: 2, radius: 5, happy: 18, landValue: 12,
      pollution: -14, desc: 'Pocket park reducing pollution & boosting land value'
    },
    park_central: {
      id: 'park_central', name: 'Central Park', icon: '🏞', category: 'parks',
      size: [2, 2], cost: 320, upkeep: 8, radius: 10, happy: 32, landValue: 26,
      pollution: -28, desc: '2×2 lakefront park'
    },
    stadium: {
      id: 'stadium', name: 'Stadium', icon: '🏟', category: 'parks',
      size: [3, 3], cost: 1600, upkeep: 45, radius: 16, happy: 40, landValue: 30,
      civic: 25, noise: 18, desc: '3×3 landmark arena boosting happiness'
    },
    school: {
      id: 'school', name: 'School', icon: '🏫', category: 'civic',
      size: [1, 1], cost: 280, upkeep: 10, radius: 7, civic: 24, happy: 10,
      desc: 'Local school for residential areas'
    },
    university: {
      id: 'university', name: 'University', icon: '🎓', category: 'civic',
      size: [2, 2], cost: 950, upkeep: 30, radius: 14, civic: 42, landValue: 22,
      happy: 16, desc: '2×2 university campus'
    },
    clinic: {
      id: 'clinic', name: 'Clinic', icon: '🏥', category: 'civic',
      size: [1, 1], cost: 240, upkeep: 9, radius: 7, civic: 22, happy: 10,
      desc: 'Neighborhood healthcare clinic'
    },
    hospital: {
      id: 'hospital', name: 'Hospital', icon: '🏨', category: 'civic',
      size: [2, 2], cost: 920, upkeep: 32, radius: 14, civic: 46, happy: 18,
      desc: '2×2 general hospital with helipad'
    },
    library: {
      id: 'library', name: 'Library', icon: '📚', category: 'civic',
      size: [1, 1], cost: 220, upkeep: 7, radius: 6, civic: 18, landValue: 14,
      happy: 10, desc: 'Quiet community library'
    },
    market: {
      id: 'market', name: 'Market', icon: '🛍', category: 'civic',
      size: [1, 1], cost: 260, upkeep: 8, radius: 7, civic: 20, happy: 12,
      landValue: 14, desc: 'Town market & shopping square'
    },
    cultural_center: {
      id: 'cultural_center', name: 'Culture Hub', icon: '🎭', category: 'civic',
      size: [2, 2], cost: 880, upkeep: 24, radius: 12, civic: 38, landValue: 28,
      happy: 24, desc: '2×2 domed cultural center'
    },
    police: {
      id: 'police', name: 'Police', icon: '🚓', category: 'civic',
      size: [1, 1], cost: 260, upkeep: 11, radius: 9, civic: 18, safety: 35,
      desc: 'Improves public safety & reduces crime'
    },
    fire: {
      id: 'fire', name: 'Fire Stn', icon: '🚒', category: 'civic',
      size: [1, 1], cost: 260, upkeep: 11, radius: 9, civic: 18, safety: 35,
      desc: 'Fire protection for homes & industry'
    },
    wind_solar: {
      id: 'wind_solar', name: 'Wind/Solar', icon: '🌬', category: 'utility',
      size: [1, 1], cost: 180, upkeep: 4, radius: 9, powerOut: 40, pollution: 0,
      desc: 'Clean wind turbine & solar pad'
    },
    power_plant: {
      id: 'power_plant', name: 'Power Plant', icon: '⚡', category: 'utility',
      size: [2, 2], cost: 720, upkeep: 22, radius: 16, powerOut: 180, pollution: 34,
      noise: 12, desc: '2×2 high-output power plant'
    },
    water_tower: {
      id: 'water_tower', name: 'Water Tower', icon: '💧', category: 'utility',
      size: [1, 1], cost: 160, upkeep: 5, radius: 9, waterOut: 55,
      desc: 'Supplies clean water nearby'
    },
    water_pump: {
      id: 'water_pump', name: 'Water Pump', icon: '🚰', category: 'utility',
      size: [1, 1], cost: 240, upkeep: 7, radius: 14, waterOut: 120,
      desc: 'Best placed next to a river or lake'
    },
    waste_recycle: {
      id: 'waste_recycle', name: 'Recycling', icon: '♻', category: 'utility',
      size: [1, 1], cost: 260, upkeep: 9, radius: 10, pollution: -22, happy: 6,
      desc: 'Processes waste & cuts regional pollution'
    }
  };

  const BASE_TOOLS = [
    { id: 'inspect', name: 'Inspect', icon: '🔍', category: 'basic', meta: 'Select', desc: 'Click a tile to inspect, drag to pan' },
    { id: 'bulldoze', name: 'Bulldoze', icon: '🧹', category: 'basic', meta: 'Clear', desc: 'Remove roads, tunnels, rail, or buildings' },
    { id: 'tree', name: 'Trees', icon: '🌲', category: 'basic', meta: 'Decor', desc: 'Plant trees & reduce pollution' },
    { id: 'water', name: 'Water', icon: '🌊', category: 'basic', meta: 'River', desc: 'Paint rivers & lakes (roads bridge automatically)' },
    { id: 'grass', name: 'Land', icon: '🟩', category: 'basic', meta: 'Fill', desc: 'Turn water tiles back into grass' },

    { id: 'metro_rail', name: 'Metro Rail', icon: '🚝', category: 'transit', meta: 'Elevated', cost: 40, desc: 'Elevated viaduct track over roads & rivers' },

    { id: 'zone_r_1', name: 'Res (Low)', icon: '🏡', category: 'zones', zone: 'R', density: 1, cost: 25, meta: 'Low', desc: 'Low-density cottages & homes' },
    { id: 'zone_r_2', name: 'Res (Mid)', icon: '🏘', category: 'zones', zone: 'R', density: 2, cost: 55, meta: 'Mid', desc: 'Mid-density townhouses & flats' },
    { id: 'zone_r_3', name: 'Res (High)', icon: '🏙', category: 'zones', zone: 'R', density: 3, cost: 110, meta: 'High', desc: 'High-rise residential towers' },
    { id: 'zone_c_1', name: 'Com (Low)', icon: '☕', category: 'zones', zone: 'C', density: 1, cost: 30, meta: 'Low', desc: 'Corner shops & cafes' },
    { id: 'zone_c_2', name: 'Com (Mid)', icon: '🏬', category: 'zones', zone: 'C', density: 2, cost: 65, meta: 'Mid', desc: 'Offices & shopping streets' },
    { id: 'zone_c_3', name: 'Com (High)', icon: '🏢', category: 'zones', zone: 'C', density: 3, cost: 125, meta: 'Tower', desc: 'Glass commercial skyscrapers' },
    { id: 'zone_i_1', name: 'Ind (Low)', icon: '🧰', category: 'zones', zone: 'I', density: 1, cost: 30, meta: 'Low', desc: 'Small craft workshops' },
    { id: 'zone_i_2', name: 'Ind (Mid)', icon: '🏭', category: 'zones', zone: 'I', density: 2, cost: 65, meta: 'Mid', desc: 'Clean logistics & light industry' },
    { id: 'zone_i_3', name: 'Ind (High)', icon: '🏗', category: 'zones', zone: 'I', density: 3, cost: 120, meta: 'Large', desc: 'Solar-roofed industrial complex' }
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
