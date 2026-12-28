import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_DIR = path.join(__dirname, 'data');
const OUTPUT_PATH = path.join(DATA_DIR, 'github.json');
const AVATAR_CACHE_PATH = path.join(DATA_DIR, 'avatar.png');

const LEVEL_MAP = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
};

const GRAPHQL_QUERY = `
query($login: String!) {
  user(login: $login) {
    login
    name
    avatarUrl(size: 512)
    followers {
      totalCount
    }
    repositories(
      privacy: PUBLIC
      isFork: false
      first: 100
      ownerAffiliations: OWNER
      orderBy: { field: UPDATED_AT, direction: DESC }
    ) {
      totalCount
      nodes {
        name
        description
        url
        stargazerCount
        forkCount
        pushedAt
        primaryLanguage {
          name
          color
        }
        repositoryTopics(first: 6) {
          nodes {
            topic {
              name
            }
          }
        }
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
    pinnedItems(first: 6, types: REPOSITORY) {
      nodes {
        ... on Repository {
          name
          description
          url
          stargazerCount
          forkCount
          primaryLanguage {
            name
            color
          }
          repositoryTopics(first: 6) {
            nodes {
              topic {
                name
              }
            }
          }
        }
      }
    }
    contributionsCollection {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            weekday
            contributionLevel
          }
        }
      }
    }
  }
}
`;

function computeStreaks(weeks) {
  const days = weeks
    .flatMap((w) => w.days)
    .sort((a, b) => a.date.localeCompare(b.date));

  let longest = { length: 0, start: null, end: null };
  let runLen = 0;
  let runStart = null;

  for (const d of days) {
    if (d.count > 0) {
      if (runLen === 0) runStart = d.date;
      runLen += 1;
      if (runLen > longest.length) {
        longest = { length: runLen, start: runStart, end: d.date };
      }
    } else {
      runLen = 0;
      runStart = null;
    }
  }

  let current = { length: 0, start: null, end: null };
  if (days.length > 0) {
    let idx = days.length - 1;
    // Allow today to still be 0 without breaking yesterday's active streak
    if (days[idx].count === 0 && idx > 0) {
      idx -= 1;
    }
    let curLen = 0;
    let curEnd = null;
    let curStart = null;
    while (idx >= 0 && days[idx].count > 0) {
      if (curLen === 0) curEnd = days[idx].date;
      curStart = days[idx].date;
      curLen += 1;
      idx -= 1;
    }
    current = { length: curLen, start: curStart, end: curEnd };
  }

  return { current, longest };
}

async function hasLocalAvatar() {
  const candidates = [
    'profile/avatar.jpg',
    'profile/avatar.jpeg',
    'profile/avatar.png',
    'profile/avatar.webp',
  ];
  for (const rel of candidates) {
    try {
      await fs.access(path.join(ROOT_DIR, rel));
      return true;
    } catch {
      // continue
    }
  }
  return false;
}

async function maybeDownloadAvatar(username, avatarUrl) {
  if (await hasLocalAvatar()) return;
  const url = avatarUrl || `https://github.com/${encodeURIComponent(username)}.png`;
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': `${username}-profile-cards/1.0` },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 0) {
      await fs.mkdir(DATA_DIR, { recursive: true });
      await fs.writeFile(AVATAR_CACHE_PATH, buf);
      console.log(`Cached GitHub avatar to ${path.relative(ROOT_DIR, AVATAR_CACHE_PATH)}`);
    }
  } catch (err) {
    console.warn(`Avatar download skipped: ${err.message}`);
  }
}

