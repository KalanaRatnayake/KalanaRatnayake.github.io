import json
import re
import unittest
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit


ROOT = Path(__file__).resolve().parents[1]
PUBLISHED_DIRECTORIES = ("projects", "publications", "working", "blog", "components")


class LinkParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.urls = []

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        for name in ("href", "src"):
            if name in attributes:
                self.urls.append(attributes[name])
        if "srcset" in attributes:
            self.urls.extend(
                candidate.strip().split()[0]
                for candidate in attributes["srcset"].split(",")
                if candidate.strip()
            )


class StaticSiteTests(unittest.TestCase):
    def assert_local_url_exists(self, source, url):
        parsed = urlsplit(url)
        if parsed.scheme or parsed.netloc or not parsed.path:
            return
        if parsed.path.startswith("/"):
            target = ROOT / unquote(parsed.path.lstrip("/"))
        else:
            target = source.parent / unquote(parsed.path)
        if target.is_dir():
            target /= "index.html"
        self.assertTrue(target.is_file(), f"{source.relative_to(ROOT)} links to missing {url}")

    def test_html_local_links_and_assets(self):
        pages = [ROOT / "index.html", ROOT / "404.html"]
        for directory in PUBLISHED_DIRECTORIES:
            self.assertTrue((ROOT / directory).is_dir(), f"Missing published directory: {directory}")
            pages.extend((ROOT / directory).rglob("*.html"))
        for page in pages:
            with self.subTest(page=page.relative_to(ROOT)):
                parser = LinkParser()
                parser.feed(page.read_text(encoding="utf-8"))
                for url in parser.urls:
                    self.assert_local_url_exists(page, url)

    def test_json_content_links_and_images(self):
        projects_source = ROOT / "data/projects.json"
        collections = [(projects_source, json.loads(projects_source.read_text(encoding="utf-8")))]
        publications_source = ROOT / "data/publications.json"
        collections.append((publications_source, json.loads(publications_source.read_text(encoding="utf-8"))))
        for collection_source, entries in collections:
            for entry in entries:
                with self.subTest(source=collection_source, title=entry["title"]):
                    for field in ("url", "image", "repository", "video", "arxiv"):
                        if field in entry:
                            self.assert_local_url_exists(collection_source, entry[field])

    def test_project_detail_links_and_images(self):
        source = ROOT / "data/projects.json"
        projects = json.loads(source.read_text(encoding="utf-8"))
        ids = set()

        def check_values(value):
            if isinstance(value, dict):
                for key, child in value.items():
                    if key in ("href", "url", "src", "srcset"):
                        self.assert_local_url_exists(source, child)
                    else:
                        check_values(child)
            elif isinstance(value, list):
                for child in value:
                    check_values(child)

        for project in projects:
            with self.subTest(title=project["title"]):
                self.assertNotIn(project["id"], ids)
                ids.add(project["id"])
                if "details" in project:
                    self.assertTrue(project["details"]["blocks"])
                    check_values(project["details"])

    def test_work_content_links(self):
        source = ROOT / "data/work.json"
        entries = json.loads(source.read_text(encoding="utf-8"))
        ids = set()
        for entry in entries:
            with self.subTest(title=entry["title"]):
                self.assertNotIn(entry["id"], ids)
                ids.add(entry["id"])
                self.assertTrue(entry["year"])
                self.assertTrue(entry["institution"].strip())
                self.assert_local_url_exists(source, entry["image"])
                for resource in entry["resources"]:
                    self.assertTrue(resource["links"])
                    for resource_link in resource["links"]:
                        self.assert_local_url_exists(source, resource_link["url"])

    def test_blog_entries(self):
        source = ROOT / "data/blog.json"
        entries = json.loads(source.read_text(encoding="utf-8"))
        self.assertIsInstance(entries, list)
        for entry in entries:
            with self.subTest(entry=entry):
                self.assertIsInstance(entry["title"], str)
                self.assertTrue(entry["title"].strip())
                url = urlsplit(entry["url"])
                self.assertIn(url.scheme, ("http", "https"))
                self.assertTrue(url.netloc)
                for field in ("source", "author", "date", "description", "image"):
                    if field in entry:
                        self.assertIsInstance(entry[field], str)
                if entry.get("image"):
                    self.assert_local_url_exists(source, entry["image"])

    def test_sitemap_routes_exist(self):
        source = ROOT / "sitemap.xml"
        sitemap = ET.parse(source)
        locations = sitemap.findall("{http://www.sitemaps.org/schemas/sitemap/0.9}url/{http://www.sitemaps.org/schemas/sitemap/0.9}loc")
        self.assertTrue(locations)
        for location in locations:
            with self.subTest(url=location.text):
                self.assert_local_url_exists(source, urlsplit(location.text).path)

    def test_bibtex_entries_match_publications(self):
        entries = json.loads((ROOT / "data/publications.json").read_text(encoding="utf-8"))
        citations = [entry for entry in entries if entry.get("bibtex")]
        self.assertTrue(citations)
        keys = set()
        for entry in citations:
            with self.subTest(title=entry["title"]):
                key = re.match(r"@\w+\{([^,\s]+),", entry["bibtex"])
                title = re.search(r"^\s*title\s*=\s*\{([^}]+)\}", entry["bibtex"], re.IGNORECASE | re.MULTILINE)
                self.assertIsNotNone(key)
                self.assertIsNotNone(title)
                self.assertNotIn(key.group(1), keys)
                keys.add(key.group(1))
                self.assertEqual(title.group(1).casefold(), entry["title"].casefold())


if __name__ == "__main__":
    unittest.main()
