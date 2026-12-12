import { useEffect, useState } from "react";
import {
  Boxes,
  Download,
  FilePlus2,
  FolderOpen,
  Minus,
  PanelLeft,
  PanelRight,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Undo2,
} from "lucide-react";
import { useStudioStore } from "../store/useStudioStore";
import { IconButton, ToolButton } from "./ui";

export type DialogKind = "save" | "load" | "export" | "add" | "render" | "validation" | null;

export default function Toolbar({
  onOpenDialog,
  onToggleTree,
  onToggleProps,
}: {
  onOpenDialog: (kind: DialogKind) => void;
  onToggleTree: () => void;
  onToggleProps: () => void;
}) {
  const projectName = useStudioStore((s) => s.projectName);
  const setName = useStudioStore((s) => s.setName);
  const past = useStudioStore((s) => s.past.length);
  const future = useStudioStore((s) => s.future.length);
  const selected = useStudioStore((s) => s.selected);
  const view = useStudioStore((s) => s.view);
  const newProject = useStudioStore((s) => s.newProject);
  const resetAssembly = useStudioStore((s) => s.resetAssembly);
  const removeSelected = useStudioStore((s) => s.removeSelected);
  const undo = useStudioStore((s) => s.undo);
  const redo = useStudioStore((s) => s.redo);
  const setView = useStudioStore((s) => s.setView);
  const showToast = useStudioStore((s) => s.showToast);

  const [draft, setDraft] = useState(projectName);
  useEffect(() => setDraft(projectName), [projectName]);

  const commitName = () => {
    const next = draft.trim();
    if (next && next !== projectName) setName(next);
    else setDraft(projectName);
  };

  return (
    <header className="flex h-[50px] shrink-0 items-center gap-2 border-b border-line bg-ink-900 px-2.5">
      <div className="flex min-w-0 items-center gap-2.5 pr-1">
        <div className="flex h-7 items-center gap-1.5 border-r border-line pr-2.5">
          <span className="font-mono text-[13px] font-semibold tracking-tight text-fg">A320</span>
          <span className="hidden font-mono text-[9px] uppercase leading-none tracking-[0.16em] text-fg-faint md:inline">
            Design
            <br />
            Studio
          </span>
        </div>
        <input
          aria-label="Project name"
          title="Project name"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commitName}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
          data-testid="input-project-name"
          className="h-7 w-[128px] min-w-0 rounded border border-transparent bg-transparent px-1 text-[12px] font-medium text-fg-muted hover:border-line focus:border-line-strong focus:bg-ink-850 focus:text-fg focus:outline-none sm:w-[170px]"
        />
      </div>

      <div className="scroll-x flex min-w-0 flex-1 items-center gap-0.5">
        <ToolButton
          label="New project"
          text="New"
          icon={<FilePlus2 size={15} />}
          onClick={() => {
            newProject();
            showToast("New configuration created");
          }}
          testId="button-new-project"
        />
        <ToolButton label="Save project" text="Save" icon={<Save size={15} />} onClick={() => onOpenDialog("save")} testId="button-save-project" />
        <ToolButton label="Load project" text="Open" icon={<FolderOpen size={15} />} onClick={() => onOpenDialog("load")} testId="button-load-project" />
        <span className="mx-1 h-5 w-px shrink-0 bg-line" aria-hidden="true" />
        <ToolButton label="Undo" text="Undo" icon={<Undo2 size={15} />} onClick={undo} disabled={!past} testId="button-undo" />
        <ToolButton label="Redo" text="Redo" icon={<Redo2 size={15} />} onClick={redo} disabled={!future} testId="button-redo" />
        <ToolButton
          label="Reset assembly"
          text="Reset"
          icon={<RotateCcw size={15} />}
          onClick={() => {
            resetAssembly();
            showToast("Assembly reset to reference configuration");
          }}
          testId="button-reset-assembly"
        />
        <span className="mx-1 h-5 w-px shrink-0 bg-line" aria-hidden="true" />
        <ToolButton label="Add part" text="Add part" icon={<Plus size={15} />} onClick={() => onOpenDialog("add")} testId="button-add-part" />
        <ToolButton
          label="Remove selected part"
          text="Remove"
          icon={<Minus size={15} />}
          onClick={() => {
            if (!selected.length) return;
            removeSelected();
            showToast(selected.length > 1 ? "Selected components removed" : "Component removed");
          }}
          disabled={!selected.length}
          testId="button-remove-part"
        />
        <ToolButton
          label="Exploded view"
          text="Exploded"
          icon={<Boxes size={15} />}
          active={view.exploded}
          onClick={() => setView({ exploded: !view.exploded })}
          testId="button-exploded"
        />
        <ToolButton
          label="Render settings"
          text="Render"
          icon={<SlidersHorizontal size={15} />}
          onClick={() => onOpenDialog("render")}
          testId="button-render-settings"
        />
        <ToolButton label="Export configuration" text="Export" icon={<Download size={15} />} onClick={() => onOpenDialog("export")} testId="button-export" />
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <IconButton label="Open component panel" onClick={onToggleTree} className="lg:hidden" testId="button-open-components">
          <PanelLeft size={16} />
        </IconButton>
        <IconButton
          label="Open properties panel"
          onClick={onToggleProps}
          className="xl:hidden"
          testId="button-open-properties"
        >
          <PanelRight size={16} />
        </IconButton>
        <span className="hidden items-center rounded border border-line px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-fg-faint xl:inline-flex">
          Concept · Phase 2
        </span>
      </div>
    </header>
  );
}
