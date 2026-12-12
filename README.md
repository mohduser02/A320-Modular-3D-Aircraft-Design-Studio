# A320 Modular 3D Aircraft Design Studio

A browser-based, conceptual A320-style aircraft assembly studio. The aircraft is built from **121 independent part components** across nine categories, including 58 selectable structural components (skins, spars, ribs, stringers, frames, floor beams, bulkheads, brackets, fittings and pylon members). Each part has its own geometry, identity, transform, visibility, installation state, parent relationship and metadata.

The initial model is a **conceptual, visually representative A320-style airframe — not a certified engineering model and not an Airbus manufacturing definition**. Geometry is deliberately organised per component so licensed, dimensionally accurate GLB assets can replace individual parts without changing IDs, hierarchy or application architecture.

## Run locally

```bash
npm install
npm run dev      # Vite dev server
npm run build    # type-check + production build to dist/
npm run preview  # preview the production build
```

Stack: React 18, TypeScript, Three.js, Zustand, Tailwind CSS, Vite.

## What works

- **Component tree** — hierarchy by category, search, All / Installed / Missing filters, expand/collapse, add/remove, visibility toggles, click and Shift/Ctrl click multi-select.
- **3D viewport** — orbit, pan, zoom, click picking, hover and selection highlight, component labels, transform gizmo, drag positioning, explosion mode, isolate-and-frame selection, structure cutaway, transparency, wireframe, section clipping, fuel, hazardous point and animated exhaust overlays, fullscreen, reset camera and seven preset views. The exhaust layer shows illustrative distance/temperature readouts, animated flow and an opt-in synthesized sound; it is not measured aircraft performance data. The cutaway ghosts the outer shell and hides structural skin covers so ribs, spars, frames and systems remain visible. Fuel and hazardous-point locations are illustrative overlays, not maintenance or dispatch data.
- **Properties panel** — name, ID, category, description, numeric position/rotation/scale, visibility, isolate, installation, parent, children, connection points and reference-only engineering metadata.
- **Toolbar** — New, Save, Load, Undo, Redo, Reset assembly, Add part, Remove part, Exploded view, Render settings, Export.
- **Status bar** — selection, totals, installed/missing counts, completion, current camera view, parent-rule issues.
- **Project management** — named snapshots, load, duplicate, delete, JSON export, JSON import, editable project name. Save/load use guarded `localStorage` with an in-memory fallback; JSON is the durable path when browser storage is blocked (for example in a sandboxed preview).
- **Assembly validation** — missing parts, completion and missing-parent checks. Phase 1 defines no compatibility rules, and the UI says so rather than inventing results.

## Architecture and module mapping

The engine is intentionally split from UI state. The brief's module boundaries map to these implementation units:

| Requested module | Phase 2 implementation |
| --- | --- |
| `AircraftModelManager` | `src/data/catalog.ts` part definitions, `src/engine/partGeometry.ts` cached geometry/pivot construction, `src/store/useStudioStore.ts` default model |
| `ComponentLibrary` | `src/data/catalog.ts` plus `src/data/structure.ts` (`PART_DEFS`, `PART_BY_ID`, `CATEGORIES`, `CATEGORY_NAME`) |
| `AssemblyManager` | `assemblyStats` / `assemblyIssues` in `src/store/useStudioStore.ts`, surfaced in the status bar and validation dialog |
| `ComponentSelectionManager` | selection actions in the Zustand store plus picking/hover in `src/engine/SceneManager.ts` |
| `TransformManager` | numeric editing in `src/components/PropertiesPanel.tsx`, transform drag in `SceneManager`, transform actions in the store |
| `ConnectionPointManager` | connection data in the catalog, part-local conversion in `partGeometry.ts`, snap resolution in `SceneManager.ts` |
| `ExplodedViewManager` | per-part explode vectors in the catalog, animated factor and offsets in `SceneManager.ts` |
| `ProjectManager` | `src/store/projectStorage.ts`, save/load/export/import dialogs in `src/components/dialogs.tsx` |
| `UndoRedoManager` | snapshot history (`past` / `future` / `pending`) in `src/store/useStudioStore.ts` |
| `MaterialDatabase` | `BASE_MATERIALS` in `src/engine/SceneManager.ts`, keyed by `MaterialKey`, with procedural normal/roughness detail and a PMREM-filtered HDR studio environment |
| `EngineeringCalculationEngine` | **Not implemented.** No calculation results are produced or displayed. |
| `StructuralAnalysisEngine` | **Not implemented.** No FEA, loads, stresses or margins are produced. |
| `AerodynamicsEngine` | **Not implemented.** No CFD or aerodynamic coefficients are produced. |

