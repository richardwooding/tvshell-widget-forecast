import { afterEach, describe, expect, it, vi } from "vitest";
import widget from "../src/index";
import { layout, weekday } from "../src/view";
import { fakeFetch } from "./helpers";

type Cb = (v: any) => void;

function fakeCtx(settings: Record<string, unknown>, fetch: (u: string) => Promise<Response>, size = { w: 12, h: 4, width: 650, height: 200 }) {
  const subs: Record<string, Cb[]> = {};
  const on = (name: string) => (cb: Cb) => {
    (subs[name] ??= []).push(cb);
    return () => (subs[name] = subs[name].filter((c) => c !== cb));
  };
  const ctx = {
    id: "io.github.richardwooding.forecast",
    instanceId: "t",
    settings,
    theme: { accent: "#4af" },
    size,
    interactive: false,
    onSettings: on("settings"),
    onSize: on("size"),
    onFocus: on("focus"),
    onEnter: on("enter"),
    onExit: on("exit"),
    onKey: on("key"),
    onVisibility: on("visibility"),
    exit() {},
    fetch,
    asset: (p: string) => p,
  };
  const emit = (name: string, v?: unknown) => (subs[name] ?? []).forEach((c) => c(v));
  return { ctx, emit, subs };
}

const settle = () => new Promise((r) => setTimeout(r, 0));

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

async function mount(settings: Record<string, unknown>, opts: Parameters<typeof fakeFetch>[0] = {}, size?: any) {
  const root = document.createElement("div");
  document.body.append(root);
  const f = fakeFetch(opts);
  const c = fakeCtx(settings, f.fn, size);
  const cleanup = (await widget.mount(root, c.ctx as any)) as () => void;
  for (let i = 0; i < 5; i++) await settle();
  return { root, cleanup, ...f, ...c };
}

describe("mount", () => {
  it("renders the current weather and day columns", async () => {
    const { root, cleanup } = await mount({});
    expect(root.querySelector(".temp")?.textContent).toBe("16°");
    expect(root.querySelector(".cond")?.textContent).toBe("Clear");
    expect(root.querySelector(".place")?.textContent).toBe("Cape Town");
    expect(root.querySelector(".hilo")?.textContent).toBe("H 24°  L 15°");
    expect(root.querySelector(".now .icon")?.getAttribute("aria-label")).toBe("Clear");
    const days = root.querySelectorAll(".day");
    expect(days.length).toBeGreaterThanOrEqual(3);
    expect(days.length).toBeLessThanOrEqual(5);
    expect(days[0].querySelector(".wd")?.textContent).toBe(weekday("2026-12-31"));
    expect(days[0].querySelector(".hi")?.textContent).toBe("23°");
    expect(days[0].querySelector(".lo")?.textContent).toBe("17°");
    // 90% shows; 22% shows; 0% is hidden.
    expect(days[0].querySelector(".rain")?.textContent).toBe("90%");
    expect(days[1].querySelector(".rain")?.textContent).toBe("22%");
    expect(days[2].querySelector(".rain")?.classList.contains("none")).toBe(true);
    cleanup();
  });

  it("shows an error for an unknown place", async () => {
    const { root, cleanup } = await mount({ place: "Atlantis" });
    expect(root.querySelector(".msg")?.textContent).toBe("Couldn't find Atlantis");
    expect(root.querySelector(".day")).toBeNull();
    cleanup();
  });

  it("asks for a place when it's empty", async () => {
    const { root, cleanup } = await mount({ place: "" });
    expect(root.querySelector(".msg")?.textContent).toBe("Set a place in the editor");
    cleanup();
  });

  it("shows a readable message when the forecast fails", async () => {
    const { root, cleanup } = await mount({}, { forecastStatus: 500 });
    expect(root.querySelector(".msg")?.textContent).toBe("Couldn't load forecast");
    cleanup();
  });

  it("never puts fetched text into HTML", async () => {
    const evil = { results: [{ name: "<img src=x onerror=alert(1)>", latitude: 1, longitude: 2 }] };
    const { root, cleanup } = await mount({ place: "Evil" }, { places: { Evil: evil } });
    expect(root.querySelector("img")).toBeNull();
    expect(root.querySelector(".place")?.textContent).toBe("<img src=x onerror=alert(1)>");
    cleanup();
  });

  it("refetches when settings change", async () => {
    const { root, ctx, emit, calls, cleanup } = await mount({ place: "Cape Town" });
    (ctx as any).settings = { place: "Atlantis" };
    emit("settings", ctx.settings);
    for (let i = 0; i < 5; i++) await settle();
    expect(calls.some((u) => u.includes("name=Atlantis"))).toBe(true);
    expect(root.querySelector(".msg")?.textContent).toBe("Couldn't find Atlantis");
    cleanup();
  });

  it("uses the stacked layout on a square tile", async () => {
    const { root, cleanup } = await mount({}, {}, { w: 6, h: 6, width: 330, height: 300 });
    expect(root.querySelector(".fc")?.classList.contains("stack")).toBe(true);
    cleanup();
  });

  it("polls every 30 minutes only while visible", async () => {
    vi.useFakeTimers();
    const root = document.createElement("div");
    const f = fakeFetch();
    const c = fakeCtx({}, f.fn);
    const cleanup = (await widget.mount(root, c.ctx as any)) as () => void;
    await vi.advanceTimersByTimeAsync(0);
    const n0 = f.calls.length;
    await vi.advanceTimersByTimeAsync(30 * 60 * 1000);
    expect(f.calls.length).toBe(n0 + 1); // geocode is cached
    c.emit("visibility", false);
    await vi.advanceTimersByTimeAsync(2 * 60 * 60 * 1000);
    expect(f.calls.length).toBe(n0 + 1);
    c.emit("visibility", true);
    await vi.advanceTimersByTimeAsync(0);
    expect(f.calls.length).toBe(n0 + 2);
    cleanup();
    await vi.advanceTimersByTimeAsync(2 * 60 * 60 * 1000);
    expect(f.calls.length).toBe(n0 + 2);
  });
});

describe("layout", () => {
  it("fits more columns on wider tiles", () => {
    const narrow = layout({ width: 435, height: 200 }, 7);
    const mid = layout({ width: 650, height: 200 }, 7);
    const wide = layout({ width: 870, height: 200 }, 7);
    expect(narrow.mode).toBe("row");
    expect(narrow.cols).toBeGreaterThanOrEqual(2);
    expect(mid.cols).toBeGreaterThan(narrow.cols);
    expect(wide.cols).toBeGreaterThan(mid.cols);
  });
  it("never exceeds the days setting", () => {
    expect(layout({ width: 870, height: 200 }, 3).cols).toBe(3);
  });
});
