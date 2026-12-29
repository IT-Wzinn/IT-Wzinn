const PIXEL_FONT_5X7 = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

const LANG_SWATCHES = {
  light: ['#D97706', '#92400E', '#F0B04C', '#3B6E8C', '#6B5B95', '#4E7A5B', '#A85532'],
  dark: ['#FFC857', '#E08B12', '#9A5B0A', '#67B7DC', '#B39DDB', '#7BC496', '#EF8354'],
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

let state = { data: null, theme: 'dark', toastTimer: null };

function el(tag, className, attrs = {}) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== undefined && v !== null) node.setAttribute(k, v);
  }
  return node;
}

function renderIconSvg(icon) {
  const isStroke = icon?.mode === 'stroke';
  return `<svg viewBox="0 0 24 24" ${isStroke ? 'fill="none" stroke="currentColor"' : 'fill="currentColor"'}>${icon?.body || ''}</svg>`;
}

function formatDate(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-').map(Number);
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => { toast.hidden = true; }, 2200);
}

function setTheme(theme) {
  state.theme = theme;
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('wzinn-theme', theme);
  document.getElementById('theme-icon').textContent = theme === 'dark' ? '☀' : '☾';
  document.getElementById('theme-label').textContent = theme === 'dark' ? 'Light' : 'Dark';
  if (state.data) {
    paintPortraitColors();
    paintLanguageColors();
  }
}

function paintPortraitColors() {
  const gridEl = document.getElementById('portrait-grid');
  const { avatar, palette } = state.data;
  const ramp = palette[state.theme].portrait;
  const cells = gridEl.children;
  for (let i = 0; i < cells.length; i += 1) {
    const shade = Number(cells[i].dataset.shade);
    let color = ramp[0];
    if (shade > 0) {
      color = state.theme === 'light' ? ramp[7 - shade] : ramp[shade];
    }
    cells[i].style.backgroundColor = color;
    cells[i].style.opacity = shade === 0 ? '0.42' : '1';
  }
}

function buildPortrait() {
  const container = document.getElementById('portrait-grid');
  const frame = document.getElementById('portrait-frame');
  const { size, grid } = state.data.avatar;
  container.style.gridTemplateColumns = `repeat(${size}, 1fr)`;
  const frag = document.createDocumentFragment();
  const cells = [];

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const c = el('div', 'p-cell', { 'data-x': x, 'data-y': y, 'data-shade': grid[y][x] });
      frag.appendChild(c);
      cells.push({ el: c, x, y });
    }
  }
  container.innerHTML = '';
  container.appendChild(frag);
  paintPortraitColors();

  // Interactive pixel ripple following cursor
  let hotSet = [];
  frame.addEventListener('pointermove', (ev) => {
    const rect = container.getBoundingClientRect();
    const gx = ((ev.clientX - rect.left) / rect.width) * size;
    const gy = ((ev.clientY - rect.top) / rect.height) * size;
    for (const c of hotSet) c.el.classList.remove('hot');
    hotSet = [];
    for (const c of cells) {
      const d = Math.hypot(c.x + 0.5 - gx, c.y + 0.5 - gy);
      if (d < 3.2) {
        c.el.classList.add('hot');
        hotSet.push(c);
      }
    }
  });
  frame.addEventListener('pointerleave', () => {
    for (const c of hotSet) c.el.classList.remove('hot');
    hotSet = [];
  });
}

function buildWordmark() {
  const name = (state.data.displayName || 'WZINN').toUpperCase().slice(0, 8);
  const cols = name.length * 5 + Math.max(0, name.length - 1) + 4;
  const grid = document.getElementById('wordmark-grid');
  grid.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;

  const onSet = new Set();
  for (let i = 0; i < name.length; i += 1) {
    const glyph = PIXEL_FONT_5X7[name[i]] || PIXEL_FONT_5X7[' '];
    for (let r = 0; r < 7; r += 1) {
      for (let c = 0; c < 5; c += 1) {
        if (glyph[r][c] === '1') onSet.add(`${2 + i * 6 + c},${r}`);
      }
    }
  }

  const cells = [];
  const frag = document.createDocumentFragment();
  for (let r = 0; r < 7; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const isOn = onSet.has(`${c},${r}`);
      const isAmbient = !isOn && ((c * 13 + r * 7) % 11 === 0);
      const cls = isOn ? `w-cell on${r >= 2 && r <= 4 ? ' mid' : ''}` : isAmbient ? 'w-cell ambient' : 'w-cell';
      const node = el('div', cls);
      frag.appendChild(node);
      cells.push({ el: node, c, r });
    }
  }
  grid.innerHTML = '';
  grid.appendChild(frag);

  const shell = document.getElementById('wordmark-shell');
  let timer = null;
  shell.addEventListener('pointermove', (ev) => {
    const rect = grid.getBoundingClientRect();
    const gc = ((ev.clientX - rect.left) / rect.width) * cols;
    const gr = ((ev.clientY - rect.top) / rect.height) * 7;
    for (const item of cells) {
      const d = Math.hypot(item.c + 0.5 - gc, item.r + 0.5 - gr);
      if (d < 2.2) {
        item.el.classList.add('hot');
        clearTimeout(item.t);
        item.t = setTimeout(() => item.el.classList.remove('hot'), 280);
      }
    }
  });
  shell.addEventListener('pointerleave', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      for (const item of cells) item.el.classList.remove('hot');
    }, 180);
  });
}

