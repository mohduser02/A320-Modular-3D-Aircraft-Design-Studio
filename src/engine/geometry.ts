import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { A320_ENVELOPE } from "../data/a320Reference";

const TAU = Math.PI * 2;

/** Merge a set of geometries into one, normalising attributes so merging is safe. */
export function merge(geoms: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const keepUv = geoms.some((g) => Boolean(g.getAttribute("uv")));
  const normalised = geoms.map((g) => {
    const c = g.index ? g.toNonIndexed() : g;
    for (const name of Object.keys(c.attributes)) {
      if (name !== "position" && name !== "normal" && !(keepUv && name === "uv")) c.deleteAttribute(name);
    }
    if (!c.getAttribute("normal")) c.computeVertexNormals();
    if (keepUv && !c.getAttribute("uv")) {
      const count = c.getAttribute("position").count;
      c.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
    }
    return c;
  });
  return mergeGeometries(normalised, false) ?? new THREE.BufferGeometry();
}

export function translate(g: THREE.BufferGeometry, x: number, y: number, z: number) {
  g.translate(x, y, z);
  return g;
}

/* ------------------------------------------------------------------ */
/* Fuselage                                                            */
/* ------------------------------------------------------------------ */

interface FusePoint {
  z: number;
  r: number;
  cy: number;
}

const FUSE_PROFILE: FusePoint[] = [
  { z: -18.8, r: 0.015, cy: 0.0 },
  { z: -18.55, r: 0.38, cy: 0.0 },
  { z: -18.2, r: 0.72, cy: 0.0 },
  { z: -17.8, r: 1.02, cy: 0.0 },
  { z: -17.2, r: 1.36, cy: 0.0 },
  { z: -16.6, r: 1.62, cy: 0.0 },
  { z: -16.0, r: 1.8, cy: 0.0 },
  { z: -15.0, r: 1.94, cy: 0.0 },
  { z: -13.2, r: A320_ENVELOPE.fuselageMaxRadius, cy: 0.0 },
  { z: -5.0, r: A320_ENVELOPE.fuselageMaxRadius, cy: 0.0 },
  { z: 5.5, r: A320_ENVELOPE.fuselageMaxRadius, cy: 0.0 },
  { z: 10.0, r: A320_ENVELOPE.fuselageMaxRadius, cy: 0.02 },
  { z: 13.0, r: 1.9, cy: 0.1 },
  { z: 14.0, r: 1.8, cy: 0.2 },
  { z: 15.0, r: 1.62, cy: 0.36 },
  { z: 16.0, r: 1.38, cy: 0.56 },
  { z: 17.0, r: 1.06, cy: 0.8 },
  { z: 18.0, r: 0.72, cy: 1.02 },
  { z: 18.34, r: 0.42, cy: 1.2 },
  { z: 18.77, r: 0.16, cy: 1.32 },
];

export function fuselageAt(z: number): { r: number; cy: number } {
  if (z <= FUSE_PROFILE[0].z) return { r: FUSE_PROFILE[0].r, cy: FUSE_PROFILE[0].cy };
  for (let i = 0; i < FUSE_PROFILE.length - 1; i++) {
    const a = FUSE_PROFILE[i];
    const b = FUSE_PROFILE[i + 1];
    if (z >= a.z && z <= b.z) {
      const t = (z - a.z) / (b.z - a.z);
      return { r: a.r + (b.r - a.r) * t, cy: a.cy + (b.cy - a.cy) * t };
    }
  }
  const last = FUSE_PROFILE[FUSE_PROFILE.length - 1];
  return { r: last.r, cy: last.cy };
}

function profileStations(z0: number, z1: number, subdivisions = 4) {
  const zs = new Set<number>([z0, z1]);
  for (const p of FUSE_PROFILE) if (p.z > z0 && p.z < z1) zs.add(p.z);
  const sorted = [...zs].sort((a, b) => a - b);
  const out: number[] = [];
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    for (let s = 0; s < subdivisions; s++) out.push(a + ((b - a) * s) / subdivisions);
  }
  out.push(sorted[sorted.length - 1]);
  return out;
}

