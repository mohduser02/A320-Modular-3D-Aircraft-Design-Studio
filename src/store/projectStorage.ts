import type { SavedProject } from "../types";

const KEY = "a320-studio-projects-v1";
let memory: SavedProject[] | null = null;

export function storageAvailable() {
  try {
    const probe = "__a320_probe__";
    window.localStorage.setItem(probe, "1");
    window.localStorage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

function read(): SavedProject[] {
  if (memory) return memory;
  try {
    const raw = window.localStorage.getItem(KEY);
    memory = raw ? (JSON.parse(raw) as SavedProject[]) : [];
  } catch {
    memory = [];
  }
  return memory;
}

function write(list: SavedProject[]) {
  memory = list;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // Sandboxed previews can block storage. The in-memory list keeps save/load
    // working for the session, and JSON export is the durable path.
  }
}

export function listProjects(): SavedProject[] {
  return [...read()].sort((a, b) => b.savedAt - a.savedAt);
}

export function saveProject(project: SavedProject): SavedProject[] {
  const list = read().filter((p) => p.id !== project.id);
  list.unshift(project);
  write(list);
  return listProjects();
}

export function deleteProject(id: string): SavedProject[] {
  write(read().filter((p) => p.id !== id));
  return listProjects();
}

export function seedIfEmpty(project: SavedProject) {
  if (read().length === 0) write([project]);
}

export function newProjectId() {
  return `prj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
