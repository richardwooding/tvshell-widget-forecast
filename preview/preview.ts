// Mounts the widget at each manifest size with canned Open-Meteo data.
// Run `npx vite preview/` and open the printed URL.
import widget from "../src/index";
import manifest from "../tvshell-widget.json";
import { fakeFetch } from "../test/helpers";

const CELL_W = 1360 / 24;
const CELL_H = 768 / 14;
const GAP = 10;

const cases: { label: string; w: number; h: number; settings: Record<string, unknown> }[] = [
  ...manifest.sizes.map((s) => ({ label: `${s.w}×${s.h}`, w: s.w, h: s.h, settings: { days: 7 } })),
  { label: "12×4 Fahrenheit, 3 days", w: 12, h: 4, settings: { units: "fahrenheit", days: 3 } },
  { label: "8×4 unknown place", w: 8, h: 4, settings: { place: "Atlantis" } },
  { label: "6×6 unknown place", w: 6, h: 6, settings: { place: "Atlantis" } },
];

const grid = document.getElementById("grid")!;
for (const c of cases) {
  const width = Math.round(c.w * CELL_W - GAP);
  const height = Math.round(c.h * CELL_H - GAP);
  const fig = document.createElement("figure");
  const cap = document.createElement("figcaption");
  cap.textContent = `${c.label} (${width}×${height})`;
  const card = document.createElement("div");
  card.className = "card";
  card.style.width = `${width}px`;
  card.style.height = `${height}px`;
  const root = document.createElement("div");
  root.style.cssText = "width:100%;height:100%";
  card.append(root);
  fig.append(cap, card);
  grid.append(fig);
  const noop = () => () => {};
  widget.mount(root, {
    id: manifest.id,
    instanceId: c.label,
    settings: c.settings,
    theme: { accent: "#4af" },
    size: { w: c.w, h: c.h, width, height },
    interactive: false,
    onSettings: noop,
    onSize: noop,
    onFocus: noop,
    onEnter: noop,
    onExit: noop,
    onKey: noop,
    onVisibility: noop,
    exit() {},
    fetch: fakeFetch().fn,
    asset: (p: string) => p,
  });
}

// All icons, for a quick look.
import { icon } from "../src/icons";
const gallery = document.createElement("div");
gallery.className = "card";
gallery.style.cssText = "width:880px;height:110px;display:flex;gap:16px;align-items:center;padding:0 16px;box-sizing:border-box";
for (const k of ["sun", "moon", "cloud", "partly-day", "partly-night", "rain", "drizzle", "snow", "thunder", "fog"] as const) {
  const s = icon(k);
  s.style.cssText = "width:72px;height:72px";
  gallery.append(s);
}
grid.append(gallery);
