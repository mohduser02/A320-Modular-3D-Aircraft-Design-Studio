import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { TransformControls } from "three/examples/jsm/controls/TransformControls.js";
import { A320_ENVELOPE } from "../data/a320Reference";
import { PART_BY_ID, PART_DEFS } from "../data/catalog";
import type { CameraViewName, MaterialKey, PartState, Vec3, ViewState } from "../types";
import { airfoilOffsetAt, fuselagePatch, wingPlanform } from "./geometry";
import { getPartGeometry } from "./partGeometry";

const GROUND_Y = -4.2;

const BASE_MATERIALS: Record<MaterialKey, THREE.MeshStandardMaterial> = {
  fuselage: new THREE.MeshStandardMaterial({ color: 0xb8c2c9, roughness: 0.48, metalness: 0.28 }),
  door: new THREE.MeshStandardMaterial({ color: 0xaab5bd, roughness: 0.46, metalness: 0.3 }),
  wing: new THREE.MeshStandardMaterial({ color: 0x9eaab3, roughness: 0.4, metalness: 0.46 }),
  control: new THREE.MeshStandardMaterial({ color: 0x9aa8b3, roughness: 0.38, metalness: 0.38 }),
  fairing: new THREE.MeshStandardMaterial({ color: 0xb0bac0, roughness: 0.44, metalness: 0.3 }),
  nacelle: new THREE.MeshStandardMaterial({ color: 0xb9c2c7, roughness: 0.42, metalness: 0.32 }),
  metal: new THREE.MeshStandardMaterial({ color: 0x87929a, roughness: 0.32, metalness: 0.9 }),
  darkMetal: new THREE.MeshStandardMaterial({ color: 0x434b52, roughness: 0.4, metalness: 0.84 }),
  glass: new THREE.MeshStandardMaterial({
    color: 0x0c151d,
    roughness: 0.08,
    metalness: 0.35,
    transparent: true,
    opacity: 0.78,
  }),
  window: new THREE.MeshStandardMaterial({ color: 0x111c25, roughness: 0.15, metalness: 0.4 }),
  tire: new THREE.MeshStandardMaterial({ color: 0x1b1e21, roughness: 0.94, metalness: 0.02 }),
  lightRed: new THREE.MeshStandardMaterial({
    color: 0x3a0f0d,
    emissive: 0xff3b2f,
    emissiveIntensity: 1.1,
    roughness: 0.25,
  }),
  lightGreen: new THREE.MeshStandardMaterial({
    color: 0x0b2b18,
    emissive: 0x35d07a,
    emissiveIntensity: 1.1,
    roughness: 0.25,
  }),
  lightWhite: new THREE.MeshStandardMaterial({
    color: 0x2a2f36,
    emissive: 0xf3f7ff,
    emissiveIntensity: 0.9,
    roughness: 0.25,
  }),
  panel: new THREE.MeshStandardMaterial({ color: 0x6c777f, roughness: 0.5, metalness: 0.54 }),
  structure: new THREE.MeshStandardMaterial({ color: 0xa8b1b7, roughness: 0.31, metalness: 0.82 }),
  structureDark: new THREE.MeshStandardMaterial({ color: 0x858f96, roughness: 0.34, metalness: 0.84 }),
  accent: new THREE.MeshStandardMaterial({ color: 0x1d5f9e, roughness: 0.32, metalness: 0.45 }),
};

/** Subtle, tileable paint variation keeps large airframe surfaces from reading as flat plastic. */
function paintedSurfaceMap() {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return null;
  const image = context.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      const grain =
        Math.sin(u * 29 + Math.sin(v * 5) * 0.35) * 1.5 +
        Math.sin(v * 23 + Math.sin(u * 3) * 0.25) * 1.1 +
        Math.sin((u + v) * 71) * 0.65;
      const value = THREE.MathUtils.clamp(249 + grain, 0, 255);
      image.data[i] = value;
      image.data[i + 1] = value;
      image.data[i + 2] = value;
      image.data[i + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  texture.anisotropy = 8;
  return texture;
}

/** Fine procedural normal / roughness detail shared by the airframe materials. */
function microSurfaceMaps() {
  const size = 128;
  const normalCanvas = document.createElement("canvas");
  normalCanvas.width = size;
  normalCanvas.height = size;
  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = size;
  roughCanvas.height = size;
  const nctx = normalCanvas.getContext("2d");
  const rctx = roughCanvas.getContext("2d");
  if (!nctx || !rctx) return {};
  const nImage = nctx.createImageData(size, size);
  const rImage = rctx.createImageData(size, size);
  let seed = 7;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const wave = Math.sin(x * 0.55) * 1.3 + Math.sin(y * 0.41) * 1.1;
      const grain = (rand() - 0.5) * 4.2;
      nImage.data[i] = 128 + wave * 0.6 + grain;
      nImage.data[i + 1] = 128 + Math.cos(x * 0.37 + y * 0.22) * 1.2 + grain;
      nImage.data[i + 2] = 255;
      nImage.data[i + 3] = 255;
      const rough = 236 + Math.sin(x * 0.31) * 5 + Math.sin(y * 0.73) * 4 + (rand() - 0.5) * 5;
      rImage.data[i] = rough;
      rImage.data[i + 1] = rough;
      rImage.data[i + 2] = rough;
      rImage.data[i + 3] = 255;
    }
  }
  nctx.putImageData(nImage, 0, 0);
  rctx.putImageData(rImage, 0, 0);
  const normalMap = new THREE.CanvasTexture(normalCanvas);
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(7, 7);
  normalMap.anisotropy = 4;
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(5, 5);
  roughnessMap.anisotropy = 4;
  return { normalMap, roughnessMap };
}

