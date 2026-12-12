import * as THREE from "three";
import {
  airfoilOffsetAt,
  annulusLoft,
  loftElliptic,
  box,
  cylinder,
  disc,
  fuselagePatch,
  fuselageSection,
  liftingSurface,
  merge,
  sphere,
  translate,
  tubeBetween,
  tubeCurve,
  wingPlanform,
  wingSections,
  type SurfSection,
} from "./geometry";
import { A320_ENVELOPE } from "../data/a320Reference";

/** Aircraft-space builders. Each returns one merged geometry for a single component. */
export const builders: Record<string, () => THREE.BufferGeometry> = {};

const add = (key: string, fn: () => THREE.BufferGeometry) => {
  builders[key] = fn;
};

/* ---------------------------- fuselage ---------------------------- */

add("nose_section", () => fuselageSection(-18.8, -16.0));
add("cockpit_section", () => fuselageSection(-16.0, -13.2));
add("forward_fuselage", () => fuselageSection(-13.2, -5.0));
add("center_fuselage", () => fuselageSection(-5.0, 5.5));
add("aft_fuselage", () => fuselageSection(5.5, 14.0));
add("tail_cone", () => fuselageSection(14.0, A320_ENVELOPE.tailTipZ));

/** Six separated flight-deck glazing panes, defined in fuselage angle space. */
const WINDSHIELD_PANES: Array<{ z0: number; z1: number; a0: number; a1: number }> = [
  { z0: -16.68, z1: -16.16, a0: 1.04, a1: 1.38 },
  { z0: -16.72, z1: -16.10, a0: 0.63, a1: 0.98 },
  { z0: -16.02, z1: -15.36, a0: 0.58, a1: 1.12 },
];

add("windshield", () => {
  const parts: THREE.BufferGeometry[] = [];
  for (const pane of WINDSHIELD_PANES) {
    for (const side of [1, -1] as const) {
      parts.push(fuselagePatch(pane.z0, pane.z1, side, pane.a0, pane.a1, 0.022, 2, 2));
    }
  }
  return merge(parts);
});

const PAX_DOOR_WIDTH = 0.95;
const CARGO_DOOR_WIDTH = 1.35;

add("cabin_windows", () => {
  const geoms: THREE.BufferGeometry[] = [];
  const exitMin = A320_ENVELOPE.overwingExitFwdZ - 0.52;
  const exitMax = A320_ENVELOPE.overwingExitAftZ + 0.52;
  for (let z = -12.25; z <= 9.95; z += 0.78) {
    if (z > exitMin && z < exitMax) continue; // overwing exit pair
    for (const side of [1, -1] as const) {
      geoms.push(fuselagePatch(z, z + 0.3, side, 0.14, 0.29, 0.018, 1, 1));
    }
  }
  return merge(geoms);
});

const paxDoor = (side: 1 | -1, centreZ: number) =>
  fuselagePatch(
    centreZ - PAX_DOOR_WIDTH / 2,
    centreZ + PAX_DOOR_WIDTH / 2,
    side,
    -0.22,
    0.92,
    0.016,
    3,
    4,
  );

add("pax_door_fwd_l", () => paxDoor(-1, A320_ENVELOPE.paxDoorFwdZ));
add("pax_door_fwd_r", () => paxDoor(1, A320_ENVELOPE.paxDoorFwdZ));
add("pax_door_aft_l", () => paxDoor(-1, A320_ENVELOPE.paxDoorAftZ));
add("pax_door_aft_r", () => paxDoor(1, A320_ENVELOPE.paxDoorAftZ));

const cargoDoor = (centreZ: number) => {
  const z0 = centreZ - CARGO_DOOR_WIDTH / 2;
  const z1 = centreZ + CARGO_DOOR_WIDTH / 2;
  // A320 forward and aft lower-deck cargo doors are on the right-hand side.
  return fuselagePatch(z0, z1, 1, -0.78, -0.32, 0.014, 3, 2);
};
add("cargo_door_fwd", () => cargoDoor(A320_ENVELOPE.cargoDoorFwdZ));
add("cargo_door_aft", () => cargoDoor(A320_ENVELOPE.cargoDoorAftZ));

add("emergency_exits", () =>
  merge(
    [A320_ENVELOPE.overwingExitFwdZ, A320_ENVELOPE.overwingExitAftZ].flatMap((centreZ) =>
      ([1, -1] as const).map((side) =>
        fuselagePatch(centreZ - 0.32, centreZ + 0.32, side, -0.12, 0.58, 0.017, 2, 2),
      ),
    ),
  ),
);

