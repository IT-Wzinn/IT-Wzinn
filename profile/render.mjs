import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import * as simpleIcons from 'simple-icons';
import subsetFont from 'subset-font';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_PATH = path.join(__dirname, 'data', 'github.json');
const CARDS_DIR = path.join(__dirname, 'cards');
const README_PATH = path.join(ROOT_DIR, 'README.md');
const FONT_DIR = path.join(ROOT_DIR, 'node_modules', '@fontsource', 'jetbrains-mono', 'files');

const FONT_REGULAR_PATH = path.join(FONT_DIR, 'jetbrains-mono-latin-400-normal.woff2');
const FONT_BOLD_PATH = path.join(FONT_DIR, 'jetbrains-mono-latin-700-normal.woff2');

// Deterministic 5x7 pixel font for header wordmark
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
  '0': ['01110', '10011', '10101', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '10000', '11110', '00001', '00001', '11110'],
  '6': ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

// Harmonious warm-amber + complementary language swatches per mode
const LANG_SWATCHES = {
  light: ['#D97706', '#92400E', '#F0B04C', '#3B6E8C', '#6B5B95', '#4E7A5B', '#A85532', '#8B7355'],
  dark: ['#FFC857', '#E08B12', '#9A5B0A', '#67B7DC', '#B39DDB', '#7BC496', '#EF8354', '#A89882'],
};

// Clean minimal line/glyph fallbacks for icons absent from simple-icons
const FALLBACK_ICONS = {
  linkedin: {
    mode: 'fill',
    body: '<path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 1 1 0-4.124 2.062 2.062 0 0 1 0 4.124zM7.119 20.452H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>',
  },
  globe: {
    mode: 'stroke',
    body: '<circle cx="12" cy="12" r="9.5" stroke-width="1.8" fill="none"/><ellipse cx="12" cy="12" rx="4.2" ry="9.5" stroke-width="1.6" fill="none"/><line x1="2.8" y1="9" x2="21.2" y2="9" stroke-width="1.5"/><line x1="2.8" y1="15" x2="21.2" y2="15" stroke-width="1.5"/>',
  },
  pin: {
    mode: 'stroke',
    body: '<path d="M12 21.5s-6.5-5.8-6.5-11a6.5 6.5 0 1 1 13 0c0 5.2-6.5 11-6.5 11z" stroke-width="1.8" stroke-linejoin="round" fill="none"/><circle cx="12" cy="10.2" r="2.2" stroke-width="1.8" fill="none"/>',
  },
  repo: {
    mode: 'stroke',
    body: '<rect x="4" y="3.5" width="16" height="17" rx="2.5" stroke-width="1.7" fill="none"/><line x1="8" y1="8.5" x2="16" y2="8.5" stroke-width="1.6"/><line x1="8" y1="12.5" x2="14" y2="12.5" stroke-width="1.6"/><rect x="8" y="15.5" width="3" height="2.2" rx="0.6" stroke-width="1.2" fill="none"/>',
  },
  code: {
    mode: 'stroke',
    body: '<polyline points="8 7 3 12 8 17" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="none"/><polyline points="16 7 21 12 16 17" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="none"/><line x1="13.5" y1="5.5" x2="10.5" y2="18.5" stroke-width="1.7" stroke-linecap="round"/>',
  },
};

// Build fast lookup map for simple-icons by slug
const ICON_BY_SLUG = new Map();
for (const entry of Object.values(simpleIcons)) {
  if (entry && typeof entry === 'object' && entry.slug && entry.path) {
    ICON_BY_SLUG.set(entry.slug, entry.path);
  }
}

function getIconMarkup(slug, size, x, y, color) {
  const simplePath = ICON_BY_SLUG.get(slug);
  if (simplePath) {
    const scale = (size / 24).toFixed(4);
    return `<g transform="translate(${fmt(x)} ${fmt(y)}) scale(${scale})" fill="${color}"><path d="${simplePath}"/></g>`;
  }
  const fb = FALLBACK_ICONS[slug] || FALLBACK_ICONS.code;
  const scale = (size / 24).toFixed(4);
  if (fb.mode === 'fill') {
    return `<g transform="translate(${fmt(x)} ${fmt(y)}) scale(${scale})" fill="${color}">${fb.body}</g>`;
  }
  return `<g transform="translate(${fmt(x)} ${fmt(y)}) scale(${scale})" stroke="${color}" fill="none">${fb.body}</g>`;
}

function fmt(n) {
  return Number.isInteger(n) ? String(n) : Number(n.toFixed(2)).toString();
}

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function shortHash(text) {
  return crypto.createHash('sha1').update(String(text)).digest('hex').slice(0, 7);
}

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function wrapText(text, maxChars, maxLines = 2) {
  const words = String(text ?? '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines = [];
  let current = '';
  for (let i = 0; i < words.length; i += 1) {
    const word = words[i];
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) {
        const rest = [current, ...words.slice(i + 1)].join(' ');
        if (rest.length > maxChars) {
          lines.push(`${rest.slice(0, Math.max(0, maxChars - 1)).trimEnd()}…`);
        } else {
          lines.push(rest);
        }
        return lines;
      }
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

function formatDateShort(iso) {
  if (!iso) return '—';
  const [y, m, d] = String(iso).split('-').map(Number);
  if (!y || !m || !d) return String(iso);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[m - 1]} ${d}, ${y}`;
}

function formatDateMini(iso) {
  if (!iso) return '';
  const [, m, d] = String(iso).split('-').map(Number);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  if (!m || !d) return '';
  return `${months[m - 1]} ${d}`;
}

function allocatePercentages(languages) {
  const top = languages.slice(0, 6);
  const restBytes = languages.slice(6).reduce((sum, l) => sum + (l.bytes || 0), 0);
  const items = top.map((l) => ({ name: l.name, bytes: l.bytes || 0 }));
  if (restBytes > 0) {
    items.push({ name: 'Other', bytes: restBytes });
  }
  const totalBytes = items.reduce((sum, i) => sum + i.bytes, 0);
  if (totalBytes <= 0) return [];

  // Largest-remainder method so square counts sum strictly to 100
  const raw = items.map((item, idx) => {
    const exact = (item.bytes / totalBytes) * 100;
    return {
      idx,
      name: item.name,
      bytes: item.bytes,
      exact,
      count: Math.floor(exact),
      rem: exact - Math.floor(exact),
    };
  });

  let assigned = raw.reduce((s, r) => s + r.count, 0);
  raw.sort((a, b) => b.rem - a.rem);
  for (let i = 0; assigned < 100 && i < raw.length; i += 1) {
    raw[i].count += 1;
    assigned += 1;
  }
  raw.sort((a, b) => a.idx - b.idx);

  return raw
    .filter((r) => r.count > 0 || r.exact >= 0.4)
    .map((r) => ({
      name: r.name,
      squares: r.count,
      pct: r.exact,
    }));
}

function buildSampleData(config) {
  const rand = seededRand(20261229);
  const weeks = [];
  const today = new Date('2026-12-28T00:00:00Z');
  const start = new Date(today);
  start.setUTCDate(start.getUTCDate() - 52 * 7 - start.getUTCDay());

  const cur = new Date(start);
  let total = 0;
  let longestStart = null;
  let longestEnd = null;
  let streakIndex = 0;

  for (let w = 0; w < 53; w += 1) {
    const days = [];
    for (let d = 0; d < 7; d += 1) {
      if (cur > today) break;
      const iso = cur.toISOString().slice(0, 10);
      const isHighlightStreak = w >= 30 && w <= 32; // clean 21-day demo streak
      const isRecentStreak = cur >= new Date('2026-12-22T00:00:00Z');
      let count = 0;
      if (isHighlightStreak) {
        count = 4 + Math.floor(rand() * 8);
        if (!longestStart) longestStart = iso;
        longestEnd = iso;
        streakIndex += 1;
      } else if (isRecentStreak) {
        count = 2 + Math.floor(rand() * 5);
      } else {
        const r = rand();
        if (r > 0.36) count = 1 + Math.floor(rand() * 3);
        if (r > 0.72) count = 4 + Math.floor(rand() * 5);
        if (r > 0.9) count = 9 + Math.floor(rand() * 6);
      }
      total += count;
      const level = count === 0 ? 0 : count <= 2 ? 1 : count <= 5 ? 2 : count <= 8 ? 3 : 4;
      days.push({ date: iso, count, weekday: d, level });
      cur.setUTCDate(cur.getUTCDate() + 1);
    }
    if (days.length > 0) weeks.push({ days });
  }

  return {
    fetchedAt: null,
    source: 'sample',
    username: config.username,
    followers: 42,
    stats: {
      commits: 684,
      prs: 38,
      issues: 21,
      stars: 19,
      repos: 14,
      restricted: 0,
    },
    contributions: {
      total,
      weeks,
      currentStreak: { length: 7, start: '2026-12-22', end: '2026-12-28' },
      longestStreak: { length: streakIndex, start: longestStart, end: longestEnd },
    },
    languages: [
      { name: 'Python', bytes: 42000 },
      { name: 'TypeScript', bytes: 21000 },
      { name: 'JavaScript', bytes: 15000 },
      { name: 'Java', bytes: 11000 },
      { name: 'C++', bytes: 7000 },
      { name: 'SQL', bytes: 4000 },
    ],
    pinnedRepos: [],
    topRepos: [],
  };
}

function resolveProjects(config, data) {
  const maxCards = config.projects?.maxCards || 4;
  const seeded = (config.projects?.seeded || []).map((p) => ({ ...p, isSample: false }));
  const seen = new Set(seeded.map((p) => p.name.toLowerCase()));
  const result = [...seeded];

  const candidates = [...(data.pinnedRepos || []), ...(data.topRepos || [])];
  for (const repo of candidates) {
    if (result.length >= maxCards) break;
    if (!repo?.name || seen.has(repo.name.toLowerCase())) continue;
    seen.add(repo.name.toLowerCase());
    result.push({
      name: repo.name,
      url: repo.url || `https://github.com/${config.username}/${repo.name}`,
      description: repo.description || `Public ${repo.language || 'code'} repository maintained by ${config.username}.`,
      language: repo.language || 'Code',
      tags: (repo.topics && repo.topics.length > 0 ? repo.topics : [repo.language || 'repo', 'open-source'])
        .map((t) => String(t).toLowerCase())
        .slice(0, 3),
      isSample: data.source === 'sample',
    });
  }

  // Only fill sample slots if no live fetched data exists
  if (data.source === 'sample') {
    const sampleSlots = [
      {
        name: 'neural-pipeline-lab',
        url: `https://github.com/${config.username}`,
        description: 'Sample slot — auto-replaced with your real pinned or top repo once fetched.',
        language: 'Python',
        tags: ['ml', 'pytorch', 'pipeline'],
        isSample: true,
      },
      {
        name: 'agent-workspace-kit',
        url: `https://github.com/${config.username}`,
        description: 'Sample slot — auto-replaced with your real pinned or top repo once fetched.',
        language: 'TypeScript',
        tags: ['agents', 'llm', 'web'],
        isSample: true,
      },
    ];
    for (const slot of sampleSlots) {
      if (result.length >= maxCards) break;
      result.push(slot);
    }
  }

  return result.slice(0, maxCards);
}

async function loadAvatarGrid(config) {
  const size = config.avatar?.gridSize || 40;
  const candidates = [
    config.avatar?.path,
    'profile/avatar.jpg',
    'profile/avatar.jpeg',
    'profile/avatar.png',
    'profile/avatar.webp',
    'profile/data/avatar.png',
  ].filter(Boolean);

  let foundPath = null;
  for (const rel of candidates) {
    const abs = path.join(ROOT_DIR, rel);
    try {
      await fs.access(abs);
      foundPath = abs;
      break;
    } catch {
      // continue
    }
  }

  if (!foundPath) {
    return buildFallbackEmblem(size);
  }

  try {
    const img = sharp(foundPath);
    const meta = await img.metadata();
    const w = meta.width || 100;
    const h = meta.height || 100;
    const crop = config.avatar?.crop;

    let pipeline = sharp(foundPath);
    if (crop && crop.width > 0 && crop.height > 0) {
      const left = Math.max(0, Math.min(w - 1, Math.round(crop.left * w)));
      const top = Math.max(0, Math.min(h - 1, Math.round(crop.top * h)));
      const width = Math.max(1, Math.min(w - left, Math.round(crop.width * w)));
      const height = Math.max(1, Math.min(h - top, Math.round(crop.height * h)));
      pipeline = pipeline.extract({ left, top, width, height });
    }

    const { data, info } = await pipeline
      .resize(size, size, { fit: 'cover', position: 'attention', kernel: 'mitchell' })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const channels = info.channels;
    const lums = new Float32Array(size * size);
    const rgbs = [];

    for (let i = 0; i < size * size; i += 1) {
      const r = data[i * channels];
      const g = data[i * channels + 1];
      const b = data[i * channels + 2];
      rgbs.push([r, g, b]);
      lums[i] = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    }

    // Estimate uniform background color from the four corner patches (4x4 each)
    const cornerSamples = [];
    for (const [cx, cy] of [[0, 0], [size - 4, 0], [0, size - 4], [size - 4, size - 4]]) {
      for (let dy = 0; dy < 4; dy += 1) {
        for (let dx = 0; dx < 4; dx += 1) {
          cornerSamples.push(rgbs[(cy + dy) * size + (cx + dx)]);
        }
      }
    }
    const medianAt = (idx) => {
      const vals = cornerSamples.map((c) => c[idx]).sort((a, b) => a - b);
      return vals[Math.floor(vals.length / 2)];
    };
    const bgR = medianAt(0);
    const bgG = medianAt(1);
    const bgB = medianAt(2);

    // Measure corner uniformity — only mask matching background if corners share a similar tone
    const dists = cornerSamples.map(([r, g, b]) => Math.hypot(r - bgR, g - bgG, b - bgB) / 441.67);
    const avgCornerSpread = dists.reduce((a, b) => a + b, 0) / dists.length;
    const maskUniformBg = avgCornerSpread < 0.16;
    const threshold = config.avatar?.backgroundThreshold ?? 0.14;

    // Gentle percentile stretch so the portrait uses all 7 shades crisply
    const sorted = Array.from(lums).sort((a, b) => a - b);
    const pLow = sorted[Math.floor(sorted.length * 0.04)];
    const pHigh = sorted[Math.floor(sorted.length * 0.96)];
    const span = Math.max(0.15, pHigh - pLow);

    const grid = [];
    for (let y = 0; y < size; y += 1) {
      const row = [];
      for (let x = 0; x < size; x += 1) {
        const i = y * size + x;
        const [r, g, b] = rgbs[i];
        const bgDist = Math.hypot(r - bgR, g - bgG, b - bgB) / 441.67;

        // Leave plain outer background cells empty so the silhouette floats cleanly
        const nearEdge = x < 3 || x >= size - 3 || y < 3 || y >= size - 3;
        if (maskUniformBg && bgDist < (nearEdge ? threshold * 1.15 : threshold * 0.85)) {
          row.push(0); // empty background
          continue;
        }

        const norm = Math.max(0, Math.min(1, (lums[i] - pLow) / span));
        // Quantize to 1..6 (index 0 is reserved for empty/background)
        const shade = 1 + Math.min(5, Math.floor(norm * 6));
        row.push(shade);
      }
      grid.push(row);
    }

    return { size, grid, isFallback: false };
  } catch (err) {
    console.warn(`Avatar processing failed (${err.message}); using geometric emblem fallback.`);
    return buildFallbackEmblem(size);
  }
}

function buildFallbackEmblem(size) {
  const grid = [];
  const half = (size - 1) / 2;
  for (let y = 0; y < size; y += 1) {
    const row = [];
    for (let x = 0; x < size; x += 1) {
      const dx = (x - half) / half;
      const dy = (y - half) / half;
      const d = Math.hypot(dx, dy);
      if (d > 0.88) {
        row.push(0);
      } else if (d > 0.72) {
        row.push(2);
      } else if (Math.abs(Math.abs(dx) - 0.28) < 0.11 && Math.abs(dy) < 0.36) {
        row.push(6);
      } else if (Math.abs(dy - (0.28 - Math.abs(dx) * 0.9)) < 0.1 && Math.abs(dx) < 0.32) {
        row.push(5);
      } else {
        row.push(1 + Math.min(3, Math.floor((1 - d) * 4)));
      }
    }
    grid.push(row);
  }
  return { size, grid, isFallback: true };
}

class FontEmbedder {
  constructor(regularBuf, boldBuf) {
    this.regularBuf = regularBuf;
    this.boldBuf = boldBuf;
  }

  async createFontCss(text) {
    const uniqueChars = Array.from(new Set(`${text} 0123456789.,:-+/>$()%@•·→↗—…`)).join('');
    const [regSub, boldSub] = await Promise.all([
      subsetFont(this.regularBuf, uniqueChars, { targetFormat: 'woff2' }),
      subsetFont(this.boldBuf, uniqueChars, { targetFormat: 'woff2' }),
    ]);
    return `@font-face{font-family:'JBMono';font-style:normal;font-weight:400;src:url('data:font/woff2;base64,${regSub.toString('base64')}') format('woff2');}@font-face{font-family:'JBMono';font-style:normal;font-weight:700;src:url('data:font/woff2;base64,${boldSub.toString('base64')}') format('woff2');}`;
  }
}

