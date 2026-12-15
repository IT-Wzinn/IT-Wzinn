#!/usr/bin/env python3
"""Generate a lightweight, dark-tech GitHub activity & metrics SVG for a user profile.

Uses GitHub GraphQL API when GITHUB_TOKEN is provided (e.g., in GitHub Actions)
and falls back to GitHub public REST + contribution calendar HTML when run without
a token. Requires only the Python standard library.
"""

from __future__ import annotations

import argparse
import datetime as dt
import html
import json
import os
import re
import urllib.error
import urllib.request
from collections import defaultdict
from pathlib import Path

DEFAULT_LANG_COLORS = {
    "Python": "#3572A5",
    "JavaScript": "#f1e05a",
    "TypeScript": "#3178c6",
    "Java": "#b07219",
    "C++": "#f34b7d",
    "C": "#555555",
    "HTML": "#e34c26",
    "CSS": "#563d7c",
    "Shell": "#89e051",
    "PowerShell": "#012456",
    "PLpgSQL": "#336790",
    "Dockerfile": "#384d54",
    "Jupyter Notebook": "#DA5B0B",
}

HEATMAP_PALETTE = {
    0: "#151e2e",
    1: "#0e4429",
    2: "#006d32",
    3: "#26a641",
    4: "#39d353",
}

LEVEL_MAP = {
    "NONE": 0,
    "FIRST_QUARTILE": 1,
    "SECOND_QUARTILE": 2,
    "THIRD_QUARTILE": 3,
    "FOURTH_QUARTILE": 4,
}


def http_request(
    url: str,
    *,
    method: str = "GET",
    headers: dict[str, str] | None = None,
    body: bytes | None = None,
    timeout: int = 20,
) -> str:
    req_headers = {
        "User-Agent": "IT-Wzinn-Profile-Stats-Generator/1.0",
        "Accept": "application/json",
    }
    if headers:
        req_headers.update(headers)
    req = urllib.request.Request(url, data=body, headers=req_headers, method=method)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read().decode("utf-8", errors="replace")


def fetch_via_graphql(username: str, token: str) -> dict | None:
    query = """
    query($login: String!) {
      user(login: $login) {
        repositories(privacy: PUBLIC, isFork: false, first: 100, ownerAffiliations: OWNER) {
          totalCount
          nodes {
            stargazerCount
            languages(first: 10, orderBy: {field: SIZE, direction: DESC}) {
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
        contributionsCollection {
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
    """
    payload = json.dumps({"query": query, "variables": {"login": username}}).encode("utf-8")
    try:
        raw = http_request(
            "https://api.github.com/graphql",
            method="POST",
            headers={
                "Authorization": f"Bearer {token}",
                "Content-Type": "application/json",
            },
            body=payload,
        )
        data = json.loads(raw)
        user = (data.get("data") or {}).get("user")
        if not user:
            return None

        cal = user["contributionsCollection"]["contributionCalendar"]
        weeks = []
        for week in cal["weeks"]:
            days = []
            for d in week["contributionDays"]:
                days.append(
                    {
                        "date": d["date"],
                        "count": int(d["contributionCount"]),
                        "weekday": int(d["weekday"]),
                        "level": LEVEL_MAP.get(d["contributionLevel"], 0),
                    }
                )
            weeks.append(days)

        repo_nodes = user["repositories"]["nodes"]
        lang_bytes: dict[str, int] = defaultdict(int)
        lang_colors: dict[str, str] = {}
        total_stars = 0
        for repo in repo_nodes:
            total_stars += int(repo.get("stargazerCount", 0))
            for edge in (repo.get("languages") or {}).get("edges", []):
                name = edge["node"]["name"]
                lang_bytes[name] += int(edge["size"])
                if edge["node"].get("color"):
                    lang_colors[name] = edge["node"]["color"]

        return {
            "username": username,
            "total_contributions": int(cal["totalContributions"]),
            "weeks": weeks,
            "public_repos": int(user["repositories"]["totalCount"]),
            "total_stars": total_stars,
            "lang_bytes": dict(lang_bytes),
            "lang_colors": lang_colors,
        }
    except (urllib.error.URLError, KeyError, ValueError, TypeError):
        return None


