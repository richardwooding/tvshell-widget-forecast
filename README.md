# tvshell forecast widget

Today's weather and the next few days for one place, for the
[tvshell](https://github.com/richardwooding/tvshell) TV home screen. Data
from [Open-Meteo](https://open-meteo.com/); no API key needed.

It shows the current temperature large, with a condition icon and text, the
place name and today's high and low. Next to it (or below it on a square
tile) are day columns: weekday, icon, high, low, and the chance of rain when
it's 20% or more. As many days as fit the tile are shown, up to the **Days
ahead** setting. The icons are drawn in the widget as inline SVG.

![The widget at each size, with an error state and the icon set](docs/preview.png)

## Install

On the TV's admin page (`http://tvshell.local/admin/`), go to **Widgets** and
install:

```
richardwooding/tvshell-widget-forecast
```

Add `@v0.1.0` to pin a version. Then add it to the layout. Sizes: 12×4
(default), 8×4, 6×6 and 16×4.

## Settings

| Setting | Default | Notes |
| --- | --- | --- |
| Place name | Cape Town | Looked up with Open-Meteo's geocoding; the first match is used. |
| Latitude, Longitude | (empty) | Optional. Set both to skip the lookup; the place name is then just a label. |
| Days ahead | 5 | 3 to 7. Smaller tiles show fewer. |
| Units | celsius | Or fahrenheit. |

If the place can't be found, the tile says "Couldn't find …". The forecast
refreshes every 30 minutes while the home screen is showing, and not while
it's hidden.

## Privacy

The widget only talks to `geocoding-api.open-meteo.com` (to look up the place
name) and `api.open-meteo.com` (for the forecast), through the TV's proxy.
Requests carry the place name or coordinates and nothing else. Nothing is
stored on the TV beyond the settings you enter.

## Develop

`npm install`, then:

- `npm test` runs the unit and rendering tests (Vitest with happy-dom).
- `npm run pack` builds `widget.zip` and its checksum.
- `npx vite preview/` serves a page that mounts the widget at every size with
  canned data.

Releases are published by pushing a tag that matches `version` in
`tvshell-widget.json` (for example `v0.1.0`).

This repo started from
[tvshell-widget-template](https://github.com/richardwooding/tvshell-widget-template);
see [docs/widgets.md](https://github.com/richardwooding/tvshell/blob/main/docs/widgets.md)
for the manifest reference and the sandbox rules.

MIT licence.