function buildLoopCss(durationSec, extraCss = '', phaseOffset = 0) {
  // 12s cinematic loop shifted by cascade phaseOffset so frame 0% stays readable while clear->build cascades top-to-bottom
  const shift = Math.min(10, Math.max(0, (phaseOffset / durationSec) * 100));
  const k = (pct) => fmt(Math.min(99.5, pct + shift));
  return `
    text{font-family:'JBMono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;}
    .sq{transform-box:fill-box;transform-origin:center;}
    .bar-grow{transform-box:fill-box;transform-origin:left center;}
    @keyframes popWave{
      0%,${k(54)}%{opacity:1;transform:scale(1);}
      ${k(61)}%{opacity:0.06;transform:scale(0.5);}
      ${k(68)}%{opacity:0.06;transform:scale(0.5);}
      ${k(75)}%{opacity:1;transform:scale(1.12);}
      ${k(80)}%,100%{opacity:1;transform:scale(1);}
    }
    @keyframes flipTile{
      0%,${k(54)}%{opacity:1;transform:scaleX(1) scaleY(1);}
      ${k(61)}%{opacity:0.05;transform:scaleX(0.08) scaleY(0.88);}
      ${k(68)}%{opacity:0.05;transform:scaleX(0.08) scaleY(0.88);}
      ${k(75)}%{opacity:1;transform:scaleX(1.06) scaleY(1.02);}
      ${k(80)}%,100%{opacity:1;transform:scaleX(1) scaleY(1);}
    }
    @keyframes fadeWave{
      0%,${k(54)}%{opacity:1;}
      ${k(62)}%{opacity:0;}
      ${k(69)}%{opacity:0;}
      ${k(78)}%,100%{opacity:1;}
    }
    @keyframes drawLine{
      0%,${k(54)}%{stroke-dashoffset:0;opacity:1;}
      ${k(62)}%{stroke-dashoffset:240;opacity:0;}
      ${k(69)}%{stroke-dashoffset:240;opacity:0;}
      ${k(82)}%,100%{stroke-dashoffset:0;opacity:1;}
    }
    @keyframes dropBlock{
      0%,${k(54)}%{opacity:1;transform:translateY(0) scale(1);}
      ${k(62)}%{opacity:0;transform:translateY(-14px) scale(0.75);}
      ${k(69)}%{opacity:0;transform:translateY(-22px) scale(0.75);}
      ${k(76)}%{opacity:1;transform:translateY(2px) scale(1.05);}
      ${k(80)}%,100%{opacity:1;transform:translateY(0) scale(1);}
    }
    @keyframes barFill{
      0%,${k(54)}%{transform:scaleX(1);opacity:1;}
      ${k(62)}%{transform:scaleX(0);opacity:0;}
      ${k(69)}%{transform:scaleX(0);opacity:0;}
      ${k(79)}%{transform:scaleX(1.02);opacity:1;}
      ${k(83)}%,100%{transform:scaleX(1);opacity:1;}
    }
    @keyframes beaconPulse{
      0%,70%,100%{opacity:0.35;transform:scale(1);}
      20%{opacity:1;transform:scale(1.38);}
      42%{opacity:0.45;transform:scale(1);}
    }
    @keyframes cornerTwinkle{
      0%,100%{opacity:0.28;}
      50%{opacity:1;}
    }
    @keyframes arrowNudge{
      0%,100%{transform:translate(0,0);opacity:0.85;}
      50%{transform:translate(2.2px,-2.2px);opacity:1;}
    }
    @keyframes softGlow{
      0%,100%{opacity:0.78;}
      50%{opacity:1;}
    }
    @keyframes haloRing{
      0%{transform:scale(0.85);opacity:0.65;}
      70%{transform:scale(1.7);opacity:0;}
      100%{transform:scale(1.7);opacity:0;}
    }
    @keyframes emberFloatA{
      0%{transform:translate(0,10px) scale(0.7);opacity:0;}
      18%{opacity:0.52;}
      55%{transform:translate(4px,-14px) scale(1);opacity:0.42;}
      85%{opacity:0.18;}
      100%{transform:translate(-3px,-34px) scale(0.6);opacity:0;}
    }
    @keyframes emberFloatB{
      0%{transform:translate(0,8px) scale(0.75);opacity:0;}
      22%{opacity:0.44;}
      60%{transform:translate(-5px,-16px) scale(1.05);opacity:0.34;}
      88%{opacity:0.14;}
      100%{transform:translate(3px,-32px) scale(0.65);opacity:0;}
    }
    @keyframes auraPulse{
      0%,100%{stroke-opacity:0.3;}
      50%{stroke-opacity:0.92;}
    }
    @keyframes glintPulse{
      0%,36%,100%{opacity:0;transform:scale(0.6);}
      48%{opacity:0.95;transform:scale(1.18);}
      60%{opacity:0.25;transform:scale(0.95);}
      70%{opacity:0;transform:scale(0.6);}
    }
    @keyframes cornerDrift{
      0%,100%{transform:translate(0,0);opacity:0.45;}
      50%{transform:translate(2px,-2.5px);opacity:0.95;}
    }
    .anim-pop{animation:popWave ${durationSec}s cubic-bezier(0.22,1,0.36,1) infinite;}
    .anim-flip{transform-box:fill-box;transform-origin:center;animation:flipTile ${durationSec}s cubic-bezier(0.22,1,0.36,1) infinite;}
    .anim-fade{animation:fadeWave ${durationSec}s ease-in-out infinite;}
    .anim-drop{animation:dropBlock ${durationSec}s cubic-bezier(0.22,1,0.36,1) infinite;}
    .anim-draw{animation:drawLine ${durationSec}s ease-in-out infinite;}
    .anim-bar{transform-box:fill-box;transform-origin:left center;animation:barFill ${durationSec}s cubic-bezier(0.22,1,0.36,1) infinite;}
    .beacon{transform-box:fill-box;transform-origin:center;animation:beaconPulse 2.4s ease-in-out infinite;}
    .twinkle{animation:cornerTwinkle 2.6s ease-in-out infinite;}
    .nudge{transform-box:fill-box;transform-origin:center;animation:arrowNudge 2.2s ease-in-out infinite;}
    .glow-pulse{animation:softGlow 2.4s ease-in-out infinite;}
    .halo-ring{transform-box:fill-box;transform-origin:center;animation:haloRing 2.4s cubic-bezier(0.2,0.8,0.2,1) infinite;}
    .ember-a{transform-box:fill-box;transform-origin:center;animation:emberFloatA 6.8s ease-in-out infinite;}
    .ember-b{transform-box:fill-box;transform-origin:center;animation:emberFloatB 8.2s ease-in-out infinite;}
    .aura-frame{animation:auraPulse 5s ease-in-out infinite;}
    .glint{transform-box:fill-box;transform-origin:center;animation:glintPulse 4.2s ease-in-out infinite;}
    .corner-drift{transform-box:fill-box;transform-origin:center;animation:cornerDrift 4.4s ease-in-out infinite;}
    ${extraCss}
    @media (prefers-reduced-motion:reduce){
      *{animation:none !important;transition:none !important;}
      .sq,.anim-pop,.anim-flip,.anim-fade,.anim-drop,.anim-draw,.anim-bar,.name-on,.streak-hot,.beacon,.twinkle,.nudge,.glow-pulse,.cursor-sq,.term-cur,.live-dot,.status-pulse{opacity:1 !important;transform:none !important;stroke-dashoffset:0 !important;}
      .shimmer-rect,.signal-dot,.scan-beam,.scan-line,.halo-ring,.comet-dot,.ember-a,.ember-b,.glint,.bus-pkt,.sheen-path{opacity:0 !important;}
      .wm-glitch{transform:none !important;}
      .marquee-track-a{transform:none !important;}
      .marquee-track-b{display:none !important;}
    }
  `.replace(/\s+/g, ' ').trim();
}

function renderEmbers(zones, p, seed, enabled = true) {
  if (!enabled) return '';
  const rand = seededRand(seed);
  const colors = [p.squares[2], p.squares[3], p.shimmer];
  const out = [];
  for (const z of zones) {
    for (let i = 0; i < z.count; i += 1) {
      const x = z.x + rand() * z.w;
      const y = z.y + rand() * z.h;
      const sz = 2 + Math.floor(rand() * 3);
      const fill = colors[Math.floor(rand() * colors.length)];
      const cls = i % 2 === 0 ? 'ember-a' : 'ember-b';
      const dur = (5.6 + rand() * 3.8).toFixed(2);
      const delay = (rand() * 5.2).toFixed(2);
      out.push(
        `<rect x="${fmt(x)}" y="${fmt(y)}" width="${sz}" height="${sz}" rx="0.9" fill="${fill}" class="${cls}" style="animation-duration:${dur}s;animation-delay:${delay}s" opacity="0"/>`
      );
    }
  }
  return `<g>${out.join('')}</g>`;
}

function getCascade(config, key) {
  return Number(config.animation?.cascade?.[key] ?? 0);
}

function renderNeuralConstellation(width, height, p, seed = 7701, count = 12) {
  const rand = seededRand(seed);
  const pts = [];
  for (let i = 0; i < count; i += 1) {
    // Keep nodes primarily along the left/right edges so center content stays ultra-legible
    const onLeft = i % 2 === 0;
    const x = onLeft ? 16 + rand() * 88 : width - 16 - rand() * 98;
    const y = 18 + rand() * (height - 36);
    pts.push([x, y]);
  }
  const lines = [];
  for (let i = 0; i < pts.length; i += 1) {
    for (let j = i + 1; j < pts.length; j += 1) {
      const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
      if (d < 115) {
        lines.push(`<line x1="${fmt(pts[i][0])}" y1="${fmt(pts[i][1])}" x2="${fmt(pts[j][0])}" y2="${fmt(pts[j][1])}" stroke="${p.accent}" stroke-opacity="0.16" stroke-width="0.9"/>`);
      }
    }
  }
  const dots = pts.map(([x, y], i) => {
    const s = 3 + (i % 2);
    return `<rect x="${fmt(x - s / 2)}" y="${fmt(y - s / 2)}" width="${s}" height="${s}" rx="1" fill="${i % 3 === 0 ? p.squares[4] : p.squares[2]}" opacity="0.48" class="twinkle" style="animation-delay:${(i * 0.27).toFixed(2)}s"/>`;
  });
  return `<g opacity="0.9">${lines.join('')}${dots.join('')}</g>`;
}

function isDarkPalette(p) {
  const hex = String(p.card || '#12100D').replace('#', '');
  if (hex.length !== 6) return true;
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  return (r * 0.299 + g * 0.587 + b * 0.114) < 128;
}

function getStatusAccent(isDark) {
  // Borrowed from LANG_SWATCHES mint accent for ~5% live/online status contrast
  return isDark ? '#7BC496' : '#4E7A5B';
}

function wrapSvg({ width, height, title, fontCss, css, defs = '', body, p, rx = 16, richBg = false, sheen = false, sheenDelay = '0s' }) {
  const isDark = isDarkPalette(p);
  const auroraOp1 = richBg ? 0.14 : 0.08;
  const auroraOp2 = richBg ? 0.1 : 0.055;
  const dotOp = richBg ? 0.28 : 0.17;
  const rimPeak = isDark ? p.shimmer : p.accent;
  const rimOp = isDark ? '0.42' : '0.32';
  const rimMid = isDark ? '0.16' : '0.12';
  const sheenColor = isDark ? p.shimmer : p.squares[4];
  const sheenOp = isDark ? '0.48' : '0.28';

  const hollow = height >= 100
    ? `<g opacity="0.22">
        <rect x="14" y="${height - 30}" width="12" height="12" rx="3" fill="none" stroke="${p.accent}" stroke-width="1"/>
        <rect x="${width - 36}" y="${height - 34}" width="16" height="16" rx="3.5" fill="none" stroke="${p.squares[3]}" stroke-width="1"/>
        <rect x="${width - 52}" y="18" width="9" height="9" rx="2.2" fill="none" stroke="${p.squares[2]}" stroke-width="0.9"/>
      </g>`
    : '';
  const extraBg = richBg ? renderNeuralConstellation(width, height, p, 7701 + width, 16) : '';
  const sheenMarkup = sheen
    ? `<rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="${rx}" pathLength="100" fill="none" stroke="${sheenColor}" stroke-width="1.4" stroke-linecap="round" stroke-dasharray="14 86" class="sheen-path" style="animation-delay:${sheenDelay}" opacity="0"/>`
    : '';
  const bgAnim = `
    @keyframes svgOrbA{0%,100%{transform:translate(0,0);}50%{transform:translate(26px,14px);}}
    @keyframes svgOrbB{0%,100%{transform:translate(0,0);}50%{transform:translate(-22px,-16px);}}
    @keyframes borderSheen{0%{stroke-dashoffset:16;opacity:0;}8%{opacity:${sheenOp};}50%{opacity:${sheenOp};}64%,100%{stroke-dashoffset:-100;opacity:0;}}
    .svg-orb-a{animation:svgOrbA 18s ease-in-out infinite;}
    .svg-orb-b{animation:svgOrbB 22s ease-in-out infinite;}
    .sheen-path{animation:borderSheen 10.5s ease-in-out infinite;}
  `.replace(/\s+/g, ' ').trim();

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}">
  <title>${esc(title)}</title>
  <defs>
    <clipPath id="card-bg-clip">
      <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="${rx - 0.5}"/>
    </clipPath>
    <pattern id="card-dot-grid" width="24" height="24" patternUnits="userSpaceOnUse">
      <circle cx="12" cy="12" r="1.1" fill="${p.accent}" fill-opacity="${dotOp}"/>
    </pattern>
    <radialGradient id="card-aurora-a" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${p.squares[3]}" stop-opacity="${auroraOp1}"/>
      <stop offset="100%" stop-color="${p.squares[3]}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="card-aurora-b" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${p.squares[4]}" stop-opacity="${auroraOp2}"/>
      <stop offset="100%" stop-color="${p.squares[4]}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="card-rim-top" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${rimPeak}" stop-opacity="0"/>
      <stop offset="28%" stop-color="${rimPeak}" stop-opacity="${rimMid}"/>
      <stop offset="50%" stop-color="${rimPeak}" stop-opacity="${rimOp}"/>
      <stop offset="72%" stop-color="${rimPeak}" stop-opacity="${rimMid}"/>
      <stop offset="100%" stop-color="${rimPeak}" stop-opacity="0"/>
    </linearGradient>
    ${defs}
    <style>${fontCss}${bgAnim}${css}</style>
  </defs>
  <rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="${rx}" fill="${p.card}" stroke="${p.border}" stroke-width="1.5"/>
  <g clip-path="url(#card-bg-clip)">
    <rect x="0" y="0" width="${width}" height="${height}" fill="url(#card-dot-grid)"/>
    <ellipse class="svg-orb-a" cx="${fmt(width * 0.14)}" cy="${fmt(height * 0.12)}" rx="${fmt(Math.max(180, width * 0.3))}" ry="${fmt(Math.max(90, height * 0.62))}" fill="url(#card-aurora-a)"/>
    <ellipse class="svg-orb-b" cx="${fmt(width * 0.88)}" cy="${fmt(height * 0.88)}" rx="${fmt(Math.max(170, width * 0.28))}" ry="${fmt(Math.max(90, height * 0.6))}" fill="url(#card-aurora-b)"/>
    ${hollow}
    ${extraBg}
    <line x1="${rx}" y1="1.25" x2="${width - rx}" y2="1.25" stroke="url(#card-rim-top)" stroke-width="1.15"/>
  </g>
  ${sheenMarkup}
  ${body}
