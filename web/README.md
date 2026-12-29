# Interactive Hover Web Profile (`web/`)

Static HTML + CSS + ES Module JavaScript profile that reuses `profile/config.json`, `profile/data/github.json`, and `profile/avatar.jpg` via `node profile/build-web.mjs`.

## Deploy
- **Vercel:** Import this repo in Vercel (uses `vercel.json` -> `outputDirectory: "web"` automatically, no build step needed).
- **GitHub Pages:** In GitHub repo **Settings → Pages → Source: GitHub Actions** (or serve the `web/` folder).
