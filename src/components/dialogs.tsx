import { useMemo, useRef, useState } from "react";
import { AlertTriangle, Copy, Download, Plus, Trash2, Upload } from "lucide-react";
import { CATEGORY_NAME, PART_DEFS, PART_BY_ID } from "../data/catalog";
import { assemblyIssues, assemblyStats, getSnapshot, useStudioStore } from "../store/useStudioStore";
import {
  deleteProject,
  listProjects,
  newProjectId,
  saveProject,
  storageAvailable,
} from "../store/projectStorage";
import type { AssemblySnapshot, SavedProject } from "../types";
import { buildAssemblyGlb, downloadBuffer } from "../engine/exportGlb";
import { GhostButton, Modal, PrimaryButton, Toggle } from "./ui";

/* ------------------------------- add parts ------------------------------- */

export function AddPartsDialog({ onClose }: { onClose: () => void }) {
  const parts = useStudioStore((s) => s.parts);
  const addParts = useStudioStore((s) => s.addParts);
  const showToast = useStudioStore((s) => s.showToast);
  const [search, setSearch] = useState("");

  const missing = PART_DEFS.filter((p) => !parts[p.id]?.isInstalled);
  const q = search.trim().toLowerCase();
  const shown = missing.filter(
    (p) => !q || p.name.toLowerCase().includes(q) || p.id.toLowerCase().includes(q) || p.category.includes(q),
  );

  return (
    <Modal
      title="Add part to assembly"
      subtitle="Uninstalled components keep their default assembly transform when added."
      onClose={onClose}
      width={580}
      testId="dialog-add-parts"
    >
      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search uninstalled components"
        aria-label="Search parts to add"
        className="field-input !font-sans"
        data-testid="input-add-search"
      />
      <p className="mt-2 font-mono text-[10px] text-fg-faint">
        {missing.length} uninstalled · {PART_DEFS.length} total
      </p>
      <ul role="list" className="mt-2 divide-y divide-line/60">
        {shown.map((p) => (
          <li key={p.id} className="flex items-center justify-between gap-3 py-2">
            <div className="min-w-0">
              <p className="truncate text-[12px] text-fg">{p.name}</p>
              <p className="font-mono text-[9px] text-fg-faint">
                {p.id} · {CATEGORY_NAME[p.category]}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                addParts([p.id]);
                showToast(`${p.name} added to assembly`);
              }}
              data-testid={`button-add-${p.id}`}
              className="inline-flex h-6 shrink-0 items-center gap-1 rounded border border-line px-2 font-mono text-[10px] text-fg-muted transition-colors hover:border-accent/50 hover:text-accent-glow"
            >
              <Plus size={11} /> Add
            </button>
          </li>
        ))}
      </ul>
      {!shown.length ? (
        <p className="py-6 text-center text-[12px] text-fg-muted">
          {missing.length ? "No uninstalled components match this search." : "All components are installed."}
        </p>
      ) : null}
      <div className="mt-3 flex justify-end">
        <PrimaryButton onClick={onClose} testId="button-add-done">
          Done
        </PrimaryButton>
      </div>
    </Modal>
  );
}

/* ----------------------------- render settings --------------------------- */

