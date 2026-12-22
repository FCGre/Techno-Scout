import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "deliverables"))

import app as dideban  # noqa: E402


class DidebanAppTests(unittest.TestCase):
    def test_persian_digits(self) -> None:
        self.assertEqual(dideban.to_persian_digits("2026"), "۲۰۲۶")
        self.assertEqual(dideban.to_persian_digits(1405), "۱۴۰۵")

    def test_gregorian_to_jalali(self) -> None:
        self.assertEqual(dideban.gregorian_to_jalali(2026, 3, 21), (1405, 1, 1))

    def test_shared_sources_json_valid(self) -> None:
        sources_path = ROOT / "shared" / "sources.json"
        self.assertTrue(sources_path.is_file())
        sources = json.loads(sources_path.read_text(encoding="utf-8"))
        self.assertGreaterEqual(len(sources), 11)
        for src in sources:
            self.assertIn("id", src)
            self.assertIn("url", src)
            self.assertTrue(str(src["url"]).startswith("https://"))

    def test_ssrf_allowlist(self) -> None:
        allowed = {"zoomit.ir", "digiato.com"}
        self.assertIsNotNone(dideban.is_allowed_article_url("https://www.zoomit.ir/tech/123/", allowed))
        self.assertIsNone(dideban.is_allowed_article_url("http://127.0.0.1/admin", allowed))
        self.assertIsNone(dideban.is_allowed_article_url("https://evil.example.com/test", allowed))

    def test_news_store_disk_cache_roundtrip(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            cache_file = Path(tmp) / "rss_cache.json"
            data_file = ROOT / "data" / "news_data.json"
            sources_file = ROOT / "shared" / "sources.json"

            store1 = dideban.NewsStore(data_file, sources_file=sources_file, cache_file=cache_file)
            store1.live_articles = [{"id": "test-1", "title": "خبر آزمایشی", "publishedAt": "2026-12-22T00:00:00Z"}]
            store1.sources_online = 5
            store1.last_refresh_iso = "2026-12-22T00:00:00Z"
            store1.source_health = {
                "zoomit": {"id": "zoomit", "lastFetchedAt": "2026-12-22T00:00:00Z", "lastStatus": "ok", "itemCount": 12, "etag": '"abc"'}
            }
            store1._save_disk_cache()

            self.assertTrue(cache_file.is_file())
            store2 = dideban.NewsStore(data_file, sources_file=sources_file, cache_file=cache_file)
            self.assertEqual(len(store2.live_articles), 1)
            self.assertEqual(store2.live_articles[0]["id"], "test-1")
            self.assertEqual(store2.sources_online, 5)
            self.assertEqual(store2.source_health["zoomit"]["etag"], '"abc"')

    def test_custom_feed_url_validation(self) -> None:
        self.assertIsNotNone(dideban.parse_safe_https_feed_url("https://example.com/feed.xml"))
        self.assertIsNone(dideban.parse_safe_https_feed_url("http://example.com/feed.xml"))
        self.assertIsNone(dideban.parse_safe_https_feed_url("https://localhost/feed.xml"))
        self.assertIsNone(dideban.parse_safe_https_feed_url("https://127.0.0.1/feed.xml"))
        self.assertIsNone(dideban.parse_safe_https_feed_url("https://user:pass@example.com/feed.xml"))

    def test_window_state_roundtrip(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            state_file = Path(tmp) / "window_state.json"
            dideban.save_window_state(state_file, {"width": 1440, "height": 900, "x": 120, "y": 80})
            loaded = dideban.load_window_state(state_file)
            self.assertEqual(loaded["width"], 1440)
            self.assertEqual(loaded["height"], 900)
            self.assertEqual(loaded["x"], 120)
            self.assertEqual(loaded["y"], 80)

    def test_compare_semver(self) -> None:
        self.assertGreater(dideban.compare_semver("v1.2.0", "1.0.0"), 0)
        self.assertEqual(dideban.compare_semver("1.0.0", "v1.0.0"), 0)
        self.assertLess(dideban.compare_semver("0.9.5", "1.0.0"), 0)


if __name__ == "__main__":
    unittest.main()

