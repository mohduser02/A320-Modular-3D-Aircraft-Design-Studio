import type { GeometryProvenance, PartDefinition, PartLodAsset } from "../types";

/**
 * Phase 2 replacement seam.
 *
 * Register authorised GLB assets here by component id. The runtime looks up the
 * manifest by part id; no component id, assembly transform or UI code changes
 * are required when a conceptual part is replaced by dimensional CAD.
 *
 * Asset contract:
 * - binary GLB, one object hierarchy per component
 * - metres, +Y up, +Z aft (the studio aircraft datum)
 * - part-local origin (the exporter's normalised pivot, not the aircraft datum)
 * - high and optional low LODs share the same origin and orientation
 *
 * No external aircraft CAD is bundled with this prototype. The empty manifest is
 * deliberate: the component property panel reports procedural geometry and the
 * "conceptual" accuracy tier until a licensed asset is registered here.
 */
export interface PartAssetManifestEntry {
  high: PartLodAsset;
  low?: PartLodAsset;
  source: string;
  revision: string;
  provenance: Exclude<GeometryProvenance, "conceptual">;
}

export const PART_ASSET_MANIFEST: Record<string, PartAssetManifestEntry> = {};

export function assetForPart(def: PartDefinition): PartAssetManifestEntry | null {
  return PART_ASSET_MANIFEST[def.id] ?? null;
}

export function geometryProvenance(def: PartDefinition): GeometryProvenance {
  return assetForPart(def)?.provenance ?? def.provenance ?? "conceptual";
}

export function provenanceLabel(provenance: GeometryProvenance): string {
  if (provenance === "dimensional-cad") return "Dimensional CAD";
  if (provenance === "validated-engineering") return "Validated engineering";
  return "Conceptual visual";
}