add("skin_panel_joints", () => {
  const geoms: THREE.BufferGeometry[] = [];
  for (const z of [-13.05, -8.2, -2.6, 3.1, 8.0, 12.2]) {
    geoms.push(fuselagePatch(z, z + 0.022, 1, 0, Math.PI * 2, 0.011, 1, 96));
  }
  for (const a of [0.62, 2.52, 3.76, 5.66]) {
    geoms.push(fuselagePatch(-12.7, 12.0, 1, a, a + 0.012, 0.011, 26, 1));
  }
  const doorOutline = (side: 1 | -1, z0: number, z1: number, a0: number, a1: number) => {
    geoms.push(fuselagePatch(z0, z0 + 0.032, side, a0, a1, 0.013, 1, 7));
    geoms.push(fuselagePatch(z1 - 0.032, z1, side, a0, a1, 0.013, 1, 7));
    geoms.push(fuselagePatch(z0, z1, side, a0, a0 + 0.02, 0.013, 7, 1));
    geoms.push(fuselagePatch(z0, z1, side, a1 - 0.02, a1, 0.013, 7, 1));
  };
  for (const side of [1, -1] as const) {
    for (const centreZ of [A320_ENVELOPE.paxDoorFwdZ, A320_ENVELOPE.paxDoorAftZ]) {
      doorOutline(
        side,
        centreZ - PAX_DOOR_WIDTH / 2,
        centreZ + PAX_DOOR_WIDTH / 2,
        -0.22,
        0.92,
      );
    }
    for (const centreZ of [A320_ENVELOPE.overwingExitFwdZ, A320_ENVELOPE.overwingExitAftZ]) {
      doorOutline(side, centreZ - 0.32, centreZ + 0.32, -0.12, 0.58);
    }
  }
  // Body-colour windshield surrounds separate the dark glazing into clear panes.
  for (const pane of WINDSHIELD_PANES) {
    for (const side of [1, -1] as const) {
      geoms.push(fuselagePatch(pane.z0, pane.z0 + 0.026, side, pane.a0, pane.a1, 0.03, 1, 4));
      geoms.push(fuselagePatch(pane.z1 - 0.026, pane.z1, side, pane.a0, pane.a1, 0.03, 1, 4));
      geoms.push(fuselagePatch(pane.z0, pane.z1, side, pane.a0, pane.a0 + 0.018, 0.03, 4, 1));
      geoms.push(fuselagePatch(pane.z0, pane.z1, side, pane.a1 - 0.018, pane.a1, 0.03, 4, 1));
    }
  }
  return merge(geoms);
});

/* ------------------------------ wings ----------------------------- */

const wingXs = [1.6, 4.5, 8.0, 11.5, 14.5, 16.4];

/** Surface point for OML seam and fastener detail. */
const wingDetailPoint = (side: 1 | -1, xAbs: number, u: number, sign: 1 | -1) => {
  const p = wingPlanform(xAbs);
  return new THREE.Vector3(
    side * xAbs * A320_ENVELOPE.wingSpanScale,
    p.y + airfoilOffsetAt(u, p.thick, p.chord, sign, 1.006),
    p.zLE + u * p.chord,
  );
};

/** Raised panel seams and rivet rows on the visible wing skin. */
const wingSurfaceDetail = (side: 1 | -1) => {
  const parts: THREE.BufferGeometry[] = [];
  const rivet = (p: THREE.Vector3) =>
    new THREE.SphereGeometry(0.009, 4, 3).translate(p.x, p.y, p.z);
  for (const sign of [1, -1] as const) {
    for (const u of [0.235, 0.405, 0.575]) {
      const pts: THREE.Vector3[] = [];
      for (let xAbs = 1.75; xAbs <= 16.0; xAbs += 0.32) {
        pts.push(wingDetailPoint(side, xAbs, u, sign));
      }
      parts.push(tubeCurve(pts, 0.0048, 78, 4));
      for (let xAbs = 2.1; xAbs <= 15.9; xAbs += 0.68) {
        parts.push(rivet(wingDetailPoint(side, xAbs, u, sign)));
      }
    }
    for (const xAbs of [3.6, 7.0, 10.4, 13.6]) {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 14; i++) {
        pts.push(wingDetailPoint(side, xAbs, 0.08 + (0.62 * i) / 14, sign));
      }
      parts.push(tubeCurve(pts, 0.0042, 44, 4));
      for (let i = 2; i < 14; i += 3) {
        parts.push(rivet(wingDetailPoint(side, xAbs, 0.08 + (0.62 * i) / 14, sign)));
      }
    }
  }
  return merge(parts);
};

