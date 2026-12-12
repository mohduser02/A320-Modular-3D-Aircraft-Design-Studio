import { useEffect, useRef, useState } from "react";
import {
  Boxes,
  Droplets,
  Focus,
  Grid3x3,
  Home,
  Layers,
  Maximize2,
  Minimize2,
  ScanLine,
  Tags,
  Volume2,
  VolumeX,
  Wind,
} from "lucide-react";
import { SceneManager } from "../engine/SceneManager";
import { useStudioStore } from "../store/useStudioStore";
import type { CameraViewName } from "../types";
import { IconButton } from "./ui";

const VIEWS: Array<{ label: string; name: CameraViewName; testId: string }> = [
  { label: "ISO", name: "Isometric", testId: "view-iso" },
  { label: "FRONT", name: "Front", testId: "view-front" },
  { label: "REAR", name: "Rear", testId: "view-rear" },
  { label: "TOP", name: "Top", testId: "view-top" },
  { label: "BOTTOM", name: "Bottom", testId: "view-bottom" },
  { label: "LEFT", name: "Left", testId: "view-left" },
  { label: "RIGHT", name: "Right", testId: "view-right" },
];

export default function Viewport({ onOpenAdd }: { onOpenAdd: () => void }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const managerRef = useRef<SceneManager | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioNodesRef = useRef<OscillatorNode[]>([]);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [exhaustSound, setExhaustSound] = useState(false);

  const parts = useStudioStore((s) => s.parts);
  const view = useStudioStore((s) => s.view);
  const selected = useStudioStore((s) => s.selected);
  const cameraRequest = useStudioStore((s) => s.cameraRequest);

  useEffect(() => {
    if (!hostRef.current) return;
    const manager = new SceneManager(hostRef.current, {
      onSelect: (id, additive) => useStudioStore.getState().select(id, additive),
      onHover: () => undefined,
      onTransform: (id, patch) => useStudioStore.getState().dragTransform(id, patch),
      onTransformStart: () => useStudioStore.getState().beginTransform(),
      onTransformEnd: () => useStudioStore.getState().endTransform(),
      onCameraLabel: (label) => useStudioStore.getState().setCameraLabel(label),
      onSnap: (message) => useStudioStore.getState().showToast(message),
    });
    managerRef.current = manager;
    return () => {
      manager.dispose();
      managerRef.current = null;
    };
  }, []);

  useEffect(() => {
    managerRef.current?.sync(parts, view, selected);
  }, [parts, view, selected]);

  useEffect(() => {
    if (cameraRequest.seq === 0) return;
    managerRef.current?.applyCameraView(cameraRequest.view);
  }, [cameraRequest]);

  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const setView = useStudioStore((s) => s.setView);
  const requestCamera = useStudioStore((s) => s.requestCamera);
  const showToast = useStudioStore((s) => s.showToast);

  const installed = Object.values(parts).filter((p) => p.isInstalled).length;

  const stopExhaustSound = () => {
    for (const oscillator of audioNodesRef.current) {
      oscillator.stop();
      oscillator.disconnect();
    }
    audioNodesRef.current = [];
    const context = audioContextRef.current;
    audioContextRef.current = null;
    if (context && context.state !== "closed") void context.close();
  };

  const startExhaustSound = () => {
    if (!window.AudioContext) {
      showToast("Synthesized audio is not supported in this browser", "warn");
      return false;
    }
    try {
      const context = new window.AudioContext();
      const filter = context.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 180;
      const gain = context.createGain();
      gain.gain.setValueAtTime(0.022, context.currentTime);
      filter.connect(gain);
      gain.connect(context.destination);

      const low = context.createOscillator();
      low.type = "sawtooth";
      low.frequency.value = 48;
      low.connect(filter);
      low.start();

      const high = context.createOscillator();
      high.type = "sine";
      high.frequency.value = 71;
      high.connect(filter);
      high.start();

      audioContextRef.current = context;
      audioNodesRef.current = [low, high];
      void context.resume().catch(() => {
        showToast("Browser audio could not be started", "warn");
        stopExhaustSound();
        setExhaustSound(false);
      });
      return true;
    } catch {
      showToast("Could not start synthesized exhaust audio", "warn");
      return false;
    }
  };

  useEffect(() => {
    if (!view.exhaustLayer && exhaustSound) {
      stopExhaustSound();
      setExhaustSound(false);
    }
  }, [view.exhaustLayer, exhaustSound]);

  useEffect(() => () => stopExhaustSound(), []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) await shellRef.current?.requestFullscreen();
      else await document.exitFullscreen();
    } catch {
      showToast("Fullscreen is not available in this browser context", "warn");
    }
  };

  return (
    <div ref={shellRef} className="viewport-shell relative h-full w-full overflow-hidden bg-ink-950">
      <div ref={hostRef} className="absolute inset-0" />

      <div className="vp-overlay pointer-events-none absolute inset-0 z-10">
        <div className="pointer-events-auto absolute left-2 right-2 top-2 max-w-none lg:right-auto lg:max-w-[calc(100%-9rem)]">
          <div className="scroll-x flex items-center gap-0.5 rounded border border-line/80 bg-ink-900/85 p-0.5 backdrop-blur-sm">
            <span className="hidden pl-1.5 pr-1 font-mono text-[9px] uppercase tracking-[0.12em] text-fg-faint sm:inline">
              View
            </span>
            {VIEWS.map((v) => (
              <button
                key={v.name}
                type="button"
                onClick={() => requestCamera(v.name)}
                aria-pressed={view.cameraView === v.name}
                data-testid={v.testId}
                className={`shrink-0 rounded px-1.5 py-1 font-mono text-[9px] tracking-wide transition-colors ${
                  view.cameraView === v.name
                    ? "bg-accent/20 text-accent-glow"
                    : "text-fg-muted hover:bg-white/[0.05] hover:text-fg"
                }`}
              >
                {v.label}
              </button>
            ))}
            <span className="mx-0.5 h-5 w-px shrink-0 bg-line" aria-hidden="true" />
            <button
              type="button"
              onClick={() => setView({ fuelLayer: !view.fuelLayer })}
              aria-pressed={view.fuelLayer}
              data-testid="toggle-fuel-layer"
              className={`shrink-0 rounded px-1.5 py-1 font-mono text-[9px] tracking-wide transition-colors ${
                view.fuelLayer ? "bg-orange-400/20 text-orange-200" : "text-fg-muted hover:bg-white/[0.05] hover:text-fg"
              }`}
            >
              Fuel
            </button>
            <button
              type="button"
              onClick={() => setView({ hazardLayer: !view.hazardLayer })}
              aria-pressed={view.hazardLayer}
              data-testid="toggle-hazard-layer"
              className={`shrink-0 rounded px-1.5 py-1 font-mono text-[9px] tracking-wide transition-colors ${
                view.hazardLayer ? "bg-emerald-400/20 text-emerald-200" : "text-fg-muted hover:bg-white/[0.05] hover:text-fg"
              }`}
            >
              Hazards
            </button>
            <button
              type="button"
              onClick={() => setView({ exhaustLayer: !view.exhaustLayer })}
              aria-pressed={view.exhaustLayer}
              data-testid="toggle-exhaust-layer"
              className={`shrink-0 rounded px-1.5 py-1 font-mono text-[9px] tracking-wide transition-colors ${
                view.exhaustLayer ? "bg-orange-400/20 text-orange-200" : "text-fg-muted hover:bg-white/[0.05] hover:text-fg"
              }`}
            >
              Exhaust
            </button>
            {view.exhaustLayer ? (
              <button
                type="button"
                onClick={() => {
                  if (exhaustSound) {
                    stopExhaustSound();
                    setExhaustSound(false);
                  } else {
                    setExhaustSound(startExhaustSound());
                  }
                }}
                aria-pressed={exhaustSound}
                aria-label={exhaustSound ? "Mute synthesized exhaust sound" : "Play synthesized exhaust sound"}
                title={exhaustSound ? "Mute synthesized exhaust sound" : "Play synthesized exhaust sound"}
                data-testid="toggle-exhaust-sound"
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded transition-colors ${
                  exhaustSound ? "bg-orange-400/20 text-orange-200" : "text-fg-muted hover:bg-white/[0.05] hover:text-fg"
                }`}
              >
                {exhaustSound ? <Volume2 size={13} /> : <VolumeX size={13} />}
              </button>
            ) : null}
          </div>
        </div>

        {view.exhaustLayer ? (
          <div
            className="pointer-events-none absolute left-2 top-12 w-[min(260px,calc(100%-1rem))] rounded border border-orange-300/20 bg-ink-950/85 p-2.5 font-mono text-[10px] shadow-lg backdrop-blur-sm"
            aria-label="Illustrative exhaust visualization"
            data-testid="exhaust-readout"
          >
            <div className="flex items-center justify-between text-orange-100">
              <span className="flex items-center gap-1.5 uppercase tracking-[0.12em]">
                <Wind size={12} /> Exhaust flow
              </span>
              <span className="text-[8px] text-fg-faint">ILLUSTRATIVE</span>
            </div>
            <div className="mt-2 flex justify-between text-fg-muted">
              <span>Temperature</span>
              <span className="text-orange-100">850° → 450°C</span>
            </div>
            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-ink-700">
              <div className="exhaust-flow-bar h-full w-2/3 rounded-full" />
            </div>
            <div className="mt-2 flex justify-between text-fg-faint" aria-label="Plume distance in metres">
              <span>Distance</span>
              <span className="text-fg-muted">0 · 15 · 30 · 46 m</span>
            </div>
            <p className="mt-1 text-[8px] leading-relaxed text-fg-faint">
              Animated concept effect, not measured aircraft data.
            </p>
          </div>
        ) : null}

        <div className="pointer-events-auto absolute right-2 top-12 lg:top-2">
          <div className="flex items-center gap-0.5 rounded border border-line/80 bg-ink-900/85 p-0.5 backdrop-blur-sm">
            <IconButton
              label={view.showLabels ? "Hide component labels" : "Show component labels"}
              active={view.showLabels}
              onClick={() => setView({ showLabels: !view.showLabels })}
              testId="toggle-labels"
            >
              <Tags size={14} />
            </IconButton>
            <IconButton
              label={view.wireframe ? "Solid rendering" : "Wireframe rendering"}
              active={view.wireframe}
              onClick={() => setView({ wireframe: !view.wireframe })}
              testId="toggle-wireframe"
            >
              <Grid3x3 size={14} />
            </IconButton>
            <IconButton
              label={view.transparent ? "Disable transparency" : "Transparency mode"}
              active={view.transparent}
              onClick={() => setView({ transparent: !view.transparent })}
              testId="toggle-transparent"
            >
              <Droplets size={14} />
            </IconButton>
            <IconButton
              label={view.structureView ? "Solid exterior" : "Structure cutaway"}
              active={view.structureView}
              onClick={() => setView({ structureView: !view.structureView, transparent: false })}
              testId="toggle-structure-view"
            >
              <Layers size={14} />
            </IconButton>
            <IconButton
              label={view.section ? "Disable section view" : "Section view"}
              active={view.section}
              onClick={() => setView({ section: !view.section })}
              testId="toggle-section"
            >
              <ScanLine size={14} />
            </IconButton>
            <IconButton
              label={view.isolate ? "Show full assembly" : "Isolate and frame selection"}
              active={view.isolate}
              onClick={() => {
                const next = !view.isolate;
                setView({ isolate: next });
                if (next && selected.length) {
                  requestAnimationFrame(() => managerRef.current?.frameSelection(selected));
                }
              }}
              testId="toggle-isolate-viewport"
            >
              <Focus size={14} />
            </IconButton>
            <span className="mx-0.5 h-5 w-px bg-line" aria-hidden="true" />
            <IconButton label="Reset camera" onClick={() => requestCamera("Isometric")} testId="button-reset-camera">
              <Home size={14} />
            </IconButton>
            <IconButton
              label={isFullscreen ? "Exit fullscreen" : "Fullscreen viewport"}
              onClick={toggleFullscreen}
              testId="button-fullscreen"
            >
              {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            </IconButton>
          </div>
        </div>

        <div className="pointer-events-auto absolute bottom-2 left-2">
          <div className="rounded border border-line/80 bg-ink-900/85 px-2 py-1.5 backdrop-blur-sm">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setView({ exploded: !view.exploded })}
                aria-pressed={view.exploded}
                data-testid="toggle-exploded-viewport"
                className={`inline-flex items-center gap-1.5 rounded px-1 py-0.5 font-mono text-[10px] uppercase tracking-wide transition-colors ${
                  view.exploded ? "text-accent-glow" : "text-fg-muted hover:text-fg"
                }`}
              >
                <Boxes size={13} />
                Exploded
              </button>
              {view.exploded ? (
                <label className="flex items-center gap-2">
                  <span className="sr-only">Explosion intensity</span>
                  <input
                    type="range"
                    className="range w-24"
                    min={0}
                    max={2}
                    step={0.05}
                    value={view.explodeIntensity}
                    onChange={(e) => setView({ explodeIntensity: Number(e.target.value) })}
                    aria-label="Explosion intensity"
                    data-testid="input-explode-intensity"
                  />
                  <span className="w-8 font-mono text-[9px] text-fg-faint">{Math.round(view.explodeIntensity * 100)}%</span>
                </label>
              ) : null}
            </div>
          </div>
        </div>

        <div className="pointer-events-auto absolute bottom-2 right-2">
          <div className="flex items-center gap-2 rounded border border-line/80 bg-ink-900/85 px-1.5 py-1 backdrop-blur-sm">
            <div className="flex items-center gap-0.5" role="group" aria-label="Transform gizmo mode">
              {(["translate", "rotate", "scale"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setView({ gizmoMode: mode })}
                  aria-pressed={view.gizmoMode === mode}
                  data-testid={`gizmo-${mode}`}
                  className={`rounded px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wide transition-colors ${
                    view.gizmoMode === mode ? "bg-accent/20 text-accent-glow" : "text-fg-faint hover:text-fg"
                  }`}
                >
                  {mode === "translate" ? "Move" : mode === "rotate" ? "Rotate" : "Scale"}
                </button>
              ))}
            </div>
            <span className="h-4 w-px bg-line" aria-hidden="true" />
            <button
              type="button"
              onClick={() => setView({ snap: !view.snap })}
              aria-pressed={view.snap}
              data-testid="toggle-snap"
              title="Snap to connection points"
              className={`rounded px-1 py-0.5 font-mono text-[9px] uppercase tracking-wide transition-colors ${
                view.snap ? "text-accent-glow" : "text-fg-faint hover:text-fg"
              }`}
            >
              Snap
            </button>
          </div>
        </div>

        {installed === 0 ? (
          <div className="pointer-events-auto absolute inset-0 flex items-center justify-center p-6">
            <div className="max-w-xs rounded border border-line bg-ink-900/95 p-4 text-center">
              <p className="text-[13px] font-medium text-fg">No components installed</p>
              <p className="mt-1 text-[11px] leading-relaxed text-fg-muted">
                The assembly is empty. Add components from the library or reset the assembly.
              </p>
              <button
                type="button"
                onClick={onOpenAdd}
                className="mt-3 inline-flex h-7 items-center rounded border border-accent/60 bg-accent/20 px-2.5 text-[11px] text-accent-glow hover:bg-accent/30"
                data-testid="button-empty-add"
              >
                Add part
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