async function fetchGitHubData(username, token) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': `${username}-profile-cards/1.0`,
    },
    body: JSON.stringify({
      query: GRAPHQL_QUERY,
      variables: { login: username },
    }),
    signal: AbortSignal.timeout(20000),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`GitHub GraphQL API failed (${res.status}): ${body.slice(0, 300)}`);
  }

  const json = await res.json();
  if (json.errors?.length) {
    throw new Error(`GitHub GraphQL errors: ${json.errors.map((e) => e.message).join('; ')}`);
  }
  const user = json.data?.user;
  if (!user) {
    throw new Error(`GitHub user "${username}" not found.`);
  }

  const calendar = user.contributionsCollection.contributionCalendar;
  const weeks = calendar.weeks.map((week) => ({
    days: week.contributionDays.map((d) => ({
      date: d.date,
      count: Number(d.contributionCount) || 0,
      weekday: Number(d.weekday) || 0,
      level: LEVEL_MAP[d.contributionLevel] ?? 0,
    })),
  }));

  const repoNodes = user.repositories.nodes || [];
  let totalStars = 0;
  const langBytes = new Map();
  const langColors = {};

  for (const repo of repoNodes) {
    totalStars += Number(repo.stargazerCount) || 0;
    for (const edge of repo.languages?.edges || []) {
      const name = edge.node?.name;
      const size = Number(edge.size) || 0;
      if (!name || size <= 0) continue;
      langBytes.set(name, (langBytes.get(name) || 0) + size);
      if (edge.node.color) langColors[name] = edge.node.color;
    }
  }

  const languages = Array.from(langBytes.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([name, bytes]) => ({
      name,
      bytes,
      color: langColors[name] || null,
    }));

  const normalizeRepo = (repo) => ({
    name: repo.name,
    description: (repo.description || '').trim(),
    url: repo.url || `https://github.com/${username}/${repo.name}`,
    stars: Number(repo.stargazerCount) || 0,
    forks: Number(repo.forkCount) || 0,
    pushedAt: repo.pushedAt || null,
    language: repo.primaryLanguage?.name || 'Code',
    languageColor: repo.primaryLanguage?.color || null,
    topics: (repo.repositoryTopics?.nodes || [])
      .map((n) => n?.topic?.name)
      .filter(Boolean)
      .slice(0, 3),
  });

  const pinnedRepos = (user.pinnedItems?.nodes || [])
    .filter((r) => r && r.name)
    .map(normalizeRepo);

  const topRepos = [...repoNodes]
    .sort((a, b) => (b.stargazerCount - a.stargazerCount) || String(b.pushedAt || '').localeCompare(String(a.pushedAt || '')))
    .map(normalizeRepo);

  const contrib = user.contributionsCollection;
  const streaks = computeStreaks(weeks);

  return {
    fetchedAt: new Date().toISOString(),
    source: 'github-graphql',
    username: user.login || username,
    name: user.name || null,
    avatarUrl: user.avatarUrl || null,
    followers: Number(user.followers?.totalCount) || 0,
    stats: {
      commits: Number(contrib.totalCommitContributions) || 0,
      prs: Number(contrib.totalPullRequestContributions) || 0,
      issues: Number(contrib.totalIssueContributions) || 0,
      stars: totalStars,
      repos: Number(user.repositories.totalCount) || 0,
      restricted: Number(contrib.restrictedContributionsCount) || 0,
    },
    contributions: {
      total: Number(calendar.totalContributions) || 0,
      weeks,
      currentStreak: streaks.current,
      longestStreak: streaks.longest,
    },
    languages,
    pinnedRepos,
    topRepos,
  };
}

async function main() {
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!token) {
    console.log('No GITHUB_TOKEN found. Skipping live GitHub fetch (render.mjs will use sample data if profile/data/github.json is absent).');
    process.exit(0);
  }

  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  const username = process.env.GITHUB_USERNAME?.trim() || config.username;

  console.log(`Fetching public GitHub data for "${username}" via GraphQL...`);
  const data = await fetchGitHubData(username, token);

  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(OUTPUT_PATH, JSON.stringify(data, null, 2), 'utf8');
  console.log(`Saved ${path.relative(ROOT_DIR, OUTPUT_PATH)} (${data.contributions.total} contributions, ${data.stats.repos} repos, ${data.languages.length} languages).`);

  await maybeDownloadAvatar(username, data.avatarUrl);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