function buildMarquee() {
  const items = state.data.marquee?.items || [];
  document.getElementById('marquee-badge-text').textContent = state.data.marquee?.badge || 'LIVE';
  const track = document.getElementById('marquee-track');
  const doubled = [...items, ...items];
  track.innerHTML = doubled
    .map((text) => `<span class="mq-item"><span>${text}</span><span class="mq-sep"></span></span>`)
    .join('');
}

function buildGitLog() {
  const wrap = document.getElementById('git-log');
  wrap.innerHTML = '';
  const rail = el('div', 'git-rail');
  const railFill = el('div', 'git-rail-fill');
  rail.appendChild(railFill);
  wrap.appendChild(rail);

  const total = state.data.commits.length;
  state.data.commits.forEach((c, idx) => {
    const row = el('div', `git-row${idx === 0 ? ' head' : ''}`);
    row.innerHTML = `
      <div class="git-node"></div>
      <div class="git-hash">${c.hash}</div>
      <div class="git-msg-wrap">
        <span class="git-msg">${c.message}</span>
        ${c.ref ? `<span class="git-ref">(${c.ref})</span>` : ''}
      </div>
      <div class="git-date">${c.date}</div>
    `;
    row.addEventListener('pointerenter', () => {
      const pct = total <= 1 ? 100 : (idx / (total - 1)) * 100;
      railFill.style.height = `${pct}%`;
    });
    wrap.appendChild(row);
  });
  wrap.addEventListener('pointerleave', () => { railFill.style.height = '0%'; });
}

function attachTilt(node, maxDeg = 5.5) {
  node.addEventListener('pointermove', (ev) => {
    const rect = node.getBoundingClientRect();
    const px = (ev.clientX - rect.left) / rect.width - 0.5;
    const py = (ev.clientY - rect.top) / rect.height - 0.5;
    node.style.transform = `perspective(720px) rotateY(${(px * maxDeg * 2).toFixed(2)}deg) rotateX(${(-py * maxDeg * 2).toFixed(2)}deg) translateY(-2px)`;
  });
  node.addEventListener('pointerleave', () => {
    node.style.transform = '';
  });
}

function buildStack() {
  const grid = document.getElementById('stack-grid');
  grid.innerHTML = '';
  document.getElementById('stack-meta').textContent = `${state.data.stack.length} tools · hover to tilt`;
  for (const tool of state.data.stack) {
    const tile = el('div', 'stack-tile');
    tile.innerHTML = `${renderIconSvg(tool.icon)}<div class="stack-name">${tool.name}</div>`;
    attachTilt(tile, 7);
    grid.appendChild(tile);
  }
}

