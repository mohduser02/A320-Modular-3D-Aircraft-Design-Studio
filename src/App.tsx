import { useEffect, useState } from "react";
import { X } from "lucide-react";
import ComponentTree from "./components/ComponentTree";
import PropertiesPanel from "./components/PropertiesPanel";
import StatusBar from "./components/StatusBar";
import Toolbar, { type DialogKind } from "./components/Toolbar";
import Viewport from "./components/Viewport";
import {
  AddPartsDialog,
  ExportDialog,
  LoadDialog,
  RenderSettingsDialog,
  SaveDialog,
  ValidationDialog,
} from "./components/dialogs";
import { getSnapshot, useStudioStore } from "./store/useStudioStore";
import { newProjectId, seedIfEmpty } from "./store/projectStorage";

type MobilePanel = "tree" | "props" | null;

export default function App() {
  const [dialog, setDialog] = useState<DialogKind>(null);
  const [mobilePanel, setMobilePanel] = useState<MobilePanel>(null);

  const selected = useStudioStore((s) => s.selected);
  const toast = useStudioStore((s) => s.toast);
  const undo = useStudioStore((s) => s.undo);
  const redo = useStudioStore((s) => s.redo);
  const removeSelected = useStudioStore((s) => s.removeSelected);
  const select = useStudioStore((s) => s.select);

  useEffect(() => {
    const snapshot = getSnapshot();
    snapshot.name = "A320 Reference Assembly";
    seedIfEmpty({
      id: newProjectId(),
      name: snapshot.name,
      savedAt: Date.now(),
      snapshot,
    });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        Boolean(target) &&
        (target!.tagName === "INPUT" ||
          target!.tagName === "TEXTAREA" ||
          target!.tagName === "SELECT" ||
          target!.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        if (typing) return;
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (typing || dialog) return;
      if (e.key === "Delete" || e.key === "Backspace") {
        if (selected.length) {
          e.preventDefault();
          removeSelected();
        }
        return;
      }
      if (e.key === "Escape") select(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dialog, selected.length, undo, redo, removeSelected, select]);

  const openAdd = () => setDialog("add");
  const treePanel = <ComponentTree onOpenAdd={openAdd} />;
  const propsPanel = <PropertiesPanel onOpenValidation={() => setDialog("validation")} />;

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-ink-950 text-fg">
      <Toolbar
        onOpenDialog={setDialog}
        onToggleTree={() => setMobilePanel((p) => (p === "tree" ? null : "tree"))}
        onToggleProps={() => setMobilePanel((p) => (p === "props" ? null : "props"))}
      />

      <main className="flex min-h-0 flex-1">
        <aside className="hidden w-[286px] shrink-0 border-r border-line lg:block xl:w-[300px]" aria-label="Aircraft components">
          {treePanel}
        </aside>
        <section className="relative min-w-0 flex-1" aria-label="3D viewport">
          <Viewport onOpenAdd={openAdd} />
        </section>
        <aside
          className="hidden w-[318px] shrink-0 border-l border-line xl:block 2xl:w-[342px]"
          aria-label="Component properties"
        >
          {propsPanel}
        </aside>
      </main>

      <StatusBar onOpenValidation={() => setDialog("validation")} />

      {mobilePanel ? (
        <div className="fixed inset-0 z-50 xl:hidden">
          <button
            type="button"
            aria-label="Close panel"
            className="absolute inset-0 bg-black/60"
            onClick={() => setMobilePanel(null)}
            tabIndex={-1}
          />
          <aside
            className={`absolute top-0 h-full border-line bg-ink-900 shadow-2xl ${
              mobilePanel === "tree" ? "left-0 w-[88vw] max-w-[340px] border-r" : "right-0 w-[90vw] max-w-[380px] border-l"
            }`}
            aria-label={mobilePanel === "tree" ? "Aircraft components" : "Component properties"}
          >
            <div className="flex h-9 items-center gap-1 border-b border-line px-2">
              <button
                type="button"
                onClick={() => setMobilePanel("tree")}
                aria-pressed={mobilePanel === "tree"}
                className={`rounded px-2 py-1 font-mono text-[10px] uppercase tracking-wide ${
                  mobilePanel === "tree" ? "bg-accent/15 text-accent-glow" : "text-fg-muted hover:text-fg"
                }`}
              >
                Components
              </button>
              <button
                type="button"
                onClick={() => setMobilePanel("props")}
                aria-pressed={mobilePanel === "props"}
                className={`rounded px-2 py-1 font-mono text-[10px] uppercase tracking-wide ${
                  mobilePanel === "props" ? "bg-accent/15 text-accent-glow" : "text-fg-muted hover:text-fg"
                }`}
              >
                Properties
              </button>
              <button
                type="button"
                onClick={() => setMobilePanel(null)}
                aria-label="Close panel"
                className="ml-auto inline-flex h-7 w-7 items-center justify-center rounded text-fg-muted hover:bg-white/[0.05] hover:text-fg"
              >
                <X size={14} />
              </button>
            </div>
            <div className="h-[calc(100%-2.25rem)]">{mobilePanel === "tree" ? treePanel : propsPanel}</div>
          </aside>
        </div>
      ) : null}

      {toast ? (
        <div className="toast" role="status" aria-live="polite" data-tone={toast.tone ?? "info"} data-testid="toast">
          {toast.message}
        </div>
      ) : null}

      {dialog === "add" ? <AddPartsDialog onClose={() => setDialog(null)} /> : null}
      {dialog === "render" ? <RenderSettingsDialog onClose={() => setDialog(null)} /> : null}
      {dialog === "save" ? <SaveDialog onClose={() => setDialog(null)} /> : null}
      {dialog === "load" ? <LoadDialog onClose={() => setDialog(null)} /> : null}
      {dialog === "export" ? <ExportDialog onClose={() => setDialog(null)} /> : null}
      {dialog === "validation" ? <ValidationDialog onClose={() => setDialog(null)} /> : null}
    </div>
  );
}