</svg>`;
}

function renderSampleBadge(x, y, p, label = 'Sample data') {
  const w = 88;
  return `<g transform="translate(${fmt(x)} ${fmt(y)})">
    <rect width="${w}" height="22" rx="6" fill="${p.badgeBg}" stroke="${p.accent}" stroke-opacity="0.38" stroke-width="1"/>
    <rect x="7" y="8" width="6" height="6" rx="1.5" fill="${p.accent}"/>
    <text x="18" y="15" font-size="10.2" font-weight="700" fill="${p.badgeText}">${esc(label)}</text>
  </g>`;
}

function renderCornerPixels(width, height, p, mode = 'default') {
  if (mode === 'off') return '';
  if (mode === 'calm') {
    // Minimal static blueprint tick mark so secondary data cards stay calm
    return `<g opacity="0.45">
      <line x1="${width - 26}" y1="16" x2="${width - 14}" y2="16" stroke="${p.squares[2]}" stroke-width="1.1"/>
      <line x1="${width - 14}" y1="16" x2="${width - 14}" y2="28" stroke="${p.squares[2]}" stroke-width="1.1"/>
      <rect x="${width - 21}" y="20" width="3.5" height="3.5" rx="0.8" fill="${p.squares[3]}"/>
    </g>`;
  }
  return `<g opacity="0.68">
    <rect x="${width - 28}" y="14" width="6" height="6" rx="1.5" fill="${p.squares[2]}" class="twinkle" style="animation-delay:0s"/>
    <rect x="${width - 19}" y="14" width="6" height="6" rx="1.5" fill="${p.squares[3]}" class="twinkle" style="animation-delay:0.45s"/>
    <rect x="${width - 19}" y="23" width="6" height="6" rx="1.5" fill="${p.squares[4]}" class="twinkle" style="animation-delay:0.9s"/>
  </g>`;
}

function renderCardLabel(x, y, label, p) {
  return `<g transform="translate(${fmt(x)} ${fmt(y)})">
    <rect x="0" y="2" width="11" height="11" rx="2.8" fill="${p.accent}"/>
    <text x="20" y="12" font-size="13.5" font-weight="700" letter-spacing="1.6" fill="${p.muted}">${esc(label)}</text>
  </g>`;
}

// ---------- 1. HEADER CARD (1280 x 420) ----------
async function renderHeaderCard(config, avatar, theme, embedder) {
  const p = config.palette[theme];
  const dur = config.animation.durationSeconds;
  const name = String(config.displayName || 'WZINN').toUpperCase().slice(0, 8);
  const role = config.role;
  const location = config.location;
  const topTag = `${config.username} // PROFILE`;
  const W = 1280;
  const H = 420;

  // Portrait grid (40 x 40) on left
  const n = avatar.size;
  const pCell = 7;
  const pGap = 1.4;
  const pTotal = n * pCell + (n - 1) * pGap;
  const pOriginX = 48;
  const pOriginY = Math.round((H - pTotal) / 2);
  const pFramePad = 12;

  const portraitRects = [];
  for (let y = 0; y < n; y += 1) {
    for (let x = 0; x < n; x += 1) {
      const shadeIdx = avatar.grid[y][x];
      let fill;
      if (shadeIdx === 0) {
        fill = p.portrait[0];
      } else if (theme === 'light') {
        // Flip shades for light mode: bright photo values -> lighter amber; dark photo features -> deep espresso amber
        const inv = 7 - shadeIdx; // 1->6 (darkest), 6->1 (lightest)
        fill = p.portrait[inv];
      } else {
        // Dark mode: bright photo values -> glowing solar gold; dark photo features -> dark warm charcoal
        fill = p.portrait[shadeIdx];
      }
      const wave = Math.floor(((x + y) / (2 * n)) * 14);
      const delay = (wave * 0.09).toFixed(2);
      const op = shadeIdx === 0 ? ' opacity="0.48"' : '';
      // Subtle ambient shimmer sparkle on bright face/hair highlights during hold
      const isSparkle = shadeIdx >= 5 && ((x * 7 + y * 13) % 19 === 0);
      const cls = shadeIdx === 0
        ? ''
        : isSparkle
          ? ` class="sq portrait-spark" style="animation-delay:${((x + y) % 9 * 0.4).toFixed(2)}s"`
          : ` class="sq anim-pop" style="animation-delay:${delay}s"`;
      portraitRects.push(
        `<rect x="${fmt(pOriginX + x * (pCell + pGap))}" y="${fmt(pOriginY + y * (pCell + pGap))}" width="${pCell}" height="${pCell}" rx="1.8" fill="${fill}"${op}${cls}/>`
      );
    }
  }

  // Right side: 5x7 pixel font wordmark inside ambient contribution graph grid
  const wordCols = name.length * 5 + Math.max(0, name.length - 1);
  const padCols = 2;
  const gridCols = wordCols + padCols * 2;
  const gridRows = 7;
  const gCell = name.length <= 5 ? 19 : name.length <= 6 ? 17 : 15;
  const gGap = name.length <= 5 ? 4.5 : 4;
  const gWidth = gridCols * gCell + (gridCols - 1) * gGap;
  const gHeight = gridRows * gCell + (gridRows - 1) * gGap;
  const gOriginX = 434;
  const gOriginY = 104;

  const isLetter = new Set();
  for (let i = 0; i < name.length; i += 1) {
    const ch = name[i];
    const glyph = PIXEL_FONT_5X7[ch] || PIXEL_FONT_5X7[' '];
    const baseCol = padCols + i * 6;
    for (let r = 0; r < 7; r += 1) {
      for (let c = 0; c < 5; c += 1) {
        if (glyph[r][c] === '1') {
          isLetter.add(`${baseCol + c},${r}`);
        }
      }
    }
  }

  const rand = seededRand(4242);
  const nameRects = [];
  const letterRectsOnly = [];
  for (let c = 0; c < gridCols; c += 1) {
    for (let r = 0; r < gridRows; r += 1) {
      const rx = gOriginX + c * (gCell + gGap);
      const ry = gOriginY + r * (gCell + gGap);
      const key = `${c},${r}`;
      if (isLetter.has(key)) {
        const delay = (0.045 * c + 0.025 * r).toFixed(2);
        const shade = theme === 'dark' ? (r < 2 ? p.squares[4] : r < 5 ? p.squares[3] : p.squares[4]) : (r < 2 ? p.squares[4] : r < 5 ? p.squares[3] : p.squares[4]);
        nameRects.push(
          `<rect x="${fmt(rx)}" y="${fmt(ry)}" width="${gCell}" height="${gCell}" rx="3.2" fill="${p.squares[1]}" opacity="0.45"/>`
        );
        letterRectsOnly.push(
          `<rect x="${fmt(rx)}" y="${fmt(ry)}" width="${gCell}" height="${gCell}" rx="3.2" fill="${shade}" class="sq name-on" style="animation-delay:${delay}s"/>`
        );
      } else {
        const lvl = rand() > 0.74 ? 1 : 0;
        const fill = lvl === 1 ? p.squares[1] : p.squares[0];
        const op = lvl === 1 ? (theme === 'dark' ? '0.45' : '0.7') : (theme === 'dark' ? '0.6' : '0.75');
        const breathe = lvl === 1 ? ` class="ambient-dot" style="animation-delay:${((c * 0.19 + r * 0.37) % 3.2).toFixed(2)}s"` : '';
        nameRects.push(
          `<rect x="${fmt(rx)}" y="${fmt(ry)}" width="${gCell}" height="${gCell}" rx="3.2" fill="${fill}" opacity="${op}"${breathe}/>`
        );
      }
    }
  }

  // Shimmer gradient clipped strictly to the letter squares
  const isDark = theme === 'dark';
  const statusCol = getStatusAccent(isDark);
  const scanEdgeCol = isDark ? p.shimmer : p.squares[4];
  const coordText = '10.8°N · 106.6°E';
  const sysText = 'SYS // ACTIVE';

  const defs = `
    <filter id="hdr-glow" filterUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">
      <feGaussianBlur stdDeviation="${isDark ? '2.8' : '1.3'}" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <filter id="hdr-scan-glow" filterUnits="userSpaceOnUse" x="${pOriginX - 10}" y="${pOriginY - 10}" width="${fmt(pTotal + 20)}" height="${fmt(pTotal + 20)}">
      <feGaussianBlur stdDeviation="${isDark ? '2.2' : '1.1'}" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <clipPath id="name-clip">
      ${Array.from(isLetter).map((k) => {
        const [c, r] = k.split(',').map(Number);
        return `<rect x="${fmt(gOriginX + c * (gCell + gGap))}" y="${fmt(gOriginY + r * (gCell + gGap))}" width="${gCell}" height="${gCell}" rx="3.2"/>`;
      }).join('')}
    </clipPath>
    <linearGradient id="shimmer-grad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${p.shimmer}" stop-opacity="0"/>
      <stop offset="50%" stop-color="${p.shimmer}" stop-opacity="${isDark ? '0.88' : '0.82'}"/>
      <stop offset="100%" stop-color="${p.shimmer}" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="portrait-glow" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${p.squares[3]}" stop-opacity="${isDark ? '0.18' : '0.09'}"/>
      <stop offset="100%" stop-color="${p.squares[4]}" stop-opacity="0"/>
    </linearGradient>
    <clipPath id="portrait-clip">
      <rect x="${pOriginX}" y="${pOriginY}" width="${fmt(pTotal)}" height="${fmt(pTotal)}" rx="8"/>
    </clipPath>
    <linearGradient id="scan-grad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="${p.accent}" stop-opacity="0"/>
      <stop offset="68%" stop-color="${p.accent}" stop-opacity="${isDark ? '0.26' : '0.16'}"/>
      <stop offset="96%" stop-color="${scanEdgeCol}" stop-opacity="${isDark ? '0.72' : '0.45'}"/>
      <stop offset="100%" stop-color="${scanEdgeCol}" stop-opacity="0.95"/>
    </linearGradient>
  `;

  const extraCss = `
    @keyframes nameIgnite{
      0%,62%{opacity:1;transform:scale(1);}
      70%{opacity:0.12;transform:scale(0.62);}
      77%{opacity:0.12;transform:scale(0.62);}
      83%{opacity:1;transform:scale(1.12);}
      88%,100%{opacity:1;transform:scale(1);}
    }
    @keyframes shimmerSweep{
      0%,8%{transform:translateX(${-gWidth}px);opacity:0;}
      12%{opacity:0.95;}
      30%{transform:translateX(${gWidth + 140}px);opacity:0.95;}
      34%,46%{transform:translateX(${-gWidth}px);opacity:0;}
      50%{opacity:0.85;}
      62%{transform:translateX(${gWidth + 140}px);opacity:0.85;}
      66%,100%{transform:translateX(${gWidth + 140}px);opacity:0;}
    }
    @keyframes wmMicroGlitch{
      0%,91.5%,95.5%,100%{transform:translateX(0);opacity:1;}
      92.2%{transform:translateX(-2.5px);opacity:0.86;}
      93.1%{transform:translateX(2.5px);opacity:1;}
      94%{transform:translateX(-1px);opacity:0.92;}
    }
    @keyframes portraitSpark{
      0%,100%{opacity:0.82;transform:scale(1);}
      45%{opacity:1;transform:scale(1.12);}
      65%{opacity:0.9;transform:scale(1);}
    }
    @keyframes ambientBreathe{
      0%,100%{opacity:0.2;}
      50%{opacity:0.78;}
    }
    @keyframes portraitScan{
      0%,100%{transform:translateY(-36px);opacity:0;}
      10%{opacity:${isDark ? '0.92' : '0.72'};}
      56%{transform:translateY(${fmt(pTotal + 12)}px);opacity:${isDark ? '0.92' : '0.72'};}
      66%{opacity:0;}
    }
    @keyframes statusPulse{
      0%,100%{opacity:0.55;transform:scale(0.9);}
      50%{opacity:1;transform:scale(1.22);}
    }
    @keyframes cursorBlink{
      0%,48%,100%{opacity:1;}
      52%,92%{opacity:0.15;}
    }
    .name-on{transform-box:fill-box;transform-origin:center;animation:nameIgnite ${dur}s cubic-bezier(0.22,1,0.36,1) infinite;}
    .wm-glitch{animation:wmMicroGlitch 10s steps(1) infinite;}
    .shimmer-rect{animation:shimmerSweep ${dur}s ease-in-out infinite;}
    .portrait-spark{animation:portraitSpark 3.4s ease-in-out infinite;}
    .ambient-dot{animation:ambientBreathe 3.2s ease-in-out infinite;}
    .scan-line{animation:portraitScan 5.2s cubic-bezier(0.35,0.05,0.65,0.95) infinite;}
    .status-pulse{transform-box:fill-box;transform-origin:center;animation:statusPulse 2.1s ease-in-out infinite;}
    .cursor-sq{animation:cursorBlink 1.15s steps(1) infinite;}
  `;

  const livingGlints = [
    { c: 12, r: 19, delay: '0.2s', dur: '4.2s', sz: 5.5 },
    { c: 23, r: 20, delay: '0.35s', dur: '4.2s', sz: 5.5 },
    { c: 18, r: 8, delay: '1.6s', dur: '4.8s', sz: 6 },
    { c: 26, r: 13, delay: '2.7s', dur: '4.6s', sz: 5.5 },
    { c: 11, r: 12, delay: '3.4s', dur: '5.0s', sz: 5 },
  ].map((g) => `<rect x="${fmt(pOriginX + g.c * (pCell + pGap) + (pCell - g.sz) / 2)}" y="${fmt(pOriginY + g.r * (pCell + pGap) + (pCell - g.sz) / 2)}" width="${g.sz}" height="${g.sz}" rx="1.6" fill="${p.shimmer}" class="glint" style="animation-delay:${g.delay};animation-duration:${g.dur}" opacity="0"/>`).join('');

  const pFrameX = pOriginX - pFramePad;
  const pFrameY = pOriginY - pFramePad;
  const pFrameS = pTotal + pFramePad * 2;
  const portraitCornerMotes = [
    { x: pFrameX - 7, y: pFrameY + 8, d: '0s', c: p.squares[3] },
    { x: pFrameX + pFrameS + 2, y: pFrameY + 12, d: '1.1s', c: p.squares[4] },
    { x: pFrameX - 6, y: pFrameY + pFrameS - 14, d: '2.2s', c: p.squares[2] },
    { x: pFrameX + pFrameS + 3, y: pFrameY + pFrameS - 10, d: '3.1s', c: p.squares[3] },
  ].map((m) => `<rect x="${fmt(m.x)}" y="${fmt(m.y)}" width="5" height="5" rx="1.4" fill="${m.c}" class="corner-drift" style="animation-delay:${m.d}"/>`).join('');

  const headerEmbers = renderEmbers([
    { x: 12, y: 50, w: 24, h: 320, count: 5 },
    { x: 400, y: 40, w: 24, h: 340, count: 5 },
    { x: 1200, y: 60, w: 62, h: 310, count: 6 },
  ], p, 9101, config.embers?.enabled !== false);

  const body = `
    ${headerEmbers}
    ${renderCornerPixels(W, H, p, 'calm')}
    <rect x="${pFrameX}" y="${pFrameY}" width="${fmt(pFrameS)}" height="${fmt(pFrameS)}" rx="12" fill="url(#portrait-glow)" stroke="${p.accent}" stroke-width="1.3" class="aura-frame"/>
    <path d="M${pFrameX - 4},${pFrameY + 14}V${pFrameY - 4}H${pFrameX + 14}M${pFrameX + pFrameS - 14},${pFrameY - 4}H${pFrameX + pFrameS + 4}V${pFrameY + 14}M${pFrameX - 4},${pFrameY + pFrameS - 14}V${pFrameY + pFrameS + 4}H${pFrameX + 14}M${pFrameX + pFrameS - 14},${pFrameY + pFrameS + 4}H${pFrameX + pFrameS + 4}V${pFrameY + pFrameS - 14}" fill="none" stroke="${p.squares[3]}" stroke-width="1.3" opacity="0.65"/>
    ${portraitCornerMotes}
    <g>${portraitRects.join('')}</g>
    <g>${livingGlints}</g>
    <g clip-path="url(#portrait-clip)">
      <g class="scan-line" opacity="0">
        <rect x="${pOriginX}" y="${pOriginY - 30}" width="${fmt(pTotal)}" height="30" fill="url(#scan-grad)"/>
        <line x1="${pOriginX}" y1="${pOriginY}" x2="${fmt(pOriginX + pTotal)}" y2="${pOriginY}" stroke="${scanEdgeCol}" stroke-width="1.8" filter="url(#hdr-scan-glow)"/>
      </g>
    </g>

    <g transform="translate(${gOriginX} 54)">
      <circle cx="5.5" cy="7.5" r="4" fill="${statusCol}" class="status-pulse"/>
      <text x="18" y="12" font-size="13.5" font-weight="700" letter-spacing="1.8" fill="${p.muted}">${esc(topTag)}</text>
    </g>

    <g transform="translate(${W - 210} 44)">
      <rect width="168" height="28" rx="8" fill="${p.badgeBg}" stroke="${p.accent}" stroke-opacity="0.55" stroke-width="1.1"/>
      <rect x="11" y="10.5" width="7" height="7" rx="1.8" fill="${statusCol}" class="cursor-sq"/>
      <text x="26" y="18.5" font-size="11.5" font-weight="700" letter-spacing="0.8" fill="${p.badgeText}">INTERACTIVE ↗</text>
    </g>

    <rect x="${gOriginX - 10}" y="${gOriginY - 10}" width="${fmt(gWidth + 20)}" height="${fmt(gHeight + 20)}" rx="12" fill="${p.surface}" stroke="${p.border}" stroke-width="1"/>
    <g>${nameRects.join('')}</g>
    <g class="wm-glitch" filter="url(#hdr-glow)">${letterRectsOnly.join('')}</g>
    <g clip-path="url(#name-clip)">
      <rect class="shimmer-rect" x="${gOriginX - 100}" y="${gOriginY - 10}" width="180" height="${fmt(gHeight + 20)}" fill="url(#shimmer-grad)" opacity="0"/>
    </g>

    <text x="${gOriginX}" y="${gOriginY + gHeight + 54}" font-size="21" font-weight="700" fill="${p.text}" class="anim-fade">${esc(role)}</text>

    <g transform="translate(${gOriginX} ${gOriginY + gHeight + 74})" class="anim-fade">
      ${getIconMarkup('pin', 18, 0, 1, p.accent)}
      <text x="26" y="16" font-size="16" font-weight="400" fill="${p.muted}">${esc(location)}</text>
      <rect x="${26 + Math.round(location.length * 9.5) - 10}" y="3.5" width="8" height="14" rx="1.8" fill="${p.accent}" class="cursor-sq"/>
    </g>

    <g transform="translate(${W - 42} ${H - 22})" opacity="0.62">
      <text x="0" y="0" text-anchor="end" font-size="10.2" font-weight="700" letter-spacing="1.2" fill="${p.muted}">${esc(coordText)}  ·  ${esc(sysText)}</text>
      <circle cx="${-(sysText.length * 7.4 + 12)}" cy="-3.5" r="2.6" fill="${statusCol}" class="status-pulse"/>
    </g>
    <text x="${pFrameX}" y="${H - 22}" font-size="10" font-weight="700" letter-spacing="1.4" fill="${p.muted}" opacity="0.52">VISION // 40×40</text>
  `;

  const textUsed = `${topTag}${role}${location}${coordText}${sysText}INTERACTIVE ↗VISION // 40×40`;
  const fontCss = await embedder.createFontCss(textUsed);
  return wrapSvg({
    width: W,
    height: H,
    title: `${name} — ${role}`,
    fontCss,
    css: buildLoopCss(dur, extraCss, getCascade(config, 'header')),
    defs,
    body,
    p,
    richBg: true,
    sheen: true,
  });
}

