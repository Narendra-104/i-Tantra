import json
import re
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[2]
WEB_DIR = ROOT_DIR / "web"
PUBLIC_DIR = WEB_DIR / "public"


def test_web_seo_metadata_and_crawl_files():
    html = (WEB_DIR / "index.html").read_text(encoding="utf-8")
    assert re.search(r'<meta[^>]+name="description"[^>]+content="[^"]{50,}"', html, re.I)
    assert re.search(r'<meta[^>]+name="robots"[^>]+content="index,\s*follow"', html, re.I)
    assert re.search(r'<link[^>]+rel="icon"[^>]+href="/favicon\.svg"', html, re.I)
    assert re.search(r'<link[^>]+rel="manifest"[^>]+href="/manifest\.webmanifest"', html, re.I)
    assert 'type="application/ld+json"' in html
    assert "<noscript>" in html

    robots = (PUBLIC_DIR / "robots.txt").read_text(encoding="utf-8")
    assert "User-agent: *" in robots
    assert "Allow: /" in robots

    assert (PUBLIC_DIR / "favicon.svg").is_file()
    assert (PUBLIC_DIR / "llms.txt").is_file()

    manifest = json.loads((PUBLIC_DIR / "manifest.webmanifest").read_text(encoding="utf-8"))
    assert manifest["name"] == "i-Tantra Hybrid Ecosystem"
    assert manifest["start_url"] == "/"

    vercel_cfg = json.loads((ROOT_DIR / "vercel.json").read_text(encoding="utf-8"))
    rewrite_sources = [r["source"] for r in vercel_cfg["rewrites"]]
    assert any("robots" in s and "llms" in s and "favicon" in s for s in rewrite_sources)