const wing = (side: 1 | -1) =>
  merge([
    liftingSurface(wingSections(side, wingXs), { u0: 0, u1: 0.82, thickScale: 1, spanSteps: 4 }),
    wingSurfaceDetail(side),
  ]);

add("wing_l", () => wing(-1));
add("wing_r", () => wing(1));

add("wing_root_fairing_l", () =>
  sphere(1, -2.2, -1.38, -0.1, 2.4, 0.72, 4.3),
);
add("wing_root_fairing_r", () =>
  sphere(1, 2.2, -1.38, -0.1, 2.4, 0.72, 4.3),
);

add("wingtip_l", () =>
  liftingSurface(wingSections(-1, [16.25, 16.8, 17.3]), { u0: 0, u1: 0.84, thickScale: 1.06, spanSteps: 3 }),
);
add("wingtip_r", () =>
  liftingSurface(wingSections(1, [16.25, 16.8, 17.3]), { u0: 0, u1: 0.84, thickScale: 1.06, spanSteps: 3 }),
);

const wingletSections = (side: 1 | -1): SurfSection[] => [
  { x: side * 17.865, y: 0.12, zLE: 4.04, chord: 1.55, thick: 0.09 },
  { x: side * 17.865, y: 0.82, zLE: 4.12, chord: 1.4, thick: 0.09 },
  { x: side * 17.86, y: 1.58, zLE: 4.3, chord: 1.12, thick: 0.085 },
  { x: side * 17.85, y: 2.43, zLE: 4.62, chord: 0.78, thick: 0.08 },
];

/** Align the outer winglet surface with the reference half-span envelope. */
const fitWingletToSpan = (geometry: THREE.BufferGeometry, side: 1 | -1) => {
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  if (!box) return geometry;
  const outerExtent = side === 1 ? box.max.x : -box.min.x;
  geometry.translate(side * (A320_ENVELOPE.wingHalfSpan - outerExtent), 0, 0);
  return geometry;
};

add("winglet_l", () =>
  fitWingletToSpan(
    liftingSurface(wingletSections(-1), { thicknessAxis: "x", u0: 0, u1: 0.92 }),
    -1,
  ),
);
add("winglet_r", () =>
  fitWingletToSpan(
    liftingSurface(wingletSections(1), { thicknessAxis: "x", u0: 0, u1: 0.92 }),
    1,
  ),
);

add("slat_l", () =>
  liftingSurface(wingSections(-1, [2.4, 5.0, 8.0, 11.5, 14.5, 16.0]), {
    u0: 0,
    u1: 0.12,
    thickScale: 0.95,
    spanSteps: 3,
  }),
);
add("slat_r", () =>
  liftingSurface(wingSections(1, [2.4, 5.0, 8.0, 11.5, 14.5, 16.0]), {
    u0: 0,
    u1: 0.12,
    thickScale: 0.95,
    spanSteps: 3,
  }),
);

add("flap_l", () =>
  liftingSurface(wingSections(-1, [2.0, 4.8, 7.6, 10.6]), { u0: 0.82, u1: 1.0, thickScale: 0.5, spanSteps: 3 }),
);
add("flap_r", () =>
  liftingSurface(wingSections(1, [2.0, 4.8, 7.6, 10.6]), { u0: 0.82, u1: 1.0, thickScale: 0.5, spanSteps: 3 }),
);

add("aileron_l", () =>
  liftingSurface(wingSections(-1, [11.2, 13.4, 16.0]), { u0: 0.82, u1: 1.0, thickScale: 0.42, spanSteps: 3 }),
);
add("aileron_r", () =>
  liftingSurface(wingSections(1, [11.2, 13.4, 16.0]), { u0: 0.82, u1: 1.0, thickScale: 0.42, spanSteps: 3 }),
);

