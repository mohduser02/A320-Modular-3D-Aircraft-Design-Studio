import * as THREE from "three";
import {
  airfoilCamberAt,
  airfoilHalfAt,
  airfoilOffsetAt,
  box,
  cylinder,
  disc,
  fuselageAt,
  fuselagePatch,
  liftingSheet,
  liftingSurface,
  loftElliptic,
  loftRect,
  merge,
  tubeCurve,
  wingPlanform,
  wingSections,
} from "./geometry";
import { A320_ENVELOPE } from "../data/a320Reference";

const TAU = Math.PI * 2;

const sideSign = (id: string): 1 | -1 => (id.endsWith("_l") ? -1 : 1);

/* ----------------------------- wing structure ----------------------------- */

const wingSpan = [1.9, 3.2, 4.5, 5.8, 7.2, 8.6, 10.0, 11.4, 12.9, 14.4, 16.1];

/** Small raised fastener, cheap enough to merge in large rows. */
function rivet(x: number, y: number, z: number) {
  return new THREE.SphereGeometry(0.011, 5, 3).translate(x, y, z);
}

/** Wing surface point at a chord fraction, on or just inside the skin. */
function wingSurfacePoint(
  side: 1 | -1,
  xAbs: number,
  u: number,
  sign: 1 | -1,
  inward = 0,
) {
  const p = wingPlanform(xAbs);
  return new THREE.Vector3(
    side * xAbs * A320_ENVELOPE.wingSpanScale,
    p.y + airfoilOffsetAt(u, p.thick, p.chord, sign, 0.985) - sign * inward,
    p.zLE + u * p.chord,
  );
}

function wingSkin(side: 1 | -1, upper: boolean) {
  const sign: 1 | -1 = upper ? 1 : -1;
  const parts: THREE.BufferGeometry[] = [
    liftingSheet(wingSections(side, wingSpan), {
      u0: 0.075,
      u1: 0.755,
      upper,
      offset: -0.002,
      spanSteps: 4,
      chordSteps: 22,
    }),
  ];

  // Spanwise skin joints and the chordwise panel breaks visible on the OML.
  for (const u of [0.235, 0.405, 0.575]) {
    const pts = wingSpan.map((xAbs) => wingSurfacePoint(side, xAbs, u, sign, -0.0005));
    parts.push(tubeCurve(pts, 0.0065, 72, 4));
    for (const xAbs of wingSpan) {
      for (let d = -0.16; d <= 0.16; d += 0.08) {
        const p = wingSurfacePoint(side, THREE.MathUtils.clamp(xAbs + d, 1.9, 16.1), u, sign, 0.003);
        parts.push(rivet(p.x, p.y, p.z));
      }
    }
  }
  for (const xAbs of [3.6, 7.0, 10.4, 13.6]) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 18; i++) pts.push(wingSurfacePoint(side, xAbs, 0.08 + (0.67 * i) / 18, sign, -0.0005));
    parts.push(tubeCurve(pts, 0.0055, 48, 4));
    for (let i = 1; i < 18; i += 2) {
      const p = wingSurfacePoint(side, xAbs, 0.08 + (0.67 * i) / 18, sign, 0.003);
      parts.push(rivet(p.x, p.y, p.z));
    }
  }
  return merge(parts);
}

