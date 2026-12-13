import re
import tempfile
import unittest
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

import yaml
from markdown_it import MarkdownIt
from scripts.generate_cv import generate_cv


ROOT = Path(__file__).resolve().parents[1]
PUBLISHED_DIRECTORIES = ("projects", "engineering", "publications", "experience", "blog", "components", "profile", "bio")


def load_projects():
    return [entry for name in ("research.yaml", "engineering.yaml")
            for entry in yaml.safe_load((ROOT / "data" / name).read_text(encoding="utf-8"))]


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
    @classmethod
    def setUpClass(cls):
        cls.cv_directory = tempfile.TemporaryDirectory()
        cls.cv_path = Path(cls.cv_directory.name) / "cv.pdf"
        generate_cv(ROOT, cls.cv_path)
        cls.addClassCleanup(cls.cv_directory.cleanup)

    def assert_local_url_exists(self, source, url):
        parsed = urlsplit(url)
        if parsed.scheme or parsed.netloc or not parsed.path:
            return
        if parsed.path == "/cv.pdf":
            target = self.cv_path
        elif parsed.path.startswith("/"):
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

    def test_publication_links_and_images(self):
        publications_source = ROOT / "data/publications.yaml"
        projects = {item["id"] for item in yaml.safe_load((ROOT / "data/research.yaml").read_text(encoding="utf-8"))}
        collections = [(publications_source, yaml.safe_load(publications_source.read_text(encoding="utf-8")))]
        for collection_source, entries in collections:
            ids = set()
            for entry in entries:
                with self.subTest(source=collection_source, title=entry["title"]):
                    if entry.get("id"):
                        self.assertNotIn(entry["id"], ids)
                        ids.add(entry["id"])
                    if entry.get("research_project"):
                        self.assertIn(entry["research_project"], projects)
                    for field in ("url", "image", "repository", "video", "arxiv", "project_page"):
                        if field in entry:
                            self.assert_local_url_exists(collection_source, entry[field])

    def test_project_detail_links_and_images(self):
        source = ROOT / "data/research.yaml"
        projects = load_projects()
        publications = {item["id"] for item in yaml.safe_load((ROOT / "data/publications.yaml").read_text(encoding="utf-8")) if item.get("id")}
        ids = set()
        parser = MarkdownIt()

        for project in projects:
            with self.subTest(title=project["title"]):
                self.assertNotIn(project["id"], ids)
                ids.add(project["id"])
                for field in ("url", "image", "repository"):
                    if project.get(field):
                        self.assert_local_url_exists(source, project[field])
                self.assertIn("summary", project)
                self.assertNotIn("detailed_description", project)
                for field in ("summary", "description"):
                    if field not in project:
                        continue
                    self.assertIsInstance(project[field], str)
                    self.assertTrue(project[field].strip())
                    for token in parser.parse(project[field]):
                        for child in token.children or []:
                            if child.type not in ("link_open", "image"):
                                continue
                            url = child.attrGet("href" if child.type == "link_open" else "src")
                            self.assert_local_url_exists(source, url)
                            if urlsplit(url).path == "/publications/":
                                self.assertIn(urlsplit(url).fragment, publications)
                            if child.type == "image" and url.endswith("?responsive"):
                                image_path = urlsplit(url).path
                                for width in (480, 800, 1400):
                                    variant = re.sub(r"\.[^./]+$", f"-{width}.webp", image_path)
                                    self.assert_local_url_exists(source, variant)

    def test_project_data_split(self):
        research = yaml.safe_load((ROOT / "data/research.yaml").read_text(encoding="utf-8"))
        engineering = yaml.safe_load((ROOT / "data/engineering.yaml").read_text(encoding="utf-8"))
        research_ids = {item["id"] for item in research}
        engineering_ids = {item["id"] for item in engineering}
        self.assertIn("gpsfsm-2026", research_ids)
        self.assertIn("xavier", research_ids)
        self.assertIn("fabric", engineering_ids)
        self.assertIn("turtlebot4-docker", engineering_ids)
        self.assertTrue(research_ids.isdisjoint(engineering_ids))
        repositories = [item["url"].rstrip("/").lower() for item in engineering
                        if not item.get("alias_of") and item.get("url", "").lower().startswith("https://github.com/")]
        self.assertEqual(len(repositories), len(set(repositories)))
        entries_by_id = {item["id"]: item for item in engineering}
        for item in engineering:
            if item.get("alias_of"):
                self.assertIn(item["alias_of"], entries_by_id)
                self.assertEqual(item["url"], entries_by_id[item["alias_of"]]["url"])
            if "private" in item:
                self.assertIsInstance(item["private"], bool)

    def test_work_content_links(self):
        source = ROOT / "data/experience.yaml"
        entries = yaml.safe_load(source.read_text(encoding="utf-8"))
        project_ids = {item["id"] for item in yaml.safe_load((ROOT / "data/research.yaml").read_text(encoding="utf-8"))}
        ids = set()
        parser = MarkdownIt()
        for entry in entries:
            with self.subTest(title=entry["title"]):
                self.assertNotIn(entry["id"], ids)
                ids.add(entry["id"])
                self.assertTrue(entry["year"])
                self.assertTrue(entry.get("institution") is None or isinstance(entry["institution"], str))
                self.assertTrue(entry.get("still_working") is None or isinstance(entry["still_working"], bool))
                if entry.get("image"):
                    self.assert_local_url_exists(source, entry["image"])
                self.assertIn("summary", entry)
                for field in ("type", "introduction", "content", "resources"):
                    self.assertNotIn(field, entry)
                texts = [entry.get("summary") or "", entry.get("description") or ""]
                for text in texts:
                    for token in parser.parse(text or ""):
                        for child in token.children or []:
                            if child.type in ("link_open", "image"):
                                url = child.attrGet("href" if child.type == "link_open" else "src")
                                self.assert_local_url_exists(source, url)
                                parsed = urlsplit(url)
                                if parsed.path == "/projects/":
                                    self.assertIn(parsed.fragment, project_ids)

    def test_migrated_experience_and_projects(self):
        projects = {item["id"]: item for item in load_projects()}
        work = {item["id"]: item for item in yaml.safe_load((ROOT / "data/experience.yaml").read_text(encoding="utf-8"))}
        project_details = {
            "gpsfsm-2026": "Capabilities2",
            "xavier": "patent",
            "msc-project": "ICRAS 2021",
            "final-year-project": "Octomap",
            "fabvis": "patents",
            "panviewer": "OpenCV",
        }
        for project_id, detail in project_details.items():
            with self.subTest(project=project_id):
                self.assertIn(detail, projects[project_id]["description"])
        for work_id in ("research-engineer-2022", "software-engineer-fabvis", "research-assistant-fabvis",
                        "research-intern", "cs4352-robotics-and-automation", "acm-ros-introduction"):
            with self.subTest(work=work_id):
                self.assertTrue(work[work_id]["period"])

    def test_biography_entries(self):
        source = ROOT / "data/bio.yaml"
        data = yaml.safe_load(source.read_text(encoding="utf-8"))
        for section in ("experience", "research", "teaching"):
            self.assertNotIn(section, data)
        project_ids = {item["id"] for item in yaml.safe_load((ROOT / "data/research.yaml").read_text(encoding="utf-8"))}
        work_ids = {item["id"] for item in yaml.safe_load((ROOT / "data/experience.yaml").read_text(encoding="utf-8"))}
        for section in ("education", "skills", "awards", "leadership"):
            self.assertTrue(data[section])
            for entry in data[section]:
                with self.subTest(section=section, title=entry["title"]):
                    self.assertTrue(entry["title"].strip())
                    self.assertTrue(entry["details"])
                    if entry.get("url"):
                        self.assert_local_url_exists(source, entry["url"])
                        url = urlsplit(entry["url"])
                        if url.path == "/projects/":
                            self.assertIn(url.fragment, project_ids)
                        elif url.path == "/experience/":
                            self.assertIn(url.fragment, work_ids)
        self.assertTrue(data["contact"]["details"])
        for detail in data["contact"]["details"]:
            self.assertIsInstance(detail, str)
            self.assertTrue(detail.strip())

    def test_blog_entries(self):
        source = ROOT / "data/blog.yaml"
        entries = yaml.safe_load(source.read_text(encoding="utf-8"))
        self.assertIsInstance(entries, list)
        for entry in entries:
            with self.subTest(entry=entry):
                self.assertIsInstance(entry["title"], str)
                self.assertTrue(entry["title"].strip())
                self.assertNotIn("description", entry)
                url = urlsplit(entry["url"])
                self.assertIn(url.scheme, ("http", "https"))
                self.assertTrue(url.netloc)
                for field in ("source", "author", "date", "summary", "image"):
                    if field in entry:
                        self.assertIsInstance(entry[field], str)
                if "metrics" in entry:
                    self.assertIsInstance(entry["metrics"], dict)
                    for metric, count in entry["metrics"].items():
                        self.assertIn(metric, ("likes", "views", "reads", "claps"))
                        self.assertIs(type(count), int)
                        self.assertGreaterEqual(count, 0)
                        self.assertLessEqual(count, 9007199254740991)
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
        entries = yaml.safe_load((ROOT / "data/publications.yaml").read_text(encoding="utf-8"))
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
