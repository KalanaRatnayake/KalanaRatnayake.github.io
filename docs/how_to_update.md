# How to Update This Site

This repository is a static website. HTML, CSS and JavaScript are served
directly; there is no Jekyll or Node.js build step. The browser loads content
from YAML files in `data/` and inserts the shared navigation and footer from
`components/layout.html`. The downloadable CV PDF is generated during deployment.

## Preview locally

Run the following command from the repository root:

```bash
python3 -m http.server 8000
```

Open <http://localhost:8000/>. A local HTTP server is required because the
browser fetches the shared layout and YAML files; opening an HTML file directly
does not provide a reliable preview. Stop the server with `Ctrl+C`.

To preview the CV download, install the dependencies with
`python3 -m pip install -r requirements-dev.txt` and run
`python3 scripts/generate_cv.py`. This creates the ignored `cv.pdf` in the
repository root. GitHub Actions regenerates it for each deployment; do not
commit the generated PDF.

The CV uses the homepage name and contact links, the first URL in
`sitemap.xml`, and content from the biography, experience, research,
engineering and publications YAML files. Education, awards, and leadership
show the title, organization and period, and details on separate lines.
Experience shows the title and
institution and period on separate lines, followed by its Markdown description
(without images), falling back to the summary when a description is absent.
Research shows the title, subtitle, and summary on separate lines.
Engineering aliases and role labels are
omitted, and private repositories are listed without links. Publications show
the title, type and year, authors, and venue on separate lines. Review the
generated PDF after editing these sources, especially contact details and
publication information.

## Repository map

| Location | Purpose |
| --- | --- |
| `index.html`, `bio/`, `projects/`, `engineering/`, `publications/`, `experience/`, `blog/` | Page structure, titles and page-specific static text |
| `data/` | YAML content loaded by the pages |
| `components/layout.html` | Shared navigation and footer |
| `assets/css/site.css` | Site styles and responsive layouts |
| `assets/js/site.js` | YAML loading, Markdown rendering, cards and dialogs |
| `assets/js/layout.js` | Loads the shared navigation and footer |
| `assets/js/vendor/` | Locally vendored YAML and Markdown libraries |
| `profile/` | Profile image and documents |
| `projects/content/`, `experience/content/` | Project and teaching images and documents |
| `tests/`, `requirements-dev.txt` | Content checks and their Python dependencies |
| `scripts/generate_cv.py` | Generates the downloadable CV PDF |
| `.github/workflows/deploy.yml` | GitHub Pages build and deployment |

## Fork and personalize

1. Fork or copy the repository. For a GitHub user site, name the repository
	`<username>.github.io`; a custom domain serving the site at its root is
	another option.
2. Replace the biography, interests, experience, projects, publications and
	contact details in `data/`. The current contact details are public: remove
	or replace them before publishing a fork.
3. Update the name, page titles, meta descriptions, homepage hero, homepage
	contact links and fallback text in the HTML files. Edit the brand and footer
	in `components/layout.html`. Update `404.html` as needed.
4. Replace `profile/profile.jpg`; it is referenced by both `index.html` and
	`assets/js/site.js`, including image alternative text. Review the other
	files in `profile/` and remove or replace personal documents and images.
5. Replace the site owner and URLs in `sitemap.xml`, `robots.txt` and
	`feed.xml`. The feed is a static file; it is not generated from blog data.
6. Review `tests/test_site.py`: some assertions refer to this site's specific
	project IDs, descriptions and experience entries. Update those assertions
	for your own content rather than retaining the original entries just to pass
	the tests.
7. Preview locally, run the checks below and review every page and link before
	publishing. Check that you have permission to reuse any remaining assets.

The site uses root-relative paths such as `/assets/...` and `/projects/...`.
It is designed to be served from a domain root. A GitHub Pages project site
at `https://<username>.github.io/<repository>/` needs its paths, fetch URLs,
navigation, asset references and redirects adapted for that base path; it
will not work correctly there unchanged. A repository rename alone does not
make those paths base-path aware.

## Edit YAML safely

Each file in `data/` is loaded as YAML in the browser. Use spaces for
indentation, preserve list markers (`-`) and quote text that could be parsed
as YAML syntax, such as a title containing `: ` or a date-like value. For
multiline Markdown, use `|` and indent every line underneath it:

```yaml
summary: A short card summary.
description: |
  A longer paragraph with a [link](https://example.com/).

  - First point
  - Second point
```

Card `summary` and expanded `description` fields in research, engineering
and experience support Markdown. Raw HTML is disabled. A Markdown link is
required for clickable links; a plain path is displayed as text. External
Markdown links open in a new tab. Do not insert sensitive information: files
under `data/` are publicly accessible when published.

### Biography and interests

- `data/site.yaml`: `biography` is a list of paragraphs and `interests` is a
  list of labels. Both the homepage and biography page use these values.
- `data/bio.yaml`: edit the `education`, `skills`, `awards` and `leadership`
  lists. Entries can include `title`, `organization`, `period`, `url` and a
  `details` list. Contact information is under `contact.details`.
- The homepage hero, social links and some biography page elements are in
  HTML or JavaScript, not in these YAML files.

### Research and engineering

Use `data/research.yaml` for the Research page and `data/engineering.yaml`
for Engineering. Each entry has a unique `id`, a `group`, a `title` and a
`summary`. IDs should also be unique across both files because old
`/projects/#...` engineering links are redirected by ID. Groups and cards
appear in their first-listed order on Research; Engineering defaults to
alphabetical order.

```yaml
- id: example-research
  group: Current research
  title: Example Research
  summary: A brief summary shown on the card.
  subtitle: Laboratory name | 2026
  description: |
    A longer description shown in the dialog.

    [Related publication](/publications/#example-paper)
```

Optional fields include `role`, `image`, `url` and `linkLabel`; use `url` and
`linkLabel` together for a card link. A nonempty `description` adds a details
dialog; `subtitle` appears in that dialog. Without a description, there is no
dialog. Link to entries using `/projects/#example-research` or
`/engineering/#example-id`. A research or engineering dialog opens directly
from its fragment when the entry has a description. Keep IDs stable when
possible, and update any links when changing or deleting one.

For cards whose `url` is a public GitHub repository, the browser requests
stars and forks from the GitHub API. If the card's main link points elsewhere
or the repository is linked only in its description, set `repository` to the
GitHub repository URL to display its counts. The card's subtle tint increases
with the combined counts. Successful results are cached for one hour in local
storage; older cached counts remain visible and marked as cached if a refresh
fails. Counts can be unavailable when the API is unreachable, the repository
is not public or the unauthenticated rate limit is reached. No GitHub token is
required or stored in the repository.

Engineering cards can be sorted by name or by GitHub's latest push date.
Entries without an available push date appear last in the latter view. The
browser fetches public repository metadata by owner, with pagination, to reduce
API requests; cached dates may be older if a refresh fails.

When retaining an older card for a renamed repository, set its `alias_of` to
the current card's ID and use the same `url` in both entries. This preserves
the older card and its direct link while identifying the intentional duplicate.

For a repository that is private until submission, add `private: true` to its
entry. Its card displays that status instead of requesting public GitHub
statistics. Remove the field when the repository becomes public.

For project dialogs, a Markdown image in its own paragraph becomes a figure
that links to the full-size image. An optional image title becomes its caption;
consecutive image-only lines share a figure and use the first caption:

```markdown
![System design](/projects/content/example/design.jpg "System design")
```

Add `?responsive` only when corresponding `design-480.webp`,
`design-800.webp` and `design-1400.webp` files exist alongside the original.
The tests check these variants. This special figure and responsive-image
handling applies to project dialogs, not all Markdown on the site.

### Experience and teaching

Edit `data/experience.yaml`. Each entry needs a unique `id` and `year`; the existing
content and tests also expect a `title` and `summary`. Set `still_working` to
`true` for Current or `false` for Past; omitted or null values default to Past.
Within each section, entries are grouped by institution in first-listed order.
`institution`, `period`, `image` and `description` can be omitted or null. A nonempty description enables the
expandable details panel; its Markdown is rendered without automatically
inserted section headings.

```yaml
- id: example-role
  year: 2026
  institution: Example University
  title: Research Engineer
  still_working: false
  period: Jan 2026 - Dec 2026
  summary: A short description of the role.
  description: |
    Additional details about the work.

    [Related project](/projects/#example-research)
```

Use `/experience/#example-role` to link directly to an entry. If it has a
description, the entry opens expanded. Add links, lists or headings directly
to the description instead of using separate `type`, `content` or `resources`
fields. For entries without an image, no placeholder is required.