function wingSpar(side: 1 | -1, chordFraction: number) {
  const webStations = wingSpan.map((xAbs) => {
    const p = wingPlanform(xAbs);
    return {
      x: side * xAbs * A320_ENVELOPE.wingSpanScale,
      cy: p.y + airfoilCamberAt(chordFraction, p.chord),
      cz: p.zLE + chordFraction * p.chord,
      halfY: Math.max(0.045, airfoilHalfAt(chordFraction, p.thick, p.chord) * 0.94),
      halfZ: 0.018,
    };
  });
  const caps: THREE.BufferGeometry[] = [];
  for (const sign of [1, -1] as const) {
    caps.push(
      loftRect(
        webStations.map((s) => ({
          ...s,
          cy: s.cy + sign * s.halfY,
          halfY: 0.024,
          halfZ: 0.058,
        })),
      ),
    );
    // Fastener beads along both edges of each spar cap.
    for (const edge of [0.034, -0.034]) {
      for (let xAbs = 2.1; xAbs < 16.1; xAbs += 0.42) {
        const p = wingPlanform(xAbs);
        const y = p.y + airfoilCamberAt(chordFraction, p.chord);
        const halfY = Math.max(0.045, airfoilHalfAt(chordFraction, p.thick, p.chord) * 0.94);
        caps.push(
          rivet(
            side * xAbs * A320_ENVELOPE.wingSpanScale,
            y + sign * (halfY + 0.023),
            p.zLE + chordFraction * p.chord + edge,
          ),
        );
      }
    }
  }
  return merge([loftRect(webStations), ...caps]);
}

function ribPlate(side: 1 | -1, xAbs: number) {
  const p = wingPlanform(xAbs);
  const u0 = 0.115;
  const u1 = 0.705;
  const top: Array<[number, number]> = [];
  const bottom: Array<[number, number]> = [];
  for (let i = 0; i <= 28; i++) {
    const u = u0 + ((u1 - u0) * i) / 28;
    top.push([u * p.chord, airfoilOffsetAt(u, p.thick, p.chord, 1, 0.97)]);
    bottom.unshift([u * p.chord, airfoilOffsetAt(u, p.thick, p.chord, -1, 0.97)]);
  }
  const shape = new THREE.Shape();
  shape.moveTo(top[0][0], top[0][1]);
  for (let i = 1; i < top.length; i++) shape.lineTo(top[i][0], top[i][1]);
  for (const [x, y] of bottom) shape.lineTo(x, y);
  shape.closePath();

  // Lightening holes follow the local depth of the rib so they stay inside
  // the airfoil envelope from root to tip.
  const centres = p.chord > 3.3 ? [0.255, 0.405, 0.555] : [0.30, 0.49];
  for (const u of centres) {
    const half = airfoilHalfAt(u, p.thick, p.chord);
    if (half < 0.075) continue;
    const hole = new THREE.Path();
    hole.absellipse(
      u * p.chord,
      airfoilCamberAt(u, p.chord),
      Math.min(0.31, p.chord * 0.062),
      Math.max(0.045, half * 0.43),
      0,
      TAU,
      false,
      0,
    );
    shape.holes.push(hole);
  }

  const depth = 0.034;
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    steps: 1,
    curveSegments: 8,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 1,
  });
  g.rotateY(-Math.PI / 2);
  g.translate(side * xAbs * A320_ENVELOPE.wingSpanScale + depth / 2, p.y, p.zLE);
  return g;
}

function wingRibs(side: 1 | -1, stations: number[]) {
  return merge(stations.map((xAbs) => ribPlate(side, xAbs)));
}

const stringerChord = [0.13, 0.215, 0.30, 0.385, 0.47, 0.555, 0.64, 0.72];

function wingStringers(side: 1 | -1, upper: boolean) {
  const sign: 1 | -1 = upper ? 1 : -1;
  const geoms: THREE.BufferGeometry[] = [];
  for (const u of stringerChord) {
    const blade = wingSpan.map((xAbs) => {
      const p = wingPlanform(xAbs);
      const point = wingSurfacePoint(side, xAbs, u, sign, 0.018);
      return {
        x: side * xAbs * A320_ENVELOPE.wingSpanScale,
        cy: point.y,
        cz: point.z,
        halfY: 0.025,
        halfZ: 0.0065,
      };
    });
    const cap = blade.map((s) => ({
      ...s,
      cy: s.cy - sign * 0.032,
      halfY: 0.0065,
      halfZ: 0.038,
    }));
    geoms.push(loftRect(blade), loftRect(cap));
  }
  return merge(geoms);
}

