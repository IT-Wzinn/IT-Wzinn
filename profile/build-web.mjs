import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import * as simpleIcons from 'simple-icons';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_PATH = path.join(__dirname, 'data', 'github.json');
const WEB_DATA_DIR = path.join(ROOT_DIR, 'web', 'data');
const WEB_DATA_PATH = path.join(WEB_DATA_DIR, 'profile.json');

const ICON_BY_SLUG = new Map();
for (const entry of Object.values(simpleIcons)) {
  if (entry && typeof entry === 'object' && entry.slug && entry.path) {
    ICON_BY_SLUG.set(entry.slug, { mode: 'fill', body: `<path d="${entry.path}"/>` });
  }
}

const FALLBACK_ICONS = {
  linkedin: {
    mode: 'fill',
    body: '<path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 1 1 0-4.124 2.062 2.062 0 0 1 0 4.124zM7.119 20.452H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>',
  },
  globe: {
    mode: 'stroke',
    body: '<circle cx="12" cy="12" r="9.5" stroke-width="1.8" fill="none"/><ellipse cx="12" cy="12" rx="4.2" ry="9.5" stroke-width="1.6" fill="none"/><line x1="2.8" y1="9" x2="21.2" y2="9" stroke-width="1.5"/><line x1="2.8" y1="15" x2="21.2" y2="15" stroke-width="1.5"/>',
  },
};