const spoilers = (side: 1 | -1) => {
  const ranges = [
    [3.9, 5.9],
    [6.3, 8.6],
    [9.0, 10.6],
  ];
  const geoms = ranges.map(([a, b]) => {
    const g = liftingSurface(wingSections(side, [a, b]), { u0: 0.58, u1: 0.74, thickScale: 0.12, spanSteps: 2 });
    g.translate(0, 0.075, 0);
    return g;
  });
  return merge(geoms);
};
add("spoiler_l", () => spoilers(-1));
add("spoiler_r", () => spoilers(1));

/* ---------------------------- empennage --------------------------- */

const finSections: SurfSection[] = [
  { x: 0, y: 1.05, zLE: 12.3, chord: 5.9, thick: 0.11 },
  { x: 0, y: 2.4, zLE: 13.35, chord: 4.9, thick: 0.11 },
  { x: 0, y: 4.0, zLE: 14.35, chord: 3.75, thick: 0.1 },
  { x: 0, y: 5.6, zLE: 15.35, chord: 2.8, thick: 0.1 },
  { x: 0, y: 7.0, zLE: 16.15, chord: 1.95, thick: 0.09 },
];

add("vertical_stabilizer", () =>
  liftingSurface(finSections, { thicknessAxis: "x", u0: 0, u1: 0.72, spanSteps: 3, camber: 0 }),
);
add("rudder", () =>
  liftingSurface(finSections, { thicknessAxis: "x", u0: 0.72, u1: 1.0, thickScale: 0.6, spanSteps: 3, camber: 0 }),
);

const hstabSections = (side: 1 | -1): SurfSection[] => [
  { x: side * 0.2, y: 0.95, zLE: 14.55, chord: 3.1, thick: 0.09 },
  { x: side * 2.0, y: 1.02, zLE: 15.05, chord: 2.65, thick: 0.09 },
  { x: side * 4.0, y: 1.12, zLE: 15.6, chord: 2.1, thick: 0.085 },
  { x: side * A320_ENVELOPE.horizontalTailHalfSpan, y: 1.24, zLE: 16.3, chord: 1.55, thick: 0.08 },
];

add("horizontal_stabilizer", () =>
  merge([
    liftingSurface(hstabSections(1), { u0: 0, u1: 0.75, spanSteps: 3 }),
    liftingSurface(hstabSections(-1), { u0: 0, u1: 0.75, spanSteps: 3 }),
  ]),
);

const elevators = (side: 1 | -1) =>
  liftingSurface(hstabSections(side), { u0: 0.75, u1: 1.0, thickScale: 0.5, spanSteps: 3 });

add("elevator_l", () => elevators(-1));
add("elevator_r", () => elevators(1));

/* --------------------------- landing gear ------------------------- */

const NOSE_GEAR_Z = A320_ENVELOPE.noseGearZ;
const MAIN_GEAR_Z = A320_ENVELOPE.mainGearZ;

add("nose_gear", () => {
  const geoms = [
    tubeBetween(new THREE.Vector3(0, -1.5, NOSE_GEAR_Z), new THREE.Vector3(0, -3.55, NOSE_GEAR_Z), 0.095),
    cylinder(0.07, 0.07, 0.5, 0, -3.60, NOSE_GEAR_Z, "x"),
    box(0.16, 0.2, 0.5, 0.0, -2.5, NOSE_GEAR_Z + 0.45),
    box(0.14, 0.55, 0.16, 0.0, -2.35, NOSE_GEAR_Z + 0.2),
  ];
  return merge(geoms);
});

add("nose_wheels", () =>
  merge([
    cylinder(0.56, 0.56, 0.28, 0.3, -3.60, NOSE_GEAR_Z, "x", 24),
    cylinder(0.56, 0.56, 0.28, -0.3, -3.60, NOSE_GEAR_Z, "x", 24),
    cylinder(0.2, 0.2, 0.46, 0.3, -3.60, NOSE_GEAR_Z, "x", 16),
    cylinder(0.2, 0.2, 0.46, -0.3, -3.60, NOSE_GEAR_Z, "x", 16),
  ]),
);

add("nose_gear_doors", () =>
  merge([
    box(0.04, 1.45, 0.62, 0.46, -2.4, NOSE_GEAR_Z + 0.55),
    box(0.04, 1.45, 0.62, -0.46, -2.4, NOSE_GEAR_Z + 0.55),
  ]),
);