function wingBand(side: 1 | -1, u0: number, u1: number, thickScale: number) {
  return liftingSurface(wingSections(side, wingSpan), {
    u0,
    u1,
    thickScale,
    spanSteps: 4,
  });
}

/* --------------------------- fuselage structure --------------------------- */

const frameZ = [-12.8, -9.4, -3.2, 1.8, 7.6, 11.6];

function fuselageFrame(z: number) {
  const { r, cy } = fuselageAt(z);
  const parts: THREE.BufferGeometry[] = [];
  for (const [radius, tube] of [
    [r - 0.045, 0.014],
    [r - 0.072, 0.021],
    [r - 0.099, 0.013],
  ] as Array<[number, number]>) {
    const ring = new THREE.TorusGeometry(Math.max(0.2, radius), tube, 7, 112);
    ring.translate(0, cy, z);
    parts.push(ring);
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    const rr = r - 0.072;
    const clip = new THREE.BoxGeometry(0.055, 0.094, 0.052);
    clip.rotateZ(a - Math.PI / 2);
    clip.translate(rr * Math.cos(a), cy + rr * Math.sin(a), z);
    parts.push(clip);
  }
  return merge(parts);
}

const stringerAngles: Record<string, number[]> = {
  crown: [0.25, 0.335, 0.42, 0.5, 0.58, 0.665, 0.75].map((a) => a * Math.PI),
  l: [0.79, 0.86, 0.93, 1.0, 1.07, 1.14, 1.21].map((a) => a * Math.PI),
  r: [0.21, 0.14, 0.07, 0, -0.07, -0.14, -0.21].map((a) => a * Math.PI),
  belly: [1.25, 1.335, 1.42, 1.5, 1.58, 1.665, 1.75].map((a) => a * Math.PI),
};

const stringerZ = [-15.2, -12, -8, -4, 0, 4, 8, 11.5, 13.4];

