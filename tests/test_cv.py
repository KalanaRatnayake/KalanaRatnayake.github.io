import shutil
import tempfile
import unittest
from pathlib import Path

import yaml
from pypdf import PdfReader

from scripts.generate_cv import generate_cv


ROOT = Path(__file__).resolve().parents[1]


class CVTests(unittest.TestCase):
    def test_cv_reflects_data_and_has_working_pdf_links(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            shutil.copytree(ROOT / "data", root / "data")
            shutil.copy(ROOT / "index.html", root / "index.html")
            shutil.copy(ROOT / "sitemap.xml", root / "sitemap.xml")
            bio_path = root / "data" / "bio.yaml"
            bio = yaml.safe_load(bio_path.read_text(encoding="utf-8"))
            bio["education"][0]["title"] = "Updated doctorate & research"
            bio_path.write_text(yaml.safe_dump(bio, allow_unicode=True), encoding="utf-8")
            experience_path = root / "data" / "experience.yaml"
            experience = yaml.safe_load(experience_path.read_text(encoding="utf-8"))
            experience[0]["description"] += "\n1. Client System\n   1. Exploration Module\n"
            experience[-1]["summary"] = "Fallback experience summary"
            experience_path.write_text(yaml.safe_dump(experience, allow_unicode=True), encoding="utf-8")

            output = root / "cv.pdf"
            generate_cv(root, output)
            pdf = PdfReader(output)
            pages = [page.extract_text() for page in pdf.pages]
            text = "\n".join(pages)
            for value in ("Contact", "Education", "Skills", "Awards", "Leadership",
                          "Work experience", "Research", "Engineering", "Publications",
                          "Updated doctorate & research", "Senior Technical Officer",
                          "Generative Behaviour Planning with GPSFSM", "Capabilities2",
                          "A Generative Partially Specified Finite State Machine",
                          "Created ansible playbooks",
                          "A ROS 2 framework combining large language models",
                          "Fallback experience summary", "1. Client System", "1. Exploration Module"):
                with self.subTest(value=value):
                    self.assertIn(value, text)
            self.assertNotIn("![", text)
            self.assertNotIn("GPSFSM combines generative planning", text)
            self.assertTrue(any("Research\n" in page and "Generative Behaviour Planning with GPSFSM" in page
                                for page in pages))

            links = []
            for page in pdf.pages:
                for reference in page.get("/Annots", []):
                    annotation = reference.get_object()
                    action = annotation.get("/A")
                    if action and action.get("/URI"):
                        links.append(action["/URI"])
            self.assertIn("https://kalanaratnayake.github.io/", links)
            self.assertIn("https://doi.org/10.1109/IROS61738.2026.11776437", links)
            self.assertIn("https://github.com/CollaborativeRoboticsLab/fabric", links)
            self.assertIn("https://kalanaratnayake.github.io/engineering/#fabric", links)
            self.assertIn("https://kalanaratnayake.github.io/projects/#gpsfsm-2026", links)
            self.assertNotIn("https://github.com/CollaborativeRoboticsLab/tm2_capabilities", links)


if __name__ == "__main__":
    unittest.main()