const mainGear = (side: 1 | -1) =>
  merge([
    tubeBetween(
      new THREE.Vector3(side * 1.45, -1.7, MAIN_GEAR_Z + 0.25),
      new THREE.Vector3(side * A320_ENVELOPE.mainGearHalfTrack, -3.32, MAIN_GEAR_Z),
      0.12,
    ),
    tubeBetween(
      new THREE.Vector3(side * 1.2, -1.9, MAIN_GEAR_Z + 1.35),
      new THREE.Vector3(side * 3.2, -3.2, MAIN_GEAR_Z + 0.3),
      0.075,
    ),
    cylinder(
      0.09,
      0.09,
      1.25,
      side * A320_ENVELOPE.mainGearHalfTrack,
      -3.5,
      MAIN_GEAR_Z,
      "x",
      14,
    ),
    box(0.36, 0.3, 0.5, side * A320_ENVELOPE.mainGearHalfTrack, -3.35, MAIN_GEAR_Z),
  ]);

add("main_gear_l", () => mainGear(-1));
add("main_gear_r", () => mainGear(1));

const mainWheels = (side: 1 | -1) => {
  const track = A320_ENVELOPE.mainGearHalfTrack;
  const pair = A320_ENVELOPE.mainWheelPairOffset;
  return merge(
    [track - pair, track + pair].flatMap((x) => [
      cylinder(0.62, 0.62, 0.38, side * x, -3.54, MAIN_GEAR_Z, "x", 24),
      cylinder(0.26, 0.26, 0.44, side * x, -3.54, MAIN_GEAR_Z, "x", 16),
    ]),
  );
};

add("main_wheels_l", () => mainWheels(-1));
add("main_wheels_r", () => mainWheels(1));

const mainGearDoors = (side: 1 | -1) =>
  merge([
    box(0.05, 1.55, 1.3, side * 2.35, -2.35, MAIN_GEAR_Z + 0.2),
    box(0.9, 0.05, 1.4, side * 2.9, -2.02, MAIN_GEAR_Z + 0.2),
  ]);

add("main_gear_doors_l", () => mainGearDoors(-1));
add("main_gear_doors_r", () => mainGearDoors(1));

/* --------------------------- propulsion --------------------------- */

const nacelleStations = [
  { z: -5.55, r: 0.9 },
  { z: -5.15, r: 1.04 },
  { z: -4.4, r: 1.14 },
  { z: -3.5, r: 1.16 },
  { z: -2.7, r: 1.08 },
  { z: -2.15, r: 0.94 },
  { z: -1.95, r: 0.86 },
];

add("nacelle_l", () => annulusLoft(nacelleStations, 0.07, -A320_ENVELOPE.engineLateralOffset, -2.6, 64));
add("nacelle_r", () => annulusLoft(nacelleStations, 0.07, A320_ENVELOPE.engineLateralOffset, -2.6, 64));

const fan = (side: 1 | -1) => {
  const cx = side * A320_ENVELOPE.engineLateralOffset;
  const geoms: THREE.BufferGeometry[] = [
    disc(0.86, 0.045, cx, -2.6, -5.18),
    disc(0.24, 0.07, cx, -2.6, -5.2),
  ];
  const blades = 16;
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * Math.PI * 2;
    const blade = new THREE.BoxGeometry(0.14, 0.62, 0.05);
    blade.translate(0, 0.47, 0);
    blade.rotateZ(a);
    blade.translate(cx, -2.6, -5.14);
    geoms.push(blade);
  }
  const spinner = new THREE.ConeGeometry(0.2, 0.5, 16);
  spinner.rotateX(-Math.PI / 2);
  spinner.translate(cx, -2.6, -5.5);
  geoms.push(spinner);
  return merge(geoms);
};

add("fan_l", () => fan(-1));
add("fan_r", () => fan(1));

const core = (side: 1 | -1) =>
  merge([
    cylinder(0.6, 0.6, 2.1, side * A320_ENVELOPE.engineLateralOffset, -2.6, -3.55, "z", 24),
    cylinder(0.66, 0.66, 0.16, side * A320_ENVELOPE.engineLateralOffset, -2.6, -4.45, "z", 24),
    cylinder(0.64, 0.64, 0.14, side * A320_ENVELOPE.engineLateralOffset, -2.6, -2.6, "z", 24),
  ]);

add("core_l", () => core(-1));
add("core_r", () => core(1));

const exhaust = (side: 1 | -1) => {
  const cone = new THREE.CylinderGeometry(0.24, 0.55, 1.15, 28, 1, true);
  cone.rotateX(Math.PI / 2);
  cone.translate(side * A320_ENVELOPE.engineLateralOffset, -2.6, -2.05);
  const inner = disc(0.22, 0.05, side * A320_ENVELOPE.engineLateralOffset, -2.6, -1.5);
  return merge([cone, inner]);
};