export function fuselageSection(
  z0: number,
  z1: number,
  segments = 112,
  radiusScale = 1,
): THREE.BufferGeometry {
  const stations = profileStations(z0, z1, 5);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < stations.length; i++) {
    const z = stations[i];
    const { r, cy } = fuselageAt(z);
    for (let j = 0; j < segments; j++) {
      const a = (j / segments) * TAU;
      positions.push(
        r * radiusScale * Math.cos(a),
        cy + r * radiusScale * A320_ENVELOPE.fuselageYScale * Math.sin(a),
        z,
      );
      uvs.push(j / segments, i / Math.max(1, stations.length - 1));
    }
  }
  for (let i = 0; i < stations.length - 1; i++) {
    for (let j = 0; j < segments; j++) {
      const a = i * segments + j;
      const b = i * segments + ((j + 1) % segments);
      const c = (i + 1) * segments + j;
      const d = (i + 1) * segments + ((j + 1) % segments);
      indices.push(a, c, b, b, c, d);
    }
  }
  // end caps
  const startCenter = positions.length / 3;
  const s = fuselageAt(z0);
  positions.push(0, s.cy, z0);
  uvs.push(0.5, 0);
  for (let j = 0; j < segments; j++) {
    indices.push(startCenter, (j + 1) % segments, j);
  }
  const endCenter = positions.length / 3;
  const base = (stations.length - 1) * segments;
  const e = fuselageAt(z1);
  positions.push(0, e.cy, z1);
  uvs.push(0.5, 1);
  for (let j = 0; j < segments; j++) {
    indices.push(endCenter, base + j, base + ((j + 1) % segments));
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

/** A curved rectangular patch that sits on the fuselage skin. Angles in radians. */
export function fuselagePatch(
  z0: number,
  z1: number,
  side: 1 | -1,
  a0: number,
  a1: number,
  offset = 0.015,
  nu = 4,
  nv = 3,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= nu; i++) {
    const z = z0 + ((z1 - z0) * i) / nu;
    const { r, cy } = fuselageAt(z);
    for (let j = 0; j <= nv; j++) {
      const raw = a0 + ((a1 - a0) * j) / nv;
      const a = side === 1 ? raw : Math.PI - raw;
      const rr = r + offset;
      pos.push(rr * Math.cos(a), cy + rr * A320_ENVELOPE.fuselageYScale * Math.sin(a), z);
      uvs.push(j / nv, i / nu);
    }
  }
  const stride = nv + 1;
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/* ------------------------------------------------------------------ */
/* Lifting surfaces                                                    */
/* ------------------------------------------------------------------ */

export interface SurfSection {
  x: number;
  y: number;
  zLE: number;
  chord: number;
  thick: number;
}

function nacaHalf(u: number) {
  const x = THREE.MathUtils.clamp(u, 0, 1);
  const yt =
    0.2969 * Math.sqrt(x) -
    0.126 * x -
    0.3516 * x * x +
    0.2843 * x * x * x -
    0.1015 * x * x * x * x;
  // Normalise the 12%-thickness reference ordinate to 1.0 so section.thick
  // behaves as a full thickness/chord ratio.
  return Math.max(0, yt / 0.06);
}

function meanCamber(u: number, camber: number, p: number) {
  if (camber <= 0) return 0;
  const x = THREE.MathUtils.clamp(u, 0, 1);
  const q = THREE.MathUtils.clamp(p, 0.15, 0.7);
  if (x < q) return (camber / (q * q)) * (2 * q * x - x * x);
  return (camber / ((1 - q) * (1 - q))) * (1 - 2 * q + 2 * q * x - x * x);
}

interface AirfoilNode {
  u: number;
  sign: 1 | -1;
  half: number;
}

/** Cosine-spaced cambered 4-digit style section, upper then lower. */
function airfoilLoop(n = 32): AirfoilNode[] {
  const loop: AirfoilNode[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 0.5 * (1 - Math.cos(Math.PI * t));
    loop.push({ u, sign: 1, half: nacaHalf(u) });
  }
  for (let i = n - 1; i > 0; i--) {
    const t = i / n;
    const u = 0.5 * (1 - Math.cos(Math.PI * t));
    loop.push({ u, sign: -1, half: nacaHalf(u) });
  }
  return loop;
}

const AIRFOIL = airfoilLoop(32);

export interface SurfaceOptions {
  u0?: number;
  u1?: number;
  thickScale?: number;
  thicknessAxis?: "y" | "x";
  camber?: number;
  camberPos?: number;
  /** Linear spanwise subdivisions between supplied sections. */
  spanSteps?: number;
}

function refineSections(sections: SurfSection[], steps: number): SurfSection[] {
  if (steps <= 1 || sections.length < 2) return sections;
  const out: SurfSection[] = [];
  for (let i = 0; i < sections.length - 1; i++) {
    const a = sections[i];
    const b = sections[i + 1];
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      out.push({
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        zLE: a.zLE + (b.zLE - a.zLE) * t,
        chord: a.chord + (b.chord - a.chord) * t,
        thick: a.thick + (b.thick - a.thick) * t,
      });
    }
  }
  out.push(sections[sections.length - 1]);
  return out;
}

