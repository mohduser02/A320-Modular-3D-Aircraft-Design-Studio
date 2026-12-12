import { AlertTriangle, CheckCircle2, Eye, Layers } from "lucide-react";
import { PART_BY_ID } from "../data/catalog";
import { assemblyIssues, assemblyStats, useStudioStore } from "../store/useStudioStore";

export default function StatusBar({ onOpenValidation }: { onOpenValidation: () => void }) {
  const parts = useStudioStore((s) => s.parts);
  const selected = useStudioStore((s) => s.selected);
  const view = useStudioStore((s) => s.view);
  const stats = assemblyStats(parts);
  const issues = assemblyIssues(parts);

  const selectedLabel =
    selected.length === 0
      ? "No selection"
      : selected.length === 1
        ? (PART_BY_ID.get(selected[0])?.name ?? selected[0])
        : `${selected.length} components selected`;

  return (
    <footer className="flex h-[30px] shrink-0 items-center gap-3 overflow-hidden border-t border-line bg-ink-900 px-3 font-mono text-[10px] text-fg-faint">
      <div className="flex min-w-0 items-center gap-1.5">
        <span className="hidden text-fg-faint/70 sm:inline">SEL</span>
        <span
          className="truncate text-fg-muted"
          data-testid="status-selected"
          title={selected.length > 1 ? selected.map((id) => PART_BY_ID.get(id)?.name ?? id).join(", ") : selectedLabel}
        >
          {selectedLabel}
        </span>
      </div>

      <span className="hidden h-3 w-px shrink-0 bg-line sm:block" aria-hidden="true" />

      <div className="flex shrink-0 items-center gap-2.5">
        <span className="flex items-center gap-1" title="Total components">
          <Layers size={11} className="text-fg-faint" aria-hidden="true" />
          <span data-testid="status-total">{stats.total} total</span>
        </span>
        <span className="flex items-center gap-1" title="Installed components">
          <Eye size={11} className="text-ok/80" aria-hidden="true" />
          <span className="text-fg-muted" data-testid="status-installed">
            {stats.installed} installed
          </span>
        </span>
        <span className="hidden items-center gap-1 sm:flex" title="Missing components">
          <span className="text-warn/80">{stats.missing} missing</span>
        </span>
      </div>

      <span className="hidden h-3 w-px shrink-0 bg-line md:block" aria-hidden="true" />

      <button
        type="button"
        onClick={onOpenValidation}
        className="hidden shrink-0 items-center gap-1.5 text-fg-muted transition-colors hover:text-fg md:flex"
        data-testid="button-status-completion"
      >
        <span className="text-fg-faint">ASM</span>
        <span className="relative h-1 w-16 overflow-hidden rounded bg-ink-700" aria-hidden="true">
          <span className="absolute inset-y-0 left-0 bg-accent/80" style={{ width: `${stats.completion * 100}%` }} />
        </span>
        <span data-testid="status-completion">{Math.round(stats.completion * 100)}%</span>
      </button>

      <span className="ml-auto hidden shrink-0 items-center gap-1 sm:flex" title="Camera view">
        <span className="text-fg-faint/70">CAM</span>
        <span className="text-fg-muted" data-testid="status-camera">
          {view.cameraView}
        </span>
      </span>

      <button
        type="button"
        onClick={onOpenValidation}
        className={`ml-auto hidden shrink-0 items-center gap-1 sm:ml-0 sm:flex ${
          issues.length ? "text-warn/90 hover:text-warn" : "text-ok/80 hover:text-ok"
        }`}
        data-testid="button-status-issues"
      >
        {issues.length ? <AlertTriangle size={11} aria-hidden="true" /> : <CheckCircle2 size={11} aria-hidden="true" />}
        {issues.length ? `${issues.length} issue${issues.length > 1 ? "s" : ""}` : "No parent issues"}
      </button>

      <span className="hidden shrink-0 text-fg-faint/60 xl:inline">Conceptual geometry · not certified</span>
    </footer>
  );
}
