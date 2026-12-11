"""Watch public Greenhouse job boards for relevant SoCal/Remote roles posted in the last 24h."""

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
]

LOCATION_TERMS = (
    "hawthorne", "long beach", "pasadena", "torrance", "el segundo",
    "los angeles", "cerritos", "irvine", "manhattan beach", "redondo",
    "newport", "seal beach", "malibu", "culver", "remote",
)

ROLE_PATTERN = re.compile(
    r"\b(materials?|coatings?|chemical|chemist|cleanroom|semiconductor|wafer|"
    r"cryo\w*|process|fabrication|etch\w*|deposition|metrology|robotics|"
    r"quality|qc|lab|laboratory|nanotech\w*|r&d|metallurg\w*|"
    r"test engineer\w*|test technician\w*|surface|additive)\b",
    re.IGNORECASE,
)

EXCLUDE_PATTERN = re.compile(r"\b(counsel|litigation|attorney|legal|recruiter)\b", re.IGNORECASE)

LOOKBACK_HOURS = 25


def fetch_json(url: str) -> dict:
    req = urllib.request.Request(url, headers={"User-Agent": "personal-hub-job-watcher/1.0"})
    with urllib.request.urlopen(req, timeout=15) as resp:
        return json.loads(resp.read().decode("utf-8"))


def is_recent(updated_at: str, cutoff: datetime) -> bool:
    if not updated_at:
        return False
    try:
        dt = datetime.fromisoformat(updated_at.replace("Z", "+00:00"))
        return dt >= cutoff
    except ValueError:
        return False


def matches_filters(job: dict) -> bool:
    title = job.get("title") or ""
    location = ((job.get("location") or {}).get("name") or "").lower()
    loc_ok = any(term in location for term in LOCATION_TERMS)
    role_ok = bool(ROLE_PATTERN.search(title)) and not bool(EXCLUDE_PATTERN.search(title))
    return loc_ok and role_ok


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
    req = urllib.request.Request(url, data=payload, headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(req, timeout=20) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    return data.get("candidates", [{}])[0].get("content", {}).get("parts", [{}])[0].get("text", "")


def main() -> None:
    cutoff = datetime.now(timezone.utc) - timedelta(hours=LOOKBACK_HOURS)
    matches = []

    for company, slug in GREENHOUSE_BOARDS:
        url = f"https://boards-api.greenhouse.io/v1/boards/{slug}/jobs"
        try:
            data = fetch_json(url)
        except Exception as exc:
            print(f"Warning: failed to fetch {company} ({slug}): {exc}")
            continue

        for job in data.get("jobs", []):
            if is_recent(job.get("updated_at", ""), cutoff) and matches_filters(job):
                matches.append({
                    "company": company,
                    "title": job.get("title", "Untitled"),
                    "location": (job.get("location") or {}).get("name", "Not listed"),
                    "updated_at": job.get("updated_at", ""),
                    "url": job.get("absolute_url", ""),
                })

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

    report = "\n".join(lines)
    print(report)

    output_path = os.environ.get("REPORT_PATH")
    if output_path:
        with open(output_path, "w", encoding="utf-8") as f:
            f.write(report)


if __name__ == "__main__":
    main()