function getIcon(slug) {
  return ICON_BY_SLUG.get(slug) || FALLBACK_ICONS[slug] || {
    mode: 'stroke',
    body: '<polyline points="8 7 3 12 8 17" stroke-width="1.9" fill="none"/><polyline points="16 7 21 12 16 17" stroke-width="1.9" fill="none"/>',
  };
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
  let streakLen = 0;

  for (let w = 0; w < 53; w += 1) {
    const days = [];
    for (let d = 0; d < 7; d += 1) {
      if (cur > today) break;
      const iso = cur.toISOString().slice(0, 10);
      const isHighlight = w >= 30 && w <= 32;
      const isRecent = cur >= new Date('2026-12-22T00:00:00Z');
      let count = 0;
      if (isHighlight) {
        count = 4 + Math.floor(rand() * 8);
        if (!longestStart) longestStart = iso;
        longestEnd = iso;
        streakLen += 1;
      } else if (isRecent) {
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
    stats: { commits: 684, prs: 38, issues: 21, stars: 19, repos: 14, restricted: 0 },
    contributions: {
      total,
      weeks,
      currentStreak: { length: 7, start: '2026-12-22', end: '2026-12-28' },
      longestStreak: { length: streakLen, start: longestStart, end: longestEnd },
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

function allocatePercentages(languages) {
  const top = languages.slice(0, 6);
  const restBytes = languages.slice(6).reduce((s, l) => s + (l.bytes || 0), 0);
  const items = top.map((l) => ({ name: l.name, bytes: l.bytes || 0 }));
  if (restBytes > 0) items.push({ name: 'Other', bytes: restBytes });
  const totalBytes = items.reduce((s, i) => s + i.bytes, 0);
  if (totalBytes <= 0) return [];
  const raw = items.map((item, idx) => {
    const exact = (item.bytes / totalBytes) * 100;
    return { idx, name: item.name, count: Math.floor(exact), rem: exact - Math.floor(exact) };
  });
  let assigned = raw.reduce((s, r) => s + r.count, 0);
  raw.sort((a, b) => b.rem - a.rem);
  for (let i = 0; assigned < 100 && i < raw.length; i += 1) {
    raw[i].count += 1;
    assigned += 1;
  }
  raw.sort((a, b) => a.idx - b.idx);
  return raw.filter((r) => r.count > 0).map((r) => ({ name: r.name, percent: r.count }));
}

function resolveProjects(config, data) {
  const maxCards = config.projects?.maxCards || 4;
  const seeded = (config.projects?.seeded || []).map((p) => ({ ...p, isSample: false }));
  const seen = new Set(seeded.map((p) => p.name.toLowerCase()));
  const result = [...seeded];

  for (const repo of [...(data.pinnedRepos || []), ...(data.topRepos || [])]) {
    if (result.length >= maxCards) break;
    if (!repo?.name || seen.has(repo.name.toLowerCase())) continue;
    seen.add(repo.name.toLowerCase());
    result.push({
      name: repo.name,
      url: repo.url || `https://github.com/${config.username}/${repo.name}`,
      description: repo.description || `Public ${repo.language || 'code'} repository maintained by ${config.username}.`,
      language: repo.language || 'Code',
      tags: (repo.topics?.length ? repo.topics : [repo.language || 'repo', 'open-source']).map((t) => String(t).toLowerCase()).slice(0, 3),
      isSample: data.source === 'sample',
    });
  }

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

async function buildAvatarMatrix(config) {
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
    try {
      await fs.access(path.join(ROOT_DIR, rel));
      foundPath = path.join(ROOT_DIR, rel);
      break;
    } catch {
      // continue
    }
  }

  if (!foundPath) {
    const grid = [];
    const half = (size - 1) / 2;
    for (let y = 0; y < size; y += 1) {
      const row = [];
      for (let x = 0; x < size; x += 1) {
        const d = Math.hypot((x - half) / half, (y - half) / half);
        row.push(d > 0.88 ? 0 : d > 0.72 ? 2 : 1 + Math.min(4, Math.floor((1 - d) * 5)));
      }
      grid.push(row);
    }
    return { size, grid };
  }

  const meta = await sharp(foundPath).metadata();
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

  const ch = info.channels;
  const lums = new Float32Array(size * size);
  const rgbs = [];
  for (let i = 0; i < size * size; i += 1) {
    const r = data[i * ch];
    const g = data[i * ch + 1];
    const b = data[i * ch + 2];
    rgbs.push([r, g, b]);
    lums[i] = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  }

  const cornerSamples = [];
  for (const [cx, cy] of [[0, 0], [size - 4, 0], [0, size - 4], [size - 4, size - 4]]) {
    for (let dy = 0; dy < 4; dy += 1) {
      for (let dx = 0; dx < 4; dx += 1) cornerSamples.push(rgbs[(cy + dy) * size + (cx + dx)]);
    }
  }
  const med = (idx) => {
    const vals = cornerSamples.map((c) => c[idx]).sort((a, b) => a - b);
    return vals[Math.floor(vals.length / 2)];
  };
  const [bgR, bgG, bgB] = [med(0), med(1), med(2)];
  const avgSpread = cornerSamples.reduce((s, [r, g, b]) => s + Math.hypot(r - bgR, g - bgG, b - bgB) / 441.67, 0) / cornerSamples.length;
  const maskUniformBg = avgSpread < 0.16;
  const threshold = config.avatar?.backgroundThreshold ?? 0.14;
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
      const nearEdge = x < 3 || x >= size - 3 || y < 3 || y >= size - 3;
      if (maskUniformBg && bgDist < (nearEdge ? threshold * 1.15 : threshold * 0.85)) {
        row.push(0);
        continue;
      }
      const norm = Math.max(0, Math.min(1, (lums[i] - pLow) / span));
      row.push(1 + Math.min(5, Math.floor(norm * 6)));
    }
    grid.push(row);
  }
  return { size, grid };
}

async function main() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  let data;
  try {
    data = JSON.parse(await fs.readFile(DATA_PATH, 'utf8'));
  } catch {
    data = buildSampleData(config);
  }

  const avatar = await buildAvatarMatrix(config);

  const payload = {
    generatedAt: new Date().toISOString(),
    source: data.source,
    fetchedAt: data.fetchedAt,
    username: config.username,
    displayName: config.displayName,
    fullName: config.fullName,
    role: config.role,
    location: config.location,
    palette: config.palette,
    marquee: config.marquee,
    avatar,
    commits: (config.commits || []).map((c) => ({
      ...c,
      hash: shortHash(c.message),
    })),
    stack: (config.stack || []).slice(0, 16).map((t) => ({
      name: t.name,
      slug: t.slug,
      icon: getIcon(t.slug),
    })),
    followers: data.followers || 0,
    stats: data.stats,
    languages: allocatePercentages(data.languages || []),
    contributions: data.contributions,
    projects: resolveProjects(config, data),
    links: (config.links || []).map((l) => ({
      ...l,
      svg: getIcon(l.icon),
    })),
  };

  await fs.mkdir(WEB_DATA_DIR, { recursive: true });
  await fs.writeFile(WEB_DATA_PATH, JSON.stringify(payload), 'utf8');
  console.log(`Built web/data/profile.json (${(JSON.stringify(payload).length / 1024).toFixed(1)} KB, source: ${payload.source}).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