export function RenderSettingsDialog({ onClose }: { onClose: () => void }) {
  const view = useStudioStore((s) => s.view);
  const setView = useStudioStore((s) => s.setView);

  return (
    <Modal
      title="Render settings"
      subtitle="Viewport display options are view-only and are not written into the saved assembly."
      onClose={onClose}
      width={460}
      testId="dialog-render-settings"
    >
      <div className="space-y-1">
        <Toggle label="Wireframe rendering" checked={view.wireframe} onChange={(next) => setView({ wireframe: next })} testId="settings-wireframe" />
        <Toggle
          label="Transparency mode"
          checked={view.transparent}
          onChange={(next) => setView({ transparent: next })}
          testId="settings-transparent"
        />
        <Toggle
          label="Structure cutaway (ghost exterior)"
          checked={view.structureView}
          onChange={(next) => setView({ structureView: next, transparent: false })}
          testId="settings-structure-view"
        />
        <Toggle
          label="Component labels"
          checked={view.showLabels}
          onChange={(next) => setView({ showLabels: next })}
          testId="settings-labels"
        />
        <Toggle label="Ground grid" checked={view.showGrid} onChange={(next) => setView({ showGrid: next })} testId="settings-grid" />
        <Toggle
          label="Fuel tank overlay"
          checked={view.fuelLayer}
          onChange={(next) => setView({ fuelLayer: next })}
          testId="settings-fuel-layer"
        />
        <Toggle
          label="Hazardous points overlay"
          checked={view.hazardLayer}
          onChange={(next) => setView({ hazardLayer: next })}
          testId="settings-hazard-layer"
        />
        <Toggle
          label="Illustrative exhaust flow overlay"
          checked={view.exhaustLayer}
          onChange={(next) => setView({ exhaustLayer: next })}
          testId="settings-exhaust-layer"
        />
        <Toggle
          label="Snap to connection points"
          checked={view.snap}
          onChange={(next) => setView({ snap: next })}
          testId="settings-snap"
        />
        <Toggle
          label="Section view"
          checked={view.section}
          onChange={(next) => setView({ section: next })}
          testId="settings-section"
        />
      </div>

      <div className="mt-3 rounded border border-line/70 bg-ink-950/50 p-2.5">
        <p className="font-mono text-[10px] uppercase tracking-wide text-fg-faint">Overlay legend</p>
        <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[10px] text-fg-muted">
          <span>
            <i className="mr-1.5 inline-block h-2.5 w-2.5 bg-orange-300 align-middle" />
            Fuel zones
          </span>
          <span>
            <i className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-emerald-500 align-middle" />
            Oxygen bottles
          </span>
          <span>
            <i className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm bg-red-500 align-middle" />
            Fire extinguishers
          </span>
          <span>
            <i className="mr-1.5 inline-block h-2.5 w-2.5 rotate-45 border border-emerald-400 align-middle" />
            Nitrogen bottles
          </span>
          <span>
            <i className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-green-600 align-middle" />
            Oil / service points
          </span>
          <span>
            <i className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm bg-blue-500 align-middle" />
            Hydraulic reservoirs
          </span>
        </div>
        <p className="mt-2 text-[10px] leading-relaxed text-fg-faint">
          Illustrative locations only; not maintenance or dispatch data.
        </p>
      </div>

      <div className={`mt-3 rounded border border-line/70 p-2.5 ${view.section ? "" : "opacity-50"}`}>
        <label className="block">
          <span className="mb-1 block font-mono text-[10px] uppercase tracking-wide text-fg-faint">Section axis</span>
          <select
            className="field-input"
            value={view.sectionAxis}
            disabled={!view.section}
            onChange={(e) => setView({ sectionAxis: e.target.value as "x" | "y" | "z" })}
            data-testid="settings-section-axis"
          >
            <option value="z">Longitudinal (Z)</option>
            <option value="y">Vertical (Y)</option>
            <option value="x">Lateral (X)</option>
          </select>
        </label>
        <label className="mt-2 block">
          <span className="mb-1 flex justify-between font-mono text-[10px] uppercase tracking-wide text-fg-faint">
            <span>Section plane</span>
            <span>{Math.round(view.sectionOffset * 100)}%</span>
          </span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={view.sectionOffset}
            disabled={!view.section}
            onChange={(e) => setView({ sectionOffset: Number(e.target.value) })}
            className="range w-full"
            aria-label="Section plane position"
            data-testid="settings-section-offset"
          />
        </label>
      </div>

      <p className="mt-3 text-[11px] leading-relaxed text-fg-faint">
        Section view clips displayed geometry only. It does not cut solids, compute cross-sections or modify component
        data.
      </p>

      <div className="mt-3 flex justify-end">
        <PrimaryButton onClick={onClose} testId="button-render-done">
          Done
        </PrimaryButton>
      </div>
    </Modal>
  );
}

/* -------------------------------- save ---------------------------------- */

