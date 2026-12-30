import { defineWidget } from "@richardwooding/tvshell-widget-sdk";
import { OpenMeteo, PlaceNotFound, readSettings, type Forecast } from "./api";
import { CSS, layout, renderForecast, renderMessage, type Box } from "./view";

const REFRESH_MS = 30 * 60 * 1000;

export default defineWidget({
  mount(root, ctx) {
    const style = document.createElement("style");
    style.textContent = CSS;
    document.head.append(style);

    const api = new OpenMeteo((url) => ctx.fetch(url));
    let box: Box = { width: ctx.size?.width ?? 0, height: ctx.size?.height ?? 0 };
    let data: Forecast | null = null;
    let dataKey = "";
    let message = "Loading…";
    let timer: ReturnType<typeof setInterval> | undefined;
    let visible = true;
    let seq = 0;

    const keyOf = () => JSON.stringify(readSettings(ctx.settings));

    function draw() {
      const s = readSettings(ctx.settings);
      const l = layout(box, s.days);
      if (data) renderForecast(root, data, l);
      else renderMessage(root, message, l);
    }

    async function refresh() {
      const id = ++seq;
      const key = keyOf();
      try {
        const f = await api.forecast(readSettings(ctx.settings));
        if (id !== seq) return;
        data = f;
        dataKey = key;
      } catch (e) {
        if (id !== seq) return;
        // Keep showing the last forecast for the same settings if a refresh
        // fails; otherwise say what went wrong.
        if (!data || dataKey !== key) {
          data = null;
          message =
            e instanceof PlaceNotFound
              ? e.message
              : e instanceof Error && e.message === "Set a place in the editor"
                ? e.message
                : "Couldn't load forecast";
        }
      }
      draw();
    }

    function schedule() {
      clearInterval(timer);
      timer = undefined;
      if (visible) timer = setInterval(() => void refresh(), REFRESH_MS);
    }

    draw();
    void refresh();
    schedule();

    const offs = [
      ctx.onSettings(() => {
        if (keyOf() !== dataKey) {
          data = null;
          message = "Loading…";
          draw();
        }
        void refresh();
      }),
      ctx.onSize((s) => {
        box = { width: s.width, height: s.height };
        draw();
      }),
      ctx.onVisibility((v) => {
        visible = v;
        if (v) void refresh();
        schedule();
      }),
    ];

    return () => {
      clearInterval(timer);
      offs.forEach((off) => off());
      style.remove();
    };
  },
});
