"""Watch public Greenhouse, Ashby, and Workday job boards for SoCal roles posted in the last 24h."""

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
    ("Skyworks Solutions (Irvine)", "https://www.skyworksinc.com/Careers"),
    ("Applied Medical (Rancho Santa Margarita)", "https://www.appliedmedical.com/Careers"),
    ("HRL Laboratories (Malibu)", "https://www.hrl.com/careers"),
    ("NASA JPL (Pasadena)", "https://www.jpl.jobs/"),
]

LOCATION_TERMS = (
    "hawthorne", "long beach", "pasadena", "torrance", "el segundo",
    "los angeles", "cerritos", "irvine", "manhattan beach", "redondo",
    "newport", "seal beach", "malibu", "culver", "costa mesa",
    "chatsworth", "azusa", "remote",
)

ROLE_PATTERN = re.compile(
    r"\b(materials?|coatings?|chemical|chemist|cleanroom|semiconductor|wafer|"
    r"cryo\w*|process|fabrication|etch\w*|deposition|metrology|robotics|"
    r"quality|qc|lab|laboratory|nanotech\w*|r&d|metallurg\w*|"
    r"test engineer\w*|test technician\w*|surface|additive|microelectronics)\b",
    re.IGNORECASE,
)

EXCLUDE_PATTERN = re.compile(r"\b(counsel|litigation|attorney|legal|recruiter)\b", re.IGNORECASE)

LOOKBACK_HOURS = 25


def fetch_json(url: str, data: bytes | None = None, headers: dict | None = None) -> dict:
    req_headers = {"User-Agent": "personal-hub-job-watcher/1.0"}
    if headers:
        req_headers.update(headers)
    req = urllib.request.Request(url, data=data, headers=req_headers, method="POST" if data else "GET")
    with urllib.request.urlopen(req, timeout=15) as resp:
        return json.loads(resp.read().decode("utf-8"))


def is_recent_iso(timestamp_str: str, cutoff: datetime) -> bool:
    if not timestamp_str:
        return False
    try:
        dt = datetime.fromisoformat(timestamp_str.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt >= cutoff
    except ValueError:
        return False


def matches_filters(title: str, location: str) -> bool:
    loc_lower = (location or "").lower()
    loc_ok = any(term in loc_lower for term in LOCATION_TERMS)
    role_ok = bool(ROLE_PATTERN.search(title or "")) and not bool(EXCLUDE_PATTERN.search(title or ""))
    return loc_ok and role_ok


def check_greenhouse(cutoff: datetime) -> list[dict]:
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
            if is_recent_iso(job.get("updated_at", ""), cutoff) and matches_filters(title, location):
                found.append({
                    "company": company,
                    "title": title,
                    "location": location,
                    "url": job.get("absolute_url", ""),
                })
    return found


def check_ashby(cutoff: datetime) -> list[dict]:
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
            if is_recent_iso(job.get("publishedAt", ""), cutoff) and matches_filters(title, location):
                found.append({
                    "company": company,
                    "title": title,
                    "location": location,
                    "url": job.get("jobUrl", ""),
                })
    return found


def check_workday() -> list[dict]:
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
                posted_on = (job.get("postedOn") or "").lower()
                if "today" not in posted_on and "yesterday" not in posted_on:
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
                    })
    return found


def score_with_gemini(jobs: list[dict], api_key: str) -> str:
    summary_list = [
        {"company": j["company"], "title": j["title"], "location": j["location"], "url": j["url"]}
        for j in jobs[:15]
    ]
    prompt = (
        "Score each of these SoCal engineering/tech roles (1-10) for a candidate with an M.S. in "
        "Chemical Engineering, USC Nanofab (photolithography, thin-film, etch, metrology), Northrop Grumman "
        "III-V cleanroom intern, UCI coatings/ThermoCalc, CA Nanotech cryomilling, and El Camino Robotics (C++). "
        "Keep each bullet to 1 line: Company - Title: Score/10 (Strong Yes/Yes/Maybe/No) - 1-sentence reason.\n\n"
        + json.dumps(summary_list)
    )
    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={api_key}"
    payload = json.dumps({"contents": [{"parts": [{"text": prompt}]}]}).encode("utf-8")
    data = fetch_json(url, data=payload, headers={"Content-Type": "application/json"})
    return data.get("candidates", [{}])[0].get("content", {}).get("parts", [{}])[0].get("text", "")


def main() -> None:
    cutoff = datetime.now(timezone.utc) - timedelta(hours=LOOKBACK_HOURS)
    matches = []
    matches.extend(check_greenhouse(cutoff))
    matches.extend(check_ashby(cutoff))
    matches.extend(check_workday())

    print(f"Found {len(matches)} matching jobs in the last {LOOKBACK_HOURS}h.")
    if not matches:
        return

    lines = [f"Found **{len(matches)}** matching job(s) updated in the last 24 hours:\n"]
    for j in matches:
        lines.append(f"- **{j['company']}** — [{j['title']}]({j['url']}) ({j['location']})")

    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if api_key:
        try:
            ai_notes = score_with_gemini(matches, api_key)
            if ai_notes:
                lines.append("\n### AI Fit Quick-Check\n" + ai_notes)
        except Exception as exc:
            lines.append(f"\n*(AI scoring skipped: {exc})*")

    lines.append("\n### Manual Check Portals (Custom/No Public Feed)")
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