// ---------- 2. ABOUT CARD (git log --graph, 1280 x 304) ----------
async function renderAboutCard(config, theme, embedder) {
  const p = config.palette[theme];
  const dur = config.animation.durationSeconds;
  const W = 1280;
  const H = 304;
  const commits = config.commits || [];
  const startY = 88;
  const rowGap = 52;
  const railX = 56;
  const lineEndY = startY + Math.max(0, commits.length - 1) * rowGap;

  const isDark = theme === 'dark';
  const statusCol = getStatusAccent(isDark);
  const rows = [];
  const textParts = ['ABOUT', 'git log --graph --oneline'];
  commits.forEach((c, idx) => {
    const y = startY + idx * rowGap;
    const hash = shortHash(c.message);
    const delay = (idx * 0.14).toFixed(2);
    const isHead = idx === 0;
    const refText = c.ref ? `(${c.ref})` : '';
    textParts.push(hash, c.message, c.date, refText);

    const nodeFill = isHead ? statusCol : p.squares[3 - Math.min(2, idx)];
    const refBadgeX = 168 + Math.round(c.message.length * 10.2) + 12;
    const refBadgeW = Math.round(refText.length * 7.5) + 32;
    const cursorX = refText ? refBadgeX + refBadgeW + 10 : 168 + Math.round(c.message.length * 10.2) + 10;

    rows.push(`<g class="anim-fade" style="animation-delay:${delay}s">
      ${isHead ? `<rect x="${railX - 10}" y="${y - 10}" width="20" height="20" rx="5" fill="none" stroke="${statusCol}" stroke-width="1.6" class="halo-ring" opacity="0"/>
      <rect x="${railX - 10}" y="${y - 10}" width="20" height="20" rx="5" fill="${statusCol}" opacity="0.2"/>` : ''}
      <rect x="${railX - 6}" y="${y - 6}" width="12" height="12" rx="3" fill="${nodeFill}" stroke="${p.card}" stroke-width="2" class="sq anim-pop"${isHead ? ' filter="url(#about-glow)"' : ''} style="animation-delay:${delay}s"/>
      <text x="86" y="${y + 6}" font-size="16" font-weight="700" fill="${p.accent}">${hash}</text>
      <text x="168" y="${y + 6}" font-size="17" font-weight="${isHead ? '700' : '400'}" fill="${p.text}">${esc(c.message)}</text>
      ${refText ? `<g transform="translate(${fmt(refBadgeX)} ${y - 12})" class="glow-pulse">
        <rect width="${fmt(refBadgeW)}" height="25" rx="6" fill="${p.badgeBg}" stroke="${statusCol}" stroke-opacity="0.55" stroke-width="1"/>
        <circle cx="11" cy="12.5" r="3" fill="${statusCol}" class="status-pulse"/>
        <text x="20" y="17" font-size="12.5" font-weight="700" fill="${p.badgeText}">${esc(refText)}</text>
      </g>` : ''}
      ${isHead ? `<rect x="${fmt(cursorX)}" y="${y - 6}" width="8" height="15" rx="1.5" fill="${statusCol}" class="term-cur"/>` : ''}
      <text x="${W - 44}" y="${y + 6}" text-anchor="end" font-size="14.5" fill="${p.muted}">${esc(c.date)}</text>
      ${idx < commits.length - 1 ? `<line x1="86" y1="${y + 26}" x2="${W - 44}" y2="${y + 26}" stroke="${p.border}" stroke-width="1" stroke-dasharray="3 5" opacity="0.7"/>` : ''}
    </g>`);
  });

  const aboutDefs = `
    <filter id="about-glow" filterUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">
      <feGaussianBlur stdDeviation="${isDark ? '2.8' : '1.4'}" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  `;

  const aboutExtraCss = `
    @keyframes signalTravel{
      0%{transform:translateY(0);opacity:0;}
      10%{opacity:1;}
      85%{opacity:1;}
      100%{transform:translateY(${lineEndY - startY}px);opacity:0;}
    }
    @keyframes statusPulse{0%,100%{opacity:.55;transform:scale(.9);}50%{opacity:1;transform:scale(1.22);}}
    @keyframes termBlink{0%,48%,100%{opacity:1;}52%,92%{opacity:.14;}}
    .signal-dot{animation:signalTravel 3.2s cubic-bezier(0.45,0,0.55,1) infinite;}
    .status-pulse{transform-box:fill-box;transform-origin:center;animation:statusPulse 2.1s ease-in-out infinite;}
    .term-cur{animation:termBlink 1.1s steps(1) infinite;}
  `;

  const body = `
    ${renderCornerPixels(W, H, p, 'calm')}
    ${renderCardLabel(38, 30, 'ABOUT', p)}
    <text x="${W - 44}" y="42" text-anchor="end" font-size="13.5" fill="${p.muted}">git log --graph --oneline</text>
    <line x1="38" y1="56" x2="${W - 44}" y2="56" stroke="${p.border}" stroke-width="1"/>

    <line x1="${railX}" y1="${startY}" x2="${railX}" y2="${lineEndY}" stroke="${p.squares[2]}" stroke-width="3" stroke-linecap="round" stroke-dasharray="240" class="anim-draw"/>
    <rect x="${railX - 4}" y="${startY - 4}" width="8" height="14" rx="3" fill="${isDark ? p.shimmer : p.squares[4]}" class="signal-dot" filter="url(#about-glow)" opacity="0"/>
    ${rows.join('')}
  `;

  const fontCss = await embedder.createFontCss(textParts.join(''));
  return wrapSvg({
    width: W,
    height: H,
    title: 'About — git log graph',
    fontCss,
    css: buildLoopCss(dur, aboutExtraCss, getCascade(config, 'about')),
    defs: aboutDefs,
    body,
    p,
  });
}

// ---------- 3. STACK CARD (2 rows x 8 tiles = 16 tools, 1280 x 326) ----------
async function renderStackCard(config, theme, embedder) {
  const p = config.palette[theme];
  const dur = config.animation.durationSeconds;
  const W = 1280;
  const H = 326;
  const tools = (config.stack || []).slice(0, 16);
  const cols = 8;
  const tileW = 134;
  const tileH = 104;
  const gapX = 17;
  const gapY = 16;
  const totalW = cols * tileW + (cols - 1) * gapX;
  const startX = Math.round((W - totalW) / 2);
  const startY = 78;

  const textParts = ['TECH STACK', `${tools.length} tools · 2 x 8`];
  const tiles = tools.map((tool, idx) => {
    const row = Math.floor(idx / cols);
    const col = idx % cols;
    const x = startX + col * (tileW + gapX);
    const y = startY + row * (tileH + gapY);
    const delay = ((col + row * 2) * 0.07).toFixed(2);
    textParts.push(tool.name);

    const iconColor = theme === 'dark' ? p.text : p.text;
    const accentDot = p.squares[row === 0 ? 3 : 4];
    const iconSvg = getIconMarkup(tool.slug, 38, x + (tileW - 38) / 2, y + 17, iconColor);

    return `<g class="anim-flip" style="animation-delay:${delay}s">
      <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="11" fill="${p.surface}" stroke="${p.border}" stroke-width="1.2"/>
      <rect x="${x + tileW - 14}" y="${y + 10}" width="5" height="5" rx="1.4" fill="${accentDot}" class="beacon" style="animation-delay:${(idx * 0.16).toFixed(2)}s"/>
      ${iconSvg}
      <text x="${x + tileW / 2}" y="${y + 85}" text-anchor="middle" font-size="14.2" font-weight="700" fill="${p.text}">${esc(tool.name)}</text>
    </g>`;
  });

  const body = `
    ${renderCornerPixels(W, H, p, 'calm')}
    ${renderCardLabel(38, 30, 'TECH STACK', p)}
    <text x="${W - 44}" y="42" text-anchor="end" font-size="13.5" fill="${p.muted}">${tools.length} tools · 2 x 8</text>
    <line x1="38" y1="56" x2="${W - 44}" y2="56" stroke="${p.border}" stroke-width="1"/>
    ${tiles.join('')}
  `;

  const fontCss = await embedder.createFontCss(textParts.join(''));
  return wrapSvg({
    width: W,
    height: H,
    title: 'Tech Stack — 16 tools',
    fontCss,
    css: buildLoopCss(dur, '', getCascade(config, 'stack')),
    body,
    p,
  });
}

// ---------- 4. STATS CARD (half width, 630 x 360) ----------
async function renderStatsCard(config, data, theme, embedder) {
  const p = config.palette[theme];
  const dur = config.animation.durationSeconds;
  const W = 630;
  const H = 360;
  const isSample = data.source === 'sample';

  const metrics = [
    { label: 'Commits', value: data.stats.commits },
    { label: 'PRs', value: data.stats.prs },
    { label: 'Issues', value: data.stats.issues },
    { label: 'Stars', value: data.stats.stars },
    { label: 'Repos', value: data.stats.repos },
  ];

  const maxVal = Math.max(1, ...metrics.map((m) => m.value));
  const maxBlocks = 11;
  const blockW = 54;
  const blockH = 14;
  const blockGap = 4.5;
  const colGap = 46;
  const totalW = metrics.length * blockW + (metrics.length - 1) * colGap;
  const startX = Math.round((W - totalW) / 2);
  const baseY = 292;

  const textParts = ['STATS', `${data.followers} followers`, 'log scale', isSample ? 'Sample data' : ''];
  const towers = [];

  metrics.forEach((m, idx) => {
    const cx = startX + idx * (blockW + colGap);
    // Log scale so small real values remain clearly visible alongside large commit totals
    const blocks = m.value > 0
      ? Math.max(1, Math.min(maxBlocks, Math.round((Math.log10(m.value + 1) / Math.log10(maxVal + 1)) * maxBlocks)))
      : 0;
    const valStr = m.value.toLocaleString('en-US');
    textParts.push(m.label, valStr);

    // Subtle empty background slots for tower guide
    for (let b = 0; b < maxBlocks; b += 1) {
      const by = baseY - (b + 1) * blockH - b * blockGap;
      towers.push(`<rect x="${cx}" y="${fmt(by)}" width="${blockW}" height="${blockH}" rx="3" fill="${p.squares[0]}" opacity="0.5"/>`);
    }

    // Active stacked blocks dropping in bottom-to-top + subtle ambient equalizer glow
    for (let b = 0; b < blocks; b += 1) {
      const by = baseY - (b + 1) * blockH - b * blockGap;
      const ratio = blocks <= 1 ? 1 : b / (blocks - 1);
      const shadeIdx = ratio < 0.25 ? 1 : ratio < 0.55 ? 2 : ratio < 0.85 ? 3 : 4;
      const delay = (idx * 0.1 + b * 0.045).toFixed(2);
      const isTop = b === blocks - 1;
      towers.push(
        `<rect x="${cx}" y="${fmt(by)}" width="${blockW}" height="${blockH}" rx="3" fill="${p.squares[shadeIdx]}" class="sq ${isTop ? 'eq-top' : 'anim-drop'}" style="animation-delay:${delay}s"/>`
      );
      if (!isTop) {
        const pulseDelay = (idx * 0.25 + b * 0.12).toFixed(2);
        towers.push(
          `<rect x="${cx}" y="${fmt(by)}" width="${blockW}" height="${blockH}" rx="3" fill="${p.shimmer}" class="eq-sheen" style="animation-delay:${pulseDelay}s" opacity="0"/>`
        );
      }
    }

    const labelTopY = baseY - blocks * blockH - Math.max(0, blocks - 1) * blockGap - 14;
    const valDelay = (idx * 0.1 + blocks * 0.045).toFixed(2);
    towers.push(
      `<text x="${cx + blockW / 2}" y="${fmt(labelTopY)}" text-anchor="middle" font-size="16.5" font-weight="700" fill="${p.text}" class="anim-fade" style="animation-delay:${valDelay}s">${esc(valStr)}</text>`
    );
    towers.push(
      `<text x="${cx + blockW / 2}" y="${baseY + 28}" text-anchor="middle" font-size="14" font-weight="700" fill="${p.muted}">${esc(m.label)}</text>`
    );
  });

  const body = `
    ${renderCornerPixels(W, H, p, 'calm')}
    ${renderCardLabel(32, 28, 'STATS', p)}
    ${isSample ? renderSampleBadge(W - 122, 24, p) : `<text x="${W - 34}" y="40" text-anchor="end" font-size="13" fill="${p.muted}">${data.followers} followers</text>`}
    <line x1="32" y1="56" x2="${W - 34}" y2="56" stroke="${p.border}" stroke-width="1"/>
    ${towers.join('')}
    <text x="32" y="${H - 15}" font-size="12" fill="${p.muted}" opacity="0.85">log scale · public activity${isSample ? '' : ` · ${data.followers} followers`}</text>
  `;

  const statsExtraCss = `
    @keyframes eqSheen{
      0%,100%{opacity:0;}
      14%{opacity:${theme === 'dark' ? '0.32' : '0.22'};}
      28%{opacity:0;}
    }
    @keyframes eqTopBeat{
      0%,64%{opacity:1;transform:translateY(0) scale(1);}
      72%{opacity:0;transform:translateY(-14px) scale(0.75);}
      79%{opacity:0;transform:translateY(-22px) scale(0.75);}
      86%{opacity:1;transform:translateY(2px) scale(1.06);}
      90%,100%{opacity:1;transform:translateY(0) scale(1);}
    }
    .eq-sheen{animation:eqSheen 3.2s ease-in-out infinite;}
    .eq-top{animation:eqTopBeat ${dur}s cubic-bezier(0.22,1,0.36,1) infinite;}
  `;

  const fontCss = await embedder.createFontCss(textParts.join(''));
  return wrapSvg({
    width: W,
    height: H,
    title: 'GitHub Stats — stacked block towers',
    fontCss,
    css: buildLoopCss(dur, statsExtraCss, getCascade(config, 'stats')),
    body,
    p,
  });
}

// ---------- 5. LANGUAGES CARD (10x10 grid = 1% each, 630 x 360) ----------
async function renderLanguagesCard(config, data, theme, embedder) {
  const p = config.palette[theme];
  const swatches = LANG_SWATCHES[theme];
  const dur = config.animation.durationSeconds;
  const W = 630;
  const H = 360;
  const isSample = data.source === 'sample';
  const items = allocatePercentages(data.languages || []);

  const gridStartX = 36;
  const gridStartY = 82;
  const cell = 20;
  const gap = 4.2;

  // Fill 100 cells row by row (each cell = 1%)
  const cellColors = [];
  items.forEach((item, idx) => {
    const color = swatches[idx % swatches.length];
    for (let k = 0; k < item.squares; k += 1) {
      cellColors.push(color);
    }
  });
  while (cellColors.length < 100) cellColors.push(p.squares[0]);

  const rects = [];
  for (let idx = 0; idx < 100; idx += 1) {
    const r = Math.floor(idx / 10);
    const c = idx % 10;
    const x = gridStartX + c * (cell + gap);
    const y = gridStartY + r * (cell + gap);
    const delay = (idx * 0.012).toFixed(3);
    rects.push(
      `<rect x="${fmt(x)}" y="${fmt(y)}" width="${cell}" height="${cell}" rx="3" fill="${cellColors[idx]}" class="sq anim-pop" style="animation-delay:${delay}s"/>`
    );
  }

  const textParts = ['LANGUAGES', '1 square = 1%', isSample ? 'Sample data' : ''];
  const legendX = 312;
  const legendY = 92;
  const legendRows = items.slice(0, 7).map((item, idx) => {
    const y = legendY + idx * 34;
    const color = swatches[idx % swatches.length];
    const pctStr = `${item.squares}%`;
    textParts.push(item.name, pctStr);
    const barW = Math.max(6, Math.round((item.squares / 100) * 260));
    const delay = (0.1 + idx * 0.07).toFixed(2);
    return `<g class="anim-fade" style="animation-delay:${delay}s">
      <rect x="${legendX}" y="${y}" width="11" height="11" rx="2.8" fill="${color}" class="beacon" style="animation-delay:${(idx * 0.28).toFixed(2)}s"/>
      <text x="${legendX + 20}" y="${y + 11}" font-size="15" font-weight="700" fill="${p.text}">${esc(item.name)}</text>
      <text x="${W - 36}" y="${y + 11}" text-anchor="end" font-size="14.5" font-weight="700" fill="${p.muted}">${pctStr}</text>
      <rect x="${legendX + 20}" y="${y + 18}" width="260" height="4.5" rx="2.2" fill="${p.squares[0]}"/>
      <rect x="${legendX + 20}" y="${y + 18}" width="${barW}" height="4.5" rx="2.2" fill="${color}" class="anim-bar" style="animation-delay:${delay}s"/>
    </g>`;
  });

  const body = `
    ${renderCornerPixels(W, H, p, 'calm')}
    ${renderCardLabel(32, 28, 'LANGUAGES', p)}
    ${isSample ? renderSampleBadge(W - 122, 24, p) : `<text x="${W - 36}" y="40" text-anchor="end" font-size="13" fill="${p.muted}">1 square = 1%</text>`}
    <line x1="32" y1="56" x2="${W - 34}" y2="56" stroke="${p.border}" stroke-width="1"/>
    ${rects.join('')}
    ${legendRows.join('')}
    <text x="36" y="${H - 15}" font-size="12" fill="${p.muted}" opacity="0.85">10x10 share grid${isSample ? '' : ' · bytes across public repos'}</text>
  `;

  const fontCss = await embedder.createFontCss(textParts.join(''));
  return wrapSvg({
    width: W,
    height: H,
    title: 'Languages — 10x10 grid',
    fontCss,
    css: buildLoopCss(dur, '', getCascade(config, 'languages')),
    body,
    p,
  });
}