export function SaveDialog({ onClose }: { onClose: () => void }) {
  const projectName = useStudioStore((s) => s.projectName);
  const showToast = useStudioStore((s) => s.showToast);
  const [name, setName] = useState(projectName);
  const available = storageAvailable();

  const save = () => {
    const trimmed = name.trim() || projectName;
    const snapshot = getSnapshot();
    snapshot.name = trimmed;
    const item: SavedProject = {
      id: newProjectId(),
      name: trimmed,
      savedAt: Date.now(),
      snapshot,
    };
    saveProject(item);
    showToast(`Saved “${trimmed}”`);
    onClose();
  };

  return (
    <Modal
      title="Save project"
      subtitle="Saves the current component states, transforms and visibility flags."
      onClose={onClose}
      width={480}
      testId="dialog-save"
    >
      <label className="block">
        <span className="mb-1 block font-mono text-[10px] uppercase tracking-wide text-fg-faint">Snapshot name</span>
        <input
          className="field-input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") save();
          }}
          aria-label="Snapshot name"
          data-testid="input-save-name"
        />
      </label>

      <div className="mt-3 rounded border border-line/70 bg-ink-850/60 p-2.5 text-[11px] leading-relaxed text-fg-muted">
        Each save creates a named snapshot in this browser. In a sandboxed preview where browser storage is blocked,
        snapshots last for the session only — use Export to keep the configuration as a JSON file.
        {!available ? (
          <span className="mt-1 block font-mono text-[10px] text-warn/90">Browser storage unavailable — session only.</span>
        ) : null}
      </div>

      <div className="mt-4 flex justify-end gap-2">
        <GhostButton onClick={onClose}>Cancel</GhostButton>
        <PrimaryButton onClick={save} testId="button-save-confirm">
          Save snapshot
        </PrimaryButton>
      </div>
    </Modal>
  );
}

/* -------------------------------- load ---------------------------------- */

export function LoadDialog({ onClose }: { onClose: () => void }) {
  const loadSnapshot = useStudioStore((s) => s.loadSnapshot);
  const importSnapshot = useStudioStore((s) => s.importSnapshot);
  const showToast = useStudioStore((s) => s.showToast);
  const [items, setItems] = useState<SavedProject[]>(() => listProjects());
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const load = (project: SavedProject) => {
    loadSnapshot(project.snapshot);
    showToast(`Loaded “${project.name}”`);
    onClose();
  };

  const duplicate = (project: SavedProject) => {
    saveProject({
      id: newProjectId(),
      name: `${project.name} copy`,
      savedAt: Date.now(),
      snapshot: project.snapshot,
    });
    setItems(listProjects());
    showToast(`Duplicated “${project.name}”`);
  };

  const remove = (project: SavedProject) => {
    setItems(deleteProject(project.id));
    showToast(`Deleted “${project.name}”`);
  };

  const doImport = (raw: string) => {
    try {
      const parsed = JSON.parse(raw) as { name?: string; parts?: AssemblySnapshot["parts"] } | AssemblySnapshot;
      const parts = (parsed as { parts?: unknown }).parts;
      if (!parts || typeof parts !== "object") throw new Error("No parts object found");
      const snapshot: AssemblySnapshot = {
        name: (parsed as { name?: string }).name?.trim() || "Imported configuration",
        parts: parts as AssemblySnapshot["parts"],
      };
      importSnapshot(snapshot);
      showToast(`Imported “${snapshot.name}”`);
      onClose();
    } catch {
      setError("That JSON does not look like an exported assembly. Expected an object with a parts field.");
    }
  };

  return (
    <Modal
      title="Load project"
      subtitle="Open a saved snapshot or import an exported configuration JSON."
      onClose={onClose}
      width={620}
      testId="dialog-load"
    >
      <h3 className="divider-label">Saved snapshots</h3>
      <ul role="list" className="mt-1.5 divide-y divide-line/60">
        {items.map((project) => (
          <li key={project.id} className="flex flex-wrap items-center gap-2 py-2" data-testid={`saved-project-${project.id}`}>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12px] text-fg">{project.name}</p>
              <p className="font-mono text-[9px] text-fg-faint">
                {new Date(project.savedAt).toLocaleString(undefined, {
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </p>
            </div>
            <GhostButton onClick={() => load(project)} testId={`button-load-${project.id}`}>
              Load
            </GhostButton>
            <GhostButton onClick={() => duplicate(project)} testId={`button-duplicate-${project.id}`}>
              <Copy size={11} /> Duplicate
            </GhostButton>
            <button
              type="button"
              onClick={() => remove(project)}
              aria-label={`Delete ${project.name}`}
              className="inline-flex h-7 w-7 items-center justify-center rounded text-fg-faint transition-colors hover:bg-bad/10 hover:text-bad"
              data-testid={`button-delete-${project.id}`}
            >
              <Trash2 size={12} />
            </button>
          </li>
        ))}
        {!items.length ? (
          <li className="py-3 text-[12px] text-fg-muted">No saved snapshots yet. Save a project to create one.</li>
        ) : null}
      </ul>

      <div className="mt-4 border-t border-line/70 pt-3">
        <h3 className="divider-label">Import configuration</h3>
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const raw = await file.text();
              setText(raw);
              doImport(raw);
            }}
            data-testid="input-import-file"
          />
          <GhostButton onClick={() => fileRef.current?.click()} testId="button-choose-json">
            <Upload size={11} /> Choose JSON file
          </GhostButton>
          <span className="font-mono text-[10px] text-fg-faint">or paste below</span>
        </div>
        <textarea
          className="field-input mt-2 min-h-[96px] resize-y !font-mono"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError("");
          }}
          placeholder='{ "name": "My configuration", "parts": { ... } }'
          aria-label="Assembly JSON to import"
          data-testid="input-import-json"
        />
        {error ? <p className="mt-1.5 text-[11px] text-bad">{error}</p> : null}
        <div className="mt-2 flex justify-end">
          <PrimaryButton onClick={() => doImport(text)} disabled={!text.trim()} testId="button-import-confirm">
            Import
          </PrimaryButton>
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------- export --------------------------------- */