def fetch_via_public(username: str) -> dict:
    contrib_html = http_request(
        f"https://github.com/users/{username}/contributions",
        headers={"Accept": "text/html"},
    )

    # Map tooltip component ID -> contribution count
    tooltip_counts: dict[str, int] = {}
    for cid, text in re.findall(
        r'<tool-tip[^>]*\bfor="([^"]+)"[^>]*>([^<]+)</tool-tip>',
        contrib_html,
    ):
        m = re.search(r"(\d+)\s+contribution", text)
        tooltip_counts[cid] = int(m.group(1)) if m else 0

    cells: list[dict] = []
    for tag in re.findall(r"<td\b[^>]*data-date=\"[^\"]+\"[^>]*>", contrib_html):
        date_m = re.search(r'data-date="([^"]+)"', tag)
        level_m = re.search(r'data-level="(\d+)"', tag)
        id_m = re.search(r'id="([^"]+)"', tag)
        if not date_m:
            continue
        date_str = date_m.group(1)
        level = int(level_m.group(1)) if level_m else 0
        cid = id_m.group(1) if id_m else ""
        count = tooltip_counts.get(cid, 1 if level > 0 else 0)
        parsed_date = dt.date.fromisoformat(date_str)
        # Convert Python Monday=0..Sunday=6 -> GitHub Sunday=0..Saturday=6
        weekday = (parsed_date.weekday() + 1) % 7
        cells.append(
            {
                "date": date_str,
                "count": count,
                "weekday": weekday,
                "level": max(0, min(4, level)),
            }
        )

    cells.sort(key=lambda c: c["date"])

    # Group sorted days into Sunday-starting weeks
    weeks: list[list[dict]] = []
    current_week: list[dict] = []
    for cell in cells:
        if cell["weekday"] == 0 and current_week:
            weeks.append(current_week)
            current_week = []
        current_week.append(cell)
    if current_week:
        weeks.append(current_week)

    total_match = re.search(
        r"([\d,]+)\s+contributions?\s+in\s+the\s+last\s+year",
        contrib_html,
    )
    total_contributions = (
        int(total_match.group(1).replace(",", ""))
        if total_match
        else sum(c["count"] for c in cells)
    )

    user_meta = json.loads(http_request(f"https://api.github.com/users/{username}"))
    repos = json.loads(
        http_request(f"https://api.github.com/users/{username}/repos?per_page=100")
    )

    lang_bytes: dict[str, int] = defaultdict(int)
    total_stars = 0
    owned_non_fork = [r for r in repos if not r.get("fork")]
    for repo in owned_non_fork:
        total_stars += int(repo.get("stargazers_count", 0))
        langs_url = repo.get("languages_url")
        if langs_url:
            repo_langs = json.loads(http_request(langs_url))
            for name, size in repo_langs.items():
                lang_bytes[name] += int(size)

    return {
        "username": username,
        "total_contributions": total_contributions,
        "weeks": weeks,
        "public_repos": int(user_meta.get("public_repos", len(owned_non_fork))),
        "total_stars": total_stars,
        "lang_bytes": dict(lang_bytes),
        "lang_colors": {},
    }


def compute_streaks(days: list[dict]) -> tuple[int, int, int]:
    """Return (current_streak, longest_streak, active_days)."""
    ordered = sorted(days, key=lambda d: d["date"])
    active_days = sum(1 for d in ordered if d["count"] > 0)

    longest = 0
    running = 0
    for d in ordered:
        if d["count"] > 0:
            running += 1
            if running > longest:
                longest = running
        else:
            running = 0

    current = 0
    if ordered:
        idx = len(ordered) - 1
        # Allow today to still have 0 commits without breaking an ongoing streak
        if ordered[idx]["count"] == 0 and idx > 0:
            idx -= 1
        while idx >= 0 and ordered[idx]["count"] > 0:
            current += 1
            idx -= 1

    return current, longest, active_days


def format_languages(
    lang_bytes: dict[str, int], lang_colors: dict[str, str], max_langs: int = 5
) -> list[dict]:
    total = sum(lang_bytes.values())
    if total <= 0:
        return []

    sorted_langs = sorted(lang_bytes.items(), key=lambda kv: kv[1], reverse=True)
    top = sorted_langs[:max_langs]
    rest_bytes = sum(sz for _, sz in sorted_langs[max_langs:])

    items = []
    for name, sz in top:
        pct = (sz / total) * 100.0
        color = lang_colors.get(name) or DEFAULT_LANG_COLORS.get(name, "#64748b")
        items.append({"name": name, "pct": pct, "color": color})

    if rest_bytes > 0:
        pct = (rest_bytes / total) * 100.0
        if pct >= 0.5:
            items.append({"name": "Other", "pct": pct, "color": "#475569"})

    return items