// ---------- 6. STREAK CARD (1280 x 316) ----------
async function renderStreakCard(config, data, theme, embedder) {
  const p = config.palette[theme];
  const dur = config.animation.durationSeconds;
  const W = 1280;
  const H = 316;
  const isSample = data.source === 'sample';
  const weeks = data.contributions?.weeks || [];
  const longest = data.contributions?.longestStreak || { length: 0, start: null, end: null };
  const current = data.contributions?.currentStreak || { length: 0, start: null, end: null };
  const total = data.contributions?.total || 0;

  const gX = 38;
  const gY = 108;
  const cell = 12;
  const gap = 3;

  const rects = [];
  const streakHotRects = [];
  const monthLabels = [];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  let lastMonth = -1;
  let lastMonthCol = -10;
  let streakStep = 0;

  const textParts = ['STREAK', 'Total Contributions', 'Current Streak', 'Longest Streak', 'Less', 'More', 'days', isSample ? 'Sample data' : ''];

  weeks.forEach((week, wIdx) => {
    const firstDay = week.days[0];
    if (firstDay?.date) {
      const m = Number(firstDay.date.split('-')[1]) - 1;
      if (m !== lastMonth && wIdx < weeks.length - 1 && (wIdx - lastMonthCol >= 3)) {
        lastMonth = m;
        lastMonthCol = wIdx;
        const label = months[m];
        textParts.push(label);
        monthLabels.push(
          `<text x="${gX + wIdx * (cell + gap)}" y="${gY - 12}" font-size="12" fill="${p.muted}">${label}</text>`
        );
      }
    }

    week.days.forEach((d) => {
      const x = gX + wIdx * (cell + gap);
      const y = gY + d.weekday * (cell + gap);
      const fill = p.squares[Math.min(4, Math.max(0, d.level || 0))];
      const delay = (wIdx * 0.015).toFixed(3);
      rects.push(
        `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.6" fill="${fill}" class="sq anim-pop" style="animation-delay:${delay}s"/>`
      );

      if (longest.start && longest.end && d.date >= longest.start && d.date <= longest.end && d.count > 0) {
        const hotDelay = (0.35 + streakStep * 0.06).toFixed(2);
        streakHotRects.push(
          `<rect x="${x - 0.6}" y="${y - 0.6}" width="${cell + 1.2}" height="${cell + 1.2}" rx="3" fill="${p.squares[4]}" fill-opacity="0.35" stroke="${p.shimmer}" stroke-width="1.3" class="streak-hot" style="animation-delay:${hotDelay}s"/>`
        );
        streakStep += 1;
      }
    });
  });

  const extraCss = `
    @keyframes streakIgnite{
      0%,12%{opacity:0.45;}
      20%{opacity:1;}
      32%{opacity:0.55;}
      46%,64%{opacity:0.95;}
      72%,100%{opacity:0;}
    }
    @keyframes yearScan{
      0%,10%{transform:translateX(0);opacity:0;}
      16%{opacity:${theme === 'dark' ? '0.26' : '0.18'};}
      56%{transform:translateX(${weeks.length * (cell + gap) - 24}px);opacity:${theme === 'dark' ? '0.26' : '0.18'};}
      62%,100%{transform:translateX(${weeks.length * (cell + gap) - 24}px);opacity:0;}
    }
    .streak-hot{animation:streakIgnite ${dur}s ease-in-out infinite;}
    .scan-beam{animation:yearScan 6.4s ease-in-out infinite;}
  `;

  // Right stats column
  const panelX = 872;
  const totalStr = total.toLocaleString('en-US');
  const curStr = `${current.length} ${current.length === 1 ? 'day' : 'days'}`;
  const longStr = `${longest.length} ${longest.length === 1 ? 'day' : 'days'}`;
  const curRange = current.start && current.end ? `${formatDateShort(current.start)} – ${formatDateShort(current.end)}` : 'No active streak';
  const longRange = longest.start && longest.end ? `${formatDateShort(longest.start)} – ${formatDateShort(longest.end)}` : '—';
  const firstDate = weeks[0]?.days[0]?.date;
  const lastWeek = weeks[weeks.length - 1];
  const lastDate = lastWeek?.days[lastWeek.days.length - 1]?.date;
  const yearRange = firstDate && lastDate ? `${formatDateShort(firstDate)} – ${formatDateShort(lastDate)}` : 'Past 12 months';

  textParts.push(totalStr, curStr, longStr, curRange, longRange, yearRange);

  const legendX = gX + weeks.length * (cell + gap) - 140;
  const legendY = gY + 7 * (cell + gap) + 22;

  const isDark = theme === 'dark';
  const streakDefs = `
    <filter id="streak-glow" filterUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">
      <feGaussianBlur stdDeviation="${isDark ? '2.2' : '1.1'}" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  `;

  const body = `
    ${renderCornerPixels(W, H, p, 'calm')}
    ${renderCardLabel(38, 30, 'STREAK', p)}
    ${isSample ? renderSampleBadge(W - 128, 24, p) : `<text x="${W - 44}" y="42" text-anchor="end" font-size="13" fill="${p.muted}">${esc(yearRange)}</text>`}
    <line x1="38" y1="56" x2="${W - 44}" y2="56" stroke="${p.border}" stroke-width="1"/>

    ${monthLabels.join('')}
    ${rects.join('')}
    <g filter="url(#streak-glow)">${streakHotRects.join('')}</g>
    <rect x="${gX}" y="${gY - 2}" width="28" height="${7 * (cell + gap) + 2}" rx="4" fill="${p.shimmer}" class="scan-beam" opacity="0"/>

    <g transform="translate(${fmt(Math.max(gX, legendX))} ${legendY})">
      <text x="0" y="10" font-size="12" fill="${p.muted}">Less</text>
      ${p.squares.map((c, i) => `<rect x="${38 + i * 15}" y="0" width="11" height="11" rx="2.4" fill="${c}"/>`).join('')}
      <text x="118" y="10" font-size="12" fill="${p.muted}">More</text>
    </g>

    <text x="${gX}" y="${legendY + 10}" font-size="12" fill="${p.muted}">Highlighted: longest streak (${esc(longRange)})</text>

    <line x1="${panelX - 28}" y1="80" x2="${panelX - 28}" y2="${H - 36}" stroke="${p.border}" stroke-width="1"/>

    <g transform="translate(${panelX} 86)">
      <rect width="364" height="62" rx="10" fill="${p.surface}" stroke="${p.border}" stroke-width="1"/>
      <rect x="14" y="16" width="6" height="30" rx="2" fill="${p.squares[2]}" class="glow-pulse" style="animation-delay:0s"/>
      <text x="32" y="28" font-size="13.5" font-weight="700" fill="${p.muted}">Total Contributions</text>
      <text x="32" y="48" font-size="11.5" fill="${p.muted}">${esc(yearRange)}</text>
      <text x="348" y="40" text-anchor="end" font-size="25" font-weight="700" fill="${p.text}">${esc(totalStr)}</text>
    </g>

    <g transform="translate(${panelX} 158)">
      <rect width="364" height="62" rx="10" fill="${p.surface}" stroke="${p.border}" stroke-width="1"/>
      <rect x="14" y="16" width="6" height="30" rx="2" fill="${p.squares[3]}" class="glow-pulse" style="animation-delay:0.55s"/>
      <text x="32" y="28" font-size="13.5" font-weight="700" fill="${p.muted}">Current Streak</text>
      <text x="32" y="48" font-size="11.5" fill="${p.muted}">${esc(curRange)}</text>
      <text x="348" y="40" text-anchor="end" font-size="25" font-weight="700" fill="${p.text}">${esc(curStr)}</text>
    </g>

    <g transform="translate(${panelX} 230)">
      <rect width="364" height="62" rx="10" fill="${p.badgeBg}" stroke="${p.accent}" stroke-opacity="0.55" stroke-width="1.2"/>
      <rect x="14" y="16" width="6" height="30" rx="2" fill="${p.squares[4]}" class="glow-pulse" filter="url(#streak-glow)" style="animation-delay:1.1s"/>
      <text x="32" y="28" font-size="13.5" font-weight="700" fill="${p.badgeText}">Longest Streak</text>
      <text x="32" y="48" font-size="11.5" fill="${p.muted}">${esc(longRange)}</text>
      <text x="348" y="40" text-anchor="end" font-size="25" font-weight="700" fill="${p.badgeText}">${esc(longStr)}</text>
    </g>
  `;

  const fontCss = await embedder.createFontCss(textParts.join(''));
  return wrapSvg({
    width: W,
    height: H,
    title: `Contribution Streak — ${totalStr} total, ${longStr} longest`,
    fontCss,
    css: buildLoopCss(dur, extraCss, getCascade(config, 'streak')),
    defs: streakDefs,
    body,
    p,
  });
}

// ---------- 7A. PROJECTS HEADING (frameless transparent terminal header, 1280 x 56) ----------
async function renderProjectsHeading(config, count, theme, embedder) {
  const p = config.palette[theme];
  const isDark = theme === 'dark';
  const statusCol = getStatusAccent(isDark);
  const dur = config.animation.durationSeconds;
  const W = 1280;
  const H = 56;
  const metaText = `// ${count} selected repositories`;

  const trail = p.squares.map((c, i) => {
    const delay = (i * 0.22).toFixed(2);
    return `<rect x="${W - 96 + i * 16}" y="20" width="10" height="10" rx="2.4" fill="${c}" class="beacon" style="animation-delay:${delay}s"/>`;
  }).join('');

  const extraCss = `
    @keyframes statusPulse{0%,100%{opacity:.55;transform:scale(.9);}50%{opacity:1;transform:scale(1.22);}}
    .status-pulse{transform-box:fill-box;transform-origin:center;animation:statusPulse 2.1s ease-in-out infinite;}
  `;
  const fontCss = await embedder.createFontCss(`PROJECTS ${metaText}`);
  const css = buildLoopCss(dur, extraCss, getCascade(config, 'projects'));

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Projects">
  <title>Projects</title>
  <defs>
    <linearGradient id="ph-rule" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${p.accent}" stop-opacity="0.9"/>
      <stop offset="32%" stop-color="${p.squares[3]}" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="${p.border}" stop-opacity="0.1"/>
    </linearGradient>
    <style>${fontCss}${css}</style>
  </defs>
  <g transform="translate(8 14)">
    <rect x="0" y="3" width="4" height="16" rx="1.5" fill="${p.accent}"/>
    <text x="16" y="16" font-size="16" font-weight="700" letter-spacing="2.4" fill="${p.text}">PROJECTS</text>
    <circle cx="134" cy="11" r="3" fill="${statusCol}" class="status-pulse"/>
    <text x="148" y="15.5" font-size="12.5" font-weight="400" fill="${p.muted}">${esc(metaText)}</text>
  </g>
  ${trail}
  <line x1="8" y1="45" x2="${W - 8}" y2="45" stroke="url(#ph-rule)" stroke-width="1.3"/>
  <rect x="8" y="43.5" width="44" height="3" rx="1.5" fill="${p.accent}"/>
</svg>`;
}

// ---------- 7B. PROJECT CARD (AI-Lab Blueprint Dossier, half width 630 x 206) ----------
function getLanguageSwatch(lang, theme) {
  const palette = LANG_SWATCHES[theme];
  const key = String(lang || '').toLowerCase();
  const map = {
    python: 0,
    javascript: 2,
    typescript: 3,
    java: 6,
    'c++': 4,
    cpp: 4,
    c: 7,
    go: 3,
    rust: 6,
    html: 6,
    css: 4,
    shell: 5,
    sql: 5,
  };
  if (key in map) return palette[map[key] % palette.length];
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return palette[hash % palette.length];
}

function buildRepoMotif(slot, seed, color, strongColor, isDark) {
  const rand = seededRand(seed);
  const op = isDark ? '0.24' : '0.20';
  if (slot === 0) {
    // Node constellation mesh (virtual space / graph feel)
    const pts = [
      [482, 40], [526, 26], [568, 42], [596, 28],
      [498, 72], [548, 66], [588, 78], [522, 108], [574, 112],
    ].map(([x, y]) => [Math.round(x + (rand() - 0.5) * 10), Math.round(y + (rand() - 0.5) * 8)]);
    const edges = [[0, 1], [1, 2], [2, 3], [0, 4], [1, 5], [2, 5], [2, 6], [4, 5], [5, 6], [4, 7], [5, 7], [5, 8], [6, 8]];
    return `<g opacity="${op}">` +
      edges.map(([a, b]) => `<line x1="${pts[a][0]}" y1="${pts[a][1]}" x2="${pts[b][0]}" y2="${pts[b][1]}" stroke="${color}" stroke-width="1"/>`).join('') +
      pts.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 === 0 ? 2.6 : 1.8}" fill="${i % 3 === 0 ? strongColor : color}"/>`).join('') +
      `</g>`;
  }
  if (slot === 1) {
    // Modular workflow matrix grid
    const cells = [];
    for (let r = 0; r < 5; r += 1) {
      for (let c = 0; c < 6; c += 1) {
        const x = 474 + c * 22;
        const y = 26 + r * 20;
        const on = rand() > 0.58;
        cells.push(`<rect x="${x}" y="${y}" width="16" height="14" rx="2.5" fill="${on ? strongColor : 'none'}" fill-opacity="${on ? '0.28' : '0'}" stroke="${on ? strongColor : color}" stroke-width="0.9"/>`);
      }
    }
    return `<g opacity="${op}">${cells.join('')}</g>`;
  }
  if (slot === 2) {
    // Git branch graph motif
    return `<g opacity="${op}" fill="none" stroke-linecap="round">
      <path d="M478,34H602M478,66H602M478,98H602" stroke="${color}" stroke-width="0.9" stroke-dasharray="3 4"/>
      <path d="M498,34 L518,66 H564 L584,34" stroke="${strongColor}" stroke-width="1.3"/>
      <path d="M518,66 L538,98 H592" stroke="${color}" stroke-width="1.2"/>
      ${[[498, 34], [518, 66], [564, 66], [584, 34], [538, 98], [592, 98]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 2 === 0 ? 3 : 2.2}" fill="${i % 2 === 0 ? strongColor : color}"/>`).join('')}
    </g>`;
  }
  // Pixel circuit matrix motif
  return `<g opacity="${op}" fill="none">
    <path d="M476,30H530L542,42H602M476,58H512L524,70H574L586,58H602M476,94H548L560,106H602" stroke="${color}" stroke-width="1"/>
    <path d="M500,30V110M556,42V114M590,26V94" stroke="${color}" stroke-width="0.7" stroke-dasharray="2 4"/>
    ${[[530, 30], [542, 42], [512, 58], [574, 70], [548, 94], [560, 106]].map(([x, y]) => `<rect x="${x - 2.5}" y="${y - 2.5}" width="5" height="5" rx="1" fill="${strongColor}"/>`).join('')}
  </g>`;
}

function buildSparklineData(name, x0 = 460, y0 = 72, w = 138, h = 44) {
  let seed = 1337;
  const s = String(name || 'repo');
  for (let i = 0; i < s.length; i += 1) seed = (seed * 33 + s.charCodeAt(i)) >>> 0;
  const rand = seededRand(seed);
  const count = 9;
  const pts = [];
  for (let i = 0; i < count; i += 1) {
    const px = x0 + (i / (count - 1)) * w;
    const wave = 0.28 + Math.sin((i / (count - 1)) * Math.PI * 1.45 + rand() * 1.4) * 0.22;
    const noise = (rand() - 0.5) * 0.34;
    const val = Math.max(0.12, Math.min(0.92, wave + noise + (i === count - 1 ? 0.14 : 0)));
    const py = y0 + h - val * h;
    pts.push([Number(px.toFixed(1)), Number(py.toFixed(1))]);
  }
  const lineD = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x},${y}`).join(' ');
  const areaD = `${lineD} L${x0 + w},${y0 + h} L${x0},${y0 + h} Z`;
  const last = pts[pts.length - 1];
  return { lineD, areaD, last, x0, y0, w, h };
}