### Publications

Edit `data/publications.yaml`. Entries are grouped by the first occurrence of
each `year` and retain their listed order within that year. Use fields such as
`year`, `type`, `title`, `authors` and `venue`; optional links include `url`
with `linkLabel`, `arxiv` and `project_page`.

```yaml
- id: example-paper
  year: 2026
  type: Conference paper
  title: Example Paper
  authors: A. Author and B. Author
  venue: Example Conference
  url: https://doi.org/10.0000/example
  linkLabel: DOI
  research_project: example-research
  bibtex: |-
    @inproceedings{example2026,
      title = {Example Paper},
      author = {Author, A. and Author, B.},
      year = {2026}
    }
```

An optional unique `id` gives the publication a direct link such as
`/publications/#example-paper`. `research_project` must match an ID in
`data/research.yaml`; it creates a link back to that project. Add a Markdown
link to the publication in the project's `description` for a return link.
`project_page` is a separate, optional URL, which may point to an external
project site. A `bibtex` block enables the citation panel; tests check that
its key is unique and its title matches the publication title.

### Blogs and news

Edit `data/blog.yaml` to add manually maintained external links. Each entry
needs a nonempty `title` and an HTTP(S) `url`. `source`, `author`, `date`,
`summary` and `image` are optional text fields. Quote dates to keep them as
strings. Cards link to the external article; they do not have a details
dialog, and posts are not automatically imported from feeds.

Optional `metrics` can contain nonnegative integer `likes`, `views`, `reads`
or `claps`. Enter only counts you have verified, and update them manually;
LinkedIn and Medium counts are not fetched automatically. Unknown counts are
omitted rather than displayed as zero.

```yaml
- title: Example article
  url: https://example.com/article
  source: Example publication
  author: A. Author
  date: '2026-01-15'
  summary: A brief description of the article.
  metrics:
    likes: 42
    views: 1200
```

## Navigation, assets and styling

Edit `components/layout.html` for the shared navigation and footer. Navigation
links use `data-section`; the page's matching `body` attribute sets the active
link. Keep a working fallback home link in each page for cases where the shared
layout cannot load.

Store images and documents in published directories such as `profile/`,
`projects/content/`, `experience/content/` or `assets/`, and use appropriate
root-relative paths. New top-level directories must also be added to the
copy list in `.github/workflows/deploy.yml` and, where appropriate, the
published-directory checks in `tests/test_site.py`. Update page metadata,
`sitemap.xml` and navigation when adding or removing pages.

For appearance and behavior, edit `assets/css/site.css` and
`assets/js/site.js`. Pages reference these files with version query strings;
when changing shared CSS or JavaScript, update the relevant page references
so returning visitors receive the new version. YAML and the shared layout are
fetched with `cache: "no-cache"`. The YAML and Markdown libraries in
`assets/js/vendor/` are already included; a Node installation is not needed.

## Verify changes

Install the test dependencies once, preferably in a virtual environment:

```bash
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install -r requirements-dev.txt
python3 -m unittest discover -s tests
```

The checks cover YAML content, selected IDs, local links and images,
publication references, sitemap routes and BibTeX titles. They do not prove
external links work or replace a browser check. Open the pages at desktop and
mobile widths; try dialogs, expandable entries, navigation and fragment links.
If content does not appear, check the browser console and network panel for
YAML parsing errors or missing files. If a link uses a fragment, check both
the path and the target entry's ID.

## Publish with GitHub Pages

1. In the repository settings, under **Pages**, select **GitHub Actions** as
	the build and deployment source. Make sure Actions is enabled.
2. Push to `main` or `master`, or start the workflow manually from the Actions
	tab. The workflow installs test dependencies, runs the checks, copies the
	listed static files to an artifact and deploys that artifact.
3. Pull requests run the build and tests but do not deploy. A push to
	`develop` does not trigger deployment. Check the Actions run for failures
	and then visit the published URL.

Only files named in the workflow's copy command are published. Update that
list before relying on a new top-level asset directory. When using a custom
domain, configure it in GitHub Pages and update the site's published URLs.

## License

The repository already includes an [MIT license](../LICENSE). Retain its
copyright and permission notices when reusing the licensed software. Review the
rights to photographs, documents, research content and third-party assets
separately before publishing them in a fork.