Engineering metadata in the properties panel is reference content only (material reference, structural role, planned checks). It is never presented as a computed or certified result.

## Geometry model

- Coordinates: **X right, Y up, Z longitudinal**, nose at `-Z`, tail at `+Z`; conceptual ground plane at `y = -4.2 m`.
- Approximate envelope: length ~38 m, span ~34.6 m.
- Each part is its own merged `BufferGeometry` with no shared mesh between components. Geometry is re-centred on its own bounding-box pivot; the part transform stores the pivot's absolute aircraft-datum position.
- `getPartGeometry(partId)` is the single procedural geometry seam. `src/data/assetRegistry.ts` defines the authorised GLB replacement manifest, accuracy tier and LOD contract (part-local origin, metres, +Y up, +Z aft). No external CAD asset is bundled, so the manifest is empty and every part reports the conceptual tier.
- Each component has high-resolution procedural OML geometry: cosine-spaced cambered airfoil sections, spanwise section refinement, 72-segment fuselage lofts, 64-segment nacelles, lofted pylon fairings, separate control surfaces, skin joints and doors/windows.
- **Geometry provenance** is explicit in every component's properties: `conceptual`, `dimensional-cad` or `validated-engineering`. Nominal bounds, triangle count and LOD/asset status are shown separately from material reference metadata.
- **GLB export** (Export → Download GLB) writes the installed assembly as binary GLB with component node names, parent IDs, transforms, provenance, dimensions and triangle metadata. It is an interchange artifact of conceptual geometry, not a CAD or certified deliverable.
- Materials are cloned per part so selection highlighting, transparency and clipping stay independent. Painted airframe surfaces use a tileable procedural color finish with normal and roughness detail; exposed metal uses a brushed procedural finish. The environment is a procedurally generated high-dynamic-range studio map filtered through PMREM; no external `.hdr` file or scanned maps are bundled.

## Interaction notes

- `Esc` clears selection.
- `Delete` / `Backspace` removes selected components from the assembly (assets remain in the library).
- `Ctrl/Cmd+Z` undo, `Shift+Ctrl/Cmd+Z` redo.
- Removing a part does not delete its definition or geometry. Add it back from Add part or the validation dialog.
- Exploded mode animates each part along its defined direction; the intensity slider runs 0–200%.
- Snapping checks nearby connection points on translate drag end and reports a placement snap, not a structural verification.

## Phase 2 boundaries

- No FEA, CFD, loads, mass properties, certification claims or airworthiness statements.
- No compatibility rules beyond parent relationships; "100% complete" means every catalog component is installed, not that the configuration is valid.
- Procedural geometry is a visual prototype, not engineering geometry. Nominal mesh bounds are not drawing tolerances and are not traceable to type data.
- No NURBS or CAD-derived B-rep surfaces are bundled. The airframe is tessellated procedural geometry. Higher-fidelity assets must be licensed and registered in the asset manifest.
- No external HDR environment file, photogrammetry or scanned normal/roughness/AO maps are bundled. Lighting uses a generated HDR studio environment, directional shadows and procedural micro-surface maps.
- Structural parts are visual/selectable assemblies. Their presence does not imply validated load paths, sizing, material allowables or interfaces.
- Panel seams, fastener rows, lightening holes and brushed-surface normal/roughness detail are procedural visual cues. They are not scanned production textures, edge-distance definitions or manufacturing hole layouts.
- Save/load persistence is browser-local. Use Export to preserve a configuration outside the browser.

## QA performed

Production build type-checks and builds. Browser QA covers desktop 1600×900 and mobile 390×844, zero console/page errors, viewport fit, component selection, structural-part isolation, geometry provenance/dimension display, GLB download, JSON export and the existing assembly flows.