function buildStats() {
  const isSample = state.data.source === 'sample';
  document.getElementById('stats-meta').innerHTML = isSample
    ? '<span class="sample-badge">Sample data</span>'
    : `${state.data.followers} followers`;

  const metrics = [
    { label: 'Commits', value: state.data.stats.commits },
    { label: 'PRs', value: state.data.stats.prs },
    { label: 'Issues', value: state.data.stats.issues },
    { label: 'Stars', value: state.data.stats.stars },
    { label: 'Repos', value: state.data.stats.repos },
  ];
  const maxVal = Math.max(1, ...metrics.map((m) => m.value));
  const maxBlocks = 11;

  const wrap = document.getElementById('stats-towers');
  wrap.innerHTML = '';
  for (const m of metrics) {
    const blocks = m.value > 0
      ? Math.max(1, Math.min(maxBlocks, Math.round((Math.log10(m.value + 1) / Math.log10(maxVal + 1)) * maxBlocks)))
      : 0;
    const tower = el('div', 'tower');
    const stack = el('div', 'tower-stack');
    for (let b = 0; b < maxBlocks; b += 1) {
      const filled = b < blocks;
      const ratio = blocks <= 1 ? 1 : b / (blocks - 1);
      const s = ratio < 0.25 ? 's1' : ratio < 0.55 ? 's2' : ratio < 0.85 ? 's3' : 's4';
      const block = el('div', `t-block${filled ? ` filled ${s}` : ''}`);
      block.style.setProperty('--bi', b);
      stack.appendChild(block);
    }
    tower.innerHTML = `<div class="tower-val">${m.value.toLocaleString('en-US')}</div>`;
    tower.appendChild(stack);
    tower.appendChild(el('div', 'tower-label')).textContent = m.label;
    wrap.appendChild(tower);
  }
}

function paintLanguageColors() {
  const swatches = LANG_SWATCHES[state.theme];
  document.querySelectorAll('.l-cell').forEach((cell) => {
    const idx = Number(cell.dataset.langIdx);
    cell.style.backgroundColor = swatches[idx % swatches.length];
  });
  document.querySelectorAll('.lang-swatch, .lang-fill').forEach((node) => {
    const idx = Number(node.dataset.langIdx);
    node.style.backgroundColor = swatches[idx % swatches.length];
  });
}

function buildLanguages() {
  const isSample = state.data.source === 'sample';
  document.getElementById('lang-meta').innerHTML = isSample
    ? '<span class="sample-badge">Sample data</span>'
    : '10x10 share';

  const grid = document.getElementById('lang-grid');
  const legend = document.getElementById('lang-legend');
  grid.innerHTML = '';
  legend.innerHTML = '';

  const cellIdx = [];
  state.data.languages.forEach((lang, idx) => {
    for (let k = 0; k < lang.percent; k += 1) cellIdx.push(idx);
  });
  while (cellIdx.length < 100) cellIdx.push(0);

  const cells = cellIdx.slice(0, 100).map((idx) => {
    const c = el('div', 'l-cell', { 'data-lang-idx': idx });
    grid.appendChild(c);
    return c;
  });

  state.data.languages.forEach((lang, idx) => {
    const row = el('div', 'lang-row');
    row.innerHTML = `
      <div class="lang-row-top">
        <span class="lang-name-wrap"><span class="lang-swatch" data-lang-idx="${idx}"></span><span>${lang.name}</span></span>
        <span class="lang-pct">${lang.percent}%</span>
      </div>
      <div class="lang-track"><div class="lang-fill" data-lang-idx="${idx}" style="width:${lang.percent}%"></div></div>
    `;
    row.addEventListener('pointerenter', () => {
      for (const c of cells) {
        const match = Number(c.dataset.langIdx) === idx;
        c.classList.toggle('dim', !match);
        c.classList.toggle('lit', match);
      }
    });
    row.addEventListener('pointerleave', () => {
      for (const c of cells) c.classList.remove('dim', 'lit');
    });
    legend.appendChild(row);
  });

  paintLanguageColors();
}