export function liftingSurface(sectionsIn: SurfSection[], opts: SurfaceOptions = {}): THREE.BufferGeometry {
  const sections = refineSections(sectionsIn, opts.spanSteps ?? 1);
  const u0 = opts.u0 ?? 0;
  const u1 = opts.u1 ?? 1;
  const thickScale = opts.thickScale ?? 1;
  const axis = opts.thicknessAxis ?? "y";
  const camber = opts.camber ?? 0.014;
  const camberPos = opts.camberPos ?? 0.4;
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const ring = AIRFOIL.length;

  for (let i = 0; i < sections.length; i++) {
    const sec = sections[i];
    for (let j = 0; j < ring; j++) {
      const node = AIRFOIL[j];
      const uu = u0 + (u1 - u0) * node.u;
      const thickness = node.half * sec.thick * sec.chord * 0.5 * thickScale;
      const camberLine = meanCamber(node.u, camber, camberPos) * sec.chord;
      const off = node.sign * thickness + camberLine;
      const x = sec.x + (axis === "x" ? off : 0);
      const y = sec.y + (axis === "y" ? off : 0);
      pos.push(x, y, sec.zLE + uu * sec.chord);
      uvs.push(j / ring, i / Math.max(1, sections.length - 1));
    }
  }

  for (let i = 0; i < sections.length - 1; i++) {
    for (let j = 0; j < ring; j++) {
      const a = i * ring + j;
      const b = i * ring + ((j + 1) % ring);
      const c = (i + 1) * ring + j;
      const d = (i + 1) * ring + ((j + 1) % ring);
      idx.push(a, c, b, b, c, d);
    }
  }

  const addCap = (ringIndex: number, flip: boolean) => {
    const center = pos.length / 3;
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (let j = 0; j < ring; j++) {
      const k = ringIndex * ring + j;
      cx += pos[k * 3];
      cy += pos[k * 3 + 1];
      cz += pos[k * 3 + 2];
    }
    pos.push(cx / ring, cy / ring, cz / ring);
    uvs.push(0.5, ringIndex / Math.max(1, sections.length - 1));
    for (let j = 0; j < ring; j++) {
      const a = ringIndex * ring + j;
      const b = ringIndex * ring + ((j + 1) % ring);
      if (flip) idx.push(center, b, a);
      else idx.push(center, a, b);
    }
  };
  addCap(0, false);
  addCap(sections.length - 1, true);

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * One aerodynamic side of a lifting surface, used for structural skin panels.
 * Emits a grid (no closed thickness) so upper and lower skins stay independent.
 */
export function liftingSheet(
  sectionsIn: SurfSection[],
  opts: SurfaceOptions & { upper?: boolean; chordSteps?: number; offset?: number } = {},
): THREE.BufferGeometry {
  const sections = refineSections(sectionsIn, opts.spanSteps ?? 1);
  const u0 = opts.u0 ?? 0;
  const u1 = opts.u1 ?? 1;
  const upper = opts.upper ?? true;
  const axis = opts.thicknessAxis ?? "y";
  const camber = opts.camber ?? 0.014;
  const camberPos = opts.camberPos ?? 0.4;
  const chordSteps = opts.chordSteps ?? 10;
  const inset = opts.offset ?? 0;
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const stride = chordSteps + 1;

  for (let i = 0; i < sections.length; i++) {
    const sec = sections[i];
    for (let k = 0; k <= chordSteps; k++) {
      const u = u0 + ((u1 - u0) * k) / chordSteps;
      const sign = upper ? 1 : -1;
      const half = nacaHalf(u) * sec.thick * sec.chord * 0.5;
      const camberLine = meanCamber(u, camber, camberPos) * sec.chord;
      const off = sign * half + camberLine + (upper ? inset : -inset);
      pos.push(
        sec.x + (axis === "x" ? off : 0),
        sec.y + (axis === "y" ? off : 0),
        sec.zLE + u * sec.chord,
      );
      uvs.push(k / chordSteps, i / Math.max(1, sections.length - 1));
    }
  }

  for (let i = 0; i < sections.length - 1; i++) {
    for (let k = 0; k < chordSteps; k++) {
      const a = i * stride + k;
      const b = a + 1;
      const c = (i + 1) * stride + k;
      const d = c + 1;
      if (upper) idx.push(a, c, b, b, c, d);
      else idx.push(a, b, c, b, d, c);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Height of a section surface above its chord line, for internal structure. */
export function airfoilHalfAt(u: number, thick: number, chord: number) {
  return nacaHalf(u) * thick * chord * 0.5;
}

/** Camber-line height above the chord line, shared with the structural builders. */
export function airfoilCamberAt(u: number, chord: number, camber = 0.014, camberPos = 0.4) {
  return meanCamber(u, camber, camberPos) * chord;
}

/** Signed vertical offset of the upper or lower airfoil surface. */
export function airfoilOffsetAt(
  u: number,
  thick: number,
  chord: number,
  side: 1 | -1,
  scale = 1,
  camber = 0.014,
) {
  return airfoilCamberAt(u, chord, camber) + side * airfoilHalfAt(u, thick, chord) * scale;
}

/** Wing planform shared by the wing and all of its control surfaces. */
export function wingPlanform(xAbs: number) {
  const t = THREE.MathUtils.clamp((xAbs - 1.6) / (17.2 - 1.6), 0, 1);
  return {
    y: -1.32 + 1.42 * t,
    zLE: -3.62 + 7.62 * t,
    chord: 6.8 - 5.2 * t,
    thick: 0.145 - 0.045 * t,
  };
}

export function wingSections(side: 1 | -1, xs: number[], sectionFn = wingPlanform): SurfSection[] {
  return xs.map((x) => {
    const p = sectionFn(x);
    return { x: side * x * A320_ENVELOPE.wingSpanScale, y: p.y, zLE: p.zLE, chord: p.chord, thick: p.thick };
  });
}

/* ------------------------------------------------------------------ */
/* Engine annulus                                                      */
/* ------------------------------------------------------------------ */

export function annulusLoft(
  stations: Array<{ z: number; r: number }>,
  wall: number,
  cx: number,
  cy: number,
  segments = 40,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const addRing = (z: number, r: number, side: number) => {
    const start = pos.length / 3;
    for (let j = 0; j < segments; j++) {
      const a = (j / segments) * TAU;
      pos.push(cx + r * Math.cos(a), cy + r * Math.sin(a), z);
      uvs.push(j / segments, side);
    }
    return start;
  };

  const outerRings: number[] = [];
  const innerRings: number[] = [];
  for (let i = 0; i < stations.length; i++) {
    const s = stations[i];
    outerRings.push(addRing(s.z, s.r, i / Math.max(1, stations.length - 1)));
    innerRings.push(addRing(s.z, Math.max(0.18, s.r - wall), i / Math.max(1, stations.length - 1)));
  }

  for (let i = 0; i < stations.length - 1; i++) {
    for (let j = 0; j < segments; j++) {
      const n = (j + 1) % segments;
      const oa = outerRings[i] + j;
      const ob = outerRings[i] + n;
      const oc = outerRings[i + 1] + j;
      const od = outerRings[i + 1] + n;
      idx.push(oa, oc, ob, ob, oc, od);

      const ia = innerRings[i] + j;
      const ib = innerRings[i] + n;
      const ic = innerRings[i + 1] + j;
      const id = innerRings[i + 1] + n;
      idx.push(ia, ib, ic, ib, id, ic);
    }
  }
  // rim caps at first and last station
  for (const [ringO, ringI, flip] of [
    [outerRings[0], innerRings[0], true],
    [outerRings[outerRings.length - 1], innerRings[innerRings.length - 1], false],
  ] as Array<[number, number, boolean]>) {
    for (let j = 0; j < segments; j++) {
      const n = (j + 1) % segments;
      const oa = ringO + j;
      const ob = ringO + n;
      const ia = ringI + j;
      const ib = ringI + n;
      if (flip) idx.push(oa, ob, ia, ob, ib, ia);
      else idx.push(oa, ia, ob, ob, ia, ib);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/* ------------------------------------------------------------------ */
/* Structural lofts                                                    */
/* ------------------------------------------------------------------ */

/** Rectangular-section loft along X, used for spars and internal members. */
export function loftRect(
  stations: Array<{ x: number; cy: number; cz: number; halfY: number; halfZ: number }>,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const corners: Array<[number, number]> = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  for (let i = 0; i < stations.length; i++) {
    const st = stations[i];
    for (let j = 0; j < 4; j++) {
      const [sy, sz] = corners[j];
      pos.push(st.x, st.cy + sy * st.halfY, st.cz + sz * st.halfZ);
      uvs.push(j / 4, i / Math.max(1, stations.length - 1));
    }
  }
  for (let i = 0; i < stations.length - 1; i++) {
    for (let j = 0; j < 4; j++) {
      const n = (j + 1) % 4;
      const a = i * 4 + j;
      const b = i * 4 + n;
      const c = (i + 1) * 4 + j;
      const d = (i + 1) * 4 + n;
      idx.push(a, c, b, b, c, d);
    }
  }
  for (const [start, flip] of [
    [0, true],
    [(stations.length - 1) * 4, false],
  ] as Array<[number, boolean]>) {
    for (let j = 1; j < 3; j++) {
      if (flip) idx.push(start, start + j + 1, start + j);
      else idx.push(start, start + j, start + j + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Elliptical-section fairing loft along Z (pylons, blisters, local fairings). */
export function loftElliptic(
  stations: Array<{ z: number; cy: number; rx: number; ry: number }>,
  segments = 24,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < stations.length; i++) {
    const st = stations[i];
    for (let j = 0; j < segments; j++) {
      const a = (j / segments) * TAU;
      pos.push(st.rx * Math.cos(a), st.cy + st.ry * Math.sin(a), st.z);
      uvs.push(j / segments, i / Math.max(1, stations.length - 1));
    }
  }
  for (let i = 0; i < stations.length - 1; i++) {
    for (let j = 0; j < segments; j++) {
      const n = (j + 1) % segments;
      const a = i * segments + j;
      const b = i * segments + n;
      const c = (i + 1) * segments + j;
      const d = (i + 1) * segments + n;
      idx.push(a, c, b, b, c, d);
    }
  }
  const last = (stations.length - 1) * segments;
  for (let j = 0; j < segments; j++) {
    const n = (j + 1) % segments;
    idx.push(0, n, j);
    idx.push(last, last + j, last + n);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Smooth tube through aircraft-space points, used for stringers and conduits. */
export function tubeCurve(points: THREE.Vector3[], radius: number, tubular = 48, radial = 6) {
  const curve = new THREE.CatmullRomCurve3(points, false, "catmullrom", 0.25);
  return new THREE.TubeGeometry(curve, tubular, radius, radial, false);
}

/* ------------------------------------------------------------------ */
/* Primitives                                                          */
/* ------------------------------------------------------------------ */

export function box(w: number, h: number, d: number, x: number, y: number, z: number) {
  return translate(new THREE.BoxGeometry(w, h, d, 1, 1, 1), x, y, z);
}

export function cylinder(
  rTop: number,
  rBottom: number,
  height: number,
  x: number,
  y: number,
  z: number,
  axis: "x" | "y" | "z" = "y",
  radial = 20,
) {
  const g = new THREE.CylinderGeometry(rTop, rBottom, height, radial, 1, false);
  if (axis === "x") g.rotateZ(Math.PI / 2);
  if (axis === "z") g.rotateX(Math.PI / 2);
  return translate(g, x, y, z);
}

export function sphere(r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) {
  const g = new THREE.SphereGeometry(r, 20, 14);
  g.scale(sx, sy, sz);
  return translate(g, x, y, z);
}

export function tubeBetween(a: THREE.Vector3, b: THREE.Vector3, radius: number, seg = 12) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const g = new THREE.CylinderGeometry(radius, radius, len, seg, 1, false);
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  g.applyQuaternion(quat);
  g.translate(mid.x, mid.y, mid.z);
  return g;
}

export function disc(r: number, thickness: number, x: number, y: number, z: number, axis: "x" | "y" | "z" = "z") {
  return cylinder(r, r, thickness, x, y, z, axis, 28);
}
