# SkylineTown

A **Monospace × TRMNL (Architectural Ink)** isometric city-builder diorama built with **pure zero-build HTML, CSS, and Canvas 2D**.

**Live Demo:** [https://vnqduy.github.io/skylinetown/](https://vnqduy.github.io/skylinetown/)

## Highlights
- **Zero-build & local-first:** Open `index.html` or run directly via GitHub Pages with no bundler or backend required.
- **54 Procedural Zone Archetypes (1×1, Lv 1→3):**
  - **Residential (`js/buildings_res.js`):** 18 archetypes across Low, Mid, and High density (v1.1)
  - **Commercial (`js/buildings_com.js`):** 18 archetypes with road auto-orientation, awnings, signage, and night glow (v1.2)
  - **Industrial (`js/buildings_ind.js`):** 18 coastal-industrial archetypes with sawtooth/corrugated roofs, loading bays, silos/tanks, solar arrays, and animated steam wisps (v1.3)
- **Living Simulation:** Day/sunset/night lighting cycle, weather (clear/rain/fog), traffic, public transit lines (bus & elevated metro), overlays, economy & tax controls, expandable maps, minimap, and PNG snapshot export.
- **Inspector & Persistence:** Click any tile to inspect its exact archetype name, density, level, utilities, and stats. Automatic local save/load.

## Run Locally
```bash
python3 -m http.server 8765 --bind 127.0.0.1
# Open http://127.0.0.1:8765/
```

## Changelog
- **v1.4:** Monospace × TRMNL (v3.0) Architectural Ink restyle — zero-ornament hairline HUD, `IBM Plex Mono`, drafting-grid backdrop, matte foamcore cutaway slab, crisp ink linework, and unified palettes across all 54 archetypes
- **v1.3:** 18 industrial building archetypes (`js/buildings_ind.js`)
- **v1.2:** 18 commercial building archetypes (`js/buildings_com.js`)
- **v1.1:** 18 residential building archetypes (`js/buildings_res.js`)
- **v1.0:** Cozy Isometric Diorama overhaul & English UI