/** Directional brushing marks for the exposed aluminium structure. */
function brushedSurfaceMaps() {
  const size = 256;
  const normalCanvas = document.createElement("canvas");
  normalCanvas.width = size;
  normalCanvas.height = size;
  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = size;
  roughCanvas.height = size;
  const nctx = normalCanvas.getContext("2d");
  const rctx = roughCanvas.getContext("2d");
  if (!nctx || !rctx) return {};
  const nImage = nctx.createImageData(size, size);
  const rImage = rctx.createImageData(size, size);
  let seed = 41;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let y = 0; y < size; y++) {
    const row = (rand() - 0.5) * 5 + Math.sin(y * 0.83) * 0.55;
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const grain = row + Math.sin(x * 0.045 + y * 0.11) * 0.24 + (rand() - 0.5) * 0.6;
      nImage.data[i] = 128 + grain * 0.3;
      nImage.data[i + 1] = 128 + grain;
      nImage.data[i + 2] = 255;
      nImage.data[i + 3] = 255;
      const rough = 216 + (rand() - 0.5) * 20;
      rImage.data[i] = rough;
      rImage.data[i + 1] = rough;
      rImage.data[i + 2] = rough;
      rImage.data[i + 3] = 255;
    }
  }
  nctx.putImageData(nImage, 0, 0);
  rctx.putImageData(rImage, 0, 0);
  const normalMap = new THREE.CanvasTexture(normalCanvas);
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(14, 5);
  normalMap.anisotropy = 8;
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(14, 5);
  roughnessMap.anisotropy = 8;
  return { normalMap, roughnessMap };
}

const MICRO_MAPS = microSurfaceMaps();
const BRUSHED_MAPS = brushedSurfaceMaps();
const PAINT_MAP = paintedSurfaceMap();
for (const key of ["fuselage", "door", "wing", "control", "fairing", "nacelle"] as MaterialKey[]) {
  BASE_MATERIALS[key].map = PAINT_MAP;
}
for (const key of [
  "fuselage",
  "door",
  "wing",
  "control",
  "fairing",
  "nacelle",
  "metal",
  "darkMetal",
  "panel",
  "structure",
  "structureDark",
] as MaterialKey[]) {
  BASE_MATERIALS[key].normalMap = MICRO_MAPS.normalMap ?? null;
  BASE_MATERIALS[key].normalScale = new THREE.Vector2(0.38, 0.38);
  BASE_MATERIALS[key].roughnessMap = MICRO_MAPS.roughnessMap ?? null;
}
for (const key of ["metal", "darkMetal", "panel", "structure", "structureDark"] as MaterialKey[]) {
  BASE_MATERIALS[key].normalMap = BRUSHED_MAPS.normalMap ?? MICRO_MAPS.normalMap ?? null;
  BASE_MATERIALS[key].normalScale = new THREE.Vector2(0.26, 0.26);
  BASE_MATERIALS[key].roughnessMap = BRUSHED_MAPS.roughnessMap ?? MICRO_MAPS.roughnessMap ?? null;
}

/**
 * Procedural high-dynamic-range studio environment. Values exceed 1.0 at the
 * softbox bands, so PMREM produces real HDR reflections without shipping an
 * external .hdr asset. Replace with an RGBELoader-backed file in production.
 */
