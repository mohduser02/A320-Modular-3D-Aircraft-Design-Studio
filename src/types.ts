export type Vec3 = [number, number, number];

export type CategoryId =
  | "fuselage"
  | "wings"
  | "empennage"
  | "gear"
  | "propulsion"
  | "systems"
  | "wing_structure"
  | "fuselage_structure"
  | "pylon_structure";

export type MaterialKey =
  | "fuselage"
  | "door"
  | "wing"
  | "control"
  | "fairing"
  | "nacelle"
  | "metal"
  | "darkMetal"
  | "glass"
  | "window"
  | "tire"
  | "lightRed"
  | "lightGreen"
  | "lightWhite"
  | "panel"
  | "structure"
  | "structureDark"
  | "accent";

export interface ConnectionPoint {
  id: string;
  label: string;
  /** Aircraft-space position in metres. Converted to part-local space at build time. */
  position: Vec3;
  /** Optional part this point is intended to mate with. */
  matesWith?: string;
}

/**
 * Accuracy tier of the geometry currently displayed for a component.
 * "conceptual" is a visually representative procedural model, never a
 * manufacturing or certified engineering definition.
 */
export type GeometryProvenance =
  | "conceptual"
  | "dimensional-cad"
  | "validated-engineering";

export interface PartLodAsset {
  url: string;
  triangles?: number;
  note?: string;
}

export interface EngineeringMetadata {
  materialRef: string;
  structuralRole: string;
  /** Analyses planned for phase 2. Never presented as computed results. */
  plannedChecks: string[];
}

export interface PartDefinition {
  id: string;
  name: string;
  category: CategoryId;
  description: string;
  parentId: string | null;
  build: string;
  material: MaterialKey;
  connectionPoints: ConnectionPoint[];
  explode: { direction: Vec3; distance: number };
  metadata: EngineeringMetadata;
  /** Accuracy tier of the displayed geometry. Defaults to conceptual. */
  provenance?: GeometryProvenance;
  /** Human-readable description of where the displayed geometry came from. */
  geometrySource?: string;
  /** Revision / drawing reference once an authorized asset is registered. */
  geometryRevision?: string;
  /** Optional GLB replacement assets, normalised to part-local metres and +Y up. */
  lods?: { high?: PartLodAsset; low?: PartLodAsset };
  /** Backward-compatible single asset path. */
  assetPath?: string;
}

export interface PartState {
  id: string;
  position: Vec3;
  rotation: Vec3;
  scale: Vec3;
  isInstalled: boolean;
  isVisible: boolean;
}

export interface AssemblySnapshot {
  name: string;
  parts: Record<string, PartState>;
}

export type CameraViewName =
  | "Isometric"
  | "Front"
  | "Rear"
  | "Top"
  | "Bottom"
  | "Left"
  | "Right"
  | "Custom orbit";

export type SectionAxis = "z" | "y" | "x";

export interface ViewState {
  exploded: boolean;
  explodeIntensity: number;
  wireframe: boolean;
  transparent: boolean;
  /** Ghost the exterior while keeping structural components solid. */
  structureView: boolean;
  section: boolean;
  sectionAxis: SectionAxis;
  sectionOffset: number; // 0..1
  isolate: boolean;
  showLabels: boolean;
  showGrid: boolean;
  fuelLayer: boolean;
  hazardLayer: boolean;
  exhaustLayer: boolean;
  gizmoMode: "translate" | "rotate" | "scale";
  snap: boolean;
  cameraView: CameraViewName;
}

export interface SavedProject {
  id: string;
  name: string;
  savedAt: number;
  snapshot: AssemblySnapshot;
}

export interface AssemblyIssue {
  id: string;
  partId: string;
  kind: "missing-parent";
  message: string;
}