function download(filename: string, content: string) {
  const blob = new Blob([content], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function ExportDialog({ onClose }: { onClose: () => void }) {
  const parts = useStudioStore((s) => s.parts);
  const projectName = useStudioStore((s) => s.projectName);
  const showToast = useStudioStore((s) => s.showToast);
  const [glbBusy, setGlbBusy] = useState(false);

  const json = useMemo(
    () =>
      JSON.stringify(
        {
          format: "a320-studio/assembly",
          version: 1,
          name: projectName,
          exportedAt: new Date().toISOString(),
          note: "Concept assembly configuration. Procedural component geometry is not included. Not a certified engineering dataset.",
          parts,
        },
        null,
        2,
      ),
    [parts, projectName],
  );

  const stem = projectName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "a320-assembly";
  const filename = `${stem}.json`;
  const glbFilename = `${stem}-conceptual.glb`;

  return (
    <Modal
      title="Export configuration"
      subtitle="Component IDs, transforms, visibility and installation state only — no geometry or analysis results."
      onClose={onClose}
      width={680}
      testId="dialog-export"
    >
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <GhostButton
          onClick={() => {
            download(filename, json);
            showToast("Configuration download started");
          }}
          testId="button-download-json"
        >
          <Download size={12} /> Download {filename}
        </GhostButton>
        <GhostButton
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(json);
              showToast("Configuration copied to clipboard");
            } catch {
              showToast("Clipboard blocked — select the text below to copy", "warn");
            }
          }}
          testId="button-copy-json"
        >
          <Copy size={12} /> Copy
        </GhostButton>
        <GhostButton
          onClick={async () => {
            setGlbBusy(true);
            try {
              const glb = await buildAssemblyGlb(parts);
              downloadBuffer(glb, glbFilename, "model/gltf-binary");
              showToast("GLB geometry export started");
            } catch {
              showToast("GLB export failed in this browser context", "warn");
            } finally {
              setGlbBusy(false);
            }
          }}
          testId="button-download-glb"
        >
          <Download size={12} /> {glbBusy ? "Building GLB…" : "Download GLB"}
        </GhostButton>
        <span className="font-mono text-[10px] text-fg-faint">{json.length.toLocaleString()} chars</span>
      </div>
      <p className="mb-2 text-[10px] leading-relaxed text-fg-faint">
        GLB export preserves component node names, parent IDs, transforms and provenance metadata. It is an
        interchange asset of conceptual procedural geometry, not a dimensional CAD or certified engineering dataset.
      </p>
      <textarea
        readOnly
        value={json}
        className="field-input min-h-[300px] w-full resize-y !text-[11px]"
        aria-label="Exported assembly JSON"
        data-testid="textarea-export-json"
        onFocus={(e) => e.currentTarget.select()}
      />
    </Modal>
  );
}