def render_svg(data: dict) -> str:
    username = html.escape(data["username"])
    weeks = data["weeks"][-53:]  # Fit cleanly in 53 columns
    all_days = [d for w in weeks for d in w]
    current_streak, longest_streak, active_days = compute_streaks(all_days)
    total_contribs = data["total_contributions"]
    public_repos = data["public_repos"]
    languages = format_languages(data["lang_bytes"], data["lang_colors"], max_langs=5)
    updated_str = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d")

    # KPI card geometry: 4 cards across x=36..864 (width 828, gap 12 => 198 each)
    kpis = [
        ("TOTAL CONTRIBUTIONS", f"{total_contribs:,}", "Last 365 days", "#22d3ee"),
        ("CURRENT STREAK", f"{current_streak}d", "Active run", "#34d399"),
        ("LONGEST STREAK", f"{longest_streak}d", "Best in last year", "#818cf8"),
        ("REPOS & ACTIVE DAYS", f"{public_repos} repos", f"{active_days} active days", "#38bdf8"),
    ]

    kpi_svg = []
    for i, (label, value, sub, accent) in enumerate(kpis):
        x = 36 + i * 210
        kpi_svg.append(
            f'<g transform="translate({x} 56)">'
            f'<rect width="198" height="64" rx="10" fill="#0d1526" stroke="#1e293b" stroke-width="1"/>'
            f'<rect x="12" y="12" width="3" height="40" rx="1.5" fill="{accent}"/>'
            f'<text x="24" y="23" font-size="9.5" font-weight="700" fill="#94a3b8" letter-spacing="0.9">{html.escape(label)}</text>'
            f'<text x="24" y="43" font-size="18" font-weight="800" fill="#f8fafc">{html.escape(value)}</text>'
            f'<text x="24" y="56" font-size="10" fill="#64748b">{html.escape(sub)}</text>'
            f"</g>"
        )

    # Heatmap geometry inside card x=36..864, y=132..268
    grid_x = 84
    grid_y = 160
    cell = 11
    step = 14  # 53 * 14 = 742 -> ends at 826 (leaves clean padding inside 864)

    month_labels_svg = []
    last_month = None
    last_label_x = -100
    for w_idx, week in enumerate(weeks):
        if not week:
            continue
        first_day = dt.date.fromisoformat(week[0]["date"])
        if first_day.month != last_month:
            lx = grid_x + w_idx * step
            if lx - last_label_x >= 36 and lx <= 812:
                month_labels_svg.append(
                    f'<text x="{lx}" y="{grid_y - 8}" font-size="10" fill="#64748b">{first_day.strftime("%b")}</text>'
                )
                last_label_x = lx
            last_month = first_day.month

    weekday_labels = [(1, "Mon"), (3, "Wed"), (5, "Fri")]
    weekday_svg = [
        f'<text x="{grid_x - 10}" y="{grid_y + wd * step + 9}" text-anchor="end" font-size="9.5" fill="#64748b">{lbl}</text>'
        for wd, lbl in weekday_labels
    ]

    tiles_svg = []
    for w_idx, week in enumerate(weeks):
        cx = grid_x + w_idx * step
        for day in week:
            cy = grid_y + day["weekday"] * step
            lvl = day["level"] if day["level"] in HEATMAP_PALETTE else 0
            tiles_svg.append(
                f'<rect class="c{lvl}" x="{cx}" y="{cy}" width="{cell}" height="{cell}" rx="2.5"/>'
            )

    legend_x = 716
    legend_y = 266
    legend_svg = [f'<text x="{legend_x - 8}" y="{legend_y + 8.5}" text-anchor="end" font-size="9.5" fill="#64748b">Less</text>']
    for lvl in range(5):
        lx = legend_x + lvl * 14
        legend_svg.append(
            f'<rect x="{lx}" y="{legend_y}" width="10" height="10" rx="2" fill="{HEATMAP_PALETTE[lvl]}"/>'
        )
    legend_svg.append(
        f'<text x="{legend_x + 5 * 14 + 4}" y="{legend_y + 8.5}" font-size="9.5" fill="#64748b">More</text>'
    )

    # Language bar & legend inside bottom card y=296..348
    bar_x = 50
    bar_y = 318
    bar_w = 800
    lang_segments_svg = []
    lang_legend_svg = []
    if languages:
        total_pct = sum(item["pct"] for item in languages)
        cursor_x = float(bar_x)
        for idx, item in enumerate(languages):
            seg_w = (
                (bar_x + bar_w - cursor_x)
                if idx == len(languages) - 1
                else (item["pct"] / total_pct) * bar_w
            )
            seg_w = max(2.0, seg_w)
            lang_segments_svg.append(
                f'<rect x="{cursor_x:.1f}" y="{bar_y}" width="{seg_w:.1f}" height="8" fill="{item["color"]}"/>'
            )
            cursor_x += seg_w

        legend_step = bar_w / len(languages)
        for idx, item in enumerate(languages):
            lx = bar_x + idx * legend_step
            label = html.escape(f'{item["name"]} {item["pct"]:.1f}%')
            lang_legend_svg.append(
                f'<circle cx="{lx + 4:.1f}" cy="340" r="4" fill="{item["color"]}"/>'
                f'<text x="{lx + 13:.1f}" y="343.5" font-size="11" fill="#cbd5e1">{label}</text>'
            )
    else:
        lang_legend_svg.append(
            f'<text x="{bar_x}" y="338" font-size="11" fill="#64748b">No public repository language data available</text>'
        )

    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="900" height="368" viewBox="0 0 900 368" role="img" aria-label="{username} GitHub Activity and Metrics">
  <title>{username} — GitHub Activity &amp; Engineering Metrics</title>
  <defs>
    <linearGradient id="cardBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#070b14"/>
      <stop offset="100%" stop-color="#0d1424"/>
    </linearGradient>
    <clipPath id="langBarClip">
      <rect x="{bar_x}" y="{bar_y}" width="{bar_w}" height="8" rx="4"/>
    </clipPath>
  </defs>

  <style>
    text {{ font-family: ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif; }}
    .mono {{ font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }}
    .c0 {{ fill: {HEATMAP_PALETTE[0]}; }}
    .c1 {{ fill: {HEATMAP_PALETTE[1]}; }}
    .c2 {{ fill: {HEATMAP_PALETTE[2]}; }}
    .c3 {{ fill: {HEATMAP_PALETTE[3]}; }}
    .c4 {{ fill: {HEATMAP_PALETTE[4]}; stroke: #6ee7b7; stroke-opacity: 0.45; stroke-width: 0.6; }}
  </style>

  <!-- Outer Card -->
  <rect width="900" height="368" rx="16" fill="url(#cardBg)"/>
  <rect x="0.75" y="0.75" width="898.5" height="366.5" rx="15.25" fill="none" stroke="#1e293b" stroke-width="1.5"/>

  <!-- Header -->
  <circle cx="44" cy="30" r="4.5" fill="#34d399">
    <animate attributeName="opacity" values="1;0.35;1" dur="2.4s" repeatCount="indefinite"/>
  </circle>
  <text x="57" y="34" font-size="12.5" font-weight="700" fill="#e2e8f0" letter-spacing="1.1">GITHUB ACTIVITY &amp; ENGINEERING METRICS</text>
  <text x="864" y="34" text-anchor="end" class="mono" font-size="11" fill="#64748b">@{username}  ·  Updated {updated_str} UTC</text>

  <!-- KPI Row -->
  {''.join(kpi_svg)}

  <!-- Heatmap Container -->
  <rect x="36" y="132" width="828" height="154" rx="10" fill="#0b1120" stroke="#1e293b" stroke-width="1"/>
  {''.join(month_labels_svg)}
  {''.join(weekday_svg)}
  {''.join(tiles_svg)}
  <text x="50" y="274.5" font-size="10" fill="#64748b">Public contributions over the past year</text>
  {''.join(legend_svg)}

  <!-- Top Languages Container -->
  <rect x="36" y="296" width="828" height="58" rx="10" fill="#0b1120" stroke="#1e293b" stroke-width="1"/>
  <text x="50" y="311" font-size="9.5" font-weight="700" fill="#94a3b8" letter-spacing="0.9">TOP REPOSITORY LANGUAGES</text>
  <g clip-path="url(#langBarClip)">
    <rect x="{bar_x}" y="{bar_y}" width="{bar_w}" height="8" fill="#151e2e"/>
    {''.join(lang_segments_svg)}
  </g>
  {''.join(lang_legend_svg)}
</svg>
"""
    return svg


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate GitHub activity SVG card.")
    parser.add_argument(
        "--user",
        default=os.environ.get("GITHUB_USERNAME", "IT-Wzinn"),
        help="GitHub username (default: IT-Wzinn)",
    )
    parser.add_argument(
        "--output",
        default=os.environ.get("OUTPUT_PATH", "assets/github-activity.svg"),
        help="Output SVG file path",
    )
    args = parser.parse_args()

    token = os.environ.get("GITHUB_TOKEN", "").strip()
    data = fetch_via_graphql(args.user, token) if token else None
    if data is None:
        data = fetch_via_public(args.user)

    svg = render_svg(data)
    out_path = Path(args.output)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(svg, encoding="utf-8")
    print(
        f"Generated {out_path} ({len(svg.encode('utf-8'))} bytes) "
        f"for @{args.user}: {data['total_contributions']} contributions, "
        f"{data['public_repos']} public repos."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