function studioEnvironmentTexture() {
  const w = 512;
  const h = 256;
  const data = new Float32Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const v = y / (h - 1);
    for (let x = 0; x < w; x++) {
      const u = x / (w - 1);
      const horizon = Math.exp(-Math.pow((v - 0.53) / 0.16, 2));
      const sky = 0.06 + (1 - v) * 0.38;
      const ground = 0.035 + v * 0.05;
      let r = (v < 0.55 ? sky : ground) * 0.72;
      let g = (v < 0.55 ? sky : ground) * 0.86;
      let b = (v < 0.55 ? sky : ground) * 1.05;
      // broad key softbox
      const keyBand = Math.exp(-Math.pow((u - 0.24) / 0.1, 2)) * Math.exp(-Math.pow((v - 0.28) / 0.14, 2));
      // cool rim strip
      const rimBand = Math.exp(-Math.pow((u - 0.74) / 0.07, 2)) * Math.exp(-Math.pow((v - 0.38) / 0.18, 2));
      const strip = Math.exp(-Math.pow((u - 0.52) / 0.032, 2)) * Math.exp(-Math.pow((v - 0.32) / 0.32, 2));
      const topBand = Math.exp(-Math.pow((u - 0.48) / 0.32, 2)) * Math.exp(-Math.pow((v - 0.06) / 0.09, 2));
      const bounce = Math.exp(-Math.pow((u - 0.36) / 0.36, 2)) * Math.exp(-Math.pow((v - 0.82) / 0.13, 2));
      const energy = keyBand * 8.5 + rimBand * 3.2 + strip * 2.0 + topBand * 1.35 + bounce * 0.5 + horizon * 0.42;
      r += energy * 1.0;
      g += energy * 0.98;
      b += energy * 0.94;
      const i = (y * w + x) * 4;
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = 1;
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.FloatType);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.LinearSRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const SELECT_EMISSIVE = new THREE.Color(0x1f5f9e);
const HOVER_EMISSIVE = new THREE.Color(0x123448);
const EDGE_COLOR = 0x5fb0ff;

function fuelPatternTexture() {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.fillStyle = "rgba(224, 139, 77, 0.72)";
  context.fillRect(0, 0, size, size);
  context.strokeStyle = "rgba(68, 38, 24, 0.58)";
  context.lineWidth = 2;
  for (let offset = -size; offset < size * 2; offset += 12) {
    context.beginPath();
    context.moveTo(offset, 0);
    context.lineTo(offset + size, size);
    context.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 2);
  texture.anisotropy = 4;
  return texture;
}

function wingFuelPatch(side: 1 | -1, x0: number, x1: number, u0: number, u1: number) {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const xSteps = 16;
  const uSteps = 8;
  for (let i = 0; i <= xSteps; i++) {
    const xAbs = x0 + ((x1 - x0) * i) / xSteps;
    const section = wingPlanform(xAbs);
    for (let j = 0; j <= uSteps; j++) {
      const u = u0 + ((u1 - u0) * j) / uSteps;
      positions.push(
        side * xAbs * A320_ENVELOPE.wingSpanScale,
        section.y + airfoilOffsetAt(u, section.thick, section.chord, 1, 1.012) + 0.028,
        section.zLE + u * section.chord,
      );
      uvs.push(i / xSteps, j / uSteps);
    }
  }
  for (let i = 0; i < xSteps; i++) {
    for (let j = 0; j < uSteps; j++) {
      const a = i * (uSteps + 1) + j;
      const b = a + uSteps + 1;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function createFuelLayer() {
  const group = new THREE.Group();
  group.name = "Fuel tank overlay";
  const texture = fuelPatternTexture();
  const material = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    map: texture,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  for (const side of [-1, 1] as const) {
    for (const [x0, x1] of [
      [1.9, 4.2],
      [6.4, 10.4],
      [10.8, 14.8],
    ]) {
      group.add(new THREE.Mesh(wingFuelPatch(side, x0, x1, 0.13, 0.77), material));
    }
    group.add(
      new THREE.Mesh(
        fuselagePatch(-3.4, 3.4, side, -2.04, -1.1, 0.075, 16, 10),
        material,
      ),
    );
  }
  return group;
}

function createHazardLayer() {
  const group = new THREE.Group();
  group.name = "Hazardous points overlay";
  const oxygenMaterial = new THREE.MeshBasicMaterial({ color: 0x35d058 });
  const extinguisherMaterial = new THREE.MeshBasicMaterial({ color: 0xff3030 });
  const nitrogenMaterial = new THREE.MeshBasicMaterial({ color: 0x1bb84a, wireframe: true });
  const hydraulicMaterial = new THREE.MeshBasicMaterial({ color: 0x154dff });
  const servicePointMaterial = new THREE.MeshBasicMaterial({ color: 0x19a64a });

  const addCapsule = (
    x: number,
    y: number,
    z: number,
    material: THREE.Material,
    width = 0.13,
    height = 0.42,
  ) => {
    const marker = new THREE.Mesh(new THREE.CapsuleGeometry(width * 0.38, height * 0.62, 3, 6), material);
    marker.position.set(x, y, z);
    marker.scale.set(width / 0.13, height / 0.42, 0.75);
    marker.userData.hazardPoint = true;
    group.add(marker);
  };
  const addPoint = (x: number, y: number, z: number, material: THREE.Material, radius = 0.11) => {
    const marker = new THREE.Mesh(new THREE.SphereGeometry(radius, 10, 8), material);
    marker.position.set(x, y, z);
    marker.userData.hazardPoint = true;
    group.add(marker);
  };
  const addNitrogen = (x: number, y: number, z: number) => {
    const marker = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.24, 3), nitrogenMaterial);
    marker.position.set(x, y, z);
    marker.rotation.y = Math.PI / 2;
    marker.userData.hazardPoint = true;
    group.add(marker);
  };

  for (const side of [-1, 1] as const) {
    const x = side * 1.72;
    for (const z of [-14.2, -10.6, 5.2]) {
      addCapsule(x, 0.88, z, oxygenMaterial);
    }
    addCapsule(side * 1.78, 0.92, -15.7, extinguisherMaterial, 0.11, 0.34);
    addCapsule(side * 1.78, 0.92, -7.2, extinguisherMaterial, 0.11, 0.34);
    addNitrogen(side * 1.86, 0.78, -12.4);
    addNitrogen(side * 1.86, 0.78, 1.8);
    addCapsule(side * 2.1, -1.02, -0.5, hydraulicMaterial, 0.1, 0.34);
  }
  addCapsule(0.28, 1.62, -16.3, oxygenMaterial, 0.12, 0.34);
  addPoint(0.35, -1.9, 15.8, extinguisherMaterial, 0.13);
  addPoint(0.34, 1.7, 18.2, servicePointMaterial, 0.12);
  addPoint(5.25, -1.35, -4.5, servicePointMaterial, 0.12);
  addPoint(-5.25, -1.35, -4.5, servicePointMaterial, 0.12);
  addPoint(5.25, -1.35, -1.3, servicePointMaterial, 0.12);
  addPoint(-5.25, -1.35, -1.3, servicePointMaterial, 0.12);
  addPoint(5.25, -1.72, -3.2, extinguisherMaterial, 0.13);
  addPoint(-5.25, -1.72, -3.2, extinguisherMaterial, 0.13);
  return group;
}

function createExhaustLayer() {
  const group = new THREE.Group();
  group.name = "Illustrative exhaust flow overlay";
  const range = 46;
  const engineOffset = A320_ENVELOPE.engineLateralOffset;

  for (const side of [-1, 1] as const) {
    const x = side * engineOffset;
    const y = -2.6;
    const nozzleZ = -1.45;
    const plumes = [
      { length: 8, radius: 1.15, color: 0xff4b1f, opacity: 0.18 },
      { length: 22, radius: 2.45, color: 0xff9a32, opacity: 0.12 },
      { length: range, radius: 5.2, color: 0xffd675, opacity: 0.075 },
    ];

    for (const plume of plumes) {
      const geometry = new THREE.CylinderGeometry(plume.radius, 0.48, plume.length, 32, 1, true);
      geometry.rotateX(Math.PI / 2);
      geometry.translate(x, y, nozzleZ + plume.length / 2);
      const material = new THREE.MeshBasicMaterial({
        color: plume.color,
        transparent: true,
        opacity: plume.opacity,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.raycast = () => undefined;
      group.add(mesh);
    }

    const count = 72;
    const positions = new Float32Array(count * 3);
    const particles = Array.from({ length: count }, (_, index) => ({
      phase: index / count,
      speed: 0.12 + (index % 7) * 0.012,
      angle: index * 2.399963,
      spread: 0.3 + ((index * 17) % 100) / 100,
    }));
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.userData = { particles, x, y, nozzleZ, range };
    const flow = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({
        color: 0xffd38a,
        size: 0.12,
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
        sizeAttenuation: true,
      }),
    );
    flow.raycast = () => undefined;
    group.add(flow);
  }

  return group;
}

interface Runtime {
  id: string;
  group: THREE.Group;
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  baseEmissive: THREE.Color;
  baseOpacity: number;
  baseTransparent: boolean;
  isStructure: boolean;
  isCover: boolean;
  edges: THREE.LineSegments | null;
  pivot: THREE.Vector3;
  offset: THREE.Vector3;
  cpLocal: Array<{ id: string; label: string; position: THREE.Vector3; matesWith?: string }>;
  label: HTMLDivElement | null;
}

export interface SceneCallbacks {
  onSelect: (id: string | null, additive: boolean) => void;
  onHover: (id: string | null) => void;
  onTransform: (id: string, patch: Partial<Pick<PartState, "position" | "rotation" | "scale">>) => void;
  onTransformStart: () => void;
  onTransformEnd: () => void;
  onCameraLabel: (view: CameraViewName) => void;
  onSnap: (message: string) => void;
}

export class SceneManager {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private gizmo: TransformControls;
  private gizmoHelper: THREE.Object3D;
  private raycaster = new THREE.Raycaster();
  private ndc = new THREE.Vector2();
  private runtimes = new Map<string, Runtime>();
  private labelLayer: HTMLDivElement;
  private markerGroup = new THREE.Group();
  private fuelLayer = createFuelLayer();
  private hazardLayer = createHazardLayer();
  private exhaustLayer = createExhaustLayer();
  private sectionPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);
  private sectionActive = false;
  private clipKey = "";
  private grid: THREE.GridHelper;
  private ground: THREE.Mesh;
  private resizeObserver: ResizeObserver;
  private clock = new THREE.Clock();
  private raf = 0;
  private disposed = false;

  private partsState: Record<string, PartState> = {};
  private viewState: ViewState | null = null;
  private selected: string[] = [];
  private hovered: string | null = null;
  private pendingPick: { x: number; y: number } | null = null;
  private gizmoAxisActive = false;
  private explodeFactor = 0;
  private cameraAnim: {
    fromPos: THREE.Vector3;
    toPos: THREE.Vector3;
    fromTarget: THREE.Vector3;
    toTarget: THREE.Vector3;
    start: number;
    duration: number;
  } | null = null;

  constructor(container: HTMLElement, callbacks: SceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth || 800, container.clientHeight || 600, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.84;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.localClippingEnabled = true;
    this.renderer.domElement.setAttribute("aria-label", "Interactive 3D aircraft viewport");
    this.renderer.domElement.style.display = "block";
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    this.renderer.domElement.style.touchAction = "none";
    container.appendChild(this.renderer.domElement);

    this.labelLayer = document.createElement("div");
    this.labelLayer.className = "label-layer";
    this.labelLayer.setAttribute("aria-hidden", "true");
    container.appendChild(this.labelLayer);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0f15);
    this.scene.fog = new THREE.Fog(0x0a0f15, 95, 190);

    this.camera = new THREE.PerspectiveCamera(36, (container.clientWidth || 800) / (container.clientHeight || 600), 0.5, 400);
    {
      const iso = new THREE.Vector3(35, 17, -32);
      const base = new THREE.Vector3(0, 0.2, 0.5);
      iso.sub(base).multiplyScalar(this.aspectScale()).add(base);
      this.camera.position.copy(iso);
    }

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 5;
    this.controls.maxDistance = 140;
    this.controls.target.set(0, 0.2, 0.5);
    this.controls.maxPolarAngle = Math.PI * 0.96;
    this.controls.addEventListener("start", () => {
      this.cameraAnim = null;
      this.callbacks.onCameraLabel("Custom orbit");
    });

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const hdr = studioEnvironmentTexture();
    this.scene.environment = pmrem.fromEquirectangular(hdr).texture;
    this.scene.environmentIntensity = 0.52;
    hdr.dispose();
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xc6dcec, 0x0b1116, 0.2);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff2e2, 1.02);
    key.position.set(26, 42, -26);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -32;
    key.shadow.camera.right = 32;
    key.shadow.camera.top = 32;
    key.shadow.camera.bottom = -32;
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 110;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
    this.scene.add(key);

    const fill = new THREE.DirectionalLight(0xa6cdf2, 0.2);
    fill.position.set(-30, 16, 28);
    this.scene.add(fill);

    const rim = new THREE.DirectionalLight(0x86b8e8, 0.3);
    rim.position.set(-10, -12, -30);
    this.scene.add(rim);

    const top = new THREE.DirectionalLight(0xf5fbff, 0.15);
    top.position.set(4, 48, 12);
    this.scene.add(top);

    this.ground = new THREE.Mesh(
      new THREE.PlaneGeometry(260, 260),
      new THREE.MeshStandardMaterial({ color: 0x0b131a, roughness: 0.92, metalness: 0.06 }),
    );
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.position.y = GROUND_Y;
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);

    this.grid = new THREE.GridHelper(170, 85, 0x2c3f4f, 0x17232d);
    this.grid.position.y = GROUND_Y + 0.012;
    const gridMat = this.grid.material as THREE.Material;
    gridMat.transparent = true;
    gridMat.opacity = 0.5;
    this.scene.add(this.grid);

    this.scene.add(this.markerGroup);
    this.scene.add(this.fuelLayer);
    this.scene.add(this.hazardLayer);
    this.scene.add(this.exhaustLayer);

    this.gizmo = new TransformControls(this.camera, this.renderer.domElement);
    this.gizmo.setSize(0.62);
    this.gizmo.setSpace("world");
    this.gizmoHelper = (this.gizmo as unknown as { getHelper?: () => THREE.Object3D }).getHelper
      ? (this.gizmo as unknown as { getHelper: () => THREE.Object3D }).getHelper()
      : (this.gizmo as unknown as THREE.Object3D);
    this.gizmoHelper.visible = false;
    this.scene.add(this.gizmoHelper);

    this.gizmo.addEventListener("dragging-changed", (e) => {
      const dragging = Boolean((e as unknown as { value: boolean }).value);
      this.controls.enabled = !dragging;
      if (dragging) {
        this.callbacks.onTransformStart();
        this.gizmoAxisActive = true;
      } else {
        const id = this.selected[0];
        if (id && this.viewState?.gizmoMode === "translate" && this.viewState.snap && !this.viewState.exploded) {
          this.trySnap(id);
        }
        this.gizmoAxisActive = false;
        this.callbacks.onTransformEnd();
      }
    });

    this.gizmo.addEventListener("objectChange", () => {
      const id = this.selected[0];
      const rt = id ? this.runtimes.get(id) : null;
      if (!rt) return;
      const mode = this.viewState?.gizmoMode ?? "translate";
      const explode = this.explodeOffset(rt);
      if (mode === "translate") {
        this.callbacks.onTransform(id!, {
          position: [
            rt.group.position.x - explode.x,
            rt.group.position.y - explode.y,
            rt.group.position.z - explode.z,
          ],
        });
      } else if (mode === "rotate") {
        this.callbacks.onTransform(id!, {
          rotation: [rt.group.rotation.x, rt.group.rotation.y, rt.group.rotation.z],
        });
      } else {
        this.callbacks.onTransform(id!, {
          scale: [
            Math.max(0.05, rt.group.scale.x),
            Math.max(0.05, rt.group.scale.y),
            Math.max(0.05, rt.group.scale.z),
          ],
        });
      }
    });

    for (const def of PART_DEFS) this.buildPart(def.id);

    this.renderer.domElement.addEventListener("pointerdown", this.onPointerDown);
    this.renderer.domElement.addEventListener("pointerup", this.onPointerUp);
    this.renderer.domElement.addEventListener("pointermove", this.onPointerMove);
    this.renderer.domElement.addEventListener("pointerleave", this.onPointerLeave);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);

    this.animate();
  }

  private buildPart(id: string) {
    const def = PART_BY_ID.get(id);
    if (!def) return;
    const built = getPartGeometry(id);
    const material = BASE_MATERIALS[def.material].clone();
    material.side = THREE.DoubleSide;
    material.envMapIntensity = 0.62;
    const mesh = new THREE.Mesh(built.geometry, material);
    mesh.userData.partId = id;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const group = new THREE.Group();
    group.userData.partId = id;
    group.add(mesh);
    group.visible = false;
    this.scene.add(group);

    const dir = new THREE.Vector3(...def.explode.direction);
    if (dir.lengthSq() > 0) dir.normalize();
    const offset = dir.multiplyScalar(def.explode.distance);

    this.runtimes.set(id, {
      id,
      group,
      mesh,
      material,
      baseEmissive: material.emissive.clone(),
      baseOpacity: material.opacity,
      baseTransparent: material.transparent,
      isStructure: def.category.endsWith("_structure"),
      isCover: def.category.endsWith("_structure") && /(^|_)skin($|_)/.test(def.id),
      edges: null,
      pivot: built.pivot.clone(),
      offset,
      cpLocal: built.connectionPoints.map((cp) => ({
        id: cp.id,
        label: cp.label,
        position: cp.position.clone(),
        matesWith: cp.matesWith,
      })),
      label: null,
    });
  }

  private explodeOffset(rt: Runtime) {
    return rt.offset.clone().multiplyScalar(this.explodeFactor);
  }

  private ensureEdges(rt: Runtime) {
    if (rt.edges) return rt.edges;
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(rt.mesh.geometry, 32),
      new THREE.LineBasicMaterial({ color: EDGE_COLOR, transparent: true, opacity: 0.95 }),
    );
    edges.raycast = () => undefined;
    rt.edges = edges;
    rt.mesh.add(edges);
    return edges;
  }

  sync(parts: Record<string, PartState>, view: ViewState, selected: string[]) {
    this.partsState = parts;
    this.viewState = view;
    this.selected = selected;
    const wantedExplode = view.exploded ? view.explodeIntensity : 0;

    this.sectionActive = view.section;
    this.updateSectionPlane(view);
    const clipKey = `${view.section}:${view.sectionAxis}`;
    const clipChanged = clipKey !== this.clipKey;
    this.clipKey = clipKey;

    for (const rt of this.runtimes.values()) {
      const state = parts[rt.id];
      if (!state) {
        rt.group.visible = false;
        continue;
      }
      const installed = state.isInstalled;
      const isolated = view.isolate && this.selected.length > 0;
      const isSelected = this.selected.includes(rt.id);
      const hiddenCover = view.structureView && rt.isCover && !isSelected;
      const visible =
        installed && state.isVisible && !hiddenCover && (!isolated || isSelected);
      rt.group.visible = visible;

      const off = this.explodeOffset(rt);
      rt.group.position.set(state.position[0] + off.x, state.position[1] + off.y, state.position[2] + off.z);
      rt.group.rotation.set(state.rotation[0], state.rotation[1], state.rotation[2]);
      rt.group.scale.set(state.scale[0], state.scale[1], state.scale[2]);

      const edge = isSelected ? this.ensureEdges(rt) : rt.edges;
      if (edge) edge.visible = isSelected;

      const isLit = rt.id.startsWith("nav_light") || rt.id === "tail_light";
      if (isLit) {
        rt.material.emissive.copy(rt.baseEmissive);
      } else if (isSelected) {
        rt.material.emissive.copy(SELECT_EMISSIVE);
        rt.material.emissiveIntensity = 0.9;
      } else if (this.hovered === rt.id) {
        rt.material.emissive.copy(HOVER_EMISSIVE);
        rt.material.emissiveIntensity = 0.8;
      } else {
        rt.material.emissive.copy(rt.baseEmissive);
        rt.material.emissiveIntensity = 1;
      }

      rt.material.wireframe = view.wireframe;
      const ghostedExterior = view.structureView && !rt.isStructure;
      if (ghostedExterior) {
        rt.material.transparent = true;
        rt.material.opacity = 0.055;
        rt.material.depthWrite = false;
        rt.material.side = THREE.FrontSide;
      } else if (view.transparent) {
        rt.material.transparent = true;
        rt.material.opacity = rt.isStructure ? 0.82 : 0.2;
        rt.material.depthWrite = rt.isStructure;
      } else {
        rt.material.transparent = rt.baseTransparent;
        rt.material.opacity = rt.baseOpacity;
        rt.material.depthWrite = true;
        rt.material.side = THREE.DoubleSide;
      }

      rt.mesh.castShadow = rt.group.visible && !ghostedExterior;
      rt.mesh.receiveShadow = !ghostedExterior;

      if (clipChanged) {
        rt.material.clippingPlanes = view.section ? [this.sectionPlane] : [];
        rt.material.needsUpdate = true;
      }
    }

    this.ground.visible = view.showGrid;
    this.grid.visible = view.showGrid;
    this.fuelLayer.visible = view.fuelLayer;
    this.hazardLayer.visible = view.hazardLayer;
    this.exhaustLayer.visible = view.exhaustLayer;

    // gizmo target
    const single = this.selected.length === 1 ? this.runtimes.get(this.selected[0]) : null;
    if (single && single.group.visible) {
      this.gizmo.attach(single.group);
      this.gizmo.setMode(view.gizmoMode);
      this.gizmoHelper.visible = true;
    } else {
      this.gizmo.detach();
      this.gizmoHelper.visible = false;
    }

    this.rebuildMarkers();
    this.markerGroup.visible = true;
    this.explodeTarget = wantedExplode;
  }

  private explodeTarget = 0;

  private updateSectionPlane(view: ViewState) {
    const t = THREE.MathUtils.clamp(view.sectionOffset, 0, 1);
    if (view.sectionAxis === "z") {
      this.sectionPlane.normal.set(0, 0, -1);
      this.sectionPlane.constant = THREE.MathUtils.lerp(-20, 20, t);
    } else if (view.sectionAxis === "y") {
      this.sectionPlane.normal.set(0, -1, 0);
      this.sectionPlane.constant = THREE.MathUtils.lerp(-6, 8, t);
    } else {
      this.sectionPlane.normal.set(-1, 0, 0);
      this.sectionPlane.constant = THREE.MathUtils.lerp(-20, 20, t);
    }
  }

  private rebuildMarkers() {
    while (this.markerGroup.children.length) {
      const c = this.markerGroup.children.pop();
      if (c) this.markerGroup.remove(c);
    }
    if (!this.selected.length) return;
    const mat = new THREE.MeshBasicMaterial({ color: 0x6fb7ff, transparent: true, opacity: 0.9, depthTest: false });
    const geo = new THREE.SphereGeometry(0.085, 10, 8);
    for (const id of this.selected) {
      const rt = this.runtimes.get(id);
      if (!rt || !rt.group.visible) continue;
      rt.group.updateMatrixWorld(true);
      for (const cp of rt.cpLocal) {
        const p = rt.group.localToWorld(cp.position.clone());
        const m = new THREE.Mesh(geo, mat);
        m.position.copy(p);
        m.renderOrder = 999;
        m.raycast = () => undefined;
        this.markerGroup.add(m);
      }
    }
  }

  private trySnap(id: string) {
    const rt = this.runtimes.get(id);
    if (!rt || !rt.cpLocal.length) return;
    rt.group.updateMatrixWorld(true);
    let best: { delta: THREE.Vector3; distance: number; label: string; other: string } | null = null;
    for (const other of this.runtimes.values()) {
      if (other.id === id) continue;
      const state = this.partsState[other.id];
      if (!state?.isInstalled || !state.isVisible) continue;
      if (!other.cpLocal.length) continue;
      other.group.updateMatrixWorld(true);
      for (const cp of rt.cpLocal) {
        const wp = rt.group.localToWorld(cp.position.clone());
        for (const ocp of other.cpLocal) {
          const ow = other.group.localToWorld(ocp.position.clone());
          const distance = wp.distanceTo(ow);
          if (distance < 1.4 && (!best || distance < best.distance)) {
            best = {
              delta: ow.clone().sub(wp),
              distance,
              label: ocp.label,
              other: other.id,
            };
          }
        }
      }
    }
    if (!best) return;
    rt.group.position.add(best.delta);
    const explode = this.explodeOffset(rt);
    this.callbacks.onTransform(id, {
      position: [rt.group.position.x - explode.x, rt.group.position.y - explode.y, rt.group.position.z - explode.z],
    });
    this.callbacks.onSnap(`Snapped to ${best.label} on ${PART_BY_ID.get(best.other)?.name ?? best.other}`);
  }

  private onPointerDown = (e: PointerEvent) => {
    this.pendingPick = { x: e.clientX, y: e.clientY };
    this.gizmoAxisActive = Boolean((this.gizmo as unknown as { axis?: string | null }).axis);
  };

  private onPointerUp = (e: PointerEvent) => {
    const start = this.pendingPick;
    this.pendingPick = null;
    if (!start || this.gizmoAxisActive) return;
    const moved = Math.hypot(e.clientX - start.x, e.clientY - start.y);
    if (moved > 6) return;

    const hit = this.pick(e.clientX, e.clientY);
    const additive = e.shiftKey || e.metaKey || e.ctrlKey;
    this.callbacks.onSelect(hit, additive);
  };

  private onPointerMove = (e: PointerEvent) => {
    if (this.pendingPick && this.gizmoAxisActive) return;
    if (this.gizmoAxisActive) return;
    const hit = this.pick(e.clientX, e.clientY);
    if (hit !== this.hovered) {
      this.hovered = hit;
      this.callbacks.onHover(hit);
      this.renderer.domElement.style.cursor = hit ? "pointer" : "grab";
      if (this.viewState) this.sync(this.partsState, this.viewState, this.selected);
    }
  };

  private onPointerLeave = () => {
    if (this.hovered !== null) {
      this.hovered = null;
      this.callbacks.onHover(null);
      if (this.viewState) this.sync(this.partsState, this.viewState, this.selected);
    }
  };

  private pick(clientX: number, clientY: number): string | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const meshes: THREE.Object3D[] = [];
    for (const rt of this.runtimes.values()) if (rt.group.visible) meshes.push(rt.mesh);
    const hits = this.raycaster.intersectObjects(meshes, false);
    const first = hits[0];
    return first ? (first.object.userData.partId as string) ?? null : null;
  }

  /** Widen the camera distance on portrait/narrow viewports so the whole aircraft stays framed. */
  private aspectScale(aspect = this.camera.aspect) {
    const reference = 1.15;
    if (aspect >= reference) return 1;
    return Math.min(2.75, reference / Math.max(0.35, aspect));
  }

  /** Move the camera to frame the current selection at a useful inspection distance. */
  frameSelection(ids: string[]) {
    const box = new THREE.Box3();
    for (const id of ids) {
      const rt = this.runtimes.get(id);
      if (!rt || !rt.group.visible) continue;
      rt.group.updateMatrixWorld(true);
      box.expandByObject(rt.group);
    }
    if (box.isEmpty()) return;
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const radius = Math.max(size.length() * 0.5, 0.65);
    const direction = this.camera.position.clone().sub(this.controls.target);
    if (direction.lengthSq() < 1e-6) direction.set(35, 17, -32);
    direction.normalize();
    const distance = (radius / Math.sin((this.camera.fov * Math.PI) / 360)) * 1.3;
    const toPos = center.clone().add(direction.multiplyScalar(distance));
    this.cameraAnim = {
      fromPos: this.camera.position.clone(),
      toPos,
      fromTarget: this.controls.target.clone(),
      toTarget: center,
      start: performance.now(),
      duration: 560,
    };
  }

  applyCameraView(name: CameraViewName) {
    const target = new THREE.Vector3(0, 0.3, 0.5);
    const positions: Record<string, THREE.Vector3> = {
      Isometric: new THREE.Vector3(35, 17, -32),
      Front: new THREE.Vector3(0, 2.5, -52),
      Rear: new THREE.Vector3(0, 3.5, 54),
      Top: new THREE.Vector3(0.01, 58, 0.6),
      Bottom: new THREE.Vector3(0.01, -46, 0.6),
      Left: new THREE.Vector3(-56, 3.5, 0.5),
      Right: new THREE.Vector3(56, 3.5, 0.5),
      "Custom orbit": this.camera.position.clone(),
    };
    const toPos = (positions[name] ?? positions.Isometric).clone();
    if (name !== "Custom orbit") {
      toPos.sub(target).multiplyScalar(this.aspectScale()).add(target);
    }
    this.cameraAnim = {
      fromPos: this.camera.position.clone(),
      toPos,
      fromTarget: this.controls.target.clone(),
      toTarget: target,
      start: performance.now(),
      duration: 620,
    };
  }

  private resize() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    const oldAspect = this.camera.aspect;
    const nextAspect = w / h;
    const previousScale = this.aspectScale(oldAspect);
    this.camera.aspect = nextAspect;
    this.camera.updateProjectionMatrix();
    const nextScale = this.aspectScale(nextAspect);
    if (Math.abs(nextScale - previousScale) > 0.001) {
      this.cameraAnim = null;
      const offset = this.camera.position.clone().sub(this.controls.target).multiplyScalar(nextScale / previousScale);
      this.camera.position.copy(this.controls.target).add(offset);
    }
  }

  private updateLabels() {
    const show = this.viewState?.showLabels ?? false;
    const labelRects: Array<{ x0: number; y0: number; x1: number; y1: number }> = [];
    const width = this.container.clientWidth || 1;
    const height = this.container.clientHeight || 1;

    // Selected and hovered labels always win; the rest are decluttered so the
    // viewport stays legible when all 62 labels are enabled.
    const ordered = [...this.runtimes.values()].sort((a, b) => {
      const pa = this.selected.includes(a.id) ? 0 : this.hovered === a.id ? 1 : 2;
      const pb = this.selected.includes(b.id) ? 0 : this.hovered === b.id ? 1 : 2;
      return pa - pb;
    });

    for (const rt of ordered) {
      if (!show || !rt.group.visible) {
        if (rt.label) rt.label.style.display = "none";
        continue;
      }
      if (!rt.label) {
        const el = document.createElement("div");
        el.className = "part-label";
        el.textContent = PART_BY_ID.get(rt.id)?.name ?? rt.id;
        this.labelLayer.appendChild(el);
        rt.label = el;
      }
      const p = new THREE.Vector3();
      rt.group.getWorldPosition(p);
      p.y += 0.6;
      const projected = p.clone().project(this.camera);
      if (projected.z > 1 || projected.z < -1) {
        rt.label.style.display = "none";
        continue;
      }
      const isPriority = this.selected.includes(rt.id) || this.hovered === rt.id;
      const px = ((projected.x + 1) / 2) * width;
      const py = ((-projected.y + 1) / 2) * height;
      const text = PART_BY_ID.get(rt.id)?.name ?? rt.id;
      const halfWidth = (text.length * 6.4 + 14) / 2;
      const rect = { x0: px - halfWidth, y0: py - 20, x1: px + halfWidth, y1: py };
      const collides = labelRects.some(
        (r) => rect.x0 < r.x1 && rect.x1 > r.x0 && rect.y0 < r.y1 && rect.y1 > r.y0,
      );
      if (!isPriority && (collides || labelRects.length > 22)) {
        rt.label.style.display = "none";
        continue;
      }
      labelRects.push(rect);
      rt.label.style.display = "block";
      rt.label.style.left = `${((projected.x + 1) / 2) * 100}%`;
      rt.label.style.top = `${((-projected.y + 1) / 2) * 100}%`;
      rt.label.dataset.selected = this.selected.includes(rt.id) ? "true" : "false";
    }
  }

  private animate = () => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.animate);
    const now = performance.now();
    if (this.exhaustLayer.visible) this.updateExhaustFlow(now / 1000);

    if (this.cameraAnim) {
      const t = Math.min(1, (now - this.cameraAnim.start) / this.cameraAnim.duration);
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      this.camera.position.lerpVectors(this.cameraAnim.fromPos, this.cameraAnim.toPos, e);
      this.controls.target.lerpVectors(this.cameraAnim.fromTarget, this.cameraAnim.toTarget, e);
      if (t >= 1) this.cameraAnim = null;
    }

    const diff = this.explodeTarget - this.explodeFactor;
    if (Math.abs(diff) > 0.0015) {
      this.explodeFactor += diff * 0.14;
      this.markerGroup.visible = false;
      for (const rt of this.runtimes.values()) {
        const state = this.partsState[rt.id];
        if (!state) continue;
        const off = this.explodeOffset(rt);
        rt.group.position.set(state.position[0] + off.x, state.position[1] + off.y, state.position[2] + off.z);
      }
    } else if (this.explodeFactor !== this.explodeTarget) {
      this.explodeFactor = this.explodeTarget;
      for (const rt of this.runtimes.values()) {
        const state = this.partsState[rt.id];
        if (!state) continue;
        const off = this.explodeOffset(rt);
        rt.group.position.set(state.position[0] + off.x, state.position[1] + off.y, state.position[2] + off.z);
      }
      this.markerGroup.visible = true;
      this.rebuildMarkers();
    }

    this.controls.update();
    this.updateLabels();
    this.renderer.render(this.scene, this.camera);
  };

  private updateExhaustFlow(time: number) {
    for (const object of this.exhaustLayer.children) {
      if (!(object instanceof THREE.Points)) continue;
      const geometry = object.geometry;
      const position = geometry.getAttribute("position") as THREE.BufferAttribute;
      const { particles, x, y, nozzleZ, range } = geometry.userData as {
        particles: Array<{ phase: number; speed: number; angle: number; spread: number }>;
        x: number;
        y: number;
        nozzleZ: number;
        range: number;
      };

      for (let index = 0; index < particles.length; index++) {
        const particle = particles[index];
        const progress = (particle.phase + time * particle.speed) % 1;
        const radius = 0.18 + progress * 2.65 * particle.spread;
        position.setXYZ(
          index,
          x + Math.cos(particle.angle) * radius,
          y + Math.sin(particle.angle) * radius,
          nozzleZ + progress * range,
        );
      }
      position.needsUpdate = true;
    }
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.resizeObserver.disconnect();
    this.renderer.domElement.removeEventListener("pointerdown", this.onPointerDown);
    this.renderer.domElement.removeEventListener("pointerup", this.onPointerUp);
    this.renderer.domElement.removeEventListener("pointermove", this.onPointerMove);
    this.renderer.domElement.removeEventListener("pointerleave", this.onPointerLeave);
    this.gizmo.detach();
    this.gizmo.dispose();
    this.controls.dispose();
    this.labelLayer.remove();
    this.fuelLayer.traverse((object) => {
      if (object instanceof THREE.Mesh) object.geometry.dispose();
    });
    this.hazardLayer.traverse((object) => {
      if (object instanceof THREE.Mesh) object.geometry.dispose();
    });
    const exhaustMaterials = new Set<THREE.Material>();
    this.exhaustLayer.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
        object.geometry.dispose();
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
          exhaustMaterials.add(material);
        }
      }
    });
    for (const material of exhaustMaterials) material.dispose();
    const fuelTexture = (this.fuelLayer.children[0] as THREE.Mesh | undefined)?.material;
    if (fuelTexture instanceof THREE.MeshBasicMaterial) {
      fuelTexture.map?.dispose();
      fuelTexture.dispose();
    }
    const hazardMaterials = new Set<THREE.Material>();
    this.hazardLayer.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
          hazardMaterials.add(material);
        }
      }
    });
    for (const material of hazardMaterials) material.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
