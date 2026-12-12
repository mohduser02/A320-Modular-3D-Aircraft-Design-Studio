import { AlertTriangle, Eye, EyeOff, Focus, Minus, Plus, Trash2 } from "lucide-react";
import { CATEGORY_NAME, PART_BY_ID } from "../data/catalog";
import { A320_REFERENCE } from "../data/a320Reference";
import { assetForPart, geometryProvenance, provenanceLabel } from "../data/assetRegistry";
import { getPartDimensions, getPartTriangleCount } from "../engine/partGeometry";
import { assemblyIssues, assemblyStats, useStudioStore } from "../store/useStudioStore";
import { GhostButton, NumberInput, Section, Toggle } from "./ui";

export default function PropertiesPanel({ onOpenValidation }: { onOpenValidation: () => void }) {
  const parts = useStudioStore((s) => s.parts);
  const selected = useStudioStore((s) => s.selected);
  const select = useStudioStore((s) => s.select);
  const setVisibility = useStudioStore((s) => s.setVisibility);
  const updateTransform = useStudioStore((s) => s.updateTransform);
  const toggleInstalled = useStudioStore((s) => s.toggleInstalled);
  const removeSelected = useStudioStore((s) => s.removeSelected);
  const view = useStudioStore((s) => s.view);
  const setView = useStudioStore((s) => s.setView);

  const selectedDefs = selected.map((id) => PART_BY_ID.get(id)).filter(Boolean);
  const stats = assemblyStats(parts);
  const issues = assemblyIssues(parts);

  if (selected.length === 0) {
    return (
      <div className="flex h-full min-h-0 flex-col bg-ink-900">
        <div className="panel-scroll min-h-0 flex-1">
          <Section title="Component properties">
            <p className="text-[12px] leading-relaxed text-fg-muted">
              Select a component in the viewport or the component tree to inspect its transform, connections and
              assembly state.
            </p>
            <ul className="mt-2 space-y-1 font-mono text-[10px] text-fg-faint">
              <li>Click — select</li>
              <li>Shift / ⌘ / Ctrl + click — multi-select</li>
              <li>Drag empty space — orbit · scroll — zoom</li>
            </ul>
          </Section>

          <Section title="Assembly health" aside={<span className="font-mono text-[10px] text-fg-faint">parent rules</span>}>
            <div className="mb-2 flex items-baseline justify-between">
              <span className="text-[12px] text-fg-muted">Installed</span>
              <span className="font-mono text-[12px] text-fg" data-testid="text-properties-completion">
                {stats.installed}/{stats.total} · {Math.round(stats.completion * 100)}%
              </span>
            </div>
            <div className="h-1 w-full overflow-hidden rounded bg-ink-700" aria-hidden="true">
              <div className="h-full bg-accent/80" style={{ width: `${stats.completion * 100}%` }} />
            </div>
            <dl className="mt-3 space-y-1.5 text-[12px]">
              <div className="flex justify-between gap-2">
                <dt className="text-fg-muted">Missing components</dt>
                <dd className="font-mono text-fg">{stats.missing}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-fg-muted">Relationship issues</dt>
                <dd className={`font-mono ${issues.length ? "text-warn" : "text-fg"}`}>{issues.length}</dd>
              </div>
            </dl>
            {issues.length ? (
              <ul className="mt-2.5 space-y-1.5">
                {issues.slice(0, 3).map((issue) => (
                  <li key={issue.id} className="flex gap-1.5 text-[11px] leading-snug text-warn/90">
                    <AlertTriangle size={12} className="mt-0.5 shrink-0" />
                    <button type="button" onClick={() => select(issue.partId)} className="text-left hover:underline">
                      {issue.message}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            <GhostButton className="mt-3" onClick={onOpenValidation} testId="button-review-validation">
              Review assembly
            </GhostButton>
          </Section>

          <Section title="Assembly rules">
            <p className="text-[11px] leading-relaxed text-fg-faint">
              Parent relationships are validated only. No material compatibility, interface or certification rules are
              defined, so no other configuration is flagged as incompatible.
            </p>
          </Section>

          <Section
            title="Reference envelope"
            aside={<span className="font-mono text-[9px] text-fg-faint">A320-200 · sharklet</span>}
          >
            <div className="rounded border border-accent/20 bg-accent/[0.045] px-2 py-2" data-testid="reference-envelope">
              <p className="font-mono text-[9px] uppercase tracking-wide text-accent-glow">Reference-anchored geometry</p>
              <p className="mt-1 text-[10px] leading-relaxed text-fg-muted">
                Overall envelope, wing span, tail span, door stations, landing-gear spacing and engine lateral position
                are anchored to the supplied Airbus A320-200 general-dimension and door-location figures.
              </p>
            </div>
            <dl className="mt-2.5 space-y-1 text-[11px]">
              {A320_REFERENCE.dimensions
                .filter((dimension) =>
                  [
                    "length",
                    "span-sharklet",
                    "fuselage-width",
                    "fuselage-height",
                    "tail-span",
                    "wheelbase",
                    "main-track",
                    "engine-offset",
                  ].includes(dimension.id),
                )
                .map((dimension) => (
                  <div key={dimension.id} className="flex items-baseline justify-between gap-2">
                    <dt className="text-fg-muted">{dimension.label}</dt>
                    <dd className="shrink-0 font-mono text-[10px] text-fg">
                      {dimension.value.toFixed(2)} m
                      <span className="ml-1.5 text-fg-faint">{dimension.source}</span>
                    </dd>
                  </div>
                ))}
            </dl>
            <details className="mt-2 border-t border-line/60 pt-2">
              <summary className="cursor-pointer font-mono text-[9px] uppercase tracking-wide text-fg-faint hover:text-fg-muted">
                All {A320_REFERENCE.dimensions.length} reference values
              </summary>
              <ul className="mt-2 space-y-1">
                {A320_REFERENCE.dimensions.map((dimension) => (
                  <li key={dimension.id} className="flex items-start justify-between gap-2 text-[10px]">
                    <span className="text-fg-faint">
                      {dimension.label}
                      <span className="block text-[9px] text-fg-faint/80">{dimension.appliedTo}</span>
                    </span>
                    <span className="shrink-0 text-right font-mono text-fg-muted">
                      {dimension.value.toFixed(2)} m
                      <span className="block text-[9px] text-fg-faint">{dimension.source}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </details>
            <p className="mt-2 text-[10px] leading-relaxed text-fg-faint" data-testid="text-reference-scope">
              {A320_REFERENCE.scope} Source: {A320_REFERENCE.document}, revision {A320_REFERENCE.revision}. Internal
              frames, ribs, spars, stringers, skin gauges and systems remain representative geometry, not CAD or
              validated engineering.
            </p>
          </Section>

          <Section title="Geometry provenance">
            <div className="space-y-1.5">
              {(
                [
                  ["conceptual", "Conceptual visual", "Procedural loft · not manufacturing geometry"],
                  ["dimensional-cad", "Dimensional CAD", "Authorised CAD asset · dimensions traceable"],
                  ["validated-engineering", "Validated engineering", "Analysis-grade definition · approved source"],
                ] as const
              ).map(([tier, label, note]) => (
                <div
                  key={tier}
                  className={`rounded border px-2 py-1.5 ${
                    tier === "conceptual" ? "border-line bg-white/[0.02]" : "border-line/40 opacity-55"
                  }`}
                >
                  <p className="font-mono text-[9px] uppercase tracking-wide text-fg-muted">{label}</p>
                  <p className="mt-0.5 text-[10px] leading-snug text-fg-faint">{note}</p>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[10px] leading-relaxed text-fg-faint">
              This prototype distinguishes these tiers explicitly. All bundled components are in the first tier until a
              licensed asset is registered in the replacement manifest.
            </p>
          </Section>
        </div>
      </div>
    );
  }

  if (selected.length > 1) {
    const installedSelected = selected.filter((id) => parts[id]?.isInstalled);
    return (
      <div className="flex h-full min-h-0 flex-col bg-ink-900">
        <div className="panel-scroll min-h-0 flex-1">
          <Section title={`${selected.length} components selected`}>
            <ul className="mb-3 space-y-1">
              {selectedDefs.slice(0, 8).map((def) => (
                <li key={def!.id} className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => select(def!.id)}
                    className="truncate text-left text-[12px] text-fg-muted hover:text-fg"
                  >
                    {def!.name}
                  </button>
                  <span className="shrink-0 font-mono text-[9px] text-fg-faint">{def!.id}</span>
                </li>
              ))}
              {selected.length > 8 ? (
                <li className="font-mono text-[10px] text-fg-faint">+{selected.length - 8} more</li>
              ) : null}
            </ul>
            <div className="flex flex-wrap gap-1.5">
              <GhostButton onClick={() => setVisibility(selected, true)} testId="button-show-selected">
                <Eye size={12} /> Show
              </GhostButton>
              <GhostButton onClick={() => setVisibility(selected, false)} testId="button-hide-selected">
                <EyeOff size={12} /> Hide
              </GhostButton>
              <GhostButton danger onClick={removeSelected} testId="button-remove-selected">
                <Trash2 size={12} /> Remove
              </GhostButton>
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-fg-faint">
              Transform fields and the gizmo require a single selected component. {installedSelected.length} of the
              selected components are installed.
            </p>
          </Section>

          <Section title="Visibility state">
            <Toggle
              label="Show selected components"
              checked={selected.every((id) => parts[id]?.isVisible)}
              onChange={(next) => setVisibility(selected, next)}
            />
            <Toggle
              label="Isolation mode"
              checked={view.isolate}
              onChange={(next) => setView({ isolate: next })}
            />
          </Section>
        </div>
      </div>
    );
  }

  const def = selectedDefs[0];
  if (!def) return null;
  const part = parts[def.id];
  const provenance = geometryProvenance(def);
  const asset = assetForPart(def);
  const dims = getPartDimensions(def.id);
  const triangles = getPartTriangleCount(def.id);
  const parentDef = def.parentId ? PART_BY_ID.get(def.parentId) : null;
  const parentInstalled = def.parentId ? Boolean(parts[def.parentId]?.isInstalled) : null;
  const children = [...PART_BY_ID.values()].filter((p) => p.parentId === def.id);
  const childInstalled = children.filter((c) => parts[c.id]?.isInstalled).length;
  const missingParentIssue = Boolean(def.parentId && part.isInstalled && parentDef && !parentInstalled);

  const setVec = (field: "position" | "rotation" | "scale", axis: number, value: number) => {
    const current = [...part[field]] as [number, number, number];
    current[axis] = value;
    updateTransform(def.id, { [field]: current });
  };

  const deg = (rad: number) => (rad * 180) / Math.PI;

  return (
    <div className="flex h-full min-h-0 flex-col bg-ink-900">
      <div className="panel-scroll min-h-0 flex-1 pb-8">
        <div className="border-b border-line/70 px-3.5 py-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-[15px] font-semibold leading-tight tracking-tight text-fg" data-testid="text-component-name">
                {def.name}
              </h2>
              <p className="mt-1 break-all font-mono text-[10px] text-fg-faint" data-testid="text-component-id">
                {def.id}
              </p>
            </div>
            <span
              className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wide ${
                part.isInstalled ? "border-ok/30 bg-ok/10 text-ok" : "border-warn/30 bg-warn/10 text-warn"
              }`}
            >
              {part.isInstalled ? "Installed" : "Missing"}
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="rounded border border-line px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wide text-fg-muted">
              {CATEGORY_NAME[def.category]}
            </span>
            {missingParentIssue ? (
              <span className="rounded border border-warn/40 bg-warn/10 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wide text-warn">
                Parent missing
              </span>
            ) : null}
            {!part.isVisible && part.isInstalled ? (
              <span className="rounded border border-line px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wide text-fg-faint">
                Hidden
              </span>
            ) : null}
          </div>
          <p className="mt-2.5 text-[12px] leading-relaxed text-fg-muted">{def.description}</p>
        </div>

        <Section
          title="Transform · aircraft datum"
          aside={
            <span className="font-mono text-[9px] text-fg-faint">
              {view.gizmoMode === "translate" ? "move" : view.gizmoMode === "rotate" ? "rotate" : "scale"}
            </span>
          }
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-wide text-fg-faint">Position · m</span>
            <GhostButton
              onClick={() => setView({ isolate: !view.isolate })}
              className="!h-6"
              testId="button-isolate"
            >
              <Focus size={11} /> {view.isolate ? "Exit isolate" : "Isolate"}
            </GhostButton>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {(["X", "Y", "Z"] as const).map((axis, i) => (
              <NumberInput
                key={`p-${axis}`}
                label={axis}
                value={part.position[i]}
                step={0.1}
                onCommit={(v) => setVec("position", i, v)}
                testId={`input-position-${axis.toLowerCase()}`}
              />
            ))}
          </div>
          <p className="mb-1 mt-3 font-mono text-[10px] uppercase tracking-wide text-fg-faint">Rotation · deg</p>
          <div className="grid grid-cols-3 gap-1.5">
            {(["X", "Y", "Z"] as const).map((axis, i) => (
              <NumberInput
                key={`r-${axis}`}
                label={axis}
                value={deg(part.rotation[i])}
                step={0.5}
                onCommit={(v) => setVec("rotation", i, (v * Math.PI) / 180)}
                testId={`input-rotation-${axis.toLowerCase()}`}
              />
            ))}
          </div>
          <p className="mb-1 mt-3 font-mono text-[10px] uppercase tracking-wide text-fg-faint">Scale</p>
          <div className="grid grid-cols-3 gap-1.5">
            {(["X", "Y", "Z"] as const).map((axis, i) => (
              <NumberInput
                key={`s-${axis}`}
                label={axis}
                value={part.scale[i]}
                step={0.02}
                onCommit={(v) => setVec("scale", i, Math.max(0.05, v))}
                testId={`input-scale-${axis.toLowerCase()}`}
              />
            ))}
          </div>
        </Section>

        <Section title="Assembly state">
          <Toggle
            label="Visible in viewport"
            checked={part.isVisible}
            onChange={(next) => setVisibility([def.id], next)}
            disabled={!part.isInstalled}
            testId="toggle-component-visible"
          />
          <Toggle
            label="Isolation mode"
            checked={view.isolate}
            onChange={(next) => setView({ isolate: next })}
            testId="toggle-isolate"
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            <GhostButton onClick={() => toggleInstalled(def.id)} testId="button-toggle-installed">
              {part.isInstalled ? (
                <>
                  <Minus size={12} /> Remove from assembly
                </>
              ) : (
                <>
                  <Plus size={12} /> Add to assembly
                </>
              )}
            </GhostButton>
          </div>
        </Section>

        <Section title="Relationships">
          <dl className="space-y-1.5 text-[12px]">
            <div className="flex items-start justify-between gap-2">
              <dt className="text-fg-muted">Parent</dt>
              <dd className="text-right">
                {parentDef ? (
                  <button
                    type="button"
                    onClick={() => select(parentDef.id)}
                    className="text-fg/90 hover:text-accent-glow hover:underline"
                  >
                    {parentDef.name}
                    <span className={`ml-1 font-mono text-[9px] ${parentInstalled ? "text-ok" : "text-warn"}`}>
                      {parentInstalled ? "installed" : "missing"}
                    </span>
                  </button>
                ) : (
                  <span className="font-mono text-[11px] text-fg-faint">— root component</span>
                )}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-fg-muted">Children</dt>
              <dd className="font-mono text-[11px] text-fg">
                {children.length ? `${childInstalled}/${children.length} installed` : "—"}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-fg-muted">Connection points</dt>
              <dd className="font-mono text-[11px] text-fg">{def.connectionPoints.length}</dd>
            </div>
          </dl>
        </Section>

        <Section
          title="Connection points"
          aside={
            <span className="font-mono text-[9px] text-fg-faint">
              {view.snap ? "snap on" : "snap off"}
            </span>
          }
        >
          {def.connectionPoints.length ? (
            <ul className="space-y-1.5">
              {def.connectionPoints.map((cp) => (
                <li key={cp.id} className="rounded border border-line/60 bg-ink-850/60 px-2 py-1.5">
                  <p className="text-[11px] text-fg/90">{cp.label}</p>
                  <p className="font-mono text-[9px] text-fg-faint">
                    {cp.position.map((n) => n.toFixed(2)).join(", ")} m
                    {cp.matesWith ? ` · mates ${cp.matesWith}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[11px] text-fg-faint">No connection points defined for this component.</p>
          )}
          <p className="mt-2 text-[10px] leading-relaxed text-fg-faint">
            Move a component with the translate gizmo near a mating point to snap it. Snapping is a placement aid, not
            a structural verification.
          </p>
        </Section>

        <Section
          title="Geometry provenance"
          aside={
            <span
              className={`rounded border px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wide ${
                provenance === "validated-engineering"
                  ? "border-ok/35 bg-ok/10 text-ok"
                  : provenance === "dimensional-cad"
                    ? "border-accent/35 bg-accent/10 text-accent-glow"
                    : "border-line bg-white/[0.02] text-fg-muted"
              }`}
              data-testid="text-geometry-tier"
            >
              {provenanceLabel(provenance)}
            </span>
          }
        >
          <p className="text-[11px] leading-relaxed text-fg-muted">
            {def.geometrySource ??
              "Procedural geometry generated from conceptual stations and planforms. Not a CAD or validated engineering definition."}
          </p>
          <dl className="mt-2 space-y-1 text-[11px]">
            <div className="flex justify-between gap-2">
              <dt className="text-fg-faint">Nominal bounds · m</dt>
              <dd className="font-mono text-fg-muted" data-testid="text-geometry-dimensions">
                {dims[0].toFixed(2)} × {dims[1].toFixed(2)} × {dims[2].toFixed(2)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-fg-faint">Triangles · LOD0</dt>
              <dd className="font-mono text-fg-muted">{triangles.toLocaleString()}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-fg-faint">LOD assets</dt>
              <dd className="font-mono text-fg-muted">
                {asset ? `${asset.low ? "LOD0 + LOD1" : "LOD0"} registered` : "Procedural single LOD"}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-fg-faint">Asset source</dt>
              <dd className="text-right font-mono text-[10px] text-fg-muted">{asset?.source ?? "Not supplied"}</dd>
            </div>
            {def.geometryRevision ? (
              <div className="flex justify-between gap-2">
                <dt className="text-fg-faint">Revision</dt>
                <dd className="font-mono text-fg-muted">{def.geometryRevision}</dd>
              </div>
            ) : null}
          </dl>
          <p className="mt-2 text-[10px] leading-relaxed text-fg-faint">
            Bounds are mesh extents in the component local frame. They are not drawing tolerances and do not establish
            dimensional conformity.
          </p>
        </Section>

        <Section title="Engineering metadata">
          <dl className="space-y-1 text-[11px]">
            <div className="flex justify-between gap-2">
              <dt className="text-fg-faint">Material reference</dt>
              <dd className="text-right text-fg-muted">{def.metadata.materialRef}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="shrink-0 text-fg-faint">Structural role</dt>
              <dd className="text-right text-fg-muted">{def.metadata.structuralRole}</dd>
            </div>
          </dl>
          <div className="mt-2 flex flex-wrap gap-1">
            {def.metadata.plannedChecks.map((c) => (
              <span key={c} className="rounded border border-line/70 px-1.5 py-0.5 font-mono text-[9px] text-fg-faint">
                planned · {c}
              </span>
            ))}
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-fg-faint">
            Descriptive reference data only. The studio computes no mass, CG, stress, fatigue or aerodynamic values,
            and this model is not a certified engineering representation.
          </p>
        </Section>
      </div>
    </div>
  );
}
