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
      pinned = details.hidden;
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
      ["source", "author", "date", "description", "image"].forEach(function (field) {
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
      if (item.description) content.append(element("p", null, item.description));
      content.append(element("span", "feature-link", "Read post ↗"));
      card.append(content);
      list.append(card);
    });
    root.append(list);
  }

  function appendParts(target, parts) {
    parts.forEach(function (part) {
      var node = document.createTextNode(part.text);
      if (part.strong) {
        var strong = element("strong");
        strong.append(node);
        node = strong;
      }
      if (part.href) {
        var anchor = link(part.href, "", "");
        anchor.append(node);
        node = anchor;
      }
      target.append(node);
    });
  }

  function projectList(items) {
    var list = element("ol");
    items.forEach(function (item) {
      var listItem = element("li");
      appendParts(listItem, item.parts);
      if (item.items) listItem.append(projectList(item.items));
      list.append(listItem);
    });
    return list;
  }

  function projectDetails(data) {
    var details = element("div", "project-details");
    details.tabIndex = 0;
    details.setAttribute("role", "region");
    details.setAttribute("aria-label", "Project details");
    details.append(element("p", "project-subtitle", data.subtitle));
    data.blocks.forEach(function (block) {
      if (block.type === "heading") {
        if (block.level !== 2 && block.level !== 3) throw new Error("Invalid project heading level");
        details.append(element(block.level === 2 ? "h3" : "h4", null, block.text));
      } else if (block.type === "paragraph") {
        var paragraph = element("p");
        appendParts(paragraph, block.parts);
        details.append(paragraph);
      } else if (block.type === "list") {
        details.append(projectList(block.items));
      } else if (block.type === "links") {
        var links = element("div", "project-detail-links");
        block.links.forEach(function (item) { links.append(link(item.url, item.label + " ↗", "text-link")); });
        details.append(links);
      } else if (block.type === "figure") {
        var figure = element("figure");
        var images = element("div", "project-diagrams");
        block.images.forEach(function (item) {
          var picture = element("picture");
          (item.sources || []).forEach(function (itemSource) {
            var source = element("source");
            source.media = itemSource.media;
            source.srcset = itemSource.srcset;
            picture.append(source);
          });
          var image = element("img");
          image.src = item.src;
          image.alt = item.alt;
          image.loading = "lazy";
          picture.append(image);
          var imageLink = link(item.src, "", "project-diagram-link");
          imageLink.target = "_blank";
          imageLink.rel = "noopener noreferrer";
          imageLink.setAttribute("aria-label", "Open " + item.alt + " in full size");
          imageLink.append(picture);
          images.append(imageLink);
        });
        figure.append(images);
        if (block.caption) figure.append(element("figcaption", null, block.caption));
        details.append(figure);
      } else {
        throw new Error("Unknown project detail block: " + block.type);
      }
    });
    return details;
  }

  function renderProjects(projects) {
    var root = document.getElementById("projects-content");
    if (!Array.isArray(projects)) throw new Error("Projects content must be a list");
    var ids = new Set();
    var linkedDialog;
    projects.forEach(function (item) {
      if (!item.id || ids.has(item.id)) throw new Error("Projects require a unique id");
      ids.add(item.id);
    });
    groups(projects, "group").forEach(function (items, name) {
      var section = element("section", "list-section");
      section.append(element("h2", "list-heading", name));
      var grid = element("div", "project-grid");
      items.forEach(function (item) {
        var card = element("article", "project-card");
        card.id = item.id;
        if (item.image) {
          var image = element("img", "project-image");
          image.src = item.image;
          image.alt = "";
          image.loading = "lazy";
          card.append(image);
        } else {
          card.append(element("div", "project-art", "✳"));
        }
        var body = element("div", "project-body");
        if (item.role) body.append(element("p", "eyebrow", item.role));
        body.append(element("h3", null, item.title), element("p", null, item.description));
        if (item.url) body.append(link(item.url, item.linkLabel + " ↗", "text-link"));
        if (item.details) {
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
          var details = projectDetails(item.details);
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
        if (item.details) card.append(dialog);
        grid.append(card);
      });
      section.append(grid);
      root.append(section);
    });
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
        var content = element("div");
        entry.append(element("span", "publication-type", item.type));
        content.append(element("h3", null, item.title), element("p", null, item.authors), element("p", "publication-venue", item.venue));
        if (item.url || item.arxiv) {
          var links = element("div", "publication-links");
          if (item.url) links.append(link(item.url, item.linkLabel + " ↗", "text-link"));
          if (item.arxiv) links.append(link(item.arxiv, "arXiv ↗", "text-link"));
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
      });
      root.append(section);
    });
  }

  function renderTeaching(items) {
    var root = document.getElementById("teaching-content");
    if (!Array.isArray(items)) throw new Error("Working content must be a list");
    var ids = new Set();
    items.forEach(function (item) {
      if (!item.id || ids.has(item.id) || !item.year || typeof item.institution !== "string" || !item.institution.trim()) {
        throw new Error("Working entries require a unique id, year and institution");
      }
      ids.add(item.id);
    });
    groups(items, "year").forEach(function (yearItems, year) {
      var section = element("section", "list-section");
      section.append(element("h2", "list-heading", String(year)));
      groups(yearItems, "institution").forEach(function (institutionItems, institution) {
        var institutionSection = element("section", "institution-section");
        institutionSection.append(element("h3", "institution-heading", institution));
        institutionItems.forEach(function (item) {
          var card = element("article", "teaching-card");
          card.id = item.id;
          var imageContainer = element("div", "teaching-image");
          var image = element("img");
          image.src = item.image;
          image.alt = "";
          image.loading = "lazy";
          imageContainer.append(image);
          var body = element("div", "teaching-body");
          body.append(element("p", "eyebrow", item.type));
          var heading = element("h4", null, item.title);
          body.append(heading, element("p", null, item.description));
          var button = element("button", "work-toggle", "Show details");
          var details = element("div", "work-details");
          details.id = item.id + "-details";
          body.append(button);
          if (item.introduction) {
            details.append(element("h5", null, "Introduction"), element("p", null, item.introduction));
          }
          if (item.content && item.content.length) {
            details.append(element("h5", null, "Content"));
            item.content.forEach(function (paragraph) { details.append(element("p", null, paragraph)); });
          }
          if (item.resources && item.resources.length) {
            details.append(element("h5", null, "Resources"));
            var resources = element("ul", "work-resources");
            item.resources.forEach(function (resource) {
              var resourceItem = element("li");
              resourceItem.append(element("span", null, resource.title));
              var resourceLinks = element("div", "teaching-links");
              resource.links.forEach(function (resourceLink) {
                resourceLinks.append(link(resourceLink.url, resourceLink.label + " ↗", "text-link"));
              });
              resourceItem.append(resourceLinks);
              resources.append(resourceItem);
            });
            details.append(resources);
          }
          var initiallyExpanded = window.location.hash === "#" + item.id;
          enableExpansion(card, button, details, "details", initiallyExpanded);
          card.append(imageContainer, body, details);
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

  var renderers = { home: renderHome, projects: renderProjects, publications: renderPublications, teaching: renderTeaching, blog: renderBlog };
  var render = renderers[document.body.dataset.page];
  if (!render) return;

  var contentUrls = { teaching: "/data/work.json", publications: "/data/publications.json", projects: "/data/projects.json", blog: "/data/blog.json" };
  var contentUrl = contentUrls[document.body.dataset.page] || "/data/site.json?v=3";
  fetch(contentUrl, { cache: "no-cache" })
    .then(function (response) {
      if (!response.ok) throw new Error("Content request failed: " + response.status);
      return response.json();
    })
    .then(render)
    .catch(function (error) {
      console.error("Could not load site content:", error);
      var message = document.getElementById("data-error");
      message.textContent = "The page content could not be loaded. Please reload the page or try again later.";
      message.hidden = false;
    });
}());
