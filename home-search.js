// Home page (index.mdx): the search field opens the site search, and
// "ask the AI assistant" opens Ask AI. WriteDocs 2.0 loads every .js file
// in the project on every page, and pages swap without a reload, so this
// listens once, on the document.
(function () {
  if (window.__tpHomeSearch) return;
  window.__tpHomeSearch = true;

  document.addEventListener("click", function (event) {
    var search = event.target.closest("[data-tph-search]");
    if (search) {
      var trigger = document.querySelector("[data-search-trigger]");
      if (trigger) trigger.click();
      return;
    }

    var ask = event.target.closest("[data-tph-ask]");
    if (ask) {
      if (window.DocsBotAI && typeof window.DocsBotAI.open === "function") {
        window.DocsBotAI.open();
      } else {
        var trigger2 = document.querySelector("[data-search-trigger]");
        if (trigger2) trigger2.click();
      }
    }
  });
})();