async function renderProjectCard(config, project, index, theme, embedder) {
  const p = config.palette[theme];
  const isDark = theme === 'dark';
  const statusCol = getStatusAccent(isDark);
  const dur = config.animation.durationSeconds;
  const W = 630;
  const H = 206;
  const isFeatured = index < 2;
  const idxStr = String(index + 1).padStart(2, '0');
  const id = (n) => `pr${index}-${n}`;

  const langColor = getLanguageSwatch(project.language, theme);
  const descLines = wrapText(project.description, 46, 2);
  const tags = (project.tags || []).slice(0, 3);
  const beamColor = isDark ? p.shimmer : p.squares[4];
  const glowColor = isDark ? p.squares[4] : p.accent;
  const auraColor = isDark ? p.accent : p.squares[4];
  const glintColor = isDark ? p.shimmer : p.accent;
  const glintOp = isDark ? '0.09' : '0.07';
  const wmColor = isDark ? p.squares[3] : p.squares[4];
  const wmOp = isDark ? '0.085' : '0.075';

  // Deterministic unique wireframe motif + sparkline per repo
  let motifSeed = 500 + index * 97;
  const nameStr = String(project.name || 'repo');
  for (let i = 0; i < nameStr.length; i += 1) motifSeed = (motifSeed * 31 + nameStr.charCodeAt(i)) >>> 0;
  const motif = buildRepoMotif(index % 4, motifSeed, isDark ? p.squares[2] : p.squares[3], isDark ? p.squares[4] : p.accent, isDark);
  const spark = buildSparklineData(nameStr, 460, 72, 138, 44);

  const tagMarkup = [];
  let cursorX = W - 28;
  for (let i = tags.length - 1; i >= 0; i -= 1) {
    const tag = String(tags[i]);
    const tw = Math.max(54, Math.round(tag.length * 8.4 + 22));
    cursorX -= tw;
    const tDelay = (index * 0.9 + i * 0.32).toFixed(2);
    tagMarkup.push(`<g transform="translate(${cursorX} 152)">
      <rect width="${tw}" height="26" rx="6" fill="${p.surface}" stroke="${p.border}" stroke-width="1"/>
      <rect width="${tw}" height="26" rx="6" fill="none" stroke="${glowColor}" stroke-width="1.2" class="p-tag-hi" style="animation-delay:${tDelay}s" opacity="0"/>
      <text x="${tw / 2}" y="17.5" text-anchor="middle" font-size="12.2" font-weight="700" fill="${p.muted}">${esc(tag)}</text>
    </g>`);
    cursorX -= 8;
  }

  // Diagonal HUD corner ticks for top-row featured hierarchy
  const hudFrame = isFeatured
    ? `<path d="M5,23V5H23M${W - 5},${H - 23}V${H - 5}H${W - 23}" fill="none" stroke="${isDark ? p.squares[3] : p.accent}" stroke-width="1.6" stroke-linecap="square" opacity="0.78"/>
       <rect x="28" y="${H - 4}" width="64" height="2" rx="1" fill="${glowColor}" class="glow-pulse" style="animation-delay:${(index * 0.6).toFixed(2)}s"/>`
    : `<rect x="28" y="${H - 3.5}" width="40" height="1.5" rx="0.75" fill="${p.squares[2]}" opacity="0.55"/>`;

  // Header status strip pill (01 · ● ACTIVE)
  const pillX = 28;
  const pillY = 17;
  const statusPill = `<g transform="translate(${pillX} ${pillY})">
    <rect width="108" height="21" rx="5.5" fill="${p.badgeBg}" stroke="${statusCol}" stroke-opacity="0.48" stroke-width="1"/>
    <text x="9" y="14.5" font-size="10.8" font-weight="700" letter-spacing="0.8" fill="${p.badgeText}">${idxStr} ·</text>
    <circle cx="48" cy="10.5" r="2.9" fill="${statusCol}" class="status-pulse" filter="url(#${id('g')})"/>
    <text x="56" y="14.5" font-size="10.4" font-weight="700" letter-spacing="0.9" fill="${statusCol}">ACTIVE</text>
  </g>`;

  const sparkTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => {
    const tx = (spark.x0 + spark.w * t).toFixed(1);
    return `<line x1="${tx}" y1="${spark.y0 + spark.h}" x2="${tx}" y2="${spark.y0 + spark.h + 3}" stroke="${p.squares[2]}" stroke-width="1" opacity="0.55"/>`;
  }).join('');

  const railStart = 28;
  const railEnd = W - 28;
  const railTravel = railEnd - railStart - 88;
  const glintDelay = (index * 1.6).toFixed(1);
  const railDelay = (index * 1.1).toFixed(1);
  const sparkDelay = (index * 0.75).toFixed(2);
  const arrowX = project.isSample ? W - 30 : W - 28;

  const defs = `
    <filter id="${id('g')}" filterUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">
      <feGaussianBlur stdDeviation="${isDark ? '2.4' : '1.15'}" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <linearGradient id="${id('rail')}" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${auraColor}" stop-opacity="0"/>
      <stop offset="58%" stop-color="${glowColor}" stop-opacity="0.88"/>
      <stop offset="100%" stop-color="${beamColor}" stop-opacity="1"/>
    </linearGradient>
    <linearGradient id="${id('spa')}" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="${glowColor}" stop-opacity="${isDark ? '0.24' : '0.16'}"/>
      <stop offset="100%" stop-color="${glowColor}" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="${id('glint')}" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${glintColor}" stop-opacity="0"/>
      <stop offset="50%" stop-color="${glintColor}" stop-opacity="${glintOp}"/>
      <stop offset="100%" stop-color="${glintColor}" stop-opacity="0"/>
    </linearGradient>
  `;

  const extraCss = `
    @keyframes prSpark${index}{
      0%{stroke-dashoffset:18;opacity:0;}
      10%{opacity:1;}
      84%{opacity:1;}
      100%{stroke-dashoffset:-102;opacity:0;}
    }
    @keyframes prRail${index}{
      0%{transform:translateX(0);opacity:0;}
      12%{opacity:0.95;}
      82%{opacity:0.95;}
      100%{transform:translateX(${railTravel}px);opacity:0;}
    }
    @keyframes prGlint${index}{
      0%,58%{transform:translateX(-180px);opacity:0;}
      66%{opacity:1;}
      88%{transform:translateX(${W + 220}px);opacity:1;}
      94%,100%{transform:translateX(${W + 220}px);opacity:0;}
    }
    @keyframes prTagWave{
      0%,62%,100%{opacity:0;}
      72%{opacity:0.85;}
      86%{opacity:0;}
    }
    @keyframes statusPulse{0%,100%{opacity:.55;transform:scale(.9);}50%{opacity:1;transform:scale(1.22);}}
    .p-bead-${index}{animation:prSpark${index} 3.8s cubic-bezier(.35,.05,.65,.95) ${sparkDelay}s infinite;}
    .p-pkt-${index}{animation:prRail${index} 4.4s cubic-bezier(.4,.05,.6,.95) ${railDelay}s infinite;}
    .p-glint-${index}{animation:prGlint${index} 7.6s ease-in-out ${glintDelay}s infinite;}
    .p-tag-hi{animation:prTagWave 6.4s ease-in-out infinite;}
    .status-pulse{transform-box:fill-box;transform-origin:center;animation:statusPulse 2.1s ease-in-out infinite;}
    @media (prefers-reduced-motion:reduce){
      .p-glint,.p-pkt,.p-bead,.p-tag-hi{opacity:0 !important;animation:none !important;}
    }
  `;

  const textParts = [idxStr, 'ACTIVE', '·', project.name, ...descLines, project.language || 'Code', ...tags, project.isSample ? 'Sample data' : '', '↗'];
  const fontCss = await embedder.createFontCss(textParts.join(''));

  const body = `
    <g clip-path="url(#card-bg-clip)">
      ${motif}
      <text x="${W - 22}" y="86" text-anchor="end" font-size="78" font-weight="700" letter-spacing="-3" fill="${wmColor}" opacity="${wmOp}">${idxStr}</text>
      <g transform="rotate(22 ${W / 2} ${H / 2})">
        <rect x="-120" y="-90" width="110" height="390" fill="url(#${id('glint')})" class="p-glint p-glint-${index}" opacity="0"/>
      </g>
    </g>

    ${hudFrame}
    ${statusPill}
    ${project.isSample ? renderSampleBadge(W - 148, 17, p) : ''}
    <text x="${arrowX}" y="34" text-anchor="end" font-size="18" font-weight="700" fill="${p.accent}" class="nudge" style="animation-delay:${(index * 0.35).toFixed(2)}s">↗</text>

    <g transform="translate(28 49)">
      ${getIconMarkup('repo', 20, 0, 1, p.accent)}
      <text x="29" y="17.5" font-size="19.5" font-weight="700" fill="${p.text}" class="anim-fade" style="animation-delay:${(index * 0.06).toFixed(2)}s">${esc(project.name)}</text>
    </g>

    ${descLines.map((line, i) => `<text x="28" y="${96 + i * 22}" font-size="14.5" fill="${p.muted}" class="anim-fade" style="animation-delay:${(0.1 + index * 0.06).toFixed(2)}s">${esc(line)}</text>`).join('')}

    <g>
      <line x1="${spark.x0}" y1="${spark.y0 + spark.h}" x2="${spark.x0 + spark.w}" y2="${spark.y0 + spark.h}" stroke="${p.border}" stroke-width="1"/>
      ${sparkTicks}
      <path d="${spark.areaD}" fill="url(#${id('spa')})"/>
      <path d="${spark.lineD}" fill="none" stroke="${isDark ? p.squares[2] : p.squares[3]}" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" opacity="0.88"/>
      <path d="${spark.lineD}" pathLength="100" fill="none" stroke="${beamColor}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="16 120" class="p-bead p-bead-${index}" filter="url(#${id('g')})" opacity="0"/>
      <circle cx="${spark.last[0]}" cy="${spark.last[1]}" r="3" fill="${glowColor}" class="status-pulse" filter="url(#${id('g')})"/>
    </g>

    <line x1="${railStart}" y1="138" x2="${railEnd}" y2="138" stroke="${p.border}" stroke-width="1" stroke-dasharray="4 4"/>
    <rect x="${railStart}" y="136.6" width="88" height="2.8" rx="1.4" fill="url(#${id('rail')})" class="p-pkt p-pkt-${index}" filter="url(#${id('g')})" opacity="0"/>

    <g transform="translate(28 159)">
      <rect width="12" height="12" rx="3" fill="${langColor}" class="glow-pulse" filter="url(#${id('g')})" style="animation-delay:${(index * 0.4).toFixed(2)}s"/>
      <text x="20" y="11" font-size="14.2" font-weight="700" fill="${p.text}">${esc(project.language || 'Code')}</text>
    </g>
    ${tagMarkup.join('')}
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: `${project.name} — ${project.description}`,
    fontCss,
    css: buildLoopCss(dur, extraCss, getCascade(config, 'projects')),
    defs,
    body,
    p,
    sheen: true,
    sheenDelay: `${(index * 1.4).toFixed(1)}s`,
  });
}

// ---------- 8. LINK BUTTON CARD (HUD corner brackets, 296 x 96) ----------
async function renderLinkCard(config, link, index, theme, embedder) {
  const p = config.palette[theme];
  const isDark = theme === 'dark';
  const dur = config.animation.durationSeconds;
  const W = 296;
  const H = 96;
  const delay = (index * 0.08).toFixed(2);
  const handle = link.handle.length > 22 ? `${link.handle.slice(0, 21)}…` : link.handle;
  const hudStroke = isDark ? p.squares[3] : p.accent;
  const bLen = 14;

  const body = `
    <g class="anim-fade" style="animation-delay:${delay}s">
      <path d="M5,${5 + bLen}V5H${5 + bLen}M${W - 5 - bLen},5H${W - 5}V${5 + bLen}M5,${H - 5 - bLen}V${H - 5}H${5 + bLen}M${W - 5 - bLen},${H - 5}H${W - 5}V${H - 5 - bLen}" fill="none" stroke="${hudStroke}" stroke-width="1.6" stroke-linecap="square" opacity="0.78"/>
      <rect x="24" y="${H - 4}" width="${W - 48}" height="2" rx="1" fill="${p.squares[2]}" opacity="0.45"/>
      <rect x="24" y="${H - 4}" width="44" height="2" rx="1" fill="${p.squares[4]}" class="glow-pulse" style="animation-delay:${(index * 0.3).toFixed(2)}s"/>
      <rect x="20" y="21" width="52" height="52" rx="10" fill="${p.badgeBg}" stroke="${p.accent}" stroke-opacity="0.45" stroke-width="1.2" class="glow-pulse" style="animation-delay:${(index * 0.35).toFixed(2)}s"/>
      ${getIconMarkup(link.icon, 24, 34, 35, p.badgeText)}
      <text x="86" y="43" font-size="18.5" font-weight="700" fill="${p.text}">${esc(link.label)}</text>
      <text x="86" y="65" font-size="12.4" fill="${p.muted}">${esc(handle)}</text>
      <text x="${W - 18}" y="25" text-anchor="end" font-size="12" font-weight="700" fill="${p.accent}" class="nudge" style="animation-delay:${(index * 0.25).toFixed(2)}s">↗</text>
    </g>
  `;

  const fontCss = await embedder.createFontCss(`${link.label}${handle}↗`);
  return wrapSvg({
    width: W,
    height: H,
    title: `${link.label} — ${link.handle}`,
    fontCss,
    css: buildLoopCss(dur, '', getCascade(config, 'links')),
    body,
    p,
    rx: 8,
  });
}

// ---------- 9. FOOTER CARD (1280 x 112) ----------
async function renderFooterCard(config, theme, embedder) {
  const p = config.palette[theme];
  const dur = config.animation.durationSeconds;
  const W = 1280;
  const H = 112;
  const barCount = 24;
  const sq = 16;
  const gap = 6;
  const barW = barCount * sq + (barCount - 1) * gap;
  const barX = Math.round((W - barW) / 2);
  const barY = 48;

  const baseBar = [];
  const activeBar = [];
  for (let i = 0; i < barCount; i += 1) {
    const x = barX + i * (sq + gap);
    const delay = (i * 0.06).toFixed(3);
    const shade = i < 5 ? p.squares[1] : i < 12 ? p.squares[2] : i < 19 ? p.squares[3] : p.squares[4];
    baseBar.push(`<rect x="${x}" y="${barY}" width="${sq}" height="${sq}" rx="3.2" fill="${p.squares[0]}"/>`);
    activeBar.push(`<rect x="${x}" y="${barY}" width="${sq}" height="${sq}" rx="3.2" fill="${shade}" class="sq anim-pop" style="animation-delay:${delay}s"/>`);
  }

  const isDark = theme === 'dark';
  const statusCol = getStatusAccent(isDark);
  const cmd = '$ git push origin main';
  const done = 'Everything up-to-date';
  const fontCss = await embedder.createFontCss(`${cmd}${done}`);

  const footerDefs = `
    <filter id="ft-glow" filterUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">
      <feGaussianBlur stdDeviation="${isDark ? '2.6' : '1.3'}" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  `;

  const footerExtraCss = `
    @keyframes cometRun{
      0%,14%{transform:translateX(0);opacity:0;}
      20%{opacity:0.68;}
      56%{transform:translateX(${barW - 44}px);opacity:0.68;}
      62%,100%{transform:translateX(${barW - 44}px);opacity:0;}
    }
    @keyframes termBlink{
      0%,48%,100%{opacity:1;}
      52%,92%{opacity:0.15;}
    }
    @keyframes statusPulse{0%,100%{opacity:.55;transform:scale(.9);}50%{opacity:1;transform:scale(1.22);}}
    .comet-dot{animation:cometRun 3.8s ease-in-out infinite;}
    .term-cur{animation:termBlink 1.1s steps(1) infinite;}
    .status-pulse{transform-box:fill-box;transform-origin:center;animation:statusPulse 2.1s ease-in-out infinite;}
  `;

  const footerEmbers = renderEmbers([
    { x: 248, y: 26, w: 96, h: 68, count: 6 },
    { x: 938, y: 26, w: 102, h: 68, count: 6 },
  ], p, 9303, config.embers?.enabled !== false);

  const body = `
    ${footerEmbers}
    <text x="38" y="61" font-size="16" font-weight="700" fill="${p.text}">${esc(cmd)}</text>
    <rect x="${38 + Math.round(cmd.length * 9.5) - 2}" y="48" width="8" height="15" rx="1.8" fill="${statusCol}" class="term-cur"/>
    ${baseBar.join('')}
    ${activeBar.join('')}
    <rect x="${barX}" y="${barY - 1}" width="44" height="${sq + 2}" rx="4" fill="${isDark ? p.shimmer : p.squares[4]}" class="comet-dot" filter="url(#ft-glow)" opacity="0"/>
    <circle cx="${W - 266}" cy="56" r="4" fill="${statusCol}" class="status-pulse" filter="url(#ft-glow)"/>
    <text x="${W - 38}" y="61" text-anchor="end" font-size="16" font-weight="700" fill="${p.accent}" class="anim-fade glow-pulse" style="animation-delay:0.85s">${esc(done)}</text>
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: 'git push origin main — Everything up-to-date',
    fontCss,
    css: buildLoopCss(dur, footerExtraCss, getCascade(config, 'footer')),
    defs: footerDefs,
    body,
    p,
  });
}

// ---------- 10. TELEMETRY MARQUEE STRIP (1280 x 44) ----------
async function renderMarqueeCard(config, theme, embedder) {
  const p = config.palette[theme];
  const dur = config.animation.durationSeconds;
  const speed = Number(config.marquee?.speedSeconds || 24);
  const badge = String(config.marquee?.badge || 'LIVE');
  const items = config.marquee?.items?.length
    ? config.marquee.items
    : ['STATUS: BUILDING AI SYSTEMS', config.location.toUpperCase(), `${config.displayName} // PROFILE`];

  const W = 1280;
  const H = 44;
  const viewX = 104;
  const viewW = W - viewX - 18;
  const fontSize = 12.2;
  const charW = fontSize * 0.6;
  const itemGap = 22;
  const sepW = 6;

  const trackParts = [];
  let cursor = 16;
  for (const item of items) {
    const label = String(item);
    trackParts.push(`<text x="${fmt(cursor)}" y="26.2" font-size="${fontSize}" font-weight="700" letter-spacing="0.6" fill="${p.text}">${esc(label)}</text>`);
    cursor += label.length * (charW + 0.6) + itemGap * 0.5;
    trackParts.push(`<rect x="${fmt(cursor)}" y="19.5" width="${sepW}" height="${sepW}" rx="1.6" fill="${p.accent}"/>`);
    cursor += sepW + itemGap * 0.5;
  }
  const trackW = Math.max(viewW, Math.ceil(cursor - 16));
  const trackMarkup = trackParts.join('');

  const extraCss = `
    @keyframes marqueeScroll{
      0%{transform:translateX(0);}
      100%{transform:translateX(-${trackW}px);}
    }
    .marquee-track-a{animation:marqueeScroll ${speed}s linear infinite;}
    .marquee-track-b{animation:marqueeScroll ${speed}s linear infinite;}
    @keyframes liveBlink{
      0%,48%,100%{opacity:1;}
      52%,92%{opacity:0.2;}
    }
    .live-dot{animation:liveBlink 1.4s steps(1) infinite;}
  `;

  const isDark = theme === 'dark';
  const statusCol = getStatusAccent(isDark);
  const defs = `
    <filter id="mq-glow" filterUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">
      <feGaussianBlur stdDeviation="${isDark ? '2' : '1'}" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <clipPath id="mq-clip">
      <rect x="${viewX}" y="4" width="${viewW}" height="${H - 8}" rx="4"/>
    </clipPath>
    <linearGradient id="mq-fade-left" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${p.card}" stop-opacity="1"/>
      <stop offset="45%" stop-color="${p.card}" stop-opacity="0.82"/>
      <stop offset="100%" stop-color="${p.card}" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="mq-fade-right" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${p.card}" stop-opacity="0"/>
      <stop offset="55%" stop-color="${p.card}" stop-opacity="0.82"/>
      <stop offset="100%" stop-color="${p.card}" stop-opacity="1"/>
    </linearGradient>
  `;

  const body = `
    <g transform="translate(14 10)">
      <rect width="74" height="24" rx="6" fill="${p.badgeBg}" stroke="${statusCol}" stroke-opacity="0.55" stroke-width="1"/>
      <circle cx="13.5" cy="12" r="3.6" fill="${statusCol}" class="live-dot" filter="url(#mq-glow)"/>
      <text x="24" y="16.5" font-size="12" font-weight="700" letter-spacing="1.2" fill="${p.badgeText}">${esc(badge)}</text>
    </g>

    <g clip-path="url(#mq-clip)">
      <g transform="translate(${viewX} 0)">
        <g class="marquee-track-a">${trackMarkup}</g>
        <g class="marquee-track-b" transform="translate(${trackW} 0)">${trackMarkup}</g>
      </g>
      <rect x="${viewX}" y="4" width="56" height="${H - 8}" fill="url(#mq-fade-left)"/>
      <rect x="${viewX + viewW - 72}" y="4" width="72" height="${H - 8}" fill="url(#mq-fade-right)"/>
    </g>
  `;

  const fontCss = await embedder.createFontCss(`${badge}${items.join('')}`);
  return wrapSvg({
    width: W,
    height: H,
    title: `Status telemetry — ${items.join(' · ')}`,
    fontCss,
    css: buildLoopCss(dur, extraCss, getCascade(config, 'marquee')),
    defs,
    body,
    p,
    rx: 12,
  });
}

// ---------- 11. THEMED VECTOR DIVIDERS (transparent 1280 x 48) ----------
function dividerEmitters(leftX, rightX, midY, strokeMain, strokeAccent, clsL, clsR) {
  return `
  <g class="${clsL}">
    <line x1="${leftX}" y1="${midY - 9}" x2="${leftX}" y2="${midY + 9}" stroke="${strokeMain}" stroke-width="1.6" stroke-linecap="round"/>
    <rect x="${leftX + 3}" y="${midY - 2}" width="3" height="4" rx="0.8" fill="${strokeAccent}"/>
    <polyline points="${leftX + 8},${midY - 6} ${leftX + 14},${midY} ${leftX + 8},${midY + 6}" fill="none" stroke="${strokeAccent}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
    <polyline points="${leftX + 15},${midY - 5} ${leftX + 20},${midY} ${leftX + 15},${midY + 5}" fill="none" stroke="${strokeMain}" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" opacity="0.85"/>
  </g>
  <g class="${clsR}">
    <line x1="${rightX}" y1="${midY - 9}" x2="${rightX}" y2="${midY + 9}" stroke="${strokeMain}" stroke-width="1.6" stroke-linecap="round"/>
    <rect x="${rightX - 6}" y="${midY - 2}" width="3" height="4" rx="0.8" fill="${strokeAccent}"/>
    <polyline points="${rightX - 8},${midY - 6} ${rightX - 14},${midY} ${rightX - 8},${midY + 6}" fill="none" stroke="${strokeAccent}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
    <polyline points="${rightX - 15},${midY - 5} ${rightX - 20},${midY} ${rightX - 15},${midY + 5}" fill="none" stroke="${strokeMain}" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" opacity="0.85"/>
  </g>`;
}