/** A narrow curved strip following the fuselage shell, used for stringers. */
function fuselageRibbon(
  angleA: number,
  angleB: number,
  radialA: number,
  radialB: number,
) {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < stringerZ.length; i++) {
    const z = stringerZ[i];
    const { r, cy } = fuselageAt(z);
    for (const [angle, radial] of [
      [angleA, radialA],
      [angleB, radialB],
    ] as Array<[number, number]>) {
      const rr = Math.max(0.14, r - radial);
      pos.push(rr * Math.cos(angle), cy + rr * Math.sin(angle), z);
      uvs.push(0, i / (stringerZ.length - 1));
    }
  }
  for (let i = 0; i < stringerZ.length - 1; i++) {
    const a = i * 2;
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function fuselageStringerGroup(key: string) {
  const halfAngle = 0.009;
  return merge(
    stringerAngles[key].flatMap((a) => [
      fuselageRibbon(a - halfAngle, a + halfAngle, 0.018, 0.018),
      fuselageRibbon(a + halfAngle, a + halfAngle, 0.018, 0.062),
    ]),
  );
}

function floorBeams(zs: number[]) {
  return merge(
    zs.flatMap((z) => [
      box(3.32, 0.046, 0.15, 0, -0.665, z),
      box(3.32, 0.046, 0.15, 0, -0.785, z),
      box(3.32, 0.095, 0.034, 0, -0.725, z),
      box(0.06, 0.155, 0.11, -1.2, -0.725, z),
      box(0.06, 0.155, 0.11, 1.2, -0.725, z),
    ]),
  );
}

function skinPanelSet(z0: number, z1: number) {
  const ranges: Array<[number, number]> = [
    [0.05, 1.5],
    [1.6, 3.07],
    [3.17, 4.64],
    [4.74, 6.22],
  ];
  return merge(ranges.map(([a0, a1]) => fuselagePatch(z0, z1, 1, a0, a1, -0.008, 11, 7)));
}

/* ---------------------------- pylon structure ----------------------------- */

function pylonMember(side: 1 | -1) {
  const g = loftElliptic(
    [
      { z: -3.5, cy: -1.62, rx: 0.07, ry: 0.22 },
      { z: -2.2, cy: -1.4, rx: 0.08, ry: 0.34 },
      { z: -0.8, cy: -1.12, rx: 0.08, ry: 0.4 },
      { z: 0.6, cy: -0.86, rx: 0.1, ry: 0.32 },
      { z: 1.2, cy: -0.76, rx: 0.12, ry: 0.2 },
    ],
    16,
  );
  g.translate(side * A320_ENVELOPE.engineLateralOffset, 0, 0);
  return g;
}

function pylonFrames(side: 1 | -1) {
  return merge(
    [-3.0, -1.6, -0.2, 1.0].map((z) =>
      box(0.5, 0.08, 0.12, side * A320_ENVELOPE.engineLateralOffset, -1.12 - (z + 3) * 0.09, z),
    ),
  );
}

function pylonFittings(side: 1 | -1) {
  return merge([
    box(0.58, 0.2, 0.5, side * A320_ENVELOPE.engineLateralOffset, -1.72, -3.18),
    box(0.62, 0.18, 0.42, side * A320_ENVELOPE.engineLateralOffset, -0.74, 1.1),
    box(0.44, 0.16, 0.36, side * A320_ENVELOPE.engineLateralOffset, -1.08, 0.4),
  ]);
}

function pylonBrackets(side: 1 | -1) {
  return merge([
    box(0.16, 0.12, 0.26, side * A320_ENVELOPE.engineLateralOffset - 0.18, -1.2, -2.2),
    box(0.16, 0.12, 0.26, side * A320_ENVELOPE.engineLateralOffset + 0.18, -1.2, -2.2),
    box(0.14, 0.1, 0.22, side * A320_ENVELOPE.engineLateralOffset, -1.02, 0.2),
    box(0.14, 0.1, 0.22, side * A320_ENVELOPE.engineLateralOffset, -1.38, -3.0),
  ]);
}

function pylonInterfaces(side: 1 | -1) {
  return merge([
    cylinder(0.13, 0.13, 0.42, side * A320_ENVELOPE.engineLateralOffset, -1.78, -3.16, "y", 16),
    cylinder(0.16, 0.16, 0.46, side * A320_ENVELOPE.engineLateralOffset, -0.76, 1.08, "y", 16),
    cylinder(0.1, 0.1, 0.5, side * A320_ENVELOPE.engineLateralOffset, -1.1, 0.35, "x", 14),
  ]);
}

/* ------------------------------- registry -------------------------------- */

const wingBuilders = (side: 1 | -1, suffix: "l" | "r"): Record<string, () => THREE.BufferGeometry> => ({
  [`wing_upper_skin_${suffix}`]: () => wingSkin(side, true),
  [`wing_lower_skin_${suffix}`]: () => wingSkin(side, false),
  [`wing_front_spar_${suffix}`]: () => wingSpar(side, 0.14),
  [`wing_rear_spar_${suffix}`]: () => wingSpar(side, 0.66),
  [`wing_intermediate_spar_${suffix}`]: () => wingSpar(side, 0.4),
  [`wing_ribs_inner_${suffix}`]: () => wingRibs(side, [2.5, 3.7, 4.9]),
  [`wing_ribs_mid_${suffix}`]: () => wingRibs(side, [6.4, 7.8, 9.2]),
  [`wing_ribs_outer_${suffix}`]: () => wingRibs(side, [10.8, 12.4, 14.0]),
  [`wing_stringers_upper_${suffix}`]: () => wingStringers(side, true),
  [`wing_stringers_lower_${suffix}`]: () => wingStringers(side, false),
  [`wing_leading_edge_structure_${suffix}`]: () => wingBand(side, 0.005, 0.095, 0.9),
  [`wing_trailing_edge_structure_${suffix}`]: () => wingBand(side, 0.66, 0.81, 0.88),
  [`wing_control_structure_${suffix}`]: () => wingBand(side, 0.825, 0.99, 0.28),
});

const pylonBuilders = (side: 1 | -1, suffix: "l" | "r"): Record<string, () => THREE.BufferGeometry> => ({
  [`pylon_primary_${suffix}`]: () => pylonMember(side),
  [`pylon_fittings_${suffix}`]: () => pylonFittings(side),
  [`pylon_frames_${suffix}`]: () => pylonFrames(side),
  [`pylon_brackets_${suffix}`]: () => pylonBrackets(side),
  [`pylon_interfaces_${suffix}`]: () => pylonInterfaces(side),
});

export const structuralBuilders: Record<string, () => THREE.BufferGeometry> = {
  ...wingBuilders(-1, "l"),
  ...wingBuilders(1, "r"),

  [`frame_sta_fwd1`]: () => fuselageFrame(frameZ[0]),
  [`frame_sta_fwd2`]: () => fuselageFrame(frameZ[1]),
  [`frame_sta_ctr1`]: () => fuselageFrame(frameZ[2]),
  [`frame_sta_ctr2`]: () => fuselageFrame(frameZ[3]),
  [`frame_sta_aft1`]: () => fuselageFrame(frameZ[4]),
  [`frame_sta_aft2`]: () => fuselageFrame(frameZ[5]),

  fuselage_stringers_crown: () => fuselageStringerGroup("crown"),
  fuselage_stringers_l: () => fuselageStringerGroup("l"),
  fuselage_stringers_r: () => fuselageStringerGroup("r"),
  fuselage_stringers_belly: () => fuselageStringerGroup("belly"),

  floor_beams_fwd: () => floorBeams([-12.0, -10.3]),
  floor_beams_center: () => floorBeams([-2.0, 0.4, 2.4]),
  floor_beams_aft: () => floorBeams([8.0, 10.0]),

  pressure_bulkhead_fwd: () => {
    const { r, cy } = fuselageAt(-15.9);
    return disc(r * 0.97, 0.07, 0, cy, -15.9);
  },
  pressure_bulkhead_aft: () => {
    const { r, cy } = fuselageAt(12.6);
    return disc(r * 0.96, 0.07, 0, cy, 12.6);
  },

  brackets_wing_box: () =>
    merge([
      box(0.4, 0.22, 0.5, -1.55, -1.05, 0.6),
      box(0.4, 0.22, 0.5, 1.55, -1.05, 0.6),
      box(0.3, 0.18, 0.4, -1.55, -0.75, 1.2),
      box(0.3, 0.18, 0.4, 1.55, -0.75, 1.2),
    ]),
  brackets_gear_bay: () =>
    merge([
      box(0.22, 0.5, 0.3, -1.45, -1.55, A320_ENVELOPE.mainGearZ),
      box(0.22, 0.5, 0.3, 1.45, -1.55, A320_ENVELOPE.mainGearZ),
      box(0.18, 0.35, 0.22, -1.45, -1.2, A320_ENVELOPE.mainGearZ + 0.75),
      box(0.18, 0.35, 0.22, 1.45, -1.2, A320_ENVELOPE.mainGearZ + 0.75),
    ]),
  fittings_wing_root_l: () =>
    merge([
      box(0.24, 0.3, 0.7, -1.92, -1.18, 0.55),
      cylinder(0.12, 0.12, 0.36, -2.05, -1.28, 0.9, "x", 14),
    ]),
  fittings_wing_root_r: () =>
    merge([
      box(0.24, 0.3, 0.7, 1.92, -1.18, 0.55),
      cylinder(0.12, 0.12, 0.36, 2.05, -1.28, 0.9, "x", 14),
    ]),

  fuselage_skin_panels_fwd: () => skinPanelSet(-13.1, -5.1),
  fuselage_skin_panels_center: () => skinPanelSet(-4.9, 5.4),
  fuselage_skin_panels_aft: () => skinPanelSet(5.6, 13.9),

  ...pylonBuilders(-1, "l"),
  ...pylonBuilders(1, "r"),
};

// sideSign is retained for asset/debug tooling that maps ids to sides.
export const structureSide = sideSign;
