import { create } from "zustand";
import { PART_DEFS, PART_BY_ID } from "../data/catalog";
import { getPartGeometry } from "../engine/partGeometry";
import type {
  AssemblyIssue,
  AssemblySnapshot,
  CameraViewName,
  PartState,
  Vec3,
  ViewState,
} from "../types";

const HISTORY_LIMIT = 40;

export function createDefaultParts(): Record<string, PartState> {
  const out: Record<string, PartState> = {};
  for (const def of PART_DEFS) {
    const { pivot } = getPartGeometry(def.id);
    out[def.id] = {
      id: def.id,
      position: [pivot.x, pivot.y, pivot.z] as Vec3,
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      isInstalled: true,
      isVisible: true,
    };
  }
  return out;
}

const initialView: ViewState = {
  exploded: false,
  explodeIntensity: 1,
  wireframe: false,
  transparent: false,
  structureView: false,
  section: false,
  sectionAxis: "z",
  sectionOffset: 0.5,
  isolate: false,
  showLabels: false,
  showGrid: true,
  fuelLayer: false,
  hazardLayer: false,
  exhaustLayer: false,
  gizmoMode: "translate",
  snap: true,
  cameraView: "Isometric",
};

export function cloneParts(parts: Record<string, PartState>): Record<string, PartState> {
  const out: Record<string, PartState> = {};
  for (const [id, p] of Object.entries(parts)) {
    out[id] = {
      ...p,
      position: [...p.position] as Vec3,
      rotation: [...p.rotation] as Vec3,
      scale: [...p.scale] as Vec3,
    };
  }
  return out;
}

export interface Toast {
  id: number;
  message: string;
  tone?: "info" | "warn";
}

interface StudioState {
  projectName: string;
  parts: Record<string, PartState>;
  selected: string[];
  view: ViewState;
  past: AssemblySnapshot[];
  future: AssemblySnapshot[];
  pending: AssemblySnapshot | null;
  cameraRequest: { seq: number; view: CameraViewName };
  toast: Toast | null;

  select: (id: string | null, additive?: boolean) => void;
  setSelection: (ids: string[]) => void;
  addParts: (ids: string[]) => void;
  removeSelected: () => void;
  toggleInstalled: (id: string) => void;
  setVisibility: (ids: string[], visible: boolean) => void;
  updateTransform: (id: string, patch: Partial<Pick<PartState, "position" | "rotation" | "scale">>) => void;
  beginTransform: () => void;
  dragTransform: (id: string, patch: Partial<Pick<PartState, "position" | "rotation" | "scale">>) => void;
  endTransform: () => void;
  setView: (patch: Partial<ViewState>) => void;
  requestCamera: (view: CameraViewName) => void;
  setCameraLabel: (view: CameraViewName) => void;
  undo: () => void;
  redo: () => void;
  resetAssembly: () => void;
  newProject: () => void;
  setName: (name: string) => void;
  loadSnapshot: (snapshot: AssemblySnapshot) => void;
  importSnapshot: (snapshot: AssemblySnapshot) => void;
  showToast: (message: string, tone?: "info" | "warn") => void;
  dismissToast: () => void;
}

function snap(name: string, parts: Record<string, PartState>): AssemblySnapshot {
  return { name, parts: cloneParts(parts) };
}

function record(state: StudioState) {
  return {
    past: [...state.past, snap(state.projectName, state.parts)].slice(-HISTORY_LIMIT),
    future: [] as AssemblySnapshot[],
  };
}

