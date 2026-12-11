"""Watch public Greenhouse, Ashby, and Workday job boards with non-overlapping 24h / 7d windows."""

from datetime import datetime, timedelta, timezone
import json
import os
import re
import urllib.request

GREENHOUSE_BOARDS = [
    ("SpaceX", "spacex"),
    ("Rocket Lab", "rocketlab"),
    ("Relativity Space", "relativity"),
    ("Captura", "captura"),
    ("Vast", "vast"),
    ("Anduril Industries", "andurilindustries"),
]

ASHBY_BOARDS = [
    ("Machina Labs", "machina-labs"),
    ("Twelve", "twelve"),
    ("Brimstone", "brimstone"),
    ("Form Energy", "formenergy"),
]

WORKDAY_BOARDS = [
    (
        "Northrop Grumman",
        "https://ngc.wd1.myworkdayjobs.com/wday/cxs/ngc/Northrop_Grumman_External_Site/jobs",
        "https://ngc.wd1.myworkdayjobs.com/en-US/Northrop_Grumman_External_Site",
    ),
]

MANUAL_PORTALS = [
    ("Tower Semiconductor (Newport Beach)", "https://towersemi.com/careers/"),
    ("FemtoMetrix (Irvine - Optical Metrology)", "https://femtometrix.com/careers/"),
    ("Skyworks Solutions (Irvine)", "https://www.skyworksinc.com/Careers"),
    ("HRL Laboratories (Malibu / Camarillo)", "https://www.hrl.com/careers"),
    ("NASA JPL (Pasadena)", "https://www.jpl.jobs/"),
    ("Applied Medical (Rancho Santa Margarita)", "https://www.appliedmedical.com/Careers"),
    ("PBF Energy (Torrance Refinery)", "https://www.pbfenergy.com/careers/"),
    ("Marathon Petroleum (Carson Refinery)", "https://jobs.marathonpetroleum.com/"),
    ("R.C. Costello & Associates (Redondo Beach)", "https://www.rccostello.com/"),
    ("InnoSense LLC (Torrance)", "https://www.innosensellc.com/careers"),
    ("Exponent (Irvine / LA)", "https://www.exponent.com/careers"),
    ("APEC (OC / LA - High-Purity Water/Process)", "https://www.apecinc.net/"),
]

LOCATION_TERMS = (
    "hawthorne", "long beach", "pasadena", "torrance", "el segundo",
    "los angeles", "cerritos", "irvine", "manhattan beach", "redondo",
    "newport", "seal beach", "malibu", "culver", "costa mesa",
    "chatsworth", "azusa", "remote", "berkeley", "oakland",
)

ROLE_PATTERN = re.compile(
    r"\b(materials?|coatings?|chemical|chemist|cleanroom|semiconductor|wafer|"
    r"cryo\w*|process|fabrication|etch\w*|deposition|metrology|robotics|"
    r"quality|qc|lab|laboratory|nanotech\w*|r&d|metallurg\w*|electrochem\w*|"
    r"test engineer\w*|test technician\w*|surface|additive|microelectronics|refin\w*)\b",
    re.IGNORECASE,
)

EXCLUDE_PATTERN = re.compile(r"\b(counsel|litigation|attorney|legal|recruiter)\b", re.IGNORECASE)


def fetch_json(url: str, data: bytes | None = None, headers: dict | None = None) -> dict:
    req_headers = {"User-Agent": "personal-hub-job-watcher/1.0"}
    if headers:
        req_headers.update(headers)
    req = urllib.request.Request(url, data=data, headers=req_headers, method="POST" if data else "GET")
    with urllib.request.urlopen(req, timeout=15) as resp:
        return json.loads(resp.read().decode("utf-8"))


def parse_iso(timestamp_str: str) -> datetime | None:
    if not timestamp_str:
        return None
    try:
        dt = datetime.fromisoformat(timestamp_str.replace("Z", "+00:00"))
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    except ValueError:
        return None


def bucket_for_date(dt: datetime | None, now: datetime, include_week: bool) -> str | None:
    if not dt:
        return None
    if dt >= now - timedelta(hours=25):
        return "24h"
    if include_week and dt >= now - timedelta(days=7):
        return "7d"
    return None


