// Parts of the page WriteDocs has no setting for (design board, Dec 22):
// - the home page's dark header, which turns light once you scroll (the
//   colors are in homepage.css);
// - the product name in the breadcrumb: Docs > Visual KPI > ...;
// - the fold-out "On this page" list under the title, where the window is too
//   narrow for the column on the right (theme.css shows it).
// WriteDocs loads every .js file on every page, and pages swap without a
// reload, so each part checks whether it is already in place.
(function () {
  if (window.__tpChrome) return;
  window.__tpChrome = true;

  function header() {
    var bar = document.querySelector(".wd-topbar");
    if (bar) bar.classList.toggle("tp-scrolled", window.scrollY > 8);
  }

  function breadcrumb() {
    var home = document.querySelector(".wd-breadcrumb-home");
    if (!home || home.dataset.tpDone) return;
    home.dataset.tpDone = "true";
    home.textContent = "Docs";
    home.removeAttribute("aria-label");
    var tab = document.querySelector(".wd-topbar-tabs a.wd-tab-link.active");
    if (!tab || tab.getAttribute("href") === home.getAttribute("href")) return;
    // A copy of the first crumb, so it keeps its arrow and its styles
    var first = home.closest("li");
    var product = first.cloneNode(true);
    var link = product.querySelector("a");
    link.classList.remove("wd-breadcrumb-home");
    link.href = tab.getAttribute("href");
    link.textContent = tab.textContent.trim();
    first.after(product);
  }

  function onThisPage() {
    var list = document.querySelector(".wd-toc ul");
    var title = document.querySelector(".wd-article-header");
    if (!list || !title || document.querySelector(".tp-toc")) return;
    var fold = document.createElement("details");
    fold.className = "tp-toc";
    var label = document.createElement("summary");
    label.textContent = "On this page";
    var copy = document.createElement("ul");
    list.querySelectorAll(".wd-toc-item").forEach(function (item) {
      var from = item.querySelector("a");
      var line = document.createElement("li");
      if (!item.classList.contains("wd-toc-level-2")) line.className = "tp-toc-sub";
      var link = document.createElement("a");
      link.className = "tp-toc-link";
      link.href = from.getAttribute("href");
      link.textContent = from.textContent;
      line.append(link);
      copy.append(line);
    });
    fold.append(label, copy);
    title.after(fold);
  }

  function run() {
    header();
    breadcrumb();
    onThisPage();
  }

  run();
  window.addEventListener("scroll", header, { passive: true });
  document.addEventListener("astro:after-swap", run);
  document.addEventListener("astro:page-load", run);
})();
