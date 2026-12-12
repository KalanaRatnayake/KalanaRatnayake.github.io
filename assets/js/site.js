(function () {
  "use strict";

  function element(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function link(url, label, className) {
    var node = element("a", className, label);
    node.href = url;
    if (/^https?:\/\//i.test(url)) {
      node.target = "_blank";
      node.rel = "noopener noreferrer";
    }
    return node;
  }

  function groups(items, key) {
    return items.reduce(function (result, item) {
      var name = item[key];
      if (!result.has(name)) result.set(name, []);
      result.get(name).push(item);
      return result;
    }, new Map());
  }

  function enableExpansion(card, button, details, label, initiallyExpanded) {
    var pinned = initiallyExpanded;
    button.type = "button";
    button.setAttribute("aria-controls", details.id);
    function setExpanded(expanded) {
      details.hidden = !expanded;
      button.setAttribute("aria-expanded", String(expanded));
      button.textContent = (expanded ? "Hide " : "Show ") + label;
    }
    setExpanded(pinned);
    button.addEventListener("click", function () {
      pinned = !pinned;
      setExpanded(pinned);
    });
    card.addEventListener("mouseenter", function () {
      if (window.matchMedia("(hover: hover)").matches) setExpanded(true);
    });
    card.addEventListener("mouseleave", function () {
      if (!pinned && !card.contains(document.activeElement)) setExpanded(false);
    });
    card.addEventListener("focusout", function (event) {
      if (!pinned && !card.contains(event.relatedTarget) && !card.matches(":hover")) setExpanded(false);
    });
  }

  function renderHome(data) {
    var bio = document.getElementById("biography");
    bio.replaceChildren.apply(bio, data.biography.map(function (text) {
      return element("p", null, text);
    }));
    var interests = document.getElementById("interests");
    data.interests.forEach(function (item) { interests.append(element("span", "tag", item)); });
  }

  function renderBio(data, site) {
    var root = document.getElementById("bio-content");
    var layout = element("div", "bio-layout");
    var sidebar = element("aside", "bio-sidebar");
    var photo = element("img", "bio-photo");
    photo.src = "/profile/profile.jpg";
    photo.alt = "Kalana Ratnayake with a robot";
    sidebar.append(photo, element("h2", null, "Research interests"));
    var interests = element("ul", "bio-interests");
    site.interests.forEach(function (item) { interests.append(element("li", null, item)); });
    sidebar.append(interests, link("/publications/", "Publications ↗", "text-link"));
    var content = element("div", "bio-content");
    var introduction = element("section", "bio-introduction");
    introduction.append(element("h2", null, "Biography"));
    site.biography.forEach(function (text) { introduction.append(element("p", null, text)); });
    content.append(introduction);
    [["education", "Education"], ["skills", "Skills"], ["awards", "Awards"],
    ["leadership", "Leadership"], ["contact", "Contact"]].forEach(function (sectionData) {
      var entries = sectionData[0] === "contact" && data.contact ? [data.contact] : data[sectionData[0]];
      if (!Array.isArray(entries) || !entries.length) return;
      var section = element("section", "bio-section");
      section.append(element("h2", null, sectionData[1]));
      entries.forEach(function (item) {
        var entry = element("article", "bio-entry");
        if (item.title) {
          var heading = element("h3");
          if (item.url) heading.append(link(item.url, item.title));
          else heading.textContent = item.title;
          entry.append(heading);
        }
        if (item.organization || item.period) {
          var metadata = element("p", "bio-meta");
          if (item.organization) metadata.append(element("span", null, item.organization));
          if (item.period) metadata.append(element("span", null, item.period));
          entry.append(metadata);
        }
        if (item.details && item.details.length) {
          if (sectionData[0] === "skills") entry.append(element("p", "bio-skill-list", item.details.join(", ")));
          else {
            var details = element("ul");
            item.details.forEach(function (detail) { details.append(element("li", null, detail)); });
            entry.append(details);
          }
        }
        section.append(entry);
      });
      content.append(section);
    });
    layout.append(sidebar, content);
    root.append(layout);
  }

  function renderBlog(entries) {
    var root = document.getElementById("blog-content");
    if (!Array.isArray(entries)) throw new Error("Blog and news content must be a list");
    entries.forEach(function (item) {
      if (!item || typeof item.title !== "string" || !item.title.trim() ||
        typeof item.url !== "string" || !/^https?:\/\//i.test(item.url)) {
        throw new Error("Blog and news entries require a title and an HTTP(S) URL");
      }
      var url = new URL(item.url);
      if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("Invalid blog and news URL");
      ["source", "author", "date", "summary", "image"].forEach(function (field) {
        if (item[field] !== undefined && typeof item[field] !== "string") {
          throw new Error("Blog and news " + field + " must be text");
        }
      });
    });
    if (!entries.length) {
      root.append(element("p", null, "There are no blog or news posts here yet."));
      return;
    }
    var list = element("div", "blog-list");
    entries.forEach(function (item) {
      var card = link(item.url, "", "blog-card");
      if (item.image) {
        var image = element("img", "blog-image");
        image.src = item.image;
        image.alt = "";
        image.loading = "lazy";
        card.append(image);
      }
      var content = element("div", "blog-card-content");
      if (item.source) content.append(element("span", "eyebrow", item.source));
      content.append(element("h2", null, item.title));
      var metadata = [item.author, item.date].filter(Boolean).join(" · ");
      if (metadata) content.append(element("p", "blog-meta", metadata));
      if (item.summary) content.append(element("p", null, item.summary));
      if (item.metrics && typeof item.metrics === "object" && !Array.isArray(item.metrics)) {
        var stats = element("div", "card-stats");
        [["likes", "Likes"], ["views", "Views"], ["reads", "Reads"], ["claps", "Claps"]].forEach(function (metric) {
          var count = item.metrics[metric[0]];
          if (Number.isSafeInteger(count) && count >= 0) stats.append(element("span", null, metric[1] + " " + count.toLocaleString()));
        });
        if (stats.childNodes.length) content.append(stats);
      }
      content.append(element("span", "feature-link", "Read post ↗"));
      card.append(content);
      list.append(card);
    });
    root.append(list);
  }

  function markdownContent(text) {
    var content = element("div");
    var parser = window.markdownit({ html: false, linkify: false });
    content.innerHTML = parser.render(text || "");
    content.querySelectorAll("a").forEach(function (anchor) {
      if (/^https?:\/\//i.test(anchor.getAttribute("href"))) {
        anchor.target = "_blank";
        anchor.rel = "noopener noreferrer";
      }
    });
    return content;
  }

  function repositoryBatchLoader() {
    var owners = new Map();
    return function (owner, repository) {
      var key = owner.toLowerCase();
      if (!owners.has(key)) {
        var records = new Map();
        function loadPage(page) {
          return fetch("https://api.github.com/users/" + encodeURIComponent(owner) + "/repos?per_page=100&page=" + page)
            .then(function (response) {
              if (!response.ok) throw new Error("GitHub repositories unavailable");
              return response.json();
            })
            .then(function (data) {
              if (!Array.isArray(data)) throw new Error("Invalid GitHub repositories");
              data.forEach(function (item) {
                if (typeof item.name === "string") records.set(item.name.toLowerCase(), item);
              });
              return data.length === 100 ? loadPage(page + 1) : records;
            });
        }
        owners.set(key, loadPage(1));
      }
      return owners.get(key).then(function (records) {
        var data = records.get(repository.toLowerCase());
        if (!data) throw new Error("GitHub repository unavailable");
        return data;
      });
    };
  }

  function showRepositoryStats(url, body, card, loadRepository, onUpdate) {
    var match = /^https:\/\/github\.com\/([^\/?#]+)\/([^\/?#]+?)(?:\.git)?\/?(?:[?#].*)?$/i.exec(url || "");
    if (!match) return;
    var repository = match[1] + "/" + match[2];
    var cacheKey = "github-stats:" + repository.toLowerCase();
    var cached;
    try { cached = JSON.parse(localStorage.getItem(cacheKey)); } catch (error) { cached = null; }
    var counts = element("div", "card-stats", "Loading GitHub stats...");
    body.append(counts);
    function validStats(stats) {
      return stats && Number.isSafeInteger(stats.stars) && stats.stars >= 0 &&
        Number.isSafeInteger(stats.forks) && stats.forks >= 0;
    }
    function display(stats, stale) {
      counts.textContent = "";
      counts.append(element("span", null, "Stars " + stats.stars.toLocaleString()),
        element("span", null, "Forks " + stats.forks.toLocaleString()));
      if (stale) counts.append(element("span", null, "Cached"));
      if (stats.pushedAt && Number.isFinite(Date.parse(stats.pushedAt))) {
        counts.append(element("span", null, "Pushed " + new Date(stats.pushedAt).toLocaleDateString()));
      }
      if (onUpdate) onUpdate(stats);
      var strength = Math.min(0.25, 0.02 + 0.23 * Math.log2(1 + stats.stars + stats.forks) / Math.log2(51));
      card.style.setProperty("--repository-tint", strength.toFixed(3));
      card.classList.add("has-repository-stats");
    }
    if (validStats(cached)) {
      var fresh = Number.isFinite(cached.time) && Date.now() - cached.time >= 0 && Date.now() - cached.time < 3600000;
      display(cached, !fresh);
      if (fresh && (!loadRepository || Object.prototype.hasOwnProperty.call(cached, "pushedAt"))) return;
    }
    var request = loadRepository ? loadRepository(match[1], match[2]) :
      fetch("https://api.github.com/repos/" + encodeURIComponent(match[1]) + "/" + encodeURIComponent(match[2]))
        .then(function (response) {
          if (!response.ok) throw new Error("GitHub statistics unavailable");
          return response.json();
        });
    request
      .then(function (data) {
        var stats = { stars: data.stargazers_count, forks: data.forks_count, pushedAt: data.pushed_at || null, time: Date.now() };
        if (!validStats(stats)) throw new Error("Invalid GitHub statistics");
        try { localStorage.setItem(cacheKey, JSON.stringify(stats)); } catch (error) { }
        display(stats, false);
      })
      .catch(function () {
        if (!validStats(cached)) counts.textContent = "GitHub stats unavailable";
      });
  }

  function projectDetails(text, subtitle) {
    var details = element("div", "project-details");
    details.tabIndex = 0;
    details.setAttribute("role", "region");
    details.setAttribute("aria-label", "Project details");
    if (subtitle) details.append(element("p", "project-subtitle", subtitle));
    var content = markdownContent(text);
    content.querySelectorAll("h1, h2, h3").forEach(function (heading) {
      var adjusted = element(heading.tagName === "H3" ? "h4" : "h3");
      adjusted.append.apply(adjusted, Array.from(heading.childNodes));
      heading.replaceWith(adjusted);
    });
    content.querySelectorAll("p").forEach(function (paragraph) {
      var nodes = Array.from(paragraph.childNodes);
      var imageNodes = nodes.filter(function (node) { return node.nodeName === "IMG"; });
      if (!imageNodes.length || nodes.some(function (node) {
        return node.nodeName !== "IMG" && (node.nodeType !== Node.TEXT_NODE || node.textContent.trim());
      })) return;
      var figure = element("figure");
      var images = element("div", "project-diagrams");
      var caption = imageNodes[0].title;
      imageNodes.forEach(function (image) {
        var src = image.getAttribute("src");
        var responsive = /\?responsive$/.test(src);
        if (responsive) src = src.replace(/\?responsive$/, "");
        var picture = element("picture");
        if (responsive) {
          [480, 800, 1400].forEach(function (width) {
            var source = element("source");
            source.media = "(max-width: " + width + "px)";
            source.srcset = src.replace(/\.[^.\/]+$/, "-" + width + ".webp");
            picture.append(source);
          });
        }
        image.src = src;
        image.removeAttribute("title");
        image.loading = "lazy";
        picture.append(image);
        var imageLink = link(src, "", "project-diagram-link");
        imageLink.target = "_blank";
        imageLink.rel = "noopener noreferrer";
        imageLink.setAttribute("aria-label", "Open " + image.alt + " in full size");
        imageLink.append(picture);
        images.append(imageLink);
      });
      figure.append(images);
      if (caption) figure.append(element("figcaption", null, caption));
      paragraph.replaceWith(figure);
    });
    details.append.apply(details, Array.from(content.childNodes));
    return details;
  }

  function renderProjects(projects, legacyEngineering) {
    var root = document.getElementById("projects-content");
    if (!Array.isArray(projects)) throw new Error("Projects content must be a list");
    var ids = new Set();
    var linkedDialog;
    var engineering = document.body.getAttribute("data-project-view") === "engineering";
    var loadRepository = engineering ? repositoryBatchLoader() : null;
    var sortMode = "name";
    var sortScheduled = false;
    function sortCards() {
      var grid = root.querySelector(".engineering-project-grid");
      if (!grid) return;
      var active = document.activeElement;
      var cards = Array.from(grid.children);
      cards.sort(function (first, second) {
        var dateDifference = Number(second.dataset.pushedAt || 0) - Number(first.dataset.pushedAt || 0);
        if (sortMode === "recent" && dateDifference) return dateDifference;
        return first.dataset.sortName.localeCompare(second.dataset.sortName, undefined, { sensitivity: "base", numeric: true });
      });
      cards.forEach(function (card) { grid.append(card); });
      if (active && grid.contains(active)) active.focus({ preventScroll: true });
    }
    function scheduleSort() {
      if (sortMode !== "recent" || sortScheduled) return;
      sortScheduled = true;
      requestAnimationFrame(function () {
        sortScheduled = false;
        sortCards();
      });
    }
    if (engineering) {
      document.querySelectorAll('input[name="project-sort"]').forEach(function (input) {
        input.addEventListener("change", function () {
          if (input.checked) {
            sortMode = input.value;
            sortCards();
          }
        });
      });
    }
    projects.forEach(function (item) {
      if (!item.id || ids.has(item.id)) throw new Error("Projects require a unique id");
      ids.add(item.id);
    });
    if (legacyEngineering && legacyEngineering.some(function (item) { return window.location.hash === "#" + item.id; })) {
      window.location.replace("/engineering/" + window.location.hash);
      return;
    }
    var projectGroups = engineering ? new Map([["", projects]]) : groups(projects, "group");
    projectGroups.forEach(function (items, name) {
      var section = element("section", "list-section");
      if (name) section.append(element("h2", "list-heading", name));
      var grid = element("div", engineering ? "project-grid engineering-project-grid" : "project-grid");
      items.forEach(function (item) {
        var card = element("article", "project-card");
        card.id = item.id;
        if (engineering) card.dataset.sortName = item.title;
        if (item.image) {
          var image = element("img", "project-image");
          image.src = item.image;
          image.alt = "";
          image.loading = "lazy";
          card.append(image);
        }
        var body = element("div", "project-body");
        if (item.role) body.append(element("p", "eyebrow", item.role));
        body.append(element("h3", null, item.title), markdownContent(item.summary));
        if (item.url) body.append(link(item.url, item.linkLabel + " ↗", "text-link"));
        if (item.private === true) {
          body.append(element("div", "card-stats", "Private repository until submission"));
        } else {
          showRepositoryStats(item.repository || item.url, body, card, loadRepository, engineering ? function (stats) {
            var pushedAt = Date.parse(stats.pushedAt);
            card.dataset.pushedAt = Number.isFinite(pushedAt) ? pushedAt : "";
            scheduleSort();
          } : null);
        }
        if (item.description) {
          card.classList.add("project-card-clickable");
          var button = element("button", "work-toggle project-toggle", "View details");
          button.type = "button";
          button.setAttribute("aria-haspopup", "dialog");
          button.setAttribute("aria-label", "View details for " + item.title);
          var dialog = element("dialog", "project-dialog");
          dialog.id = item.id + "-dialog";
          button.setAttribute("aria-controls", dialog.id);
          var dialogHeader = element("div", "project-dialog-header");
          var dialogTitle = element("h2", null, item.title);
          dialogTitle.id = item.id + "-dialog-title";
          dialog.setAttribute("aria-labelledby", dialogTitle.id);
          var close = element("button", "project-dialog-close", "Close");
          close.type = "button";
          close.autofocus = true;
          close.addEventListener("click", function () { dialog.close(); });
          dialogHeader.append(dialogTitle, close);
          var details = projectDetails(item.description, item.subtitle);
          dialog.append(dialogHeader, details);
          button.addEventListener("click", function () {
            dialog.showModal();
            dialog.scrollTop = 0;
          });
          card.addEventListener("click", function (event) {
            if (!dialog.contains(event.target) && !event.target.closest("a, button")) button.click();
          });
          dialog.addEventListener("keydown", function (event) {
            if (event.key === "Escape") {
              event.preventDefault();
              dialog.close();
            }
          });
          dialog.addEventListener("close", function () { button.focus(); });
          body.append(button);
          if (window.location.hash === "#" + item.id) linkedDialog = dialog;
        }
        card.append(body);
        if (item.description) card.append(dialog);
        grid.append(card);
        if (window.location.hash === "#" + item.id && !item.description) {
          requestAnimationFrame(function () { card.scrollIntoView(); });
        }
      });
      section.append(grid);
      root.append(section);
    });
    if (engineering) {
      sortCards();
      var engineeringGrid = root.querySelector(".engineering-project-grid");
      if (engineeringGrid && "ResizeObserver" in window) {
        engineeringGrid.classList.add("masonry-ready");
        var cardObserver = new ResizeObserver(function (entries) {
          var gridStyle = getComputedStyle(engineeringGrid);
          var rowHeight = parseFloat(gridStyle.gridAutoRows);
          var spacing = parseFloat(gridStyle.columnGap);
          entries.forEach(function (entry) {
            var span = Math.ceil((entry.target.getBoundingClientRect().height + spacing) / rowHeight);
            entry.target.style.gridRowEnd = "span " + span;
          });
        });
        Array.from(engineeringGrid.children).forEach(function (card) { cardObserver.observe(card); });
      }
    }
    if (linkedDialog) linkedDialog.showModal();
  }

  function renderPublications(publications) {
    var root = document.getElementById("publications-content");
    if (!Array.isArray(publications)) throw new Error("Publications content must be a list");
    var citationIndex = 0;
    groups(publications, "year").forEach(function (items, year) {
      var section = element("section", "list-section");
      section.append(element("h2", "list-heading", String(year)));
      items.forEach(function (item) {
        var entry = element("article", "publication");
        if (item.id) entry.id = item.id;
        var content = element("div");
        entry.append(element("span", "publication-type", item.type));
        content.append(element("h3", null, item.title), element("p", null, item.authors), element("p", "publication-venue", item.venue));
        if (item.url || item.arxiv || item.project_page || item.research_project) {
          var links = element("div", "publication-links");
          if (item.url) links.append(link(item.url, item.linkLabel + " ↗", "text-link"));
          if (item.arxiv) links.append(link(item.arxiv, "arXiv ↗", "text-link"));
          if (item.project_page) links.append(link(item.project_page, "Project page ↗", "text-link"));
          if (item.research_project) links.append(link("/projects/#" + item.research_project, "Research ↗", "text-link"));
          content.append(links);
        }
        if (item.bibtex) {
          var button = element("button", "publication-toggle");
          var details = element("div", "publication-details");
          details.id = "publication-bibtex-" + citationIndex++;
          var pre = element("pre");
          pre.append(element("code", null, item.bibtex));
          details.append(pre);
          content.append(button, details);
          enableExpansion(entry, button, details, "BibTeX", false);
        }
        entry.append(content);
        section.append(entry);
        if (item.id && window.location.hash === "#" + item.id) {
          requestAnimationFrame(function () { entry.scrollIntoView(); });
        }
      });
      root.append(section);
    });
  }

  function renderTeaching(items) {
    var root = document.getElementById("teaching-content");
    if (!Array.isArray(items)) throw new Error("Experience content must be a list");
    var ids = new Set();
    items.forEach(function (item) {
      if (!item.id || ids.has(item.id) || !item.year || (item.institution != null && typeof item.institution !== "string")) {
        throw new Error("Experience entries require a unique id and year, and an institution must be text if provided");
      }
      if (item.still_working != null && typeof item.still_working !== "boolean") {
        throw new Error("Experience still_working must be a boolean if provided");
      }
      ids.add(item.id);
    });
    [true, false].forEach(function (current) {
      var sectionItems = items.filter(function (item) { return (item.still_working === true) === current; });
      if (!sectionItems.length) return;
      var section = element("section", "list-section");
      section.append(element("h2", "list-heading", current ? "Current" : "Past"));
      groups(sectionItems, "institution").forEach(function (institutionItems, institution) {
        var institutionSection = element("section", "institution-section");
        if (institution && institution.trim()) institutionSection.append(element("h3", "institution-heading", institution));
        institutionItems.forEach(function (item) {
          var card = element("article", "teaching-card");
          card.id = item.id;
          var imageContainer;
          if (item.image) {
            imageContainer = element("div", "teaching-image");
            var image = element("img");
            image.src = item.image;
            image.alt = "";
            image.loading = "lazy";
            imageContainer.append(image);
          } else {
            card.classList.add("teaching-card-no-image");
          }
          var body = element("div", "teaching-body");
          var heading = element("h4", null, item.title);
          var summary = markdownContent(item.summary);
          summary.className = "work-description";
          body.append(heading);
          if (item.period) body.append(element("p", "work-period", item.period));
          if (item.summary) body.append(summary);
          var button = element("button", "work-toggle", "Show details");
          var details = element("div", "work-details");
          details.id = item.id + "-details";
          var hasDetails = Boolean(item.description);
          if (hasDetails) body.append(button);
          if (item.description) {
            details.append(markdownContent(item.description));
          }
          var initiallyExpanded = window.location.hash === "#" + item.id;
          if (hasDetails) enableExpansion(card, button, details, "details", initiallyExpanded);
          if (imageContainer) card.append(imageContainer);
          card.append(body);
          if (hasDetails) card.append(details);
          institutionSection.append(card);
          if (initiallyExpanded) {
            requestAnimationFrame(function () { card.scrollIntoView(); });
          }
        });
        section.append(institutionSection);
      });
      root.append(section);
    });
  }

  var renderers = { home: renderHome, bio: renderBio, projects: renderProjects, publications: renderPublications, teaching: renderTeaching, blog: renderBlog };
  var render = renderers[document.body.dataset.page];
  if (!render) return;

  var contentUrls = { bio: "/data/bio.yaml", teaching: "/data/experience.yaml", publications: "/data/publications.yaml", projects: document.body.dataset.projectView === "engineering" ? "/data/engineering.yaml" : "/data/research.yaml", blog: "/data/blog.yaml" };
  var contentUrl = contentUrls[document.body.dataset.page] || "/data/site.yaml";
  function loadContent(url) {
    return fetch(url, { cache: "no-cache" }).then(function (response) {
      if (!response.ok) throw new Error("Content request failed: " + response.status);
      return response.text().then(function (text) { return window.jsyaml.load(text, { schema: window.jsyaml.JSON_SCHEMA }); });
    });
  }
  var content;
  if (document.body.dataset.page === "bio") {
    content = Promise.all([loadContent(contentUrl), loadContent("/data/site.yaml")]);
  } else if (document.body.dataset.page === "projects" && document.body.dataset.projectView !== "engineering" && window.location.hash) {
    content = Promise.all([loadContent(contentUrl), loadContent("/data/engineering.yaml")]);
  } else {
    content = loadContent(contentUrl).then(function (data) { return [data]; });
  }
  content
    .then(function (data) { render.apply(null, data); })
    .catch(function (error) {
      console.error("Could not load site content:", error);
      var message = document.getElementById("data-error");
      message.textContent = "The page content could not be loaded. Please reload the page or try again later.";
      message.hidden = false;
    });
}());