function buildStreak() {
  const { contributions, source } = state.data;
  const weeks = contributions.weeks || [];
  const longest = contributions.longestStreak;
  const current = contributions.currentStreak;
  const isSample = source === 'sample';

  document.getElementById('streak-meta').innerHTML = isSample
    ? '<span class="sample-badge">Sample data</span>'
    : 'past 12 months';

  const grid = document.getElementById('heatmap-grid');
  const monthRow = document.getElementById('month-row');
  const tooltip = document.getElementById('heatmap-tooltip');
  grid.innerHTML = '';
  monthRow.innerHTML = '';
  monthRow.style.gridTemplateColumns = `repeat(${weeks.length}, 1fr)`;

  let lastMonth = -1;
  let lastCol = -10;
  weeks.forEach((week, wIdx) => {
    const mLabel = el('span');
    const first = week.days[0];
    if (first?.date) {
      const m = Number(first.date.split('-')[1]) - 1;
      if (m !== lastMonth && wIdx < weeks.length - 1 && (wIdx - lastCol >= 3)) {
        lastMonth = m;
        lastCol = wIdx;
        mLabel.textContent = MONTHS[m];
      }
    }
    monthRow.appendChild(mLabel);

    for (let d = 0; d < 7; d += 1) {
      const day = week.days.find((x) => x.weekday === d);
      const cell = el('div', 'h-cell', { 'data-lvl': day ? day.level : 0 });
      if (day) {
        const isLong = longest.start && longest.end && day.date >= longest.start && day.date <= longest.end && day.count > 0;
        if (isLong) cell.classList.add('longest');
        cell.addEventListener('pointerenter', () => {
          tooltip.textContent = `${formatDate(day.date)} · ${day.count} ${day.count === 1 ? 'contribution' : 'contributions'}`;
          tooltip.hidden = false;
        });
        cell.addEventListener('pointermove', (ev) => {
          tooltip.style.left = `${ev.clientX + 14}px`;
          tooltip.style.top = `${ev.clientY - 36}px`;
        });
        cell.addEventListener('pointerleave', () => { tooltip.hidden = true; });
      } else {
        cell.style.visibility = 'hidden';
      }
      grid.appendChild(cell);
    }
  });

  const metrics = document.getElementById('streak-metrics');
  const firstDate = weeks[0]?.days[0]?.date;
  const lastW = weeks[weeks.length - 1];
  const lastDate = lastW?.days[lastW.days.length - 1]?.date;

  metrics.innerHTML = `
    <div class="metric-box">
      <div>
        <div class="metric-k">Total Contributions</div>
        <div class="metric-sub">${formatDate(firstDate)} – ${formatDate(lastDate)}</div>
      </div>
      <div class="metric-v">${contributions.total.toLocaleString('en-US')}</div>
    </div>
    <div class="metric-box cur">
      <div>
        <div class="metric-k">Current Streak</div>
        <div class="metric-sub">${current.start ? `${formatDate(current.start)} – ${formatDate(current.end)}` : 'No active streak'}</div>
      </div>
      <div class="metric-v">${current.length} ${current.length === 1 ? 'day' : 'days'}</div>
    </div>
    <div class="metric-box long" id="longest-box" title="Hover to isolate longest streak">
      <div>
        <div class="metric-k">Longest Streak</div>
        <div class="metric-sub">${formatDate(longest.start)} – ${formatDate(longest.end)}</div>
      </div>
      <div class="metric-v">${longest.length} ${longest.length === 1 ? 'day' : 'days'}</div>
    </div>
  `;

  const longBox = document.getElementById('longest-box');
  longBox.addEventListener('pointerenter', () => grid.classList.add('isolate-longest'));
  longBox.addEventListener('pointerleave', () => grid.classList.remove('isolate-longest'));
}

function buildProjects() {
  const wrap = document.getElementById('projects-grid');
  wrap.innerHTML = '';
  document.getElementById('projects-meta').textContent = `${state.data.projects.length} selected repositories · hover cards`;

  for (const proj of state.data.projects) {
    const a = el('a', 'card spotlight-card project-card', {
      href: proj.url,
      target: '_blank',
      rel: 'noreferrer',
      'data-spotlight': '',
    });
    a.innerHTML = `
      <div class="proj-top">
        <div class="proj-dots"><span class="proj-dot"></span><span class="proj-dot"></span><span class="proj-dot"></span></div>
        <div style="display:flex;align-items:center;gap:10px;">
          ${proj.isSample ? '<span class="sample-badge">Sample data</span>' : ''}
          <span class="proj-arrow">↗</span>
        </div>
      </div>
      <h3 class="proj-name">${proj.name}</h3>
      <p class="proj-desc">${proj.description}</p>
      <div class="proj-foot">
        <span class="proj-lang"><span class="proj-lang-sq"></span>${proj.language || 'Code'}</span>
        <div class="proj-tags">${(proj.tags || []).map((t) => `<span class="tag-pill">${t}</span>`).join('')}</div>
      </div>
    `;
    attachTilt(a, 4.5);
    wrap.appendChild(a);
  }
}

