# Assets & Licenses — Skybound Chaos

All visual and audio assets currently shipped in this repository are **100% original and procedurally generated in code** with zero external binary dependencies:

- `assets/textures.ts` — HTML5 Canvas procedural PBR albedo, bump, hazard, conveyor, contact shadow, and color-blind-safe puzzle symbol textures.
- `assets/characters.ts` & `assets/cosmetics3d.ts` — Composite procedural Three.js `THREE.Group` models for all 10 playable characters plus 59 cosmetic items (7 hairstyles, headwear, tops, bottoms, footwear, accessories, and full themed outfits using `LatheGeometry`, `ExtrudeGeometry`, and `TubeGeometry` / primitives).
- `assets/props.ts` — Composite procedural Three.js Sky Foundry floating islands, crates, plates, levers, drawbridges, seesaws, wind fans, sweepers, cranes, windmills, gear towers, sky dome shader, and instanced clouds.
- `assets/audio.ts` — Original Web Audio API synthesized sound effects and background music loop.
- `client/components/BrandLogo.tsx` — Original inline SVG title lockup and HUD iconography.

## Third-Party Runtime Libraries & Fonts

- **Three.js** — MIT License (3D WebGL renderer & geometry helpers, bundled via npm).
- **Lucide Icons** — ISC License (UI control icons, bundled via npm).
- **Google Fonts (`Bricolage Grotesque`, `Plus Jakarta Sans`, `JetBrains Mono`)** — SIL Open Font License 1.1 (loaded via stylesheet with graceful system fallbacks when offline).

If external `.glb` / `.gltf` models or recorded audio tracks are added in future milestones, list each asset's creator, source URL, and license here before merging.
