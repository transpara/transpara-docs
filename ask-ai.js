// Ask AI button (the DocsBot widget). theme.css styles the button itself
// through the part DocsBot exposes; this puts the brand AI icon (the
// design system's brand/module-icons, on-light, 16px weight; never a library
// sparkle) in place of the image uploaded to DocsBot, and leaves only the
// icon on phones, as on the board. The icon and label sit inside the widget's
// shadow root, which page CSS can't reach, so a small style is added there.
// WriteDocs 2.0 loads every .js file on every page; the widget survives page
// swaps, so the style is added once.
(function () {
  if (window.__tpAskAi) return;
  window.__tpAskAi = true;

  var ICON =
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E" +
    "%3Cpath d='M28 15 Q30.6 29.4 43.5 34 Q30.6 38.6 28 53 Q25.4 38.6 12.5 34 Q25.4 29.4 28 15 Z' " +
    "fill='none' stroke='%2314181A' stroke-width='4' stroke-linecap='round' stroke-linejoin='round'/%3E" +
    "%3Cpath d='M46.5 11 Q47.8 16.6 53.5 18 Q47.8 19.4 46.5 25 Q45.2 19.4 39.5 18 Q45.2 16.6 46.5 11 Z' " +
    "fill='%2370B102'/%3E%3C/svg%3E\")";

  var STYLE =
    ".floating-button-icon{width:20px;height:20px}" +
    ".floating-button:not(.is-open) .floating-button-icon{background:" + ICON + " center/contain no-repeat}" +
    ".floating-button .floating-button-icon--open{opacity:0!important}" +
    ".floating-button-label{margin-left:8px}" +
    "@media (max-width:520px){.floating-button-label{display:none}}";

  function style(root) {
    var shadow = root && root.shadowRoot;
    if (!shadow || shadow.getElementById("tp-ask-ai")) return !!shadow;
    var el = document.createElement("style");
    el.id = "tp-ask-ai";
    el.textContent = STYLE;
    shadow.appendChild(el);
    return true;
  }

  // DocsBot loads after the page, so look for it every 200ms for up to 30s
  function watch() {
    var tries = 0;
    (function look() {
      if (style(document.getElementById("docsbotai-root"))) return;
      if (++tries < 150) setTimeout(look, 200);
    })();
  }

  watch();
  // A page swap can bring a fresh widget root; style it too
  document.addEventListener("astro:page-load", watch);
})();
