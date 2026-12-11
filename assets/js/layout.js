(function () {
  "use strict";

  fetch("/components/layout.html", { cache: "no-cache" })
    .then(function (response) {
      if (!response.ok) throw new Error("Layout request failed: " + response.status);
      return response.text();
    })
    .then(function (html) {
      var layout = new DOMParser().parseFromString(html, "text/html");
      ["header", "footer"].forEach(function (part) {
        var target = document.querySelector('[data-layout="' + part + '"]');
        var template = layout.getElementById("site-" + part);
        if (!target || !template) throw new Error("Missing layout part: " + part);
        target.replaceChildren(template.content.cloneNode(true));
      });
      var section = document.body.dataset.section;
      var active = document.querySelector('.nav-links a[data-section="' + section + '"]');
      if (active) active.setAttribute("aria-current", "page");
    })
    .catch(function (error) {
      console.error("Could not load site layout:", error);
      var target = document.querySelector('[data-layout="header"]');
      if (target) {
        var message = document.createElement("p");
        message.className = "layout-error";
        message.setAttribute("role", "alert");
        message.textContent = "The navigation could not be loaded. Please reload the page.";
        target.append(message);
      }
    });
}());
