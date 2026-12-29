import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT || 4173);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};

function buildReadmeHtml(theme) {
  const card = (name, alt, width, href = null) => {
    const img = `<img src="/profile/cards/${name}-${theme}.svg" alt="${alt}" style="width:${width};height:auto;display:inline-block;vertical-align:top;">`;
    return href ? `<a href="${href}" target="_blank" rel="noreferrer" style="text-decoration:none;display:inline-block;width:${width};">${img.replace(`width:${width}`, 'width:100%')}</a>` : img;
  };

  return `
    <div class="readme-sheet sheet-${theme}">
      <div class="row"><a href="https://it-wzinn.vercel.app" target="_blank" rel="noreferrer" style="display:block;text-decoration:none;">${card('header', 'WZINN Header', '100%')}</a></div>
      <div class="row tight">${card('marquee', 'Telemetry Marquee', '100%')}</div>
      <div class="row quad">
        ${card('link-1', 'GitHub', '23%', 'https://github.com/IT-Wzinn')}
        ${card('link-2', 'LinkedIn', '23%', 'https://www.linkedin.com/in/lu-quoc-vinh-25271b353/')}
        ${card('link-3', 'Email', '23%', 'mailto:vinh762873@gmail.com')}
        ${card('link-4', 'Portfolio', '23%', 'https://it-wzinn.vercel.app')}
      </div>
      <div class="row div-row">${card('divider-1', '', '100%')}</div>
      <div class="row">${card('about', 'About git log', '100%')}</div>
      <div class="row div-row">${card('divider-2', '', '100%')}</div>
      <div class="row">${card('stack', 'Tech Stack', '100%')}</div>
      <div class="row div-row">${card('divider-3', '', '100%')}</div>
      <div class="row pair">
        ${card('stats', 'GitHub Stats', '49%')}
        ${card('languages', 'Languages', '49%')}
      </div>
      <div class="row">${card('streak', 'Contribution Streak', '100%')}</div>
      <div class="row div-row">${card('divider-4', '', '100%')}</div>
      <div class="row">${card('projects-heading', 'Projects', '100%')}</div>
      <div class="row pair">
        ${card('project-1', 'Gather-Space', '49%', 'https://github.com/IT-Wzinn/Gather-Space')}
        ${card('project-2', 'Vending-Machine-Prototype', '49%', 'https://github.com/IT-Wzinn/Vending-Machine-Prototype')}
      </div>
      <div class="row pair">
        ${card('project-3', 'Project 3', '49%', 'https://github.com/IT-Wzinn')}
        ${card('project-4', 'Project 4', '49%', 'https://github.com/IT-Wzinn')}
      </div>
      <div class="row div-row">${card('divider-1', '', '100%')}</div>
      <div class="row">${card('footer', 'Footer', '100%')}</div>
    </div>
  `;
}

function buildPreviewPage() {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>IT-Wzinn — Motion Architecture Preview</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      background: #0d1117;
      color: #e6edf3;
      min-height: 100vh;
    }
    body.mode-light { background: #f6f8fa; color: #1f2328; }
    .topbar {
      position: sticky; top: 0; z-index: 20;
      display: flex; align-items: center; justify-content: space-between;
      padding: 12px 24px;
      border-bottom: 1px solid rgba(140,149,159,0.25);
      background: rgba(13,17,23,0.92);
      backdrop-filter: blur(8px);
    }
    body.mode-light .topbar { background: rgba(255,255,255,0.92); }
    .brand { font-weight: 700; font-size: 13px; letter-spacing: 0.08em; }
    .brand span { color: #e08b12; }
    .controls { display: flex; gap: 8px; }
    button {
      font: inherit; font-size: 12px; font-weight: 700;
      padding: 7px 14px; border-radius: 8px; cursor: pointer;
      border: 1px solid rgba(140,149,159,0.35);
      background: transparent; color: inherit;
    }
    button.active {
      background: #e08b12; color: #12100d; border-color: #e08b12;
    }
    .stage {
      padding: 28px 20px 60px;
      display: flex;
      justify-content: center;
      gap: 28px;
      flex-wrap: wrap;
    }
    .col { width: 100%; max-width: 896px; }
    .stage.side-by-side .col { max-width: 720px; flex: 1 1 600px; }
    .col-title {
      font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase;
      margin: 0 0 10px 4px; opacity: 0.7;
    }
    .readme-sheet {
      padding: 24px;
      border-radius: 12px;
      border: 1px solid rgba(140,149,159,0.28);
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .sheet-dark { background: #0d1117; }
    .sheet-light { background: #ffffff; }
    .row { width: 100%; text-align: center; }
    .row.tight { margin-top: -2px; }
    .row.div-row { margin: -4px 0; line-height: 0; }
    .row.pair { display: flex; justify-content: space-between; gap: 2%; }
    .row.quad { display: flex; justify-content: space-between; gap: 2%; }
    .hidden { display: none !important; }
  </style>
</head>
<body class="mode-dark">
  <div class="topbar">
    <div class="brand"><span>■</span> IT-WZINN · MOTION ARCHITECTURE PREVIEW (896px)</div>
    <div class="controls">
      <button id="btn-dark" class="active">Dark</button>
      <button id="btn-light">Light</button>
      <button id="btn-both">Side-by-Side</button>
    </div>
  </div>
  <div id="stage" class="stage">
    <div id="col-dark" class="col">
      <div class="col-title">Dark Mode — prefers-color-scheme: dark</div>
      ${buildReadmeHtml('dark')}
    </div>
    <div id="col-light" class="col hidden">
      <div class="col-title">Light Mode — prefers-color-scheme: light</div>
      ${buildReadmeHtml('light')}
    </div>
  </div>
  <script>
    const stage = document.getElementById('stage');
    const colDark = document.getElementById('col-dark');
    const colLight = document.getElementById('col-light');
    const btns = {
      dark: document.getElementById('btn-dark'),
      light: document.getElementById('btn-light'),
      both: document.getElementById('btn-both'),
    };
    function setMode(m) {
      Object.values(btns).forEach((b) => b.classList.remove('active'));
      btns[m].classList.add('active');
      document.body.className = m === 'light' ? 'mode-light' : 'mode-dark';
      stage.classList.toggle('side-by-side', m === 'both');
      colDark.classList.toggle('hidden', m === 'light');
      colLight.classList.toggle('hidden', m === 'dark');
    }
    btns.dark.onclick = () => setMode('dark');
    btns.light.onclick = () => setMode('light');
    btns.both.onclick = () => setMode('both');
  </script>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  if (urlPath === '/' || urlPath === '/preview.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(buildPreviewPage());
    return;
  }

  const safePath = path.normalize(path.join(ROOT_DIR, urlPath));
  if (!safePath.startsWith(ROOT_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  try {
    const data = await fs.readFile(safePath);
    const ext = path.extname(safePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
});

await fs.writeFile(path.join(__dirname, 'preview.html'), buildPreviewPage(), 'utf8');

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Preview server running at http://127.0.0.1:${PORT}/`);
});
