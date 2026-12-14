import shutil
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import yaml
from pypdf import PdfReader
from reportlab.platypus import Table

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
            table_widths = []
            original_wrap = Table.wrap

            def record_wrap(table, available_width, available_height):
                width, height = original_wrap(table, available_width, available_height)
                table_widths.append((width, available_width))
                return width, height

            with patch.object(Table, "wrap", record_wrap):
                generate_cv(root, output)
            self.assertTrue(table_widths)
            for width, available_width in table_widths:
                self.assertLessEqual(width, available_width + 0.01)
            pdf = PdfReader(output)
            pages = [page.extract_text() for page in pdf.pages]
            text = "\n".join(pages)
            normalized_text = " ".join(text.split())
            for value in ("Contact", "Education", "Skills", "Awards", "Leadership",
                          "Work experience", "Research", "Engineering", "Publications",
                          "Updated doctorate & research", "Senior Technical Officer",
                          "Generative Behaviour Planning with GPSFSM", "Capabilities2",
                          "A Generative Partially Specified Finite State Machine",
                          "Created ansible playbooks",
                          "A ROS 2 framework combining large language models",
                          "A ROS 2 behaviour planning system for coordinating capabilities through execution plans.",
                          "Capabilities for TM2 robots.",
                          "Fallback experience summary", "1. Client System", "1. Exploration Module"):
                with self.subTest(value=value):
                    self.assertIn(value, normalized_text)
            self.assertNotIn("![", text)
            self.assertNotIn("Maintainer", text)
            self.assertNotIn("Co-collaborator", text)
            self.assertNotIn("Private —", text)
            self.assertNotIn("GPSFSM combines generative planning", text)
            for value in (
                "Updated doctorate & research\nUniversity of Canberra\n"
                "Research in LLM-based generative behaviour planning for social robots.",
                "Excellent Oral Presentation of the Session\n"
                "5th International Conference on Robotics and Automation Sciences | 2021\n"
                "Awarded for the paper OENS",
                "Organiser, RoboGames\nIESL Student Chapter | 2017\n"
                "Organized a robotics competition",
            ):
                with self.subTest(layout=value):
                    self.assertIn(value, text)
            self.assertIn(
                "Senior Technical Officer\n"
                "University of Canberra | Feb - May 2026\n"
                "Worked under a casual professional contract",
                text,
            )
            self.assertIn(
                "Xavier\n"
                "Multi-robot 3D Area Exploration\n"
                "Multi-robot 3D area exploration and an unmanned ground vehicle for unstructured environments.",
                text,
            )
            self.assertIn(
                "OENS: An Octomap Based Exploration and Navigation System\n"
                "Conference paper | 2021\n"
                "K. Ratnayake, S. Sooriyaarachchi and C. Gamage\n"
                "2021 5th International Conference on Robotics and Automation Sciences (ICRAS), pp. 230–234",
                text,
            )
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
