import * as THREE from "three";
import { builders } from "./builders";
import { structuralBuilders } from "./structureBuilders";
import { PART_BY_ID } from "../data/catalog";

export interface BuiltConnectionPoint {
  id: string;
  label: string;
  position: THREE.Vector3;
  matesWith?: string;
}

export interface BuiltPart {
  geometry: THREE.BufferGeometry;
  pivot: THREE.Vector3;
  connectionPoints: BuiltConnectionPoint[];
}

const cache = new Map<string, BuiltPart>();

/** Build (once) a component's geometry and re-centre it on its own pivot. */
export function getPartGeometry(partId: string): BuiltPart {
  const cached = cache.get(partId);
  if (cached) return cached;

  const def = PART_BY_ID.get(partId);
  if (!def) throw new Error(`Unknown component ${partId}`);
  const build = builders[def.build] ?? structuralBuilders[def.build];
  if (!build) throw new Error(`Missing builder for ${def.build}`);

  const raw = build();
  raw.computeBoundingBox();
  const box = raw.boundingBox ?? new THREE.Box3();
  const center = box.getCenter(new THREE.Vector3());
  raw.translate(-center.x, -center.y, -center.z);
  raw.computeBoundingSphere();

  const built: BuiltPart = {
    geometry: raw,
    pivot: center.clone(),
    connectionPoints: def.connectionPoints.map((cp) => ({
      id: cp.id,
      label: cp.label,
      position: new THREE.Vector3(...cp.position).sub(center),
      matesWith: cp.matesWith,
    })),
  };
  cache.set(partId, built);
  return built;
}

/** Nominal axis-aligned bounds of the component geometry, in metres. */
export function getPartDimensions(partId: string): [number, number, number] {
  const built = getPartGeometry(partId);
  built.geometry.computeBoundingBox();
  const box = built.geometry.boundingBox;
  if (!box) return [0, 0, 0];
  return [
    Number((box.max.x - box.min.x).toFixed(3)),
    Number((box.max.y - box.min.y).toFixed(3)),
    Number((box.max.z - box.min.z).toFixed(3)),
  ];
}

/** Number of rendered triangles in the procedural component. */
export function getPartTriangleCount(partId: string): number {
  const g = getPartGeometry(partId).geometry;
  const index = g.getIndex();
  return Math.round((index ? index.count : g.getAttribute("position").count) / 3);
}