def bucket_for_workday(posted_on: str, include_week: bool) -> str | None:
    text = (posted_on or "").lower()
    if "today" in text or "yesterday" in text:
        return "24h"
    if include_week:
        match = re.search(r"(\d+)\s+days?\s+ago", text)
        if match and 2 <= int(match.group(1)) <= 7:
            return "7d"
    return None


def matches_filters(title: str, location: str) -> bool:
    loc_lower = (location or "").lower()
    loc_ok = any(term in loc_lower for term in LOCATION_TERMS)
    role_ok = bool(ROLE_PATTERN.search(title or "")) and not bool(EXCLUDE_PATTERN.search(title or ""))
    return loc_ok and role_ok


def check_greenhouse(now: datetime, include_week: bool) -> list[dict]:
    found = []
    for company, slug in GREENHOUSE_BOARDS:
        url = f"https://boards-api.greenhouse.io/v1/boards/{slug}/jobs"
        try:
            data = fetch_json(url)
        except Exception as exc:
            print(f"Warning: failed to fetch {company} ({slug}): {exc}")
            continue

        for job in data.get("jobs", []):
            title = job.get("title", "Untitled")
            location = (job.get("location") or {}).get("name", "Not listed")
            bucket = bucket_for_date(parse_iso(job.get("updated_at", "")), now, include_week)
            if bucket and matches_filters(title, location):
                found.append({
                    "company": company,
                    "title": title,
                    "location": location,
                    "url": job.get("absolute_url", ""),
                    "bucket": bucket,
                })
    return found


def check_ashby(now: datetime, include_week: bool) -> list[dict]:
    found = []
    for company, slug in ASHBY_BOARDS:
        url = f"https://api.ashbyhq.com/posting-api/job-board/{slug}"
        try:
            data = fetch_json(url)
        except Exception as exc:
            print(f"Warning: failed to fetch {company} ({slug}): {exc}")
            continue

        for job in data.get("jobs", []):
            title = job.get("title", "Untitled")
            location = job.get("location") or "Not listed"
            bucket = bucket_for_date(parse_iso(job.get("publishedAt", "")), now, include_week)
            if bucket and matches_filters(title, location):
                found.append({
                    "company": company,
                    "title": title,
                    "location": location,
                    "url": job.get("jobUrl", ""),
                    "bucket": bucket,
                })
    return found


def check_workday(include_week: bool) -> list[dict]:
    found = []
    for company, api_url, base_url in WORKDAY_BOARDS:
        for offset in (0, 20, 40):
            payload = json.dumps({"limit": 20, "offset": offset, "searchText": "California"}).encode("utf-8")
            try:
                data = fetch_json(api_url, data=payload, headers={"Content-Type": "application/json"})
            except Exception as exc:
                print(f"Warning: failed to fetch {company} (offset {offset}): {exc}")
                break

            postings = data.get("jobPostings", [])
            if not postings:
                break

            for job in postings:
                bucket = bucket_for_workday(job.get("postedOn", ""), include_week)
                if not bucket:
                    continue
                title = job.get("title", "Untitled")
                location = job.get("locationsText") or "Not listed"
                ext_path = job.get("externalPath", "")
                if matches_filters(title, location):
                    found.append({
                        "company": company,
                        "title": title,
                        "location": location,
                        "url": f"{base_url}{ext_path}",
                        "bucket": bucket,
                    })
    return found