add("exhaust_l", () => exhaust(-1));
add("exhaust_r", () => exhaust(1));

const pylon = (side: 1 | -1) => {
  // Lofted oval fairing from the fan case to the wing lower surface. The
  // stations are conceptual OML approximations, not a CAD pylon definition.
  const fairing = loftElliptic(
    [
      { z: -3.8, cy: -1.78, rx: 0.23, ry: 0.3 },
      { z: -3.1, cy: -1.58, rx: 0.25, ry: 0.4 },
      { z: -2.2, cy: -1.35, rx: 0.24, ry: 0.48 },
      { z: -1.2, cy: -1.12, rx: 0.22, ry: 0.52 },
      { z: -0.2, cy: -0.92, rx: 0.2, ry: 0.5 },
      { z: 0.8, cy: -0.78, rx: 0.24, ry: 0.42 },
      { z: 1.35, cy: -0.7, rx: 0.3, ry: 0.28 },
    ],
    32,
  );
  fairing.translate(side * A320_ENVELOPE.engineLateralOffset, 0, 0);
  return merge([
    fairing,
    loftElliptic(
      [
        { z: 0.5, cy: -0.72, rx: 0.42, ry: 0.16 },
        { z: 1.5, cy: -0.65, rx: 0.5, ry: 0.12 },
      ],
      24,
    ).translate(side * A320_ENVELOPE.engineLateralOffset, 0, 0),
  ]);
};

add("pylon_l", () => pylon(-1));
add("pylon_r", () => pylon(1));

/* ---------------------------- systems ----------------------------- */

add("antennas", () =>
  merge([
    box(0.08, 0.28, 0.5, 0, 2.08, -3.2),
    box(0.07, 0.22, 0.42, 0, 2.02, 4.4),
    box(0.06, 0.18, 0.36, 0, 1.86, 11.0),
    box(0.07, 0.2, 0.36, 0, -2.06, 8.2),
  ]),
);

add("nav_light_l", () =>
  merge([sphere(0.085, -17.72, 0.5, 4.86), box(0.12, 0.1, 0.22, -17.66, 0.48, 4.78)]),
);
add("nav_light_r", () =>
  merge([sphere(0.085, 17.72, 0.5, 4.86), box(0.12, 0.1, 0.22, 17.66, 0.48, 4.78)]),
);

add("tail_light", () => merge([sphere(0.09, 0, 1.62, 18.68), box(0.14, 0.12, 0.2, 0, 1.58, 18.58)]));

add("static_ports", () =>
  merge([
    sphere(0.07, 1.84, 0.26, -14.7, 0.5, 0.6, 0.6),
    sphere(0.07, -1.84, 0.26, -14.7, 0.5, 0.6, 0.6),
    sphere(0.06, 1.86, 0.1, -13.9, 0.5, 0.6, 0.6),
    sphere(0.06, -1.86, 0.1, -13.9, 0.5, 0.6, 0.6),
  ]),
);

add("pitot_probes", () =>
  merge([
    cylinder(0.035, 0.035, 0.5, 0.72, -1.52, -16.5, "z", 8),
    cylinder(0.035, 0.035, 0.5, -0.72, -1.52, -16.5, "z", 8),
    cylinder(0.06, 0.06, 0.16, 0.72, -1.52, -16.28, "z", 8),
    cylinder(0.06, 0.06, 0.16, -0.72, -1.52, -16.28, "z", 8),
  ]),
);

add("access_panels", () =>
  merge([
    fuselagePatch(-2.2, 1.4, 1, -1.95, -1.3, 0.012, 4, 2),
    fuselagePatch(-2.2, 1.4, -1, -1.95, -1.3, 0.012, 4, 2),
    fuselagePatch(8.2, 10.2, 1, -1.75, -1.25, 0.012, 3, 2),
    fuselagePatch(8.2, 10.2, -1, -1.75, -1.25, 0.012, 3, 2),
  ]),
);

add("external_sensors", () =>
  merge([
    sphere(0.18, 0.4, 1.96, -2.4, 1, 0.55, 1),
    box(0.22, 0.16, 0.3, 0.4, 1.88, -2.4),
  ]),
);

export type BuilderKey = keyof typeof builders;
