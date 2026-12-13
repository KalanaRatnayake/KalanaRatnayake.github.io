# Academic website

This is a static HTML, CSS and JavaScript site. No Jekyll, Node.js or build step
is needed to preview it, except to generate the downloadable CV.

For detailed editing, testing, forking and deployment instructions, see the
[update guide](docs/how_to_update.md).

## Preview and deployment

Run:

```bash
python3 -m http.server 8000
```
from the repository root and visit `http://localhost:8000/`. 

A local HTTP server is needed to load the shared layout and data files. Pages
retain a home link if the layout cannot load. Install the test dependencies with
`python3 -m pip install -r requirements-dev.txt`, then run `python3 -m unittest discover -s tests` to check local links and BibTeX citation titles.

The GitHub Actions workflow publishes only the static site on pushes to
`master` or `main`. Configure GitHub Pages to use **GitHub Actions** as its
source in the repository settings. The `develop` branch does not deploy.
The workflow generates the CV PDF from the site content. For a local CV preview,
install the test dependencies and run `python3 scripts/generate_cv.py`.

## License

This repository includes an [MIT license](LICENSE). Retain its copyright and
permission notices when reusing the licensed software. Review the rights to
personal content and third-party assets separately.
