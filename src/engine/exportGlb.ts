import * as THREE from "three";
import { PART_BY_ID } from "../data/catalog";
import { geometryProvenance } from "../data/assetRegistry";
import type { MaterialKey, PartState } from "../types";
import { getPartDimensions, getPartGeometry, getPartTriangleCount } from "./partGeometry";

const GLB_COLORS: Record<MaterialKey, number> = {
  fuselage: 0xe5eaed,
  door: 0xcfd8de,
  wing: 0xc1ccd5,
  control: 0xaebcc6,
  fairing: 0xd8e0e5,
  nacelle: 0xe6ebee,
  metal: 0x9aa7b2,
  darkMetal: 0x4a535c,
  glass: 0x17232d,
  window: 0x111c25,
  tire: 0x1a1d20,
  lightRed: 0xc94a40,
  lightGreen: 0x47b77a,
  lightWhite: 0xe8eef5,
  panel: 0x7b8792,
  structure: 0x9aa8ad,
  structureDark: 0x5c6b73,
  accent: 0x2f74b5,
};

/**
 * Convert the current installed assembly into one binary GLB. Component
 * identity, assembly hierarchy, transforms and descriptive metadata are
 * preserved as node names and userData. Geometry remains conceptual unless the
 * source component was registered as an authorised asset.
 *
 * The result is an interchange artifact, not a certified CAD export.
 */
export async function buildAssemblyGlb(parts: Record<string, PartState>): Promise<ArrayBuffer> {
  const { GLTFExporter } = await import("three/examples/jsm/exporters/GLTFExporter.js");
  const root = new THREE.Group();
  root.name = "A320_Conceptual_Assembly";
  root.userData = {
    format: "a320-studio/glb",
    version: 2,
    accuracyTier: "conceptual",
    note: "Procedural conceptual geometry. Not an Airbus manufacturing or certified engineering definition.",
  };

  const materials = new Map<MaterialKey, THREE.MeshStandardMaterial>();
  const materialFor = (key: MaterialKey) => {
    const existing = materials.get(key);
    if (existing) return existing;
    const material = new THREE.MeshStandardMaterial({
      name: `a320_${key}`,
      color: GLB_COLORS[key],
      roughness: key === "glass" ? 0.12 : 0.45,
      metalness: key === "metal" || key === "structureDark" ? 0.7 : 0.2,
      side: THREE.DoubleSide,
    });
    materials.set(key, material);
    return material;
  };

  for (const [id, state] of Object.entries(parts)) {
    if (!state.isInstalled) continue;
    const def = PART_BY_ID.get(id);
    if (!def) continue;
    const built = getPartGeometry(id);
    const mesh = new THREE.Mesh(built.geometry, materialFor(def.material));
    mesh.name = `${def.id}__mesh`;
    const node = new THREE.Group();
    node.name = def.id;
    node.position.set(...state.position);
    node.rotation.set(...state.rotation);
    node.scale.set(...state.scale);
    node.userData = {
      partId: def.id,
      name: def.name,
      category: def.category,
      parentId: def.parentId,
      materialRef: def.metadata.materialRef,
      structuralRole: def.metadata.structuralRole,
      provenance: geometryProvenance(def),
      geometrySource: def.geometrySource ?? "Procedural conceptual geometry",
      dimensionsM: getPartDimensions(def.id),
      triangles: getPartTriangleCount(def.id),
    };
    node.add(mesh);
    root.add(node);
  }

  const result = await new GLTFExporter().parseAsync(root, { binary: true, onlyVisible: false });
  if (result instanceof ArrayBuffer) return result;
  throw new Error("GLB export did not return binary data");
}

export function downloadBuffer(buffer: ArrayBuffer, filename: string, type: string) {
  const blob = new Blob([buffer], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