/* ------------------------------ validation ------------------------------ */

export function ValidationDialog({ onClose }: { onClose: () => void }) {
  const parts = useStudioStore((s) => s.parts);
  const addParts = useStudioStore((s) => s.addParts);
  const select = useStudioStore((s) => s.select);
  const showToast = useStudioStore((s) => s.showToast);
  const stats = assemblyStats(parts);
  const issues = assemblyIssues(parts);
  const missing = PART_DEFS.filter((p) => !parts[p.id]?.isInstalled);

  return (
    <Modal
      title="Assembly validation"
      subtitle="Checks installation completeness and parent relationships for the current configuration."
      onClose={onClose}
      width={600}
      testId="dialog-validation"
    >
      <div className="grid grid-cols-3 gap-2">
        {[
          { label: "Installed", value: `${stats.installed}/${stats.total}` },
          { label: "Missing", value: String(stats.missing) },
          { label: "Completion", value: `${Math.round(stats.completion * 100)}%` },
        ].map((s) => (
          <div key={s.label} className="rounded border border-line/70 bg-ink-850/60 px-2.5 py-2">
            <p className="font-mono text-[9px] uppercase tracking-wide text-fg-faint">{s.label}</p>
            <p className="mt-0.5 font-mono text-[15px] text-fg">{s.value}</p>
          </div>
        ))}
      </div>

      <h3 className="divider-label mt-4">Relationship issues</h3>
      {issues.length ? (
        <ul className="mt-1.5 space-y-1.5">
          {issues.map((issue) => (
            <li key={issue.id} className="flex gap-2 rounded border border-warn/25 bg-warn/[0.06] px-2.5 py-2">
              <AlertTriangle size={13} className="mt-0.5 shrink-0 text-warn" aria-hidden="true" />
              <button
                type="button"
                onClick={() => {
                  select(issue.partId);
                  onClose();
                }}
                className="text-left text-[11px] leading-snug text-fg-muted hover:text-fg"
              >
                {issue.message}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1.5 rounded border border-ok/20 bg-ok/[0.05] px-2.5 py-2 text-[11px] text-fg-muted">
          No parent relationship issues in this configuration.
        </p>
      )}

      <h3 className="divider-label mt-4">Missing components</h3>
      {missing.length ? (
        <ul role="list" className="mt-1.5 max-h-64 divide-y divide-line/60 overflow-y-auto">
          {missing.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 py-1.5">
              <div className="min-w-0">
                <p className="truncate text-[12px] text-fg-muted">{p.name}</p>
                <p className="font-mono text-[9px] text-fg-faint">
                  {p.id} · {CATEGORY_NAME[p.category]}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  addParts([p.id]);
                  showToast(`${p.name} added to assembly`);
                }}
                className="inline-flex h-6 shrink-0 items-center gap-1 rounded border border-line px-1.5 font-mono text-[10px] text-fg-muted hover:border-accent/50 hover:text-accent-glow"
                data-testid={`button-validate-add-${p.id}`}
              >
                <Plus size={10} /> Add
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1.5 text-[11px] text-fg-muted">All {PART_DEFS.length} components are installed.</p>
      )}

      <p className="mt-4 border-t border-line/70 pt-2.5 text-[10px] leading-relaxed text-fg-faint">
        Only installation and parent relationships are evaluated. No material, interface, load-path or certification
        rules are defined, so completeness here does not imply airworthiness or engineering validity.
      </p>
    </Modal>
  );
}

export function partName(id: string) {
  return PART_BY_ID.get(id)?.name ?? id;
}