def screen_with_gemini(jobs: list[dict], api_key: str) -> dict[str, dict]:
    """Return {url: {verdict, score, reason}} for up to 40 jobs."""
    batch = [
        {"company": j["company"], "title": j["title"], "location": j["location"], "url": j["url"]}
        for j in jobs[:40]
    ]
    prompt = (
        "Screen these engineering/tech roles for a candidate with an M.S. in Chemical Engineering (UCI), "
        "USC Nanofab (photolithography, thin-film deposition, etching, optical metrology), Northrop Grumman "
        "III-V cleanroom intern, UCI thermal coatings/ThermoCalc, CA Nanotech cryomilling/SOPs, and El Camino "
        "Robotics (C++). Candidate is based in LA/South Bay and prefers entry-to-mid roles (0-4 yrs) over Sr/Staff/Manager.\n"
        "Return ONLY a JSON array of objects: "
        '[{"url": "...", "verdict": "Strong Yes|Yes|Maybe|No", "score": 1-10, "reason": "short 1-line reason"}]\n\n'
        + json.dumps(batch)
    )
    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={api_key}"
    payload = json.dumps({
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"responseMimeType": "application/json"},
    }).encode("utf-8")
    data = fetch_json(url, data=payload, headers={"Content-Type": "application/json"})
    raw = data.get("candidates", [{}])[0].get("content", {}).get("parts", [{}])[0].get("text", "[]")
    items = json.loads(raw)
    return {item["url"]: item for item in items if isinstance(item, dict) and "url" in item}


def format_job_line(j: dict, screen: dict[str, dict]) -> str:
    info = screen.get(j["url"])
    if info:
        return f"- **[{info.get('score', '?')}/10 {info.get('verdict', '')}] {j['company']}** — [{j['title']}]({j['url']}) ({j['location']}) — _{info.get('reason', '')}_"
    return f"- **{j['company']}** — [{j['title']}]({j['url']}) ({j['location']})"


def main() -> None:
    window_mode = os.environ.get("WINDOW_MODE", "24h").strip().lower()
    include_week = window_mode == "7d"
    now = datetime.now(timezone.utc)

    raw_matches = []
    raw_matches.extend(check_greenhouse(now, include_week))
    raw_matches.extend(check_ashby(now, include_week))
    raw_matches.extend(check_workday(include_week))

    # Deduplicate by URL, keeping "24h" priority if seen in both
    seen = {}
    for job in raw_matches:
        url = job["url"]
        if url not in seen or job["bucket"] == "24h":
            seen[url] = job
    matches = list(seen.values())

    recent_24h = [j for j in matches if j["bucket"] == "24h"]
    earlier_7d = [j for j in matches if j["bucket"] == "7d"]

    print(f"Mode={window_mode}: {len(recent_24h)} in last 24h, {len(earlier_7d)} earlier this week (2-7d).")
    if not matches:
        return

    screen: dict[str, dict] = {}
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if api_key:
        try:
            screen = screen_with_gemini(recent_24h + earlier_7d, api_key)
        except Exception as exc:
            print(f"Warning: AI screening skipped: {exc}")

    lines = []
    if screen:
        top = [j for j in matches if screen.get(j["url"], {}).get("verdict") in ("Strong Yes", "Yes")]
        if top:
            lines.append(f"## Top AI Matches ({len(top)})")
            lines.extend(format_job_line(j, screen) for j in top)
            lines.append("")

    kept_24h = [j for j in recent_24h if screen.get(j["url"], {}).get("verdict") != "No"]
    lines.append(f"## Last 24 Hours ({len(kept_24h)})")
    lines.extend(format_job_line(j, screen) for j in kept_24h)

    if include_week:
        kept_7d = [j for j in earlier_7d if screen.get(j["url"], {}).get("verdict") != "No"]
        lines.append(f"\n## Earlier This Week: 2–7 Days Ago ({len(kept_7d)})")
        lines.extend(format_job_line(j, screen) for j in kept_7d)

    if screen:
        skipped = [j for j in matches if screen.get(j["url"], {}).get("verdict") == "No"]
        if skipped:
            lines.append(f"\n<details><summary>Screened Out by AI ({len(skipped)} low-fit/senior roles)</summary>\n")
            lines.extend(format_job_line(j, screen) for j in skipped)
            lines.append("\n</details>")

    lines.append("\n### Manual Check Portals (Custom / No Public Feed)")
    for name, url in MANUAL_PORTALS:
        lines.append(f"- [{name}]({url})")

    report = "\n".join(lines)
    print(report)

    output_path = os.environ.get("REPORT_PATH")
    if output_path:
        with open(output_path, "w", encoding="utf-8") as f:
            f.write(report)


if __name__ == "__main__":
    main()