function buildLinks() {
  const wrap = document.getElementById('links-grid');
  wrap.innerHTML = '';
  for (const link of state.data.links) {
    const isEmail = link.url.startsWith('mailto:');
    const node = el(isEmail ? 'button' : 'a', 'link-btn', isEmail
      ? { type: 'button' }
      : { href: link.url, target: '_blank', rel: 'noreferrer' });

    node.innerHTML = `
      <div class="link-icon-box">${renderIconSvg(link.svg)}</div>
      <div style="min-width:0;">
        <div class="link-label">${link.label}</div>
        <div class="link-handle">${link.handle}</div>
      </div>
    `;

    // Magnetic cursor pull
    node.addEventListener('pointermove', (ev) => {
      const rect = node.getBoundingClientRect();
      const dx = ((ev.clientX - rect.left) / rect.width - 0.5) * 10;
      const dy = ((ev.clientY - rect.top) / rect.height - 0.5) * 8;
      node.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
    });
    node.addEventListener('pointerleave', () => { node.style.transform = ''; });

    if (isEmail) {
      node.addEventListener('click', async () => {
        const email = link.url.replace(/^mailto:/i, '');
        try {
          await navigator.clipboard.writeText(email);
          showToast(`Copied ${email}`);
        } catch {
          window.location.href = link.url;
        }
      });
    }
    wrap.appendChild(node);
  }
}

function buildFooterPushBar() {
  const bar = document.getElementById('push-bar');
  const count = 24;
  bar.innerHTML = '';
  const sqs = [];
  for (let i = 0; i < count; i += 1) {
    const shade = i < 6 ? 's1' : i < 12 ? 's2' : i < 19 ? 's3' : 's4';
    const sq = el('span', `push-sq ${shade}`);
    bar.appendChild(sq);
    sqs.push(sq);
  }

  const runPush = () => {
    const done = document.getElementById('push-replay');
    done.textContent = 'Pushing…';
    for (const s of sqs) s.classList.remove('on');
    sqs.forEach((s, i) => {
      setTimeout(() => s.classList.add('on'), i * 38);
    });
    setTimeout(() => { done.textContent = 'Everything up-to-date'; }, count * 38 + 120);
  };

  runPush();
  bar.addEventListener('click', runPush);
  document.getElementById('push-replay').addEventListener('click', runPush);
}