export const useStudioStore = create<StudioState>()((set, get) => ({
  projectName: "A320 Concept Assembly",
  parts: createDefaultParts(),
  selected: [],
  view: initialView,
  past: [],
  future: [],
  pending: null,
  cameraRequest: { seq: 0, view: "Isometric" },
  toast: null,

  select: (id, additive = false) => {
    if (id === null) {
      set({ selected: [] });
      return;
    }
    const { selected } = get();
    if (!additive) {
      set({ selected: [id] });
      return;
    }
    set({ selected: selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id] });
  },

  setSelection: (ids) => set({ selected: ids }),

  addParts: (ids) => {
    const state = get();
    const valid = ids.filter((id) => PART_BY_ID.has(id));
    if (!valid.length) return;
    const parts = cloneParts(state.parts);
    for (const id of valid) {
      parts[id] = { ...parts[id], isInstalled: true, isVisible: true };
    }
    set({ ...record(state), parts, selected: valid });
  },

  removeSelected: () => {
    const state = get();
    if (!state.selected.length) return;
    const parts = cloneParts(state.parts);
    for (const id of state.selected) {
      if (parts[id]) parts[id] = { ...parts[id], isInstalled: false };
    }
    set({ ...record(state), parts, selected: [] });
  },

  toggleInstalled: (id) => {
    const state = get();
    const part = state.parts[id];
    if (!part) return;
    const parts = cloneParts(state.parts);
    parts[id] = { ...part, isInstalled: !part.isInstalled };
    set({
      ...record(state),
      parts,
      selected: part.isInstalled ? state.selected.filter((s) => s !== id) : [id],
    });
  },

  setVisibility: (ids, visible) => {
    const state = get();
    const parts = cloneParts(state.parts);
    for (const id of ids) if (parts[id]) parts[id] = { ...parts[id], isVisible: visible };
    set({ ...record(state), parts });
  },

  updateTransform: (id, patch) => {
    const state = get();
    const part = state.parts[id];
    if (!part) return;
    const parts = cloneParts(state.parts);
    parts[id] = { ...part, ...patch };
    set({ ...record(state), parts });
  },

  beginTransform: () => set({ pending: snap(get().projectName, get().parts) }),

  dragTransform: (id, patch) => {
    const state = get();
    const part = state.parts[id];
    if (!part) return;
    const parts = cloneParts(state.parts);
    parts[id] = { ...part, ...patch };
    set({ parts });
  },

  endTransform: () => {
    const { pending, past, future } = get();
    if (!pending) return;
    set({ pending: null, past: [...past, pending].slice(-HISTORY_LIMIT), future });
  },

  setView: (patch) => set({ view: { ...get().view, ...patch } }),

  requestCamera: (view) =>
    set({ cameraRequest: { seq: get().cameraRequest.seq + 1, view }, view: { ...get().view, cameraView: view } }),

  setCameraLabel: (view) => set({ view: { ...get().view, cameraView: view } }),

  undo: () => {
    const state = get();
    if (!state.past.length) return;
    const previous = state.past[state.past.length - 1];
    set({
      parts: cloneParts(previous.parts),
      projectName: previous.name,
      past: state.past.slice(0, -1),
      future: [snap(state.projectName, state.parts), ...state.future].slice(0, HISTORY_LIMIT),
      selected: [],
      pending: null,
    });
  },

  redo: () => {
    const state = get();
    if (!state.future.length) return;
    const next = state.future[0];
    set({
      parts: cloneParts(next.parts),
      projectName: next.name,
      past: [...state.past, snap(state.projectName, state.parts)].slice(-HISTORY_LIMIT),
      future: state.future.slice(1),
      selected: [],
      pending: null,
    });
  },

  resetAssembly: () => {
    const state = get();
    set({ ...record(state), parts: createDefaultParts(), selected: [] });
  },

  newProject: () => {
    const state = get();
    set({
      ...record(state),
      projectName: "Untitled Aircraft Configuration",
      parts: createDefaultParts(),
      selected: [],
      view: {
        ...state.view,
        exploded: false,
        wireframe: false,
        transparent: false,
        structureView: false,
        section: false,
        isolate: false,
      },
    });
  },

  setName: (name) => set({ projectName: name }),

  loadSnapshot: (snapshot) => {
    const state = get();
    set({
      ...record(state),
      projectName: snapshot.name,
      parts: sanitizeParts(snapshot.parts),
      selected: [],
      pending: null,
    });
  },

  importSnapshot: (snapshot) => {
    const state = get();
    set({
      ...record(state),
      projectName: snapshot.name || state.projectName,
      parts: sanitizeParts(snapshot.parts),
      selected: [],
      pending: null,
    });
  },

  showToast: (message, tone = "info") => {
    const id = Date.now();
    set({ toast: { id, message, tone } });
    window.setTimeout(() => {
      if (get().toast?.id === id) set({ toast: null });
    }, 3200);
  },

  dismissToast: () => set({ toast: null }),
}));

export function sanitizeParts(input: unknown): Record<string, PartState> {
  const fallback = createDefaultParts();
  if (!input || typeof input !== "object") return fallback;
  const raw = input as Record<string, Partial<PartState>>;
  for (const def of PART_DEFS) {
    const p = raw[def.id];
    if (!p) continue;
    const base = fallback[def.id];
    const vec = (v: unknown, fb: Vec3): Vec3 => {
      if (!Array.isArray(v) || v.length !== 3 || v.some((n) => typeof n !== "number" || !Number.isFinite(n))) return fb;
      return [v[0], v[1], v[2]] as Vec3;
    };
    fallback[def.id] = {
      id: def.id,
      position: vec(p.position, base.position),
      rotation: vec(p.rotation, base.rotation),
      scale: vec(p.scale, base.scale),
      isInstalled: typeof p.isInstalled === "boolean" ? p.isInstalled : true,
      isVisible: typeof p.isVisible === "boolean" ? p.isVisible : true,
    };
  }
  return fallback;
}

export function assemblyStats(parts: Record<string, PartState>) {
  const total = PART_DEFS.length;
  const installed = PART_DEFS.filter((d) => parts[d.id]?.isInstalled).length;
  const missing = total - installed;
  return { total, installed, missing, completion: total ? installed / total : 0 };
}

export function assemblyIssues(parts: Record<string, PartState>): AssemblyIssue[] {
  const issues: AssemblyIssue[] = [];
  for (const def of PART_DEFS) {
    const state = parts[def.id];
    if (!state?.isInstalled || !def.parentId) continue;
    const parent = parts[def.parentId];
    if (parent && !parent.isInstalled) {
      issues.push({
        id: `${def.id}__parent`,
        partId: def.id,
        kind: "missing-parent",
        message: `${def.name} is installed while its parent ${PART_BY_ID.get(def.parentId)?.name ?? def.parentId} is missing.`,
      });
    }
  }
  return issues;
}

export function getSnapshot(): AssemblySnapshot {
  const state = useStudioStore.getState();
  return snap(state.projectName, state.parts);
}
