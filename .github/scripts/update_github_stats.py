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
    0: "#161b22",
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

        pinned_repos = []
        for node in (user.get("pinnedItems") or {}).get("nodes") or []:
            if not node or not node.get("name"):
                continue
            lang = node.get("primaryLanguage") or {}
            lang_name = lang.get("name") or ""
            pinned_repos.append(
                {
                    "name": node["name"],
                    "description": (node.get("description") or "").strip(),
                    "url": node.get("url") or f"https://github.com/{username}/{node['name']}",
                    "stars": int(node.get("stargazerCount", 0)),
                    "forks": int(node.get("forkCount", 0)),
                    "language": lang_name,
                    "language_color": lang.get("color") or DEFAULT_LANG_COLORS.get(lang_name, "#64748b"),
                }
            )

        return {
            "username": username,
            "total_contributions": int(cal["totalContributions"]),
            "weeks": weeks,
            "public_repos": int(user["repositories"]["totalCount"]),
            "total_stars": total_stars,
            "lang_bytes": dict(lang_bytes),
            "lang_colors": lang_colors,
            "pinned_repos": pinned_repos,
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

    repo_by_name = {r["name"]: r for r in repos if r.get("name")}
    pinned_repos = []
    try:
        profile_html = http_request(
            f"https://github.com/{username}",
            headers={"Accept": "text/html"},
        )
        pinned_names = re.findall(r'class="repo"[^>]*>\s*([^<\s]+)\s*</span>', profile_html)
        for name in pinned_names[:6]:
            r = repo_by_name.get(name)
            if not r:
                continue
            lang_name = r.get("language") or ""
            pinned_repos.append(
                {
                    "name": name,
                    "description": (r.get("description") or "").strip(),
                    "url": r.get("html_url") or f"https://github.com/{username}/{name}",
                    "stars": int(r.get("stargazers_count", 0)),
                    "forks": int(r.get("forks_count", 0)),
                    "language": lang_name,
                    "language_color": DEFAULT_LANG_COLORS.get(lang_name, "#64748b"),
                }
            )
    except urllib.error.URLError:
        pinned_repos = []

    return {
        "username": username,
        "total_contributions": total_contributions,
        "weeks": weeks,
        "public_repos": int(user_meta.get("public_repos", len(owned_non_fork))),
        "total_stars": total_stars,
        "lang_bytes": dict(lang_bytes),
        "lang_colors": {},
        "pinned_repos": pinned_repos,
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


def _chamfer_path(x: float, y: float, w: float, h: float, c1: float = 10.0, c2: float = 10.0) -> str:
    """Return a cyber-chamfered octagonal chassis path."""
    return (
        f"M {x + c1:.1f} {y:.1f} "
        f"H {x + w - c2:.1f} L {x + w:.1f} {y + c2:.1f} "
        f"V {y + h - c1:.1f} L {x + w - c1:.1f} {y + h:.1f} "
        f"H {x + c2:.1f} L {x:.1f} {y + h - c2:.1f} "
        f"V {y + c1:.1f} Z"
    )


def _boot_anim_attrs(t_on: float, cycle_s: float = 13.0, slide_y: float = 6.0) -> str:
    """SMIL sequential appear -> hold -> reset loop animation tags for an inner <g>."""
    t_full = min(0.86, t_on + 0.036)
    t_hold = 0.89
    t_off = 0.95
    dur = f"{cycle_s:.1f}s"
    if t_on <= 0.001:
        op_anim = (
            f'<animate attributeName="opacity" values="0;1;1;0;0" '
            f'keyTimes="0;{t_full:.4f};{t_hold:.4f};{t_off:.4f};1" dur="{dur}" repeatCount="indefinite"/>'
        )
        tr_anim = (
            f'<animateTransform attributeName="transform" type="translate" '
            f'values="0 {slide_y:.1f};0 0;0 0;0 {-slide_y / 2:.1f};0 {slide_y:.1f}" '
            f'keyTimes="0;{t_full:.4f};{t_hold:.4f};{t_off:.4f};1" dur="{dur}" repeatCount="indefinite"/>'
        )
    else:
        op_anim = (
            f'<animate attributeName="opacity" values="0;0;1;1;0;0" '
            f'keyTimes="0;{t_on:.4f};{t_full:.4f};{t_hold:.4f};{t_off:.4f};1" dur="{dur}" repeatCount="indefinite"/>'
        )
        tr_anim = (
            f'<animateTransform attributeName="transform" type="translate" '
            f'values="0 {slide_y:.1f};0 {slide_y:.1f};0 0;0 0;0 {-slide_y / 2:.1f};0 {slide_y:.1f}" '
            f'keyTimes="0;{t_on:.4f};{t_full:.4f};{t_hold:.4f};{t_off:.4f};1" dur="{dur}" repeatCount="indefinite"/>'
        )
    return op_anim + tr_anim


def render_svg(data: dict) -> str:
    username = html.escape(data["username"])
    weeks = data["weeks"][-53:]  # Fit cleanly in 53 columns
    all_days = [d for w in weeks for d in w]
    current_streak, longest_streak, active_days = compute_streaks(all_days)
    total_contribs = data["total_contributions"]
    public_repos = data["public_repos"]
    languages = format_languages(data["lang_bytes"], data["lang_colors"], max_langs=5)
    updated_str = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d")
    cycle_s = 13.0

    # KPI card geometry: 4 cyber-chamfered bento cards across x=24..876 (width 852, gap 12 => 204 each)
    kpis = [
        (
            "01",
            "CONTRIBUTIONS",
            f"{total_contribs:,}",
            "365D WINDOW",
            "#39d353",
            "M1 8h2.8l2-5 2.8 10 2.2-5H15",
        ),
        (
            "02",
            "CURRENT STREAK",
            f"{current_streak}d",
            "ACTIVE PULSE",
            "#4ade80",
            "M8 1.5c1 2.7 3.2 4.1 3.2 6.8a3.2 3.2 0 11-6.4 0c0-1.5.6-2.5 1.4-3.4.1 1 .7 1.6 1.3 1.6.7 0 1.1-.7.9-1.8-.2-1.1-.2-2.2-.4-3.2z",
        ),
        (
            "03",
            "LONGEST STREAK",
            f"{longest_streak}d",
            "PEAK OUTPUT",
            "#22c55e",
            "M4.5 2.5h7v2.8a3.5 3.5 0 01-7 0V2.5zm-2 .8h2v2.2A1.8 1.8 0 012.5 3.7v-.4zm11 0h-2v2.2a1.8 1.8 0 002-1.8v-.4zM8 9v2.8m-2.8 1.7h5.6",
        ),
        (
            "04",
            "PUBLIC REPOS",
            f"{public_repos}",
            f"{active_days} ACTIVE DAYS",
            "#86efac",
            "M2.2 3.2A1.4 1.4 0 013.6 1.8h3l1.2 1.4h4.6a1.4 1.4 0 011.4 1.4v6.8a1.4 1.4 0 01-1.4 1.4H3.6a1.4 1.4 0 01-1.4-1.4V3.2z",
        ),
    ]

    kpi_path = _chamfer_path(0, 0, 204, 72, c1=9, c2=9)
    kpi_inner_path = _chamfer_path(0.5, 0.5, 203, 71, c1=8.5, c2=8.5)
    kpi_svg = []
    for i, (code, label, value, sub, accent, icon_path) in enumerate(kpis):
        x = 24 + i * 216
        t_on = 0.05 + i * 0.055
        delay = f"{i * 0.55:.2f}s"
        offset_start = i * 135
        boot = _boot_anim_attrs(t_on, cycle_s=cycle_s, slide_y=7)
        kpi_svg.append(
            f'<g transform="translate({x} 54)">'
            f'<g opacity="0">{boot}'
            f'<path d="{kpi_path}" fill="#161b22" stroke="#30363d" stroke-width="1"/>'
            f'<path d="{kpi_inner_path}" fill="none" stroke="{accent}" stroke-width="1.2" stroke-dasharray="44 494" stroke-linecap="round" opacity="0.88">'
            f'<animate attributeName="stroke-dashoffset" from="{offset_start}" to="{offset_start - 538}" dur="4.2s" repeatCount="indefinite"/>'
            f'</path>'
            f'<path d="M1 12 V9 L9 1 H16" fill="none" stroke="{accent}" stroke-width="1.3" opacity="0.75"/>'
            f'<path d="M188 71 H195 L203 63 V56" fill="none" stroke="{accent}" stroke-width="1.3" opacity="0.75"/>'
            f'<circle cx="196" cy="8" r="1.4" fill="#30363d"/>'
            f'<circle cx="8" cy="64" r="1.4" fill="#30363d"/>'
            f'<circle cx="180" cy="23" r="11.5" fill="#0e4429" fill-opacity="0.45" stroke="{accent}" stroke-opacity="0.4" stroke-width="0.9"/>'
            f'<circle cx="180" cy="23" r="14" fill="none" stroke="{accent}" stroke-opacity="0.35" stroke-width="0.7" stroke-dasharray="4 4">'
            f'<animateTransform attributeName="transform" type="rotate" from="0 180 23" to="360 180 23" dur="8s" repeatCount="indefinite"/>'
            f'</circle>'
            f'<g transform="translate(172 15)"><path d="{icon_path}" fill="none" stroke="{accent}" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/></g>'
            f'<text x="16" y="21" class="mono" font-size="9.5" font-weight="700" fill="{accent}" letter-spacing="0.8">[{code}] <tspan fill="#8b949e">{html.escape(label)}</tspan></text>'
            f'<text x="16" y="45" font-size="21" font-weight="800" fill="#f0f6fc">{html.escape(value)}</text>'
            f'<text x="16" y="61" class="mono" font-size="9.5" fill="#7d8590" letter-spacing="0.6">{html.escape(sub)}</text>'
            f'<rect x="166" y="54" width="2.4" height="8" rx="1" fill="{accent}" opacity="0.75">'
            f'<animate attributeName="height" values="3;9;4;8;3" dur="1.6s" begin="{delay}" repeatCount="indefinite"/>'
            f'<animate attributeName="y" values="59;53;58;54;59" dur="1.6s" begin="{delay}" repeatCount="indefinite"/>'
            f'</rect>'
            f'<rect x="171" y="52" width="2.4" height="10" rx="1" fill="{accent}" opacity="0.9">'
            f'<animate attributeName="height" values="8;3;10;5;8" dur="1.3s" begin="{delay}" repeatCount="indefinite"/>'
            f'<animate attributeName="y" values="54;59;52;57;54" dur="1.3s" begin="{delay}" repeatCount="indefinite"/>'
            f'</rect>'
            f'<rect x="176" y="55" width="2.4" height="7" rx="1" fill="{accent}" opacity="0.75">'
            f'<animate attributeName="height" values="5;9;3;7;5" dur="1.9s" begin="{delay}" repeatCount="indefinite"/>'
            f'<animate attributeName="y" values="57;53;59;55;57" dur="1.9s" begin="{delay}" repeatCount="indefinite"/>'
            f'</rect>'
            f'</g></g>'
        )

    # Heatmap geometry inside card x=24..876, y=138..296
    grid_x = 76
    grid_y = 168
    cell = 11
    step = 14.5  # 53 * 14.5 = 768.5 -> ends at 844.5

    month_labels_svg = []
    last_month = None
    last_label_x = -100.0
    for w_idx, week in enumerate(weeks):
        if not week:
            continue
        first_day = dt.date.fromisoformat(week[0]["date"])
        if first_day.month != last_month:
            lx = grid_x + w_idx * step
            if lx - last_label_x >= 38 and lx <= 828:
                month_labels_svg.append(
                    f'<text x="{lx:.1f}" y="{grid_y - 9}" class="mono" font-size="10" fill="#7d8590">{first_day.strftime("%b")}</text>'
                )
                last_label_x = lx
            last_month = first_day.month

    weekday_labels = [(1, "Mon"), (3, "Wed"), (5, "Fri")]
    weekday_svg = [
        f'<text x="{grid_x - 10}" y="{grid_y + wd * step + 9:.1f}" text-anchor="end" class="mono" font-size="9.5" fill="#7d8590">{lbl}</text>'
        for wd, lbl in weekday_labels
    ]

    week_groups_svg = []
    n_weeks = max(1, len(weeks))
    for w_idx, week in enumerate(weeks):
        cx = grid_x + w_idx * step
        t_w_on = 0.34 + (w_idx / max(1, n_weeks - 1)) * 0.28
        t_w_full = min(0.86, t_w_on + 0.025)
        col_tiles = []
        for day in week:
            cy = grid_y + day["weekday"] * step
            lvl = day["level"] if day["level"] in HEATMAP_PALETTE else 0
            diag_dly = f"{((w_idx + day['weekday'] * 2) % 16) * 0.16:.2f}s"
            if lvl == 4:
                col_tiles.append(
                    f'<rect class="c4" x="{cx:.1f}" y="{cy:.1f}" width="{cell}" height="{cell}" rx="2" filter="url(#greenGlow)">'
                    f'<animate attributeName="opacity" values="0.65;1;0.65" dur="2.2s" begin="{diag_dly}" repeatCount="indefinite"/>'
                    f'</rect>'
                )
            elif lvl in (2, 3):
                col_tiles.append(
                    f'<rect class="c{lvl}" x="{cx:.1f}" y="{cy:.1f}" width="{cell}" height="{cell}" rx="2">'
                    f'<animate attributeName="opacity" values="0.75;1;0.75" dur="2.8s" begin="{diag_dly}" repeatCount="indefinite"/>'
                    f'</rect>'
                )
            else:
                col_tiles.append(
                    f'<rect class="c{lvl}" x="{cx:.1f}" y="{cy:.1f}" width="{cell}" height="{cell}" rx="2"/>'
                )
        week_groups_svg.append(
            f'<g opacity="0">'
            f'<animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;{t_w_on:.4f};{t_w_full:.4f};0.89;0.95;1" dur="{cycle_s:.1f}s" repeatCount="indefinite"/>'
            f'{"".join(col_tiles)}'
            f'</g>'
        )

    legend_x = 736
    legend_y = 277
    legend_svg = [f'<text x="{legend_x - 8}" y="{legend_y + 9}" text-anchor="end" class="mono" font-size="9.5" fill="#7d8590">LESS</text>']
    for lvl in range(5):
        lx = legend_x + lvl * 14
        stroke_attr = ' stroke="#30363d" stroke-width="0.6"' if lvl == 0 else ""
        legend_svg.append(
            f'<rect x="{lx}" y="{legend_y}" width="10" height="10" rx="2" fill="{HEATMAP_PALETTE[lvl]}"{stroke_attr}/>'
        )
    legend_svg.append(
        f'<text x="{legend_x + 5 * 14 + 4}" y="{legend_y + 9}" class="mono" font-size="9.5" fill="#7d8590">MORE</text>'
    )

    # Segmented flat language bar inside bottom card y=308..370
    bar_x = 40
    bar_y = 330
    bar_w = 820
    seg_gap = 2.0
    lang_segments_svg = []
    lang_legend_svg = []
    if languages:
        total_pct = sum(item["pct"] for item in languages)
        usable_w = bar_w - seg_gap * max(0, len(languages) - 1)
        cursor_x = float(bar_x)
        for idx, item in enumerate(languages):
            seg_w = (
                (bar_x + bar_w - cursor_x)
                if idx == len(languages) - 1
                else (item["pct"] / total_pct) * usable_w
            )
            seg_w = max(3.0, seg_w)
            t_seg = 0.66 + idx * 0.025
            t_seg_f = min(0.86, t_seg + 0.025)
            lang_segments_svg.append(
                f'<rect x="{cursor_x:.1f}" y="{bar_y}" width="{seg_w:.1f}" height="8" rx="1.5" fill="{item["color"]}" opacity="0">'
                f'<animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;{t_seg:.4f};{t_seg_f:.4f};0.89;0.95;1" dur="{cycle_s:.1f}s" repeatCount="indefinite"/>'
                f'</rect>'
            )
            cursor_x += seg_w + seg_gap

        legend_step = bar_w / len(languages)
        for idx, item in enumerate(languages):
            lx = bar_x + idx * legend_step
            name_esc = html.escape(item["name"])
            pct_esc = html.escape(f'{item["pct"]:.1f}%')
            t_leg = 0.68 + idx * 0.025
            leg_boot = _boot_anim_attrs(t_leg, cycle_s=cycle_s, slide_y=4)
            lang_legend_svg.append(
                f'<g transform="translate({lx:.1f} 356.5)">'
                f'<g opacity="0">{leg_boot}'
                f'<circle cx="4" cy="-3.5" r="4" fill="{item["color"]}"/>'
                f'<text x="13" y="0" font-size="11.5" font-weight="600" fill="#e6edf3">{name_esc} '
                f'<tspan class="mono" font-weight="400" font-size="10.5" fill="#7d8590">{pct_esc}</tspan></text>'
                f'</g></g>'
            )
    else:
        lang_legend_svg.append(
            f'<text x="{bar_x}" y="354" font-size="11.5" fill="#7d8590">No public repository language data available</text>'
        )

    outer_path = _chamfer_path(0.5, 0.5, 899, 383, c1=16, c2=16)
    hm_path = _chamfer_path(24, 138, 852, 158, c1=10, c2=10)
    hm_inner_path = _chamfer_path(24.5, 138.5, 851, 157, c1=9.5, c2=9.5)
    lang_path = _chamfer_path(24, 308, 852, 62, c1=10, c2=10)
    lang_inner_path = _chamfer_path(24.5, 308.5, 851, 61, c1=9.5, c2=9.5)
    hdr_boot = _boot_anim_attrs(0.0, cycle_s=cycle_s, slide_y=4)
    hm_boot = _boot_anim_attrs(0.28, cycle_s=cycle_s, slide_y=7)
    lang_boot = _boot_anim_attrs(0.62, cycle_s=cycle_s, slide_y=6)

    ruler_ticks = "".join(
        f'<line x1="{x}" y1="5" x2="{x}" y2="{"9" if x % 100 == 0 else "7"}" stroke="#26a641" stroke-width="0.8" opacity="0.45"/>'
        f'<line x1="{x}" y1="379" x2="{x}" y2="{"375" if x % 100 == 0 else "377"}" stroke="#26a641" stroke-width="0.8" opacity="0.45"/>'
        for x in range(50, 860, 25)
    )

    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="900" height="384" viewBox="0 0 900 384" role="img" aria-label="{username} GitHub Activity and Metrics">
  <title>{username} — Activity &amp; Engineering Metrics</title>
  <defs>
    <clipPath id="outerClip">
      <path d="{outer_path}"/>
    </clipPath>
    <clipPath id="langBarClip">
      <rect x="{bar_x}" y="{bar_y}" width="{bar_w}" height="8" rx="4"/>
    </clipPath>
    <clipPath id="heatmapClip">
      <path d="{hm_path}"/>
    </clipPath>
    <filter id="greenGlow" x="-60%" y="-60%" width="220%" height="220%">
      <feGaussianBlur stdDeviation="1.9" result="blur"/>
      <feMerge>
        <feMergeNode in="blur"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
    <path id="busTop" d="M 24 44 H 876"/>
    <path id="busMid" d="M 24 132 H 876"/>
    <path id="busBot" d="M 876 302 H 24"/>
  </defs>

  <style>
    text {{ font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif; }}
    .mono {{ font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }}
    .c0 {{ fill: #21262d; stroke: #30363d; stroke-opacity: 0.45; stroke-width: 0.6; }}
    .c1 {{ fill: {HEATMAP_PALETTE[1]}; }}
    .c2 {{ fill: {HEATMAP_PALETTE[2]}; }}
    .c3 {{ fill: {HEATMAP_PALETTE[3]}; }}
    .c4 {{ fill: {HEATMAP_PALETTE[4]}; stroke: #bbf7d0; stroke-width: 0.7; }}
  </style>

  <!-- Cyber-Chamfered Dark Chassis -->
  <path d="{outer_path}" fill="#0d1117" stroke="#30363d" stroke-width="1"/>

  <g clip-path="url(#outerClip)">
    {ruler_ticks}
  </g>

  <!-- Dual Orbiting Green Perimeter Tracers -->
  <path d="{outer_path}" fill="none" stroke="#39d353" stroke-width="1.6" stroke-dasharray="120 2416" stroke-linecap="round" filter="url(#greenGlow)">
    <animate attributeName="stroke-dashoffset" from="0" to="-2536" dur="7.0s" repeatCount="indefinite"/>
  </path>
  <path d="{outer_path}" fill="none" stroke="#86efac" stroke-width="1.2" stroke-dasharray="70 2466" stroke-linecap="round" opacity="0.85">
    <animate attributeName="stroke-dashoffset" from="-1268" to="-3804" dur="7.0s" repeatCount="indefinite"/>
  </path>

  <!-- Robotic Corner Reticles -->
  <path d="M8 28 V17 L17 8 H28" fill="none" stroke="#39d353" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M872 8 H883 L892 17 V28" fill="none" stroke="#39d353" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M8 356 V367 L17 376 H28" fill="none" stroke="#39d353" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M872 376 H883 L892 367 V356" fill="none" stroke="#39d353" stroke-width="1.6" stroke-linecap="round"/>

  <!-- Internal Circuit Bus Traces + Streaming Green Data Packets -->
  <use href="#busTop" fill="none" stroke="#1f2937" stroke-width="0.9"/>
  <use href="#busMid" fill="none" stroke="#1f2937" stroke-width="0.9"/>
  <use href="#busBot" fill="none" stroke="#1f2937" stroke-width="0.9"/>
  <circle r="2.2" fill="#86efac" filter="url(#greenGlow)">
    <animateMotion dur="3.4s" repeatCount="indefinite"><mpath href="#busTop"/></animateMotion>
  </circle>
  <circle r="2.2" fill="#4ade80" filter="url(#greenGlow)">
    <animateMotion dur="4.0s" repeatCount="indefinite"><mpath href="#busMid"/></animateMotion>
  </circle>
  <circle r="2.2" fill="#86efac" filter="url(#greenGlow)">
    <animateMotion dur="3.8s" repeatCount="indefinite"><mpath href="#busBot"/></animateMotion>
  </circle>

  <!-- Robotic Visor Header (Step 1) -->
  <g transform="translate(0 0)">
    <g opacity="0">{hdr_boot}
      <g transform="translate(34 27)">
        <polygon points="0,-8.5 7.5,-4.2 7.5,4.2 0,8.5 -7.5,4.2 -7.5,-4.2" fill="#0e4429" fill-opacity="0.55" stroke="#39d353" stroke-width="1.2"/>
        <circle cx="0" cy="0" r="2.8" fill="#86efac"/>
        <circle cx="0" cy="0" r="11.5" fill="none" stroke="#39d353" stroke-width="0.8" stroke-dasharray="4 4" opacity="0.7">
          <animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="10s" repeatCount="indefinite"/>
        </circle>
      </g>
      <rect x="52" y="17.5" width="72" height="19" rx="3" fill="#0e4429" fill-opacity="0.55" stroke="#26a641" stroke-width="0.9"/>
      <text x="88" y="30.5" text-anchor="middle" class="mono" font-size="9.5" font-weight="700" fill="#86efac" letter-spacing="0.8">SYS::01</text>
      <text x="134" y="31.5" font-size="13.5" font-weight="700" fill="#e6edf3" letter-spacing="0.4">ACTIVITY &amp; ENGINEERING TELEMETRY</text>

      <g transform="translate(414 21)">
        <rect x="0" y="6" width="2.2" height="5" rx="1" fill="#26a641"><animate attributeName="height" values="3;10;4;9;3" dur="1.2s" repeatCount="indefinite"/><animate attributeName="y" values="8;1;7;2;8" dur="1.2s" repeatCount="indefinite"/></rect>
        <rect x="4.5" y="2" width="2.2" height="9" rx="1" fill="#39d353"><animate attributeName="height" values="9;3;11;5;9" dur="1.0s" repeatCount="indefinite"/><animate attributeName="y" values="2;8;0;6;2" dur="1.0s" repeatCount="indefinite"/></rect>
        <rect x="9" y="4" width="2.2" height="7" rx="1" fill="#86efac"><animate attributeName="height" values="5;11;3;8;5" dur="1.4s" repeatCount="indefinite"/><animate attributeName="y" values="6;0;8;3;6" dur="1.4s" repeatCount="indefinite"/></rect>
        <rect x="13.5" y="1" width="2.2" height="10" rx="1" fill="#39d353"><animate attributeName="height" values="10;4;9;3;10" dur="1.1s" repeatCount="indefinite"/><animate attributeName="y" values="1;7;2;8;1" dur="1.1s" repeatCount="indefinite"/></rect>
        <rect x="18" y="5" width="2.2" height="6" rx="1" fill="#26a641"><animate attributeName="height" values="4;9;2;10;4" dur="1.3s" repeatCount="indefinite"/><animate attributeName="y" values="7;2;9;1;7" dur="1.3s" repeatCount="indefinite"/></rect>
      </g>

      <circle cx="652" cy="27" r="3.5" fill="none" stroke="#39d353" stroke-width="1.2">
        <animate attributeName="r" values="3.5;9.5;3.5" dur="2.2s" repeatCount="indefinite"/>
        <animate attributeName="opacity" values="0.85;0;0.85" dur="2.2s" repeatCount="indefinite"/>
      </circle>
      <circle cx="652" cy="27" r="3.5" fill="#39d353"/>
      <text x="876" y="31" text-anchor="end" class="mono" font-size="11" fill="#7d8590">@{username} · Updated {updated_str} UTC</text>
    </g>
  </g>

  <!-- KPI Row (Steps 2..5) -->
  {''.join(kpi_svg)}

  <!-- Heatmap Module (Step 6 chassis + Step 7 progressive week reveal) -->
  <g transform="translate(0 0)">
    <g opacity="0">{hm_boot}
      <path d="{hm_path}" fill="#161b22" stroke="#30363d" stroke-width="1"/>
      <g clip-path="url(#heatmapClip)">
        <rect x="74" y="160" width="2" height="106" fill="#39d353" opacity="0.55" filter="url(#greenGlow)">
          <animate attributeName="x" values="74;846;74" dur="6.4s" repeatCount="indefinite"/>
        </rect>
        <rect x="64" y="160" width="12" height="106" fill="#39d353" opacity="0.09">
          <animate attributeName="x" values="64;836;64" dur="6.4s" repeatCount="indefinite"/>
        </rect>
      </g>
      <path d="{hm_inner_path}" fill="none" stroke="#39d353" stroke-width="1.2" stroke-dasharray="85 1925" stroke-linecap="round" opacity="0.75">
        <animate attributeName="stroke-dashoffset" from="0" to="-2010" dur="6.0s" repeatCount="indefinite"/>
      </path>
      {''.join(month_labels_svg)}
      {''.join(weekday_svg)}
      <text x="40" y="286" class="mono" font-size="10" fill="#7d8590">[MATRIX::53W] PUBLIC CONTRIBUTION LOG</text>
      {''.join(legend_svg)}
    </g>
  </g>
  {''.join(week_groups_svg)}

  <!-- Top Languages Module (Step 8 chassis + Step 9 sequential bars & legend) -->
  <g transform="translate(0 0)">
    <g opacity="0">{lang_boot}
      <path d="{lang_path}" fill="#161b22" stroke="#30363d" stroke-width="1"/>
      <path d="{lang_inner_path}" fill="none" stroke="#4ade80" stroke-width="1.2" stroke-dasharray="70 1748" stroke-linecap="round" opacity="0.75">
        <animate attributeName="stroke-dashoffset" from="-909" to="-2727" dur="5.4s" repeatCount="indefinite"/>
      </path>
      <text x="40" y="323" class="mono" font-size="10" font-weight="700" fill="#8b949e">[LANG::DIST] TOP REPOSITORY LANGUAGES</text>
      <g clip-path="url(#langBarClip)">
        <rect x="{bar_x}" y="{bar_y}" width="{bar_w}" height="8" fill="#21262d"/>
      </g>
    </g>
  </g>
  <g clip-path="url(#langBarClip)">
    {''.join(lang_segments_svg)}
  </g>
  {''.join(lang_legend_svg)}
</svg>
"""
    return svg


def _lerp_rgb(c1: tuple[int, int, int], c2: tuple[int, int, int], t: float) -> tuple[int, int, int]:
    t = max(0.0, min(1.0, t))
    return (
        int(c1[0] + (c2[0] - c1[0]) * t),
        int(c1[1] + (c2[1] - c1[1]) * t),
        int(c1[2] + (c2[2] - c1[2]) * t),
    )


def render_snake_gif(weeks: list[list[dict]], out_path: Path) -> bool:
    """Render an animated classic Snake-game snake eating active contribution tiles."""
    try:
        import math
        from PIL import Image, ImageDraw
    except ImportError:
        return False

    grid: list[list[int]] = []
    for week in weeks[-53:]:
        col = [0] * 7
        for day in week:
            wd = int(day["weekday"])
            if 0 <= wd < 7:
                col[wd] = max(0, min(4, int(day["level"])))
        grid.append(col)

    if not grid:
        return False

    cols = len(grid)
    rows = 7
    active = {(c, r) for c in range(cols) for r in range(rows) if grid[c][r] > 0}
    raw_path: list[tuple[int, int]] = [(0, 0)]
    cur_c, cur_r = 0, 0

    for c in range(cols):
        col_targets = [r for r in range(rows) if (c, r) in active]
        if not col_targets:
            target_r = int(round(3 + 2.2 * math.sin(c * 0.28)))
            while cur_c < c:
                cur_c += 1
                raw_path.append((cur_c, cur_r))
            while cur_r != target_r:
                cur_r += 1 if target_r > cur_r else -1
                raw_path.append((cur_c, cur_r))
            continue

        if abs(col_targets[0] - cur_r) > abs(col_targets[-1] - cur_r):
            col_targets.reverse()
        while cur_c < c:
            cur_c += 1
            raw_path.append((cur_c, cur_r))
        for tr in col_targets:
            while cur_r != tr:
                cur_r += 1 if tr > cur_r else -1
                raw_path.append((cur_c, cur_r))

    level_rgb = {
        0: (21, 30, 46),
        1: (14, 68, 41),
        2: (0, 109, 50),
        3: (38, 166, 65),
        4: (57, 211, 83),
    }

    # 2x supersampled canvas for crisp smooth snake & eyes
    w, h = 820, 146
    sw, sh = w * 2, h * 2
    ox, oy = 39 * 2, 24 * 2
    cell, step = 11 * 2, 14 * 2
    total_steps = len(raw_path)
    num_frames = 82

    eaten_at: dict[tuple[int, int], int] = {}
    for step_idx, pos in enumerate(raw_path):
        if grid[pos[0]][pos[1]] > 0 and pos not in eaten_at:
            eaten_at[pos] = step_idx

    def sample_pos(step_f: float) -> tuple[float, float]:
        s = max(0.0, min(float(total_steps - 1), step_f))
        i0 = int(s)
        i1 = min(total_steps - 1, i0 + 1)
        frac = s - i0
        c = raw_path[i0][0] + (raw_path[i1][0] - raw_path[i0][0]) * frac
        r = raw_path[i0][1] + (raw_path[i1][1] - raw_path[i0][1]) * frac
        return (ox + c * step + cell / 2.0, oy + r * step + cell / 2.0)

    frames = []
    bg_col = (7, 11, 20)
    border_col = (30, 41, 59)

    for f_idx in range(num_frames):
        img = Image.new("RGB", (sw, sh), bg_col)
        draw = ImageDraw.Draw(img)
        draw.rounded_rectangle([0, 0, sw - 1, sh - 1], radius=28, outline=border_col, width=2)

        progress = f_idx / max(1, num_frames - 9)
        cur_step_f = min(float(total_steps - 1), progress * (total_steps - 1))
        cur_step_i = int(cur_step_f)

        # Draw contribution grid cells
        for c in range(cols):
            for r in range(rows):
                x0 = ox + c * step
                y0 = oy + r * step
                lvl = grid[c][r]
                base = level_rgb[lvl]
                if lvl > 0 and (c, r) in eaten_at and cur_step_i >= eaten_at[(c, r)]:
                    dt_eat = cur_step_i - eaten_at[(c, r)]
                    col = _lerp_rgb((254, 240, 138), level_rgb[0], dt_eat / 3.0) if dt_eat < 3 else level_rgb[0]
                    if f_idx >= num_frames - 6:
                        fade = (f_idx - (num_frames - 6)) / 5.0
                        col = _lerp_rgb(level_rgb[0], base, fade)
                else:
                    col = base
                draw.rounded_rectangle([x0, y0, x0 + cell, y0 + cell], radius=5, fill=col)

        # Golden-lime burst rings when eating tiles
        for pos, eat_step in eaten_at.items():
            delta = cur_step_f - eat_step
            if 0.0 <= delta <= 4.5:
                cx = ox + pos[0] * step + cell / 2.0
                cy = oy + pos[1] * step + cell / 2.0
                rad = 8.0 + delta * 7.0
                fade = 1.0 - (delta / 4.5)
                ring_col = _lerp_rgb(bg_col, (253, 224, 71), fade * 0.9)
                spark_col = _lerp_rgb(bg_col, (163, 230, 53), fade)
                draw.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], outline=ring_col, width=2)
                for a_idx in range(6):
                    ang = a_idx * (math.pi / 3.0) + delta * 0.28
                    sx = cx + math.cos(ang) * (rad + 4)
                    sy = cy + math.sin(ang) * (rad + 4)
                    draw.ellipse([sx - 2, sy - 2, sx + 2, sy + 2], fill=spark_col)

        # Classic Snake-game connected body + directional head + eyes + forked tongue
        if f_idx < num_frames - 4:
            eaten_count = sum(1 for st in eaten_at.values() if st <= cur_step_i)
            snake_len = min(18.0, 4.5 + eaten_count * 0.35)

            # Sample continuous spine points from tail -> head
            num_samples = max(12, int(snake_len * 3))
            spine: list[tuple[float, float, float]] = []
            for k in range(num_samples + 1):
                frac_body = k / num_samples  # 0.0 = tail, 1.0 = head
                sf = cur_step_f - (1.0 - frac_body) * snake_len
                px, py = sample_pos(sf)
                spine.append((px, py, frac_body))

            # 1) Dark outline pass along continuous body
            for k in range(len(spine)):
                px, py, fb = spine[k]
                r = 4.5 + 9.5 * (fb ** 0.55)
                draw.ellipse([px - r - 2.5, py - r - 2.5, px + r + 2.5, py + r + 2.5], fill=(5, 46, 22))

            # 2) Vibrant Snake-game green-lime body with subtle stripe highlights
            for k in range(len(spine)):
                px, py, fb = spine[k]
                r = 4.5 + 9.5 * (fb ** 0.55)
                if k % 4 == 0:
                    bcol = _lerp_rgb((21, 128, 61), (132, 204, 22), fb)
                else:
                    bcol = _lerp_rgb((34, 197, 94), (190, 242, 100), fb)
                draw.ellipse([px - r, py - r, px + r, py + r], fill=bcol)

            # 3) Head direction vector
            hx, hy, _ = spine[-1]
            bx, by, _ = spine[-2]
            vx, vy = hx - bx, hy - by
            vlen = math.hypot(vx, vy)
            if vlen < 1e-4:
                dx, dy = 1.0, 0.0
            else:
                dx, dy = vx / vlen, vy / vlen
            nx, ny = -dy, dx  # Perpendicular left/right

            # Forked red snake tongue flicking periodically
            if (f_idx % 12) < 6:
                ext = 15.0 + 4.0 * math.sin((f_idx % 6) * 0.5)
                tx_base = hx + dx * 12.0
                ty_base = hy + dy * 12.0
                tx_mid = hx + dx * ext
                ty_mid = hy + dy * ext
                fork_l = (tx_mid + dx * 6.0 + nx * 5.0, ty_mid + dy * 6.0 + ny * 5.0)
                fork_r = (tx_mid + dx * 6.0 - nx * 5.0, ty_mid + dy * 6.0 - ny * 5.0)
                draw.line([(tx_base, ty_base), (tx_mid, ty_mid)], fill=(239, 68, 68), width=4)
                draw.line([(tx_mid, ty_mid), fork_l], fill=(248, 113, 113), width=3)
                draw.line([(tx_mid, ty_mid), fork_r], fill=(248, 113, 113), width=3)

            # Distinct rounded Snake Head
            hr = 15.5
            draw.ellipse([hx - hr - 2.5, hy - hr - 2.5, hx + hr + 2.5, hy + hr + 2.5], fill=(5, 46, 22))
            draw.ellipse([hx - hr, hy - hr, hx + hr, hy + hr], fill=(132, 204, 22))
            # Subtle lighter snout highlight
            draw.ellipse([hx + dx * 3 - 9, hy + dy * 3 - 9, hx + dx * 3 + 9, hy + dy * 3 + 9], fill=(163, 230, 53))

            # Expressive Snake Eyes looking forward
            for side in (1.0, -1.0):
                ex = hx + dx * 5.0 + nx * (7.2 * side)
                ey = hy + dy * 5.0 + ny * (7.2 * side)
                draw.ellipse([ex - 5.2, ey - 5.2, ex + 5.2, ey + 5.2], fill=(255, 255, 255), outline=(5, 46, 22), width=1)
                px_eye = ex + dx * 2.0
                py_eye = ey + dy * 2.0
                draw.ellipse([px_eye - 2.6, py_eye - 2.6, px_eye + 2.6, py_eye + 2.6], fill=(15, 23, 42))

        down = img.resize((w, h), Image.Resampling.LANCZOS)
        frames.append(down.quantize(colors=128, method=Image.Quantize.FASTOCTREE))

    out_path.parent.mkdir(parents=True, exist_ok=True)
    frames[0].save(out_path, save_all=True, append_images=frames[1:], duration=55, loop=0, optimize=True)
    return True


EXCLUDED_PINNED_REPOS = {"Git-Github"}

PIN_THEMES = [
    {  # Cyber Magenta / Cyan (Gather-Space)
        "name": "cyber",
        "bg1": "#0f1021",
        "bg2": "#1c1538",
        "glow": "#fe428e",
        "accent1": "#fe428e",
        "accent2": "#38bdf8",
        "border": "#fe428e",
        "title": "#ff5c9e",
        "icon": "#facc15",
        "icon_bg": "#fe428e",
        "text": "#bae6fd",
        "meta": "#e2e8f0",
        "pill_bg": "#1e1b3a",
        "badge_text": "#a5f3fc",
    },
    {  # Emerald / Neon Lime (Vending-Machine-Prototype)
        "name": "emerald",
        "bg1": "#08120d",
        "bg2": "#0e2318",
        "glow": "#22c55e",
        "accent1": "#a3e635",
        "accent2": "#10b981",
        "border": "#34d399",
        "title": "#bef264",
        "icon": "#4ade80",
        "icon_bg": "#22c55e",
        "text": "#a7f3d0",
        "meta": "#e2e8f0",
        "pill_bg": "#10281c",
        "badge_text": "#bbf7d0",
    },
    {  # Warm Amber / Gold
        "name": "amber",
        "bg1": "#171411",
        "bg2": "#281e14",
        "glow": "#f59e0b",
        "accent1": "#fbbf24",
        "accent2": "#fb7185",
        "border": "#f59e0b",
        "title": "#fcd34d",
        "icon": "#fb923c",
        "icon_bg": "#f59e0b",
        "text": "#fde68a",
        "meta": "#f3f4f6",
        "pill_bg": "#2a2117",
        "badge_text": "#fed7aa",
    },
    {  # Cobalt / Ocean Cyan
        "name": "cobalt",
        "bg1": "#0c1b2e",
        "bg2": "#132d4a",
        "glow": "#38bdf8",
        "accent1": "#38bdf8",
        "accent2": "#818cf8",
        "border": "#38bdf8",
        "title": "#7dd3fc",
        "icon": "#38bdf8",
        "icon_bg": "#0ea5e9",
        "text": "#a7f3d0",
        "meta": "#e2e8f0",
        "pill_bg": "#152c46",
        "badge_text": "#bae6fd",
    },
    {  # Aura / Violet Coral
        "name": "aura",
        "bg1": "#13111c",
        "bg2": "#211936",
        "glow": "#a855f7",
        "accent1": "#c084fc",
        "accent2": "#fb7185",
        "border": "#a855f7",
        "title": "#ffd18c",
        "icon": "#f472b6",
        "icon_bg": "#a855f7",
        "text": "#ddd6fe",
        "meta": "#f1f5f9",
        "pill_bg": "#231c38",
        "badge_text": "#e9d5ff",
    },
    {  # TokyoNight / Electric Blue
        "name": "tokyo",
        "bg1": "#131624",
        "bg2": "#1b2238",
        "glow": "#60a5fa",
        "accent1": "#60a5fa",
        "accent2": "#2dd4bf",
        "border": "#60a5fa",
        "title": "#ff6b8b",
        "icon": "#60a5fa",
        "icon_bg": "#3b82f6",
        "text": "#cbd5e1",
        "meta": "#99f6e4",
        "pill_bg": "#1c243b",
        "badge_text": "#bfdbfe",
    },
]


def _wrap_pin_description(text: str, max_chars: int = 50, max_lines: int = 2) -> list[str]:
    clean = " ".join((text or "").split())
    if not clean:
        return ["No description provided."]
    words = clean.split(" ")
    lines: list[str] = []
    cur = ""
    for w in words:
        cand = f"{cur} {w}".strip() if cur else w
        if len(cand) <= max_chars:
            cur = cand
        else:
            if cur:
                lines.append(cur)
                if len(lines) == max_lines:
                    lines[-1] = lines[-1][: max_chars - 3].rstrip() + "..."
                    return lines
                cur = w
            else:
                lines.append(w[: max_chars - 3] + "...")
                return lines
    if cur:
        lines.append(cur)
    return lines[:max_lines]


def _format_pin_count(n: int) -> str:
    if n >= 1000:
        return f"{n / 1000:.1f}k"
    return str(n)


def render_pin_svg(repo: dict, theme: dict, idx: int = 0) -> str:
    name = repo["name"]
    display_name = name if len(name) <= 26 else name[:23] + "..."
    title_size = 18 if len(display_name) <= 20 else 15.5
    desc_lines = _wrap_pin_description(repo.get("description", ""), max_chars=46, max_lines=2)
    lang = repo.get("language") or ""
    lang_color = repo.get("language_color") or DEFAULT_LANG_COLORS.get(lang, "#64748b")
    stars_str = _format_pin_count(int(repo.get("stars", 0)))
    forks_str = _format_pin_count(int(repo.get("forks", 0)))
    uid = f"pin{idx}"

    desc_svg = "\n".join(
        f'  <text x="24" y="{70 + i * 19}" font-family="\'Segoe UI\', Ubuntu, Sans-Serif" font-size="13" font-weight="400" fill="{theme["text"]}" opacity="0.92">{html.escape(line)}</text>'
        for i, line in enumerate(desc_lines)
    )

    footer_parts: list[str] = []
    cur_x = 24
    if lang:
        pill_w = max(62, len(lang) * 7.2 + 28)
        footer_parts.append(
            f'  <rect x="{cur_x}" y="108" width="{pill_w:.0f}" height="24" rx="12" fill="{theme["pill_bg"]}" stroke="{theme["border"]}" stroke-opacity="0.28" />'
        )
        footer_parts.append(
            f'  <circle cx="{cur_x + 13}" cy="120" r="4.8" fill="{html.escape(lang_color)}" />'
        )
        footer_parts.append(
            f'  <text x="{cur_x + 23}" y="124" font-family="\'Segoe UI\', Ubuntu, Sans-Serif" font-size="11.5" font-weight="600" fill="{theme["meta"]}">{html.escape(lang)}</text>'
        )
        cur_x += int(pill_w) + 12

    # Star chip
    star_w = max(46, len(stars_str) * 7 + 34)
    footer_parts.append(
        f'  <rect x="{cur_x}" y="108" width="{star_w}" height="24" rx="12" fill="{theme["pill_bg"]}" stroke="{theme["border"]}" stroke-opacity="0.22" />'
    )
    footer_parts.append(
        f'  <g transform="translate({cur_x + 10}, 113) scale(0.88)">'
        f'<path fill="{theme["icon"]}" fill-rule="evenodd" d="M8 .25a.75.75 0 01.673.418l1.882 3.815 4.21.612a.75.75 0 01.416 1.279l-3.046 2.97.719 4.192a.75.75 0 01-1.088.791L8 12.347l-3.766 1.98a.75.75 0 01-1.088-.79l.72-4.194L.818 6.374a.75.75 0 01.416-1.28l4.21-.611L7.327.668A.75.75 0 018 .25z"/>'
        f'</g>'
    )
    footer_parts.append(
        f'  <text x="{cur_x + 27}" y="124" font-family="\'Segoe UI\', Ubuntu, Sans-Serif" font-size="11.5" font-weight="600" fill="{theme["meta"]}">{html.escape(stars_str)}</text>'
    )
    cur_x += star_w + 10

    # Fork chip
    fork_w = max(46, len(forks_str) * 7 + 34)
    footer_parts.append(
        f'  <rect x="{cur_x}" y="108" width="{fork_w}" height="24" rx="12" fill="{theme["pill_bg"]}" stroke="{theme["border"]}" stroke-opacity="0.22" />'
    )
    footer_parts.append(
        f'  <g transform="translate({cur_x + 10}, 113) scale(0.88)">'
        f'<path fill="{theme["icon"]}" fill-rule="evenodd" d="M5 3.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm0 2.122a2.25 2.25 0 10-1.5 0v.878A2.25 2.25 0 005.75 8.5h1.5v2.128a2.251 2.251 0 101.5 0V8.5h1.5a2.25 2.25 0 002.25-2.25v-.878a2.25 2.25 0 10-1.5 0v.878a.75.75 0 01-.75.75h-4.5A.75.75 0 015 6.25v-.878zm3.75 7.378a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm3-8.75a.75.75 0 100-1.5.75.75 0 000 1.5z"/>'
        f'</g>'
    )
    footer_parts.append(
        f'  <text x="{cur_x + 26}" y="124" font-family="\'Segoe UI\', Ubuntu, Sans-Serif" font-size="11.5" font-weight="600" fill="{theme["meta"]}">{html.escape(forks_str)}</text>'
    )
    footer_svg = "\n".join(footer_parts)

    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="440" height="150" viewBox="0 0 440 150" role="img" aria-label="{html.escape(name)}">\n'
        f'  <title>{html.escape(name)}</title>\n'
        f'  <defs>\n'
        f'    <linearGradient id="{uid}-bg" x1="0%" y1="0%" x2="100%" y2="100%">\n'
        f'      <stop offset="0%" stop-color="{theme["bg1"]}" />\n'
        f'      <stop offset="100%" stop-color="{theme["bg2"]}" />\n'
        f'    </linearGradient>\n'
        f'    <linearGradient id="{uid}-accent" x1="0%" y1="0%" x2="100%" y2="0%">\n'
        f'      <stop offset="0%" stop-color="{theme["accent1"]}" />\n'
        f'      <stop offset="100%" stop-color="{theme["accent2"]}" />\n'
        f'    </linearGradient>\n'
        f'    <radialGradient id="{uid}-orb" cx="88%" cy="15%" r="48%">\n'
        f'      <stop offset="0%" stop-color="{theme["glow"]}" stop-opacity="0.18" />\n'
        f'      <stop offset="100%" stop-color="{theme["glow"]}" stop-opacity="0" />\n'
        f'    </radialGradient>\n'
        f'    <clipPath id="{uid}-clip">\n'
        f'      <rect x="0.5" y="0.5" width="439" height="149" rx="12" />\n'
        f'    </clipPath>\n'
        f'  </defs>\n'
        f'  <g clip-path="url(#{uid}-clip)">\n'
        f'    <rect x="0" y="0" width="440" height="150" fill="url(#{uid}-bg)" />\n'
        f'    <rect x="0" y="0" width="440" height="150" fill="url(#{uid}-orb)" />\n'
        f'    <rect x="0" y="0" width="440" height="3.5" fill="url(#{uid}-accent)" />\n'
        f'  </g>\n'
        f'  <rect x="0.5" y="0.5" width="439" height="149" rx="12" fill="none" stroke="{theme["border"]}" stroke-opacity="0.48" />\n'
        f'  <rect x="24" y="20" width="28" height="28" rx="8" fill="{theme["icon_bg"]}" fill-opacity="0.16" stroke="{theme["border"]}" stroke-opacity="0.35" />\n'
        f'  <g transform="translate(30, 26)">\n'
        f'    <path fill="{theme["icon"]}" fill-rule="evenodd" d="M2 2.5A2.5 2.5 0 014.5 0h8.75a.75.75 0 01.75.75v12.5a.75.75 0 01-.75.75h-2.5a.75.75 0 110-1.5h1.75v-2h-8a1 1 0 00-.714 1.7.75.75 0 01-1.072 1.05A2.495 2.495 0 012 11.5v-9zm10.5-1V9h-8c-.356 0-.694.074-1 .208V2.5a1 1 0 011-1h8zM5 12.25v3.25a.25.25 0 00.4.2l1.45-1.087a.25.25 0 01.3 0L8.6 15.7a.25.25 0 00.4-.2v-3.25a.25.25 0 00-.25-.25h-3.5a.25.25 0 00-.25.25z"/>\n'
        f'  </g>\n'
        f'  <text x="62" y="40" font-family="\'Segoe UI\', Ubuntu, Sans-Serif" font-size="{title_size}" font-weight="700" fill="{theme["title"]}">{html.escape(display_name)}</text>\n'
        f'  <rect x="358" y="23" width="58" height="20" rx="10" fill="{theme["pill_bg"]}" stroke="{theme["border"]}" stroke-opacity="0.32" />\n'
        f'  <text x="387" y="36.5" text-anchor="middle" font-family="\'Segoe UI\', Ubuntu, Sans-Serif" font-size="9.5" font-weight="700" letter-spacing="0.8" fill="{theme["badge_text"]}">PUBLIC</text>\n'
        f'{desc_svg}\n'
        f'  <line x1="24" y1="98" x2="416" y2="98" stroke="{theme["border"]}" stroke-opacity="0.16" />\n'
        f'{footer_svg}\n'
        f'  <text x="416" y="124" text-anchor="end" font-family="\'Segoe UI\', Ubuntu, Sans-Serif" font-size="11.5" font-weight="600" fill="{theme["title"]}" opacity="0.9">Open &#8594;</text>\n'
        f'</svg>\n'
    )


def render_pins_readme_block(pinned_repos: list[dict], pins_rel_dir: str = "./assets/pins") -> str:
    if not pinned_repos:
        return ""
    rows: list[str] = []
    for i in range(0, len(pinned_repos), 2):
        pair = pinned_repos[i : i + 2]
        if len(pair) == 2:
            cells = "\n".join(
                f'    <td width="50%" align="center">\n'
                f'      <a href="{html.escape(r["url"])}">\n'
                f'        <img src="{pins_rel_dir}/{html.escape(r["name"])}.svg" alt="{html.escape(r["name"])}" width="100%" />\n'
                f'      </a>\n'
                f'    </td>'
                for r in pair
            )
            rows.append(f"  <tr>\n{cells}\n  </tr>")
        else:
            r = pair[0]
            rows.append(
                f'  <tr>\n'
                f'    <td colspan="2" align="center">\n'
                f'      <a href="{html.escape(r["url"])}">\n'
                f'        <img src="{pins_rel_dir}/{html.escape(r["name"])}.svg" alt="{html.escape(r["name"])}" width="49%" />\n'
                f'      </a>\n'
                f'    </td>\n'
                f'  </tr>'
            )
    table = "<table>\n" + "\n".join(rows) + "\n</table>"
    return f"<!-- PINNED_REPOS:START -->\n{table}\n<!-- PINNED_REPOS:END -->"


def update_readme_pins(readme_path: Path, pinned_repos: list[dict], pins_rel_dir: str = "./assets/pins") -> bool:
    if not readme_path.exists() or not pinned_repos:
        return False
    content = readme_path.read_text(encoding="utf-8")
    block = render_pins_readme_block(pinned_repos, pins_rel_dir=pins_rel_dir)
    pattern = re.compile(r"<!-- PINNED_REPOS:START -->.*?<!-- PINNED_REPOS:END -->", re.DOTALL)
    if not pattern.search(content):
        return False
    updated = pattern.sub(lambda _: block, content)
    if updated == content:
        return False
    readme_path.write_text(updated, encoding="utf-8")
    return True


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
    parser.add_argument(
        "--snake-output",
        default=os.environ.get("SNAKE_OUTPUT_PATH", "assets/contrib-snake.gif"),
        help="Output animated snake GIF file path",
    )
    parser.add_argument(
        "--pins-dir",
        default=os.environ.get("PINS_DIR", "assets/pins"),
        help="Output directory for pinned repository SVG cards",
    )
    parser.add_argument(
        "--readme",
        default=os.environ.get("README_PATH", "README.md"),
        help="README.md path for updating pinned repository grid",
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

    snake_path = Path(args.snake_output)
    if render_snake_gif(data["weeks"], snake_path):
        print(f"Generated {snake_path} ({snake_path.stat().st_size} bytes)")

    pinned_repos = [
        r for r in (data.get("pinned_repos") or [])
        if r.get("name") not in EXCLUDED_PINNED_REPOS
    ]
    if pinned_repos:
        pins_dir = Path(args.pins_dir)
        pins_dir.mkdir(parents=True, exist_ok=True)
        expected = set()
        for idx, repo in enumerate(pinned_repos):
            theme = PIN_THEMES[idx % len(PIN_THEMES)]
            card_svg = render_pin_svg(repo, theme, idx=idx)
            card_path = pins_dir / f"{repo['name']}.svg"
            card_path.write_text(card_svg, encoding="utf-8")
            expected.add(card_path.name)
        for stale in pins_dir.glob("*.svg"):
            if stale.name not in expected:
                stale.unlink()
        update_readme_pins(Path(args.readme), pinned_repos)
        print(f"Generated {len(pinned_repos)} pinned repo cards in {pins_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