function wireSpotlights() {
  document.querySelectorAll('[data-spotlight]').forEach((card) => {
    card.addEventListener('pointermove', (ev) => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${ev.clientX - rect.left}px`);
      card.style.setProperty('--my', `${ev.clientY - rect.top}px`);
    });
  });
}

function wireBackgroundTorch() {
  const torch = document.getElementById('bg-grid-torch');
  if (!torch || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let rafId = 0;
  let tx = window.innerWidth * 0.5;
  let ty = window.innerHeight * 0.35;

  const paint = () => {
    rafId = 0;
    torch.style.setProperty('--bg-mx', `${tx}px`);
    torch.style.setProperty('--bg-my', `${ty}px`);
  };

  window.addEventListener('pointermove', (ev) => {
    tx = ev.clientX;
    ty = ev.clientY;
    torch.classList.add('active');
    if (!rafId) rafId = requestAnimationFrame(paint);
  }, { passive: true });

  document.addEventListener('pointerleave', () => {
    torch.classList.remove('active');
  });
}

function wireScrollParallax() {
  const motes = Array.from(document.querySelectorAll('#parallax-motes .h-sq'));
  if (motes.length === 0 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let rafId = 0;

  const update = () => {
    rafId = 0;
    const sy = window.scrollY || 0;
    for (const m of motes) {
      const f = Number(m.dataset.factor || 0);
      const baseRot = Number(m.dataset.rot || 0);
      const dy = sy * f;
      const rot = baseRot + sy * f * 0.08;
      m.style.transform = `translate3d(0, ${dy.toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg)`;
    }
  };

  update();
  window.addEventListener('scroll', () => {
    if (!rafId) rafId = requestAnimationFrame(update);
  }, { passive: true });
}

function startEmbers() {
  const canvas = document.getElementById('ember-canvas');
  if (!canvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const ctx = canvas.getContext('2d');
  let w = 0;
  let h = 0;
  let dpr = 1;
  let mouse = { x: -9999, y: -9999, active: false };

  const resize = () => {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener('resize', resize, { passive: true });

  window.addEventListener('pointermove', (ev) => {
    mouse.x = ev.clientX;
    mouse.y = ev.clientY;
    mouse.active = true;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { mouse.active = false; });

  // Bias neural nodes toward empty left/right outer margins on wide viewports
  const spawnNodeX = () => {
    if (w > 1280 && Math.random() < 0.65) {
      const margin = Math.max(120, (w - 1140) * 0.5 + 30);
      return Math.random() < 0.5 ? Math.random() * margin : w - Math.random() * margin;
    }
    return Math.random() * w;
  };

  const nodeCount = w > 1280 ? 44 : 26;
  const nodes = Array.from({ length: nodeCount }, () => ({
    x: spawnNodeX(),
    y: Math.random() * h,
    size: 2 + Math.random() * 2,
    vx: (Math.random() - 0.5) * 0.28,
    vy: (Math.random() - 0.5) * 0.24,
    alpha: 0.22 + Math.random() * 0.34,
  }));

  const embers = Array.from({ length: 24 }, () => ({
    x: Math.random() * w,
    y: Math.random() * h,
    size: 2 + Math.random() * 2.2,
    vy: 0.16 + Math.random() * 0.32,
    vx: (Math.random() - 0.5) * 0.16,
    alpha: 0.14 + Math.random() * 0.34,
  }));

  let running = true;
  document.addEventListener('visibilitychange', () => {
    running = !document.hidden;
    if (running) requestAnimationFrame(tick);
  });

  function tick() {
    if (!running) return;
    ctx.clearRect(0, 0, w, h);
    const isDark = state.theme === 'dark';
    const nodeColor = isDark ? '255, 200, 87' : '180, 83, 9';
    const lineBase = isDark ? 0.12 : 0.11;
    const lineHot = isDark ? 0.38 : 0.32;

    // 1. Update & connect neural constellation nodes
    for (let i = 0; i < nodes.length; i += 1) {
      const a = nodes[i];
      a.x += a.vx;
      a.y += a.vy;
      if (a.x < -12) a.x = w + 12;
      if (a.x > w + 12) a.x = -12;
      if (a.y < -12) a.y = h + 12;
      if (a.y > h + 12) a.y = -12;

      for (let j = i + 1; j < nodes.length; j += 1) {
        const b = nodes[j];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (dist < 125) {
          const nearCursor = mouse.active && Math.hypot((a.x + b.x) * 0.5 - mouse.x, (a.y + b.y) * 0.5 - mouse.y) < 190;
          const alpha = (1 - dist / 125) * (nearCursor ? lineHot : lineBase);
          ctx.strokeStyle = `rgba(${nodeColor}, ${alpha.toFixed(3)})`;
          ctx.lineWidth = nearCursor ? 1.1 : 0.75;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }

      if (mouse.active) {
        const md = Math.hypot(a.x - mouse.x, a.y - mouse.y);
        if (md < 190) {
          const alpha = (1 - md / 190) * lineHot;
          ctx.strokeStyle = `rgba(${nodeColor}, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(mouse.x, mouse.y);
          ctx.stroke();
        }
      }

      ctx.fillStyle = `rgba(${nodeColor}, ${a.alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.roundRect(a.x - a.size * 0.5, a.y - a.size * 0.5, a.size, a.size, 0.7);
      ctx.fill();
    }

    // 2. Soft rising golden embers
    for (const m of embers) {
      m.y -= m.vy;
      m.x += m.vx;
      if (m.y < -10) { m.y = h + 10; m.x = Math.random() * w; }
      if (m.x < -10) m.x = w + 10;
      if (m.x > w + 10) m.x = -10;
      ctx.fillStyle = `rgba(${nodeColor}, ${m.alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.roundRect(m.x, m.y, m.size, m.size, 0.8);
      ctx.fill();
    }

    requestAnimationFrame(tick);
  }
  tick();
}

async function init() {
  const saved = localStorage.getItem('wzinn-theme');
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const initialTheme = saved || (prefersDark ? 'dark' : 'light');

  const res = await fetch('./data/profile.json');
  state.data = await res.json();

  document.getElementById('brand-label').textContent = `${state.data.username.toUpperCase()} // INTERACTIVE`;
  document.getElementById('header-tag').textContent = `${state.data.username} // PROFILE`;
  document.getElementById('role-text').textContent = state.data.role;
  document.getElementById('location-text').textContent = state.data.location;
  document.getElementById('github-top-link').href = `https://github.com/${state.data.username}`;

  buildPortrait();
  buildWordmark();
  buildMarquee();
  buildGitLog();
  buildStack();
  buildStats();
  buildLanguages();
  buildStreak();
  buildProjects();
  buildLinks();
  buildFooterPushBar();
  wireSpotlights();
  wireBackgroundTorch();
  wireScrollParallax();

  setTheme(initialTheme);
  document.getElementById('theme-toggle').addEventListener('click', () => {
    setTheme(state.theme === 'dark' ? 'light' : 'dark');
  });
  startEmbers();
}

init().catch((err) => {
  console.error('Failed to initialize interactive profile:', err);
});
