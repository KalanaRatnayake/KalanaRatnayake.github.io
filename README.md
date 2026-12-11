# Academic website

This is a static HTML, CSS and JavaScript site. No Jekyll, Node.js or build step
is needed to preview it.

## Updating content

- Edit `data/site.json` to update the biography and research interests.

- Edit `data/projects.json` for project cards and their optional detail blocks,
  diagrams and resource links. Project images are stored in `projects/content/`.
  Groups appear in listed order. Select a card or its details button to open its dialog; diagrams open full-size when selected. Detail blocks support `heading`, `paragraph`, `list`, `links` and `figure` types. Paragraph and list `parts` contain text with optional `href` and
  `strong` fields; figures contain images, optional responsive sources and captions.

- Edit `data/publications.json` for publications and their optional `bibtex`
  citations and `arxiv` links. Years appear in listed order. Hover over an
  entry or use its BibTeX button to reveal the citation.

- Edit `data/work.json` for working cards, introductions, optional `content`
  paragraphs and resource links. Cards are grouped by `year` and `institution`
  in listed order, with images in `working/content/`. Give each entry a unique
  `id` for its direct link (`/working/#id`). Hover over a card or use its
  details button to expand it.

- Edit `data/blog.json` to add links to blog posts and news, including posts by
  other authors. Entries appear in listed order and need a `title` and an
  HTTP(S) `url`. Optional text fields are `source`, `author`, `date`,
  `description` and `image` (a root-relative path or image URL). For example:

  ```json
  [
    {
      "title": "Example post",
      "url": "https://example.com/post",
      "source": "Medium",
      "author": "Author name",
      "date": "2026-01-15",
      "description": "A short summary."
    }
  ]
  ```
  Details are entered manually; the site does not import posts from external services.

- Edit `components/layout.html` once to change the shared navigation or footer.
  `assets/js/layout.js` inserts them into pages marked with `data-layout`.

- Edit each page's HTML for its own headings and content. Edit
  `assets/css/site.css` for the design and `assets/js/site.js` for JSON rendering.

- The existing PDF CV is preserved in `assets/pdf/`, but is not linked from the
  new homepage because it may be out of date.

## Preview and deployment

Run `

```bash
python3 -m http.server 8000
```
from the repository root and visit `http://localhost:8000/`. 

A local HTTP server is needed to load the shared layout and JSON file. Pages 
retain a home link if the layout cannot load. Run `python3 -m unittest discover -s tests` to check local links and BibTeX citation titles.

The GitHub Actions workflow publishes only the static site on pushes to
`master` or `main`. Configure GitHub Pages to use **GitHub Actions** as its
source in the repository settings. The `develop` branch does not deploy.
