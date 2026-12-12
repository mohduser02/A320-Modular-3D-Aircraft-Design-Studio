import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Eye, EyeOff, Minus, Plus, Search, X } from "lucide-react";
import { CATEGORIES, PART_DEFS } from "../data/catalog";
import { useStudioStore } from "../store/useStudioStore";
import type { CategoryId } from "../types";

type Filter = "all" | "installed" | "missing";

export default function ComponentTree({ onOpenAdd }: { onOpenAdd: () => void }) {
  const parts = useStudioStore((s) => s.parts);
  const selected = useStudioStore((s) => s.selected);
  const select = useStudioStore((s) => s.select);
  const setVisibility = useStudioStore((s) => s.setVisibility);
  const toggleInstalled = useStudioStore((s) => s.toggleInstalled);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [collapsed, setCollapsed] = useState<Set<CategoryId>>(new Set());

  const installedCount = PART_DEFS.filter((p) => parts[p.id]?.isInstalled).length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return PART_DEFS.filter((p) => {
      const state = parts[p.id];
      if (filter === "installed" && !state?.isInstalled) return false;
      if (filter === "missing" && state?.isInstalled) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [parts, search, filter]);

  const toggleCollapse = (id: CategoryId) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="flex h-full min-h-0 flex-col bg-ink-900">
      <div className="border-b border-line px-3 pb-2.5 pt-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="divider-label">Aircraft components</h2>
            <p className="mt-0.5 font-mono text-[11px] text-fg-faint">
              {installedCount}/{PART_DEFS.length} installed
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAdd}
            className="inline-flex h-7 items-center gap-1 rounded border border-line px-2 text-[11px] text-fg-muted transition-colors hover:border-accent/50 hover:text-accent-glow"
            data-testid="button-tree-add-part"
          >
            <Plus size={13} />
            Add
          </button>
        </div>

        <div className="relative mt-2.5">
          <Search size={13} className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-fg-faint" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, id, system"
            aria-label="Search components"
            data-testid="input-search-components"
            className="field-input !pl-7 !pr-7 !font-sans"
          />
          {search ? (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setSearch("")}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 text-fg-faint hover:text-fg"
            >
              <X size={12} />
            </button>
          ) : null}
        </div>

        <div className="mt-2 flex items-center gap-1" role="group" aria-label="Filter components">
          {(["all", "installed", "missing"] as Filter[]).map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
              data-testid={`filter-${f}`}
              className={`rounded px-2 py-[3px] font-mono text-[10px] uppercase tracking-wide transition-colors ${
                filter === f ? "bg-accent/15 text-accent-glow" : "text-fg-faint hover:bg-white/[0.04] hover:text-fg-muted"
              }`}
            >
              {f}
            </button>
          ))}
          <span className="ml-auto font-mono text-[10px] text-fg-faint">{filtered.length}</span>
        </div>
      </div>

      <div className="panel-scroll min-h-0 flex-1 pb-6" data-testid="component-tree">
        {CATEGORIES.map((cat) => {
          const items = filtered.filter((p) => p.category === cat.id);
          if (!items.length) return null;
          const catInstalled = items.filter((p) => parts[p.id]?.isInstalled).length;
          const open = !collapsed.has(cat.id);
          return (
            <div key={cat.id} className="border-b border-line/50">
              <button
                type="button"
                onClick={() => toggleCollapse(cat.id)}
                aria-expanded={open}
                data-testid={`category-${cat.id}`}
                className="flex w-full items-center gap-1.5 px-2.5 py-2 text-left transition-colors hover:bg-white/[0.03]"
              >
                {open ? <ChevronDown size={12} className="text-fg-faint" /> : <ChevronRight size={12} className="text-fg-faint" />}
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-fg-muted">{cat.name}</span>
                <span className="ml-auto font-mono text-[10px] text-fg-faint">
                  {catInstalled}/{items.length}
                </span>
              </button>
              {open ? (
                <ul role="list" className="pb-1">
                  {items.map((part) => {
                    const state = parts[part.id];
                    const isSelected = selected.includes(part.id);
                    const installed = Boolean(state?.isInstalled);
                    const visible = Boolean(state?.isVisible);
                    return (
                      <li key={part.id}>
                        <div
                          className="tree-row group flex items-center gap-1 py-[3px] pl-5 pr-1.5"
                          data-selected={isSelected}
                        >
                          <button
                            type="button"
                            onClick={(e) => select(part.id, e.shiftKey || e.metaKey || e.ctrlKey)}
                            className="min-w-0 flex-1 text-left"
                            data-testid={`tree-item-${part.id}`}
                            aria-pressed={isSelected}
                          >
                            <span className="flex items-center gap-1.5">
                              <span
                                aria-hidden="true"
                                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                  installed ? (visible ? "bg-ok/80" : "bg-fg-faint") : "border border-warn/60 bg-transparent"
                                }`}
                              />
                              <span
                                className={`truncate text-[12px] leading-tight ${
                                  installed ? "text-fg/90" : "text-fg-faint"
                                }`}
                                title={part.name}
                              >
                                {part.name}
                              </span>
                            </span>
                            <span className="ml-[12px] block truncate font-mono text-[9px] leading-tight text-fg-faint/80">
                              {part.id}
                            </span>
                          </button>
                          {installed ? (
                            <button
                              type="button"
                              onClick={() => setVisibility([part.id], !visible)}
                              aria-label={visible ? `Hide ${part.name}` : `Show ${part.name}`}
                              title={visible ? "Hide component" : "Show component"}
                              data-testid={`button-visibility-${part.id}`}
                              className="hidden h-5 w-5 shrink-0 items-center justify-center rounded text-fg-faint hover:bg-white/[0.06] hover:text-fg group-hover:flex focus-visible:flex"
                            >
                              {visible ? <Eye size={12} /> : <EyeOff size={12} />}
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => toggleInstalled(part.id)}
                            aria-label={installed ? `Remove ${part.name} from assembly` : `Add ${part.name} to assembly`}
                            title={installed ? "Remove from assembly" : "Add to assembly"}
                            data-testid={`button-install-${part.id}`}
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded transition-colors ${
                              installed
                                ? "text-fg-faint/70 hover:bg-bad/10 hover:text-bad"
                                : "text-warn/80 hover:bg-warn/10 hover:text-warn"
                            }`}
                          >
                            {installed ? <Minus size={12} /> : <Plus size={12} />}
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </div>
          );
        })}
        {!filtered.length ? (
          <p className="px-4 py-6 text-center text-[12px] text-fg-faint">No components match this search or filter.</p>
        ) : null}
      </div>
    </div>
  );
}
