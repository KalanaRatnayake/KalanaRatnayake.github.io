#!/usr/bin/env python3
"""Generate a printable CV from the website's public content."""

import argparse
from html import escape
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin
import xml.etree.ElementTree as ET

import yaml
from markdown_it import MarkdownIt
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Table, TableStyle


ROOT = Path(__file__).resolve().parents[1]


class Homepage(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_heading = False
        self.in_contact = False
        self.heading = []
        self.links = []
        self.current_link = None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "h1" and not self.heading:
            self.in_heading = True
        elif tag == "br" and self.in_heading:
            self.heading.append(" ")
        elif tag == "section" and attrs.get("id") == "contact":
            self.in_contact = True
        elif tag == "a" and self.in_contact and attrs.get("href"):
            self.current_link = [attrs["href"], []]

    def handle_data(self, data):
        if self.in_heading:
            self.heading.append(data)
        if self.current_link is not None:
            self.current_link[1].append(data)

    def handle_endtag(self, tag):
        if tag == "h1" and self.in_heading:
            self.in_heading = False
        elif tag == "a" and self.current_link is not None:
            href, label = self.current_link
            self.links.append((href, "".join(label).replace("↗", "").strip()))
            self.current_link = None
        elif tag == "section" and self.in_contact:
            self.in_contact = False


def load_yaml(root, filename):
    return yaml.safe_load((root / "data" / filename).read_text(encoding="utf-8"))


def generate_cv(root, output):
    bio = load_yaml(root, "bio.yaml")
    experience = load_yaml(root, "experience.yaml")
    research = load_yaml(root, "research.yaml")
    engineering = load_yaml(root, "engineering.yaml")
    publications = load_yaml(root, "publications.yaml")
    homepage = Homepage()
    homepage.feed((root / "index.html").read_text(encoding="utf-8"))
    name = " ".join("".join(homepage.heading).split())
    site_url = ET.parse(root / "sitemap.xml").getroot().findtext(
        "{http://www.sitemaps.org/schemas/sitemap/0.9}url/"
        "{http://www.sitemaps.org/schemas/sitemap/0.9}loc"
    )
    if not name or not homepage.links or not site_url:
        raise ValueError("Homepage name, contact links and sitemap URL are required for the CV")

    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle(name="CVName", parent=styles["Title"], fontName="Helvetica-Bold",
                              fontSize=20, leading=24, spaceAfter=8))
    styles.add(ParagraphStyle(name="CVSection", fontName="Helvetica-Bold", fontSize=12,
                              leading=15, spaceBefore=16, spaceAfter=8,
                              textColor=colors.HexColor("#222222"), keepWithNext=True))
    styles.add(ParagraphStyle(name="CVBody", fontName="Helvetica", fontSize=9.5, leading=13,
                              spaceAfter=4))
    styles.add(ParagraphStyle(name="CVEntry", parent=styles["CVBody"], spaceBefore=5))
    styles.add(ParagraphStyle(name="CVDetail", parent=styles["CVBody"], leftIndent=12))
    styles.add(ParagraphStyle(name="CVSubheading", parent=styles["CVDetail"],
                              fontName="Helvetica-Bold", spaceBefore=4, keepWithNext=True))
    styles.add(ParagraphStyle(name="CVFooter", fontName="Helvetica", fontSize=8, leading=10,
                              alignment=TA_CENTER, textColor=colors.grey))
    story = []

    def para(text, style="CVBody"):
        return Paragraph(text, styles[style])

    def text(value):
        return escape(str(value), quote=True)

    def link(label, url):
        return f'<link href="{text(url)}" color="#174b78">{text(label)}</link>'

    def heading(title):
        story.append(para(text(title), "CVSection"))

    def entry(title, metadata="", details=(), url=None):
        title_text = link(title, url) if url else text(title)
        lines = [para(f"<b>{title_text}</b>" + (f" | {text(metadata)}" if metadata else ""), "CVEntry")]
        lines.extend(para(text(detail), "CVDetail") for detail in details if detail)
        if len(lines) > 1:
            lines[0].keepWithNext = True
        story.extend(lines)

    markdown = MarkdownIt("commonmark", {"html": False})

    def description(source):
        result = []
        lists = []
        block = None
        for token in markdown.parse(source):
            if token.type in ("bullet_list_open", "ordered_list_open"):
                lists.append({"ordered": token.type == "ordered_list_open",
                              "next": int(token.attrGet("start") or 1), "first": False})
            elif token.type in ("bullet_list_close", "ordered_list_close"):
                lists.pop()
            elif token.type == "list_item_open":
                lists[-1]["first"] = True
            elif token.type in ("paragraph_open", "heading_open"):
                block = token.type
            elif token.type == "inline":
                parts = []
                visible = False
                for child in token.children or ():
                    if child.type in ("text", "code_inline"):
                        parts.append(text(child.content))
                        visible = visible or bool(child.content.strip())
                    elif child.type == "softbreak":
                        parts.append(" ")
                    elif child.type == "hardbreak":
                        parts.append("<br/>")
                    elif child.type in ("strong_open", "em_open"):
                        parts.append("<b>" if child.type == "strong_open" else "<i>")
                    elif child.type in ("strong_close", "em_close"):
                        parts.append("</b>" if child.type == "strong_close" else "</i>")
                    elif child.type == "link_open":
                        parts.append(f'<link href="{text(urljoin(site_url, child.attrGet("href")))}" color="#174b78">')
                    elif child.type == "link_close":
                        parts.append("</link>")
                    elif child.type != "image":
                        raise ValueError(f"Unsupported Markdown inline token: {child.type}")
                if not visible:
                    continue
                prefix = ""
                if lists and lists[-1]["first"]:
                    current = lists[-1]
                    prefix = f'{current["next"]}. ' if current["ordered"] else "&#8226; "
                    current["next"] += 1
                    current["first"] = False
                base_style = styles["CVSubheading"] if block == "heading_open" else styles["CVDetail"]
                style = ParagraphStyle("CVMarkdown", parent=base_style,
                                       leftIndent=12 + len(lists) * 12,
                                       firstLineIndent=-12 if prefix else 0)
                result.append(Paragraph(prefix + "".join(parts), style))
            elif token.type not in ("paragraph_close", "heading_close", "list_item_close"):
                raise ValueError(f"Unsupported Markdown block token: {token.type}")
        return result

    def detailed_entry(item, metadata, path):
        entry(item["title"], details=(metadata,), url=urljoin(site_url, f"/{path}/#{item['id']}"))
        detail = item.get("description")
        blocks = description(detail) if detail and detail.strip() else [para(text(item["summary"]), "CVDetail")]
        if blocks:
            story[-1].keepWithNext = True
            story.extend(blocks)

    story.append(para(text(name), "CVName"))
    heading("Contact")
    contact = [link("Website", site_url)]
    for href, label in homepage.links:
        display = href.removeprefix("mailto:") if href.startswith("mailto:") else label
        contact.append(link(display, href))
    story.append(para(" | ".join(contact)))

    for key, title in (("education", "Education"), ("skills", "Skills"),
                       ("awards", "Awards"), ("leadership", "Leadership")):
        heading(title)
        for item in bio[key]:
            metadata = " | ".join(str(item[field]) for field in ("organization", "period") if item.get(field))
            details = item.get("details", ())
            if key == "skills":
                details = (", ".join(details),)
            else:
                details = (metadata, *details)
                metadata = ""
            start = len(story)
            entry(item["title"], metadata, details, item.get("url"))
            if key != "skills" and details[0] and len(story) > start + 2:
                story[start + 1].keepWithNext = True

    heading("Work experience")
    for item in experience:
        metadata = " | ".join(str(item[field]) for field in ("institution", "period") if item.get(field))
        detailed_entry(item, metadata, "experience")

    heading("Research")
    for item in research:
        entry(item["title"], details=(item.get("subtitle"),),
              url=urljoin(site_url, f"/projects/#{item['id']}"))
        blocks = description(item["summary"])
        if blocks:
            story[-1].keepWithNext = True
            story.extend(blocks)

    heading("Engineering")
    engineering_rows = []
    for item in engineering:
        if item.get("alias_of"):
            continue
        title = link(item["title"], item["url"]) if item.get("url") and not item.get("private") else text(item["title"])
        detail = text(item["summary"])
        engineering_rows.append([para(f"<b>{title}</b>"), para(detail)])
    if engineering_rows:
        table = Table(engineering_rows, colWidths=[70 * mm, "*"], hAlign="LEFT")
        table.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"),
                                   ("LEFTPADDING", (0, 0), (-1, -1), 0),
                                   ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                                   ("TOPPADDING", (0, 0), (-1, -1), 2),
                                   ("BOTTOMPADDING", (0, 0), (-1, -1), 2)]))
        story.append(table)

    heading("Publications")
    for item in publications:
        metadata = " | ".join(str(item[field]) for field in ("type", "year") if item.get(field))
        details = [metadata, item["authors"], item["venue"]]
        url = urljoin(site_url, item["url"]) if item.get("url") else None
        entry(item["title"], details=details, url=url)

    def footer(canvas, doc):
        canvas.saveState()
        footer_text = para(f"{text(name)} | {doc.page}", "CVFooter")
        footer_text.wrapOn(canvas, doc.width, doc.bottomMargin)
        footer_text.drawOn(canvas, doc.leftMargin, 12 * mm)
        canvas.restoreState()

    document = SimpleDocTemplate(str(output), pagesize=A4, leftMargin=19 * mm, rightMargin=19 * mm,
                                 topMargin=17 * mm, bottomMargin=20 * mm,
                                 title=f"{name} - Curriculum Vitae", author=name)
    document.build(story, onFirstPage=footer, onLaterPages=footer)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", nargs="?", type=Path, default=ROOT / "cv.pdf")
    args = parser.parse_args()
    generate_cv(ROOT, args.output)