function renderDividerCard(config, variant, theme) {
  const p = config.palette[theme];
  const isDark = theme === 'dark';
  const W = 1280;
  const H = 48;
  const midY = 24;
  const leftX = 40;
  const rightX = 1240;
  const centerX = 640;
  const id = (name) => `dv${variant}-${name}`;

  // High-contrast theme-aware tokens derived strictly from config.palette[theme]
  const railColor = isDark ? p.border : p.squares[1];
  const traceColor = isDark ? p.squares[1] : p.squares[2];
  const traceStrong = isDark ? p.squares[2] : p.accent;
  const auraColor = isDark ? p.accent : p.squares[4];
  const glowColor = isDark ? p.squares[4] : p.accent;
  const headColor = isDark ? p.shimmer : p.squares[4];
  const filamentColor = p.shimmer;
  const nodeFill = p.card;
  const nodeStroke = isDark ? p.accent : p.squares[4];
  const glowStd = isDark ? '2.4' : '1.4';
  const heavyStd = isDark ? '4.2' : '2.0';

  const glowFilter = `<filter id="${id('g')}" filterUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><feGaussianBlur stdDeviation="${glowStd}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
  const bloomFilter = `<filter id="${id('b')}" filterUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><feGaussianBlur stdDeviation="${heavyStd}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
  const beamRGrad = `<linearGradient id="${id('br')}" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="${auraColor}" stop-opacity="0"/><stop offset="48%" stop-color="${glowColor}" stop-opacity=".72"/><stop offset="86%" stop-color="${glowColor}"/><stop offset="100%" stop-color="${headColor}"/></linearGradient>`;
  const beamLGrad = `<linearGradient id="${id('bl')}" x1="100%" y1="0%" x2="0%" y2="0%"><stop offset="0%" stop-color="${auraColor}" stop-opacity="0"/><stop offset="48%" stop-color="${glowColor}" stop-opacity=".72"/><stop offset="86%" stop-color="${glowColor}"/><stop offset="100%" stop-color="${headColor}"/></linearGradient>`;
  const fadeRGrad = `<linearGradient id="${id('fr')}" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="${auraColor}" stop-opacity="0"/><stop offset="100%" stop-color="${glowColor}" stop-opacity="${isDark ? '.42' : '.32'}"/></linearGradient>`;
  const impactGrad = `<radialGradient id="${id('im')}" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="${headColor}"/><stop offset="45%" stop-color="${glowColor}" stop-opacity="${isDark ? '.7' : '.48'}"/><stop offset="100%" stop-color="${auraColor}" stop-opacity="0"/></radialGradient>`;

  let defs = glowFilter;
  let body = '';
  let css = '';

  const baseCss = `.el,.er,.o{transform-box:fill-box;transform-origin:center}.gl{filter:url(#${id('g')})}@media (prefers-reduced-motion:reduce){*{animation:none!important}.a{opacity:0!important}}`;

  if (variant === 1) {
    // 1. GIT BRANCH RAIL — branch splits/merges with commit nodes lighting up
    const paths = {
      mainL: `M66,${midY} L${centerX},${midY}`,
      mainR: `M1214,${midY} L${centerX},${midY}`,
      topL: `M144,${midY} L168,11 L468,11 L492,${midY}`,
      topR: `M1136,${midY} L1112,11 L812,11 L788,${midY}`,
      botL: `M256,${midY} L276,37 L536,37 L556,${midY}`,
      botR: `M1024,${midY} L1004,37 L744,37 L724,${midY}`,
    };
    const commitDots = [
      [144, midY, 'c1'], [256, midY, 'c2'], [368, midY, 'c3'],
      [232, 11, 'c2'], [382, 11, 'c3'], [360, 37, 'c3'], [472, 37, 'c4'],
      [1136, midY, 'c1'], [1024, midY, 'c2'], [912, midY, 'c3'],
      [1048, 11, 'c2'], [898, 11, 'c3'], [920, 37, 'c3'], [808, 37, 'c4'],
    ];
    const traceLayer = Object.values(paths).map((d, i) =>
      `<path d="${d}" class="${i < 2 ? 'tr-m' : 'tr-b'}"/>`
    ).join('');
    const packetSet = (d, cls, t) =>
      `<path d="${d}" pathLength="100" class="a pa${t} gl ${cls}"/>` +
      `<path d="${d}" pathLength="100" class="a pm${t} ${cls}"/>` +
      `<path d="${d}" pathLength="100" class="a pc${t} ${cls}"/>`;
    const dotsSvg = commitDots.map(([x, y, cls]) =>
      `<circle cx="${x}" cy="${y}" r="3" class="dt"/>` +
      `<circle cx="${x}" cy="${y}" r="2.2" class="a o df gl ${cls}"/>`
    ).join('');

    body = `${traceLayer}${packetSet(paths.mainL, 'p1', 1)}${packetSet(paths.mainR, 'p1', 1)}${packetSet(paths.topL, 'p2', 2)}${packetSet(paths.topR, 'p2', 2)}${packetSet(paths.botL, 'p3', 2)}${packetSet(paths.botR, 'p3', 2)}<path d="${paths.mainL}" pathLength="100" class="a pg"/><path d="${paths.mainR}" pathLength="100" class="a pg"/>${dotsSvg}<circle cx="${centerX}" cy="${midY}" r="12" fill="none" stroke="${glowColor}" stroke-width="1.6" class="a o mr gl"/><polygon points="${centerX},${midY - 9} ${centerX + 9},${midY} ${centerX},${midY + 9} ${centerX - 9},${midY}" fill="${nodeFill}" stroke="${nodeStroke}" stroke-width="1.6"/><rect x="${centerX - 3}" y="${midY - 3}" width="6" height="6" rx="1" fill="${glowColor}" class="o mc"/><rect x="${centerX - 1.6}" y="${midY - 1.6}" width="3.2" height="3.2" rx=".5" fill="${filamentColor}" class="a o mf"/>${dividerEmitters(leftX, rightX, midY, traceStrong, glowColor, 'el xl', 'er xr')}`;

    css = `.tr-m{fill:none;stroke:${railColor};stroke-width:1.5;stroke-dasharray:5 5}.tr-b{fill:none;stroke:${traceColor};stroke-width:1.25;opacity:.85}.pa1,.pm1,.pc1,.pa2,.pm2,.pc2,.pg{fill:none;stroke-linecap:round;opacity:0}.pa1{stroke:${auraColor};stroke-width:4.6;stroke-dasharray:15 140}.pm1{stroke:${glowColor};stroke-width:2.3;stroke-dasharray:9 140}.pc1{stroke:${headColor};stroke-width:1.4;stroke-dasharray:5 140}.pa2{stroke:${auraColor};stroke-width:3.8;stroke-dasharray:16 140}.pm2{stroke:${glowColor};stroke-width:2;stroke-dasharray:9 140}.pc2{stroke:${headColor};stroke-width:1.2;stroke-dasharray:5 140}.pg{stroke:${glowColor};stroke-width:1.4;stroke-dasharray:3 140;animation:gg 4.6s linear infinite}.dt{fill:${nodeFill};stroke:${traceStrong};stroke-width:1.3}.df,.mr,.mf{opacity:0}.df{fill:${headColor}}@keyframes gm{0%{stroke-dashoffset:15;opacity:0}8%{opacity:.95}70%{stroke-dashoffset:-98;opacity:.95}78%,100%{stroke-dashoffset:-105;opacity:0}}@keyframes gt{0%,10%{stroke-dashoffset:16;opacity:0}18%{opacity:.95}66%{stroke-dashoffset:-98;opacity:.95}75%,100%{stroke-dashoffset:-105;opacity:0}}@keyframes gb{0%,18%{stroke-dashoffset:14;opacity:0}26%{opacity:.9}68%{stroke-dashoffset:-98;opacity:.9}76%,100%{stroke-dashoffset:-105;opacity:0}}@keyframes gg{0%,6%{stroke-dashoffset:3;opacity:0}15%{opacity:.45}66%{stroke-dashoffset:-98;opacity:.35}74%,100%{stroke-dashoffset:-105;opacity:0}}@keyframes dp{0%,100%{opacity:0;transform:scale(.6)}50%{opacity:1;transform:scale(1.55)}}@keyframes mc{0%,68%,100%{opacity:.55;transform:scale(1)}74%{opacity:1;transform:scale(1.5)}86%{opacity:.75;transform:scale(1.08)}}@keyframes mf{0%,69%,92%,100%{opacity:0}74%{opacity:1;transform:scale(1.6)}84%{opacity:.2}}@keyframes mr{0%,69%{opacity:0;transform:scale(.35)}74%{opacity:.92;transform:scale(.85)}94%,100%{opacity:0;transform:scale(1.9)}}@keyframes rl{0%,4%,100%{transform:translateX(0)}2%{transform:translateX(-2.5px)}}@keyframes rr{0%,4%,100%{transform:translateX(0)}2%{transform:translateX(2.5px)}}.p1{animation:gm 4.6s cubic-bezier(.35,.05,.65,.95) infinite}.p2{animation:gt 4.6s cubic-bezier(.4,.05,.6,.95) infinite}.p3{animation:gb 4.6s cubic-bezier(.4,.05,.6,.95) infinite}.c1{animation:dp 4.6s ease-out .35s infinite}.c2{animation:dp 4.6s ease-out .9s infinite}.c3{animation:dp 4.6s ease-out 1.45s infinite}.c4{animation:dp 4.6s ease-out 1.95s infinite}.mc{animation:mc 4.6s ease-out infinite}.mf{animation:mf 4.6s ease-out infinite}.mr{animation:mr 4.6s cubic-bezier(.16,1,.3,1) infinite}.xl{animation:rl 4.6s ease-out infinite}.xr{animation:rr 4.6s ease-out infinite}`;
  } else if (variant === 2) {
    // 2. MULTI-LANE PCB BUS — 3 parallel 45° traces, opposing multi-speed packets, relay vias, IC chip center
    const lanes = [
      [`M66,12 L292,12 L302,16 L516,16 L526,12 L592,12 L602,17 L606,17`, 'k1', 'b'],
      [`M66,${midY} L600,${midY}`, 'k3', 'm'],
      [`M66,36 L216,36 L226,32 L444,32 L454,36 L592,36 L602,31 L606,31`, 'k5', 'b'],
      [`M1214,12 L988,12 L978,16 L764,16 L754,12 L688,12 L678,17 L674,17`, 'k2', 'b'],
      [`M1214,${midY} L680,${midY}`, 'k4', 'm'],
      [`M1214,36 L1064,36 L1054,32 L836,32 L826,36 L688,36 L678,31 L674,31`, 'k6', 'b'],
    ];
    const vias = [
      [292, 12, '.7'], [516, 16, '1.8'], [216, 36, '.5'], [444, 32, '1.4'],
      [356, midY, '1'], [924, midY, '1.2'], [988, 12, '.8'], [764, 16, '1.9'],
      [1064, 36, '.6'], [836, 32, '1.5'],
    ];
    const traces = lanes.map(([d, , t]) => `<path d="${d}" class="tr-${t}"/>`).join('');
    const pkts = lanes.map(([d, k, t]) => {
      const m = t === 'm';
      return `<path d="${d}" pathLength="100" class="a pa${m ? 1 : 2} gl ${k}"/><path d="${d}" pathLength="100" class="a pm${m ? 1 : 2} ${k}"/><path d="${d}" pathLength="100" class="a pc${m ? 1 : 2} ${k}"/>`;
    }).join('');
    const viaSvg = vias.map(([x, y, d]) =>
      `<circle cx="${x}" cy="${y}" r="2.8" class="vr"/><circle cx="${x}" cy="${y}" r="1.5" class="o vb" style="animation-delay:${d}s"/>`
    ).join('');
    const pins = [620, 630, 640, 650, 660].map((px) =>
      `<line x1="${px}" y1="7" x2="${px}" y2="11" class="pn"/><line x1="${px}" y1="37" x2="${px}" y2="41" class="pn"/>`
    ).join('');

    body = `${traces}<line x1="120" y1="6" x2="180" y2="6" stroke="${railColor}" stroke-dasharray="2 4"/><line x1="1100" y1="42" x2="1160" y2="42" stroke="${railColor}" stroke-dasharray="2 4"/>${pkts}${viaSvg}${pins}<polygon points="612,11 668,11 676,19 676,29 668,37 612,37 604,29 604,19" fill="${nodeFill}" stroke="${nodeStroke}" stroke-width="1.5"/><rect x="615" y="16" width="50" height="16" rx="2" fill="none" stroke="${traceStrong}" opacity=".85"/><rect x="624" y="21" width="6" height="6" rx="1" fill="${glowColor}" class="o ic"/><rect x="637" y="21" width="6" height="6" rx="1" fill="${headColor}" class="o ic gl" style="animation-delay:.28s"/><rect x="650" y="21" width="6" height="6" rx="1" fill="${glowColor}" class="o ic" style="animation-delay:.56s"/>${dividerEmitters(leftX, rightX, midY, traceStrong, glowColor, 'el xl', 'er xr')}`;

    css = `.tr-m{fill:none;stroke:${railColor};stroke-width:1.5;opacity:.92}.tr-b{fill:none;stroke:${traceColor};stroke-width:1.15;opacity:.92}.pa1,.pm1,.pc1,.pa2,.pm2,.pc2{fill:none;stroke-linecap:square;opacity:0}.pa1{stroke:${auraColor};stroke-width:4.1;stroke-dasharray:17 150}.pm1{stroke:${glowColor};stroke-width:2.1;stroke-dasharray:12 150}.pc1{stroke:${headColor};stroke-width:1.5;stroke-dasharray:9 150}.pa2{stroke:${auraColor};stroke-width:3.8;stroke-dasharray:14 150}.pm2{stroke:${glowColor};stroke-width:1.8;stroke-dasharray:9 150}.pc2{stroke:${headColor};stroke-width:1.2;stroke-dasharray:6 150}.vr{fill:${nodeFill};stroke:${traceStrong};stroke-width:1.2}.vb{fill:${headColor};animation:vb 2.4s ease-in-out infinite}.pn{stroke:${traceStrong};stroke-width:1.4}.ic{animation:ic 1.7s ease-in-out infinite}@keyframes pf{0%{stroke-dashoffset:16;opacity:0}8%{opacity:.96}86%{opacity:.96}100%{stroke-dashoffset:-106;opacity:0}}@keyframes pr{0%{stroke-dashoffset:-106;opacity:0}8%{opacity:.9}86%{opacity:.9}100%{stroke-dashoffset:16;opacity:0}}@keyframes vb{0%,74%,100%{opacity:.2;transform:scale(.85)}14%{opacity:1;transform:scale(1.45)}32%{opacity:.35;transform:scale(1)}}@keyframes ic{0%,100%{opacity:.38;transform:scale(.92)}50%{opacity:1;transform:scale(1.18)}}@keyframes rl{0%,6%,100%{transform:translateX(0)}3%{transform:translateX(-2px)}}@keyframes rr{0%,6%,100%{transform:translateX(0)}3%{transform:translateX(2px)}}.k1{animation:pf 3.6s cubic-bezier(.3,0,.7,1) .1s infinite}.k2{animation:pr 4.1s cubic-bezier(.3,0,.7,1) .9s infinite}.k3{animation:pf 2.9s cubic-bezier(.45,.05,.55,.95) infinite}.k4{animation:pf 3.3s cubic-bezier(.45,.05,.55,.95) 1.45s infinite}.k5{animation:pr 3.8s cubic-bezier(.3,0,.7,1) .4s infinite}.k6{animation:pf 3.2s cubic-bezier(.3,0,.7,1) 1.9s infinite}.xl{animation:rl 2.9s ease-out infinite}.xr{animation:rr 3.3s ease-out 1.45s infinite}`;
  } else if (variant === 3) {
    // 3. PULSE / SEISMIC RAIL — symmetrical pixel equalizer bars surging behind a high-speed scan beam
    defs += beamRGrad + bloomFilter + fadeRGrad;
    const heights = [5, 7, 10, 6, 13, 9, 15, 7, 11, 16, 8, 12, 18, 9, 14, 11, 6, 13, 17, 10, 14, 8, 11, 6];
    const bars = [];
    for (let i = 0; i < heights.length; i += 1) bars.push([86 + i * 21, heights[i]]);
    for (let i = heights.length - 1; i >= 0; i -= 1) bars.push([1190 - i * 21, heights[i]]);
    const scanDur = 3.6;
    const maxScanSpan = rightX - leftX - 24;

    const barsSvg = bars.map(([x, h]) => {
      const delay = (((x - 64) / (1216 - 64)) * scanDur * 0.78).toFixed(2);
      const y = (midY - h / 2).toFixed(1);
      return `<rect x="${x}" y="${y}" width="4" height="${h}" rx="1" class="b0"/><rect x="${x}" y="${y}" width="4" height="${h}" rx="1" class="o b1" style="animation-delay:${delay}s"/>`;
    }).join('');

    body = `<line x1="64" y1="${midY}" x2="1216" y2="${midY}" stroke="${railColor}" stroke-width="1.3" stroke-dasharray="3 5"/><line x1="64" y1="6" x2="1216" y2="6" class="fr"/><line x1="64" y1="42" x2="1216" y2="42" class="fr"/>${barsSvg}<g class="a sb"><rect x="64" y="${midY - 11}" width="120" height="22" fill="url(#${id('fr')})" opacity=".55"/><rect x="116" y="${midY - 3.5}" width="72" height="7" rx="3.5" fill="url(#${id('br')})" class="gl" opacity=".9"/><rect x="150" y="${midY - 1.4}" width="40" height="2.8" rx="1.4" fill="${headColor}"/><rect x="184" y="${midY - 14}" width="3" height="28" rx="1.5" fill="${headColor}" filter="url(#${id('b')})"/></g><polygon points="${centerX},${midY - 13} ${centerX + 13},${midY} ${centerX},${midY + 13} ${centerX - 13},${midY}" fill="none" stroke="${glowColor}" stroke-width="1.5" class="a o hr gl"/><polygon points="${centerX},${midY - 9} ${centerX + 9},${midY} ${centerX},${midY + 9} ${centerX - 9},${midY}" fill="${nodeFill}" stroke="${nodeStroke}" stroke-width="1.6"/><polyline points="${centerX - 6},${midY} ${centerX - 3},${midY} ${centerX - 1},${midY - 5} ${centerX + 1.5},${midY + 5} ${centerX + 3.5},${midY} ${centerX + 6},${midY}" fill="none" stroke="${headColor}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" class="o hp"/>${dividerEmitters(leftX, rightX, midY, traceStrong, glowColor, 'el xl', 'er xr')}`;

    css = `.fr{stroke:${railColor};stroke-width:.8;opacity:.45}.b0{fill:${traceColor};opacity:.52}.b1{fill:${glowColor};opacity:0;animation:eq ${scanDur}s ease-out infinite}.sb,.hr{opacity:0}@keyframes ss{0%{transform:translateX(-110px);opacity:0}8%{opacity:1}76%{opacity:1}86%,100%{transform:translateX(${maxScanSpan - 80}px);opacity:0}}@keyframes eq{0%,18%,100%{opacity:0;transform:scaleY(.45)}4%{opacity:1;transform:scaleY(1.45)}10%{opacity:.55;transform:scaleY(1.05)}}@keyframes hr{0%,34%,100%{opacity:0;transform:scale(.55)}40%{opacity:.95;transform:scale(1)}62%{opacity:0;transform:scale(1.75)}}@keyframes hp{0%,34%,100%{opacity:.65;transform:scale(1)}40%{opacity:1;transform:scale(1.25)}50%{opacity:.75;transform:scale(1)}}@keyframes rl{0%,4%,100%{transform:translateX(0)}2%{transform:translateX(-2.5px)}}@keyframes rr{0%,74%,82%,100%{transform:translateX(0)}77%{transform:translateX(2.5px)}}.sb{animation:ss ${scanDur}s cubic-bezier(.32,.04,.68,.96) infinite}.hr{animation:hr ${scanDur}s cubic-bezier(.16,1,.3,1) infinite}.hp{animation:hp ${scanDur}s ease-out infinite}.xl{animation:rl ${scanDur}s ease-out infinite}.xr{animation:rr ${scanDur}s ease-out infinite}`;
  } else if (variant === 4) {
    // 4. CORE COLLIDER (hero centerpiece) — accelerating plasma beams, reactor flash, 2 shockwaves, 10 pixel embers
    defs += bloomFilter + beamRGrad + beamLGrad + impactGrad;
    const coilTicks = [140, 220, 290, 350, 405, 452, 494, 530, 560, 586].map((x) => {
      const mx = W - x;
      const r = (x - 100) / 500;
      const h = (3 + r * 4.5).toFixed(1);
      const op = (0.38 + r * 0.5).toFixed(2);
      return `<path d="M${x},${(midY - 9 - Number(h)).toFixed(1)}V${midY - 9}M${x},${midY + 9}V${(midY + 9 + Number(h)).toFixed(1)}M${mx},${(midY - 9 - Number(h)).toFixed(1)}V${midY - 9}M${mx},${midY + 9}V${(midY + 9 + Number(h)).toFixed(1)}" class="tk" opacity="${op}"/>`;
    }).join('');

    const sparksData = [
      [-58, -19, 3.2, headColor], [-44, 17, 2.8, glowColor], [-72, -8, 2.6, headColor],
      [-32, -20, 3, glowColor], [-54, 13, 2.4, filamentColor],
      [58, -19, 3.2, headColor], [44, 17, 2.8, glowColor], [72, -8, 2.6, headColor],
      [32, -20, 3, glowColor], [54, 13, 2.4, filamentColor],
    ];
    const sparksSvg = sparksData.map(([, , sz, col], i) =>
      `<rect x="${(centerX - sz / 2).toFixed(1)}" y="${(midY - sz / 2).toFixed(1)}" width="${sz}" height="${sz}" rx=".7" fill="${col}" class="a o gl s${i}"/>`
    ).join('');
    const sparkCss = sparksData.map(([dx, dy], i) =>
      `@keyframes e${i}{0%,52%{transform:translate(0,0) scale(.4);opacity:0}55%{opacity:1;transform:translate(${(dx * 0.25).toFixed(1)}px,${(dy * 0.25).toFixed(1)}px) scale(1.25)}78%{opacity:.65;transform:translate(${(dx * 0.85).toFixed(1)}px,${(dy * 0.85).toFixed(1)}px) scale(.85)}92%,100%{opacity:0;transform:translate(${dx}px,${dy}px) scale(.2)}}.s${i}{animation:e${i} 4.2s cubic-bezier(.16,1,.3,1) infinite}`
    ).join('');

    const travel = 466;
    body = `<path d="M66,15H606M66,33H606M674,15H1214M674,33H1214" class="gr"/><line x1="66" y1="${midY}" x2="1214" y2="${midY}" stroke="${traceColor}" stroke-width="1.3" opacity=".65"/>${coilTicks}<path d="M66,${midY}H${centerX - 18}M${centerX + 18},${midY}H1214" stroke="${glowColor}" stroke-width="1.2" class="a gh"/><g class="a pl"><rect x="64" y="${midY - 5}" width="110" height="10" rx="5" fill="url(#${id('br')})" filter="url(#${id('b')})" opacity=".72"/><rect x="86" y="${midY - 2.6}" width="88" height="5.2" rx="2.6" fill="url(#${id('br')})" class="gl"/><rect x="118" y="${midY - 1.2}" width="54" height="2.4" rx="1.2" fill="${headColor}"/><rect x="164" y="${midY - 2.4}" width="10" height="4.8" rx="2.4" fill="${filamentColor}" class="gl"/><rect x="78" y="${midY - 1.5}" width="6" height="3" rx=".8" fill="${glowColor}" opacity=".85"/><rect x="66" y="${midY - 4}" width="3.5" height="3.5" rx=".8" fill="${headColor}" opacity=".7"/><rect x="56" y="${midY + 1.5}" width="3" height="3" rx=".6" fill="${glowColor}" opacity=".55"/></g><g class="a pr"><rect x="1106" y="${midY - 5}" width="110" height="10" rx="5" fill="url(#${id('bl')})" filter="url(#${id('b')})" opacity=".72"/><rect x="1106" y="${midY - 2.6}" width="88" height="5.2" rx="2.6" fill="url(#${id('bl')})" class="gl"/><rect x="1108" y="${midY - 1.2}" width="54" height="2.4" rx="1.2" fill="${headColor}"/><rect x="1106" y="${midY - 2.4}" width="10" height="4.8" rx="2.4" fill="${filamentColor}" class="gl"/><rect x="1196" y="${midY - 1.5}" width="6" height="3" rx=".8" fill="${glowColor}" opacity=".85"/><rect x="1210" y="${midY - 4}" width="3.5" height="3.5" rx=".8" fill="${headColor}" opacity=".7"/><rect x="1221" y="${midY + 1.5}" width="3" height="3" rx=".6" fill="${glowColor}" opacity=".55"/></g><ellipse cx="${centerX}" cy="${midY}" rx="74" ry="20" fill="url(#${id('im')})" class="a o ib"/><ellipse cx="${centerX}" cy="${midY}" rx="126" ry="18" fill="none" stroke="${glowColor}" stroke-width="2" class="a o gl w1"/><ellipse cx="${centerX}" cy="${midY}" rx="86" ry="14" fill="none" stroke="${headColor}" stroke-width="1.5" class="a o w2"/>${sparksSvg}<polygon points="${centerX - 18},${midY} ${centerX - 9},${midY - 13} ${centerX + 9},${midY - 13} ${centerX + 18},${midY} ${centerX + 9},${midY + 13} ${centerX - 9},${midY + 13}" fill="${nodeFill}" stroke="${nodeStroke}" stroke-width="1.6"/><polygon points="${centerX},${midY - 9} ${centerX + 9},${midY} ${centerX},${midY + 9} ${centerX - 9},${midY}" fill="none" stroke="${glowColor}" stroke-width="1.3" class="o rg"/><polygon points="${centerX},${midY - 5.5} ${centerX + 5.5},${midY} ${centerX},${midY + 5.5} ${centerX - 5.5},${midY}" fill="${glowColor}" class="o gl rc"/><circle cx="${centerX}" cy="${midY}" r="2.6" fill="${filamentColor}" class="a o rf"/>${dividerEmitters(leftX, rightX, midY, traceStrong, glowColor, 'el xl', 'er xr')}`;

    css = `.gr{fill:none;stroke:${railColor};stroke-dasharray:6 4}.tk{fill:none;stroke:${traceStrong};stroke-width:1.3}.gh,.ib,.w1,.w2,.rf,.pl,.pr{opacity:0}@keyframes gp{0%,4%,54%,100%{opacity:0}12%{opacity:.28}48%{opacity:.12}}@keyframes cl{0%,6%{transform:translateX(-18px);opacity:0}12%{opacity:1}53%{transform:translateX(${travel}px);opacity:1}56%,100%{transform:translateX(${travel + 4}px);opacity:0}}@keyframes cr{0%,6%{transform:translateX(18px);opacity:0}12%{opacity:1}53%{transform:translateX(-${travel}px);opacity:1}56%,100%{transform:translateX(-${travel + 4}px);opacity:0}}@keyframes rc{0%,48%,84%,100%{opacity:.55;transform:scale(.95)}54%{opacity:1;transform:scale(1.65)}64%{opacity:.95;transform:scale(1.18)}}@keyframes rg{0%,48%,82%,100%{opacity:.65;transform:scale(1)}55%{opacity:1;transform:scale(1.38)}}@keyframes rf{0%,51%,70%,100%{opacity:0;transform:scale(.5)}54%{opacity:1;transform:scale(2.1)}62%{opacity:.4;transform:scale(1.1)}}@keyframes ib{0%,51%,82%,100%{opacity:0;transform:scale(.3)}54%{opacity:.92;transform:scale(1.15)}72%{opacity:.25;transform:scale(1.55)}}@keyframes w1{0%,52%{opacity:0;transform:scale(.12)}56%{opacity:.95;transform:scale(.35)}82%,100%{opacity:0;transform:scale(1.25)}}@keyframes w2{0%,57%{opacity:0;transform:scale(.1)}61%{opacity:.9;transform:scale(.38)}88%,100%{opacity:0;transform:scale(1.15)}}@keyframes rl{0%,5%,18%,100%{transform:translateX(0)}8%{transform:translateX(-4px)}}@keyframes rr{0%,5%,18%,100%{transform:translateX(0)}8%{transform:translateX(4px)}}.gh{animation:gp 4.2s ease-out infinite}.pl{animation:cl 4.2s cubic-bezier(.55,.04,.92,.45) infinite}.pr{animation:cr 4.2s cubic-bezier(.55,.04,.92,.45) infinite}.rc{animation:rc 4.2s ease-out infinite}.rg{animation:rg 4.2s ease-out infinite}.rf{animation:rf 4.2s ease-out infinite}.ib{animation:ib 4.2s cubic-bezier(.16,1,.3,1) infinite}.w1{animation:w1 4.2s cubic-bezier(.16,1,.3,1) infinite}.w2{animation:w2 4.2s cubic-bezier(.16,1,.3,1) infinite}.xl{animation:rl 4.2s ease-out infinite}.xr{animation:rr 4.2s ease-out infinite}${sparkCss}`;
  } else {
    // 5. POWER-DOWN SWEEP (closing divider before Footer) — calm convergence, single settling pulse, gentle fade
    defs += beamRGrad + beamLGrad;
    const quietTravel = 492;
    const microDots = [210, 400, 880, 1070].map((x) =>
      `<circle cx="${x}" cy="${midY}" r="2.2" fill="${traceColor}" opacity=".72"/>`
    ).join('');

    body = `<line x1="68" y1="${midY}" x2="1212" y2="${midY}" stroke="${railColor}" stroke-width="1.2"/><path d="M200,${midY - 5}V${midY + 5}M1080,${midY - 5}V${midY + 5}" stroke="${traceColor}" opacity=".6"/>${microDots}<g class="a dl"><rect x="68" y="${midY - 2.2}" width="84" height="4.4" rx="2.2" fill="url(#${id('br')})" class="gl" opacity=".82"/><rect x="112" y="${midY - 1}" width="38" height="2" rx="1" fill="${headColor}"/></g><g class="a dr"><rect x="1128" y="${midY - 2.2}" width="84" height="4.4" rx="2.2" fill="url(#${id('bl')})" class="gl" opacity=".82"/><rect x="1130" y="${midY - 1}" width="38" height="2" rx="1" fill="${headColor}"/></g><circle cx="${centerX}" cy="${midY}" r="14" fill="none" stroke="${glowColor}" stroke-width="1.2" class="a o gl pr"/><rect x="${centerX - 6}" y="${midY - 6}" width="12" height="12" rx="2.5" fill="${nodeFill}" stroke="${nodeStroke}" stroke-width="1.4" opacity=".92"/><rect x="${centerX - 2.4}" y="${midY - 2.4}" width="4.8" height="4.8" rx="1" fill="${glowColor}" class="o pc"/>${dividerEmitters(leftX, rightX, midY, traceColor, traceStrong, 'el xl', 'er xr')}`;

    css = `.dl,.dr,.pr{opacity:0}@keyframes dl{0%{transform:translateX(0);opacity:0}14%{opacity:.86}56%{transform:translateX(${quietTravel}px);opacity:.86}68%,100%{transform:translateX(${quietTravel + 14}px);opacity:0}}@keyframes dr{0%{transform:translateX(0);opacity:0}14%{opacity:.86}56%{transform:translateX(-${quietTravel}px);opacity:.86}68%,100%{transform:translateX(-${quietTravel + 14}px);opacity:0}}@keyframes pr{0%,56%{opacity:0;transform:scale(.4)}64%{opacity:.72;transform:scale(.95)}88%,100%{opacity:0;transform:scale(1.65)}}@keyframes pc{0%,50%,94%,100%{opacity:.32;transform:scale(.9)}60%{opacity:.95;transform:scale(1.32)}78%{opacity:.48;transform:scale(1)}}@keyframes rl{0%,8%,100%{transform:translateX(0)}4%{transform:translateX(-1.5px)}}@keyframes rr{0%,8%,100%{transform:translateX(0)}4%{transform:translateX(1.5px)}}.dl{animation:dl 6s cubic-bezier(.22,1,.36,1) infinite}.dr{animation:dr 6s cubic-bezier(.22,1,.36,1) infinite}.pr{animation:pr 6s ease-out infinite}.pc{animation:pc 6s ease-in-out infinite}.xl{animation:rl 6s ease-out infinite}.xr{animation:rr 6s ease-out infinite}`;
  }

  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs>${defs}<style>${baseCss}${css}</style></defs>${body}</svg>`;
}

function buildPictureTag(name, alt, width) {
  return `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./profile/cards/${name}-dark.svg">
  <img src="./profile/cards/${name}-light.svg" alt="${esc(alt)}" width="${width}">
</picture>`;
}

function generateReadme(config, projects, links) {
  const projectPairs = [];
  for (let i = 0; i < projects.length; i += 2) {
    const row = projects.slice(i, i + 2).map((proj, offset) => {
      const idx = i + offset + 1;
      return `  <a href="${proj.url}">${buildPictureTag(`project-${idx}`, `${proj.name} — ${proj.description}`, '49%').replace(/\n/g, '\n  ')}</a>`;
    }).join('\n');
    projectPairs.push(`<p align="center">\n${row}\n</p>`);
  }

  const linksRow = links.map((link, idx) =>
    `  <a href="${link.url}">${buildPictureTag(`link-${idx + 1}`, `${link.label} (${link.handle})`, '23%').replace(/\n/g, '\n  ')}</a>`
  ).join('\n');

  const divBlock = (n) => config.dividers?.enabled !== false
    ? `\n<p align="center">\n${buildPictureTag(`divider-${n}`, '', '100%')}\n</p>\n`
    : '';

  const marqueeBlock = config.marquee?.enabled !== false
    ? `\n<p align="center">\n${buildPictureTag('marquee', `Live status — ${(config.marquee?.items || []).join(', ')}`, '100%')}\n</p>\n`
    : '';

  const liveSiteUrl = config.links?.find((l) => l.label.toLowerCase() === 'portfolio')?.url || 'https://it-wzinn.vercel.app';

  return `<p align="center">
  <a href="${liveSiteUrl}">
    ${buildPictureTag('header', `${config.displayName} — ${config.role}, ${config.location} (click for interactive version)`, '100%').replace(/\n/g, '\n    ')}
  </a>
</p>
${marqueeBlock}
<p align="center">
${linksRow}
</p>
${divBlock(1)}
<p align="center">
${buildPictureTag('about', 'About — git log timeline', '100%')}
</p>
${divBlock(2)}
<p align="center">
${buildPictureTag('stack', 'Tech Stack — 16 tools', '100%')}
</p>
${divBlock(3)}
<p align="center">
${buildPictureTag('stats', 'GitHub Stats — stacked block towers', '49%')}
${buildPictureTag('languages', 'Languages — 10x10 share grid', '49%')}
</p>

<p align="center">
${buildPictureTag('streak', 'Contribution Streak — full year graph', '100%')}
</p>
${divBlock(4)}
<p align="center">
${buildPictureTag('projects-heading', 'Selected Projects', '100%')}
</p>

${projectPairs.join('\n\n')}
${divBlock(5)}
<p align="center">
${buildPictureTag('footer', 'git push origin main — Everything up-to-date', '100%')}
</p>
`;
}

async function main() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));

  let data;
  try {
    const raw = await fs.readFile(DATA_PATH, 'utf8');
    data = JSON.parse(raw);
    console.log(`Using fetched GitHub data from profile/data/github.json (${data.fetchedAt}).`);
  } catch {
    data = buildSampleData(config);
    console.log('No profile/data/github.json found — rendering with clearly labeled sample data.');
  }

  const [regularBuf, boldBuf, avatar] = await Promise.all([
    fs.readFile(FONT_REGULAR_PATH),
    fs.readFile(FONT_BOLD_PATH),
    loadAvatarGrid(config),
  ]);
  const embedder = new FontEmbedder(regularBuf, boldBuf);
  const projects = resolveProjects(config, data);
  const links = config.links || [];

  await fs.mkdir(CARDS_DIR, { recursive: true });
  const existingFiles = await fs.readdir(CARDS_DIR);
  for (const f of existingFiles) {
    if (f.endsWith('.svg')) await fs.unlink(path.join(CARDS_DIR, f));
  }

  let count = 0;
  for (const theme of ['light', 'dark']) {
    const outputs = [
      ['header', await renderHeaderCard(config, avatar, theme, embedder)],
      ['about', await renderAboutCard(config, theme, embedder)],
      ['stack', await renderStackCard(config, theme, embedder)],
      ['stats', await renderStatsCard(config, data, theme, embedder)],
      ['languages', await renderLanguagesCard(config, data, theme, embedder)],
      ['streak', await renderStreakCard(config, data, theme, embedder)],
      ['projects-heading', await renderProjectsHeading(config, projects.length, theme, embedder)],
      ['footer', await renderFooterCard(config, theme, embedder)],
    ];

    if (config.marquee?.enabled !== false) {
      outputs.push(['marquee', await renderMarqueeCard(config, theme, embedder)]);
    }
    if (config.dividers?.enabled !== false) {
      for (let d = 1; d <= 5; d += 1) {
        outputs.push([`divider-${d}`, renderDividerCard(config, d, theme)]);
      }
    }

    for (let i = 0; i < projects.length; i += 1) {
      outputs.push([`project-${i + 1}`, await renderProjectCard(config, projects[i], i, theme, embedder)]);
    }
    for (let i = 0; i < links.length; i += 1) {
      outputs.push([`link-${i + 1}`, await renderLinkCard(config, links[i], i, theme, embedder)]);
    }

    for (const [name, svg] of outputs) {
      await fs.writeFile(path.join(CARDS_DIR, `${name}-${theme}.svg`), svg, 'utf8');
      count += 1;
    }
  }

  const readme = generateReadme(config, projects, links);
  await fs.writeFile(README_PATH, readme, 'utf8');

  console.log(`Rendered ${count} SVGs into profile/cards/ (${avatar.isFallback ? 'fallback emblem' : 'portrait photo'} used) and wrote README.md.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
