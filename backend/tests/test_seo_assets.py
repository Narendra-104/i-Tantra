import json
import re
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[2]
WEB_DIR = ROOT_DIR / "web"
PUBLIC_DIR = WEB_DIR / "public"
DIST_DIR = WEB_DIR / "dist"


def test_web_seo_metadata_and_crawl_files():
    html = (WEB_DIR / "index.html").read_text(encoding="utf-8")
    assert re.search(r'<meta[^>]+name="description"[^>]+content="[^"]{50,}"', html, re.I)
    assert re.search(r'<meta[^>]+name="robots"[^>]+content="index,\s*follow"', html, re.I)
    assert re.search(r'<meta[^>]+property="og:image"[^>]+content="[^"]*og-image\.png"', html, re.I)
    assert re.search(r'<meta[^>]+name="twitter:card"[^>]+content="summary_large_image"', html, re.I)
    assert re.search(r'<link[^>]+rel="icon"[^>]+href="/favicon\.svg"', html, re.I)
    assert re.search(r'<link[^>]+rel="manifest"[^>]+href="/manifest\.webmanifest"', html, re.I)
    assert 'type="application/ld+json"' in html
    assert "<noscript>" in html

    robots = (PUBLIC_DIR / "robots.txt").read_text(encoding="utf-8")
    assert "User-agent: *" in robots
    assert "Allow: /" in robots

    assert (PUBLIC_DIR / "favicon.svg").is_file()
    assert (PUBLIC_DIR / "llms.txt").is_file()
    assert (PUBLIC_DIR / "og-image.png").is_file()
    assert (PUBLIC_DIR / "og-image.png").stat().st_size > 1024

    manifest = json.loads((PUBLIC_DIR / "manifest.webmanifest").read_text(encoding="utf-8"))
    assert manifest["name"] == "i-Tantra Hybrid Ecosystem"
    assert manifest["start_url"] == "/"

    root_vercel = json.loads((ROOT_DIR / "vercel.json").read_text(encoding="utf-8"))
    web_vercel = json.loads((WEB_DIR / "vercel.json").read_text(encoding="utf-8"))
    assert root_vercel["rewrites"][-1]["destination"] == "/index.html"
    assert web_vercel["rewrites"][-1]["destination"] == "/index.html"
    assert any(h["source"] == "/sitemap.xml" for h in root_vercel["headers"])
    assert any(h["source"] == "/robots.txt" for h in web_vercel["headers"])

    reqs = (ROOT_DIR / "requirements.txt").read_text(encoding="utf-8")
    assert "greenlet" in reqs


def test_normalize_database_url_maps_postgres_and_sslmode():
    from app.config import normalize_database_url

    normalized = normalize_database_url(
        "postgres://user:pass@ep-db.neon.tech/itantra?sslmode=require&channel_binding=require"
    )
    assert normalized.startswith("postgresql+asyncpg://user:pass@ep-db.neon.tech/itantra?")
    assert "ssl=require" in normalized
    assert "sslmode=" not in normalized
    assert "channel_binding=" not in normalized


def test_prerendered_route_html_when_dist_exists():
    if not DIST_DIR.is_dir():
        return
    titles = set()
    descriptions = set()
    for route in ("language", "overview", "login", "register"):
        html_path = DIST_DIR / route / "index.html"
        assert html_path.is_file(), f"Missing prerendered HTML for /{route}"
        content = html_path.read_text(encoding="utf-8")
        title_match = re.search(r"<title>([^<]+)</title>", content, re.I)
        desc_match = re.search(r'<meta\s+name="description"\s+content="([^"]+)"', content, re.I)
        assert title_match and desc_match
        titles.add(title_match.group(1))
        descriptions.add(desc_match.group(1))
    assert len(titles) == 4
    assert len(descriptions) == 4
