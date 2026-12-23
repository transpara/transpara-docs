// Search (design board, "Search dropdown" and "Results page").
// Results hang from the search box as you type, with nothing darkening the
// page. Up and Down move through them, Enter opens the chosen one, Enter with
// none chosen opens /search/ (search.mdx), Esc closes. On phones the panel
// fills the screen.
//
// It replaces WriteDocs' own search window but reads the same index: Pagefind,
// written to /pagefind/ by the published build only, so `writedocs dev` shows
// a "not available in this preview" line instead of results. If the header
// ever loses WriteDocs' [data-search-trigger] button, only the header box
// goes; the home page's box and /search/ keep working.
//
// WriteDocs loads every .js file on every page, and pages swap without a
// reload, so listeners sit on the document and mount() runs after each swap.
(function () {
  if (window.__tpSearch) return;
  window.__tpSearch = true;

  var RESULTS_URL = "/search/";
  var IN_DROPDOWN = 5;
  var PER_PAGE = 20;
  var PRODUCTS = ["Transpara platform", "Visual KPI"];
  var PRODUCT_KEY = "tp-search-product";
  var phone = window.matchMedia("(max-width: 860px)");

  /* Small helpers ------------------------------------------------------- */
  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (name) {
      node.setAttribute(name, attrs[name]);
    });
    (children || []).forEach(function (child) {
      node.append(child);
    });
    return node;
  }

  function icon(name) {
    return el("span", { class: "tp-i tp-i-" + name, "aria-hidden": "true" });
  }

  function resultsHref(term) {
    return RESULTS_URL + (term ? "?q=" + encodeURIComponent(term) : "");
  }

  function countText(n) {
    return n + (n === 1 ? " result" : " results");
  }

  /* The index ----------------------------------------------------------- */
  var loading = null;
  function pagefind() {
    if (!loading) {
      loading = import(new URL("/pagefind/pagefind.js", location.href).href)
        .then(function (mod) {
          return Promise.resolve(mod.init()).then(function () {
            return mod;
          });
        })
        .catch(function () {
          loading = null; // a dropped connection gets another try
          return null;
        });
    }
    return loading;
  }

  /* One result: title, product, where it sits, a line or two of preview --- */
  function markMatches(node, text, term) {
    var words = term
      .split(/\s+/)
      .filter(function (w) {
        return w.length > 1;
      })
      .map(function (w) {
        return w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      });
    if (!words.length) return node.append(text);
    text.split(new RegExp("(" + words.join("|") + ")", "ig")).forEach(function (part, i) {
      if (part) node.append(i % 2 ? el("mark", {}, [part]) : part);
    });
  }

  function cutStart(node, length) {
    while (length > 0 && node.firstChild) {
      var first = node.firstChild;
      var size = first.textContent.length;
      if (size <= length) first.remove();
      else first.textContent = first.textContent.slice(length);
      length -= size;
    }
  }

  function productOf(data) {
    var first = ((data.meta && data.meta.section) || "").split(" › ")[0];
    return PRODUCTS.indexOf(first) < 0 ? "" : first;
  }

  function resultLink(data, term) {
    var section = (data.meta && data.meta.section) || "";
    var product = productOf(data);
    var where = product ? section.split(" › ").slice(1).join(" › ") : section;
    var link = el("a", { class: "tp-r", href: data.url });
    var title = el("b", {});
    markMatches(title, (data.meta && data.meta.title) || data.url, term);
    link.append(title);
    if (product) link.append(el("span", { class: "tp-r-kind" }, [product]));
    if (where) link.append(el("span", { class: "tp-r-where" }, [where]));
    var preview = el("span", { class: "tp-r-snip" });
    // WriteDocs indexes the section as the page's last words; it is already
    // shown above, so it is cut from the end of the preview. Pagefind's
    // excerpt is escaped text with <mark> around the matches.
    // The same goes for the page's title, its first words.
    var tail = section ? " " + section + "." : "";
    var excerpt = data.excerpt || "";
    if (tail && excerpt.endsWith(tail)) excerpt = excerpt.slice(0, -tail.length);
    preview.innerHTML = excerpt;
    var head = title.textContent + ". ";
    if (preview.textContent.startsWith(head)) cutStart(preview, head.length);
    link.append(preview);
    return link;
  }

  /* Ask AI --------------------------------------------------------------- */
  // DocsBot loads a moment after the page, and not at all when blocked
  function botReady() {
    return !!window.DocsBotAI && typeof window.DocsBotAI.addUserMessage === "function";
  }

  function askAi(question) {
    if (!botReady()) return;
    if (question) window.DocsBotAI.addUserMessage(question, true);
    else window.DocsBotAI.open();
  }

  function askRow() {
    return el("button", { type: "button", class: "tp-ask", "data-tp-ask": "" }, [
      el("span", { class: "tp-ask-dot" }, [icon("ai")]),
      el("span", { class: "tp-ask-txt" }, ["Ask AI: ", el("b", {})]),
      icon("arrow"),
    ]);
  }

  function setAskRow(row, term) {
    row.querySelector("b").textContent = term;
    row.hidden = !term || !botReady();
    if (row.hidden && term) {
      clearTimeout(row.tpWait);
      row.tpWait = setTimeout(function () {
        if (row.isConnected) setAskRow(row, row.querySelector("b").textContent);
      }, 500);
    }
  }

  /* The dropdown --------------------------------------------------------- */
  var panel = null; // this page's panel; ClientRouter replaces the body
  var form = null; // the box it hangs from
  var active = -1;
  var turn = 0;

  function $(selector) {
    return panel.querySelector(selector);
  }

  function isOpen() {
    return !!panel && !panel.hidden;
  }

  function options() {
    return Array.from(panel.querySelectorAll(".tp-r"));
  }

  function buildPanel() {
    var input = el("input", {
      type: "text",
      name: "q",
      placeholder: "Search the documentation",
      "aria-label": "Search the documentation",
      autocomplete: "off",
      autocapitalize: "off",
      spellcheck: "false",
      enterkeyhint: "search",
    });
    panel = el("div", { class: "tp-dd", role: "group", "aria-label": "Search results" }, [
      el("form", { class: "tp-dd-in", action: RESULTS_URL, role: "search", "data-tp-search": "" }, [
        icon("search"),
        input,
        el("button", { type: "button", class: "tp-dd-x" }, ["Cancel"]),
      ]),
      el("div", { class: "tp-dd-res" }, [
        askRow(),
        el("div", { class: "tp-dd-label", "aria-hidden": "true" }, ["Documentation"]),
        el("div", { id: "tp-dd-list", role: "listbox", "aria-label": "Documentation" }),
        el("p", { class: "tp-dd-msg", role: "status" }),
      ]),
      el("a", { class: "tp-dd-all", href: RESULTS_URL }, [el("span", {}), el("kbd", {}, ["Enter"])]),
    ]);
    panel.hidden = true;
  }

  function ownInput() {
    return $(".tp-dd-in input");
  }

  // The box being typed in: the panel's own on phones, the page's elsewhere
  function liveInput() {
    return phone.matches ? ownInput() : form.querySelector("input");
  }

  function place() {
    if (!isOpen()) return;
    if (phone.matches) {
      panel.removeAttribute("style");
      return;
    }
    var box = form.getBoundingClientRect();
    var page = document.documentElement.clientWidth;
    var width = Math.min(Math.max(box.width, 560), page - 40);
    var left = Math.max(20, box.right > page / 2 + width / 2 ? box.right - width : box.left);
    var top = box.bottom + 6;
    panel.style.left = left + "px";
    panel.style.top = top + "px";
    panel.style.width = width + "px";
    panel.style.maxHeight = Math.max(260, window.innerHeight - top - 16) + "px";
  }

  // The home page's box has scrolled away under the header: nothing to hang from
  function onScroll() {
    if (!isOpen() || phone.matches) return;
    var bar = document.querySelector(".wd-topbar");
    if (!form.closest(".wd-topbar") && bar && form.getBoundingClientRect().bottom < bar.getBoundingClientRect().bottom) close();
    else place();
  }

  function open(from) {
    if (!panel || !panel.isConnected) buildPanel();
    form = from;
    // Next to its box, so Tab goes from the box into the results. On phones,
    // at the end of the page, above everything
    if (phone.matches) document.body.append(panel);
    else form.after(panel);
    panel.hidden = false;
    document.documentElement.classList.toggle("tp-dd-full", phone.matches);
    form.classList.add("tp-open");
    place();
    if (phone.matches) {
      ownInput().value = form.querySelector("input").value;
      ownInput().focus();
    }
    liveInput().setAttribute("aria-expanded", "true");
  }

  function close() {
    if (!isOpen()) return;
    turn++;
    // The same words stay in the page's box
    if (phone.matches) form.querySelector("input").value = ownInput().value;
    panel.hidden = true;
    form.classList.remove("tp-open");
    document.documentElement.classList.remove("tp-dd-full");
    var input = form.querySelector("input");
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
    active = -1;
  }

  function setActive(index) {
    var list = options();
    active = Math.max(-1, Math.min(index, list.length - 1));
    list.forEach(function (option, i) {
      option.setAttribute("aria-selected", i === active ? "true" : "false");
    });
    var input = liveInput();
    if (active < 0) return input.removeAttribute("aria-activedescendant");
    input.setAttribute("aria-activedescendant", list[active].id);
    list[active].scrollIntoView({ block: "nearest" });
  }

  function show(term, entries, total, message) {
    var list = $("#tp-dd-list");
    list.replaceChildren.apply(
      list,
      entries.map(function (data, i) {
        var link = resultLink(data, term);
        link.id = "tp-dd-" + i;
        link.setAttribute("role", "option");
        link.setAttribute("aria-selected", "false");
        link.tabIndex = -1;
        return link;
      })
    );
    $(".tp-dd-label").hidden = !entries.length;
    var note = $(".tp-dd-msg");
    note.textContent = message || countText(total);
    note.classList.toggle("tp-sr", !message);
    var all = $(".tp-dd-all");
    all.hidden = !entries.length;
    all.href = resultsHref(term);
    all.firstChild.textContent = total === 1 ? "See the result" : "See all " + countText(total);
    setAskRow($(".tp-ask"), term);
    setActive(-1);
    place();
  }

  function search(from) {
    var term = from.value.trim();
    var mine = ++turn;
    if (!term) {
      // Nothing to show: phones keep the full panel, with the box in it
      if (!phone.matches) close();
      else if (isOpen()) show("", [], 0, "Type to search the documentation.");
      return;
    }
    pagefind().then(function (index) {
      if (mine !== turn) return;
      if (!index) {
        ready();
        return show(term, [], 0, "Search isn't available in this preview.");
      }
      return index.debouncedSearch(term, {}, 120).then(function (found) {
        if (!found || mine !== turn) return;
        return Promise.all(
          found.results.slice(0, IN_DROPDOWN).map(function (r) {
            return r.data();
          })
        ).then(function (entries) {
          if (mine !== turn) return;
          ready();
          show(term, entries, found.results.length, entries.length ? "" : "No results for “" + term + "”.");
        });
      });
    });

    function ready() {
      if (!isOpen()) open(from.closest("form"));
    }
  }

  /* The results page (search.mdx) ---------------------------------------- */
  var pageTurn = 0;

  function resultsPage() {
    return document.querySelector(".tp-results");
  }

  function savedProduct() {
    try {
      return localStorage.getItem(PRODUCT_KEY) || "";
    } catch (e) {
      return "";
    }
  }

  function runPage(limit) {
    var root = resultsPage();
    if (!root) return;
    var term = root.querySelector("input").value.trim();
    var product = root.querySelector("select").value;
    var list = root.querySelector(".tp-results-list");
    var count = root.querySelector(".tp-results-count");
    var more = root.querySelector(".tp-results-more");
    var row = root.querySelector(".tp-ask");
    if (!row) {
      row = askRow();
      list.before(row);
    }
    limit = limit || PER_PAGE;
    var mine = ++pageTurn;
    setAskRow(row, term);
    if (!term) {
      list.replaceChildren();
      more.hidden = true;
      count.textContent = "Type to search the documentation.";
      return;
    }
    pagefind().then(function (index) {
      if (mine !== pageTurn) return;
      if (!index) {
        list.replaceChildren();
        more.hidden = true;
        count.textContent = "Search isn't available in this preview.";
        return;
      }
      return index.debouncedSearch(term, {}, 120).then(function (found) {
        if (!found || mine !== pageTurn) return;
        // The product is known only from each result's own data, so a chosen
        // product loads them all; "All products" loads what it shows
        var wanted = product ? found.results : found.results.slice(0, limit);
        return Promise.all(
          wanted.map(function (r) {
            return r.data();
          })
        ).then(function (entries) {
          if (mine !== pageTurn) return;
          if (product)
            entries = entries.filter(function (data) {
              return productOf(data) === product;
            });
          var total = product ? entries.length : found.results.length;
          list.replaceChildren.apply(
            list,
            entries.slice(0, limit).map(function (data) {
              return el("li", {}, [resultLink(data, term)]);
            })
          );
          count.textContent = total ? countText(total) : "No results for “" + term + "”" + (product ? " in " + product : "") + ".";
          more.hidden = total <= limit;
          more.onclick = function () {
            runPage(limit + PER_PAGE);
          };
        });
      });
    });
  }

  function saveQuery(term) {
    // Astro's router keeps its own notes in history.state
    history.replaceState(history.state, "", resultsHref(term));
  }

  /* Each page ------------------------------------------------------------ */
  function mount() {
    // The header's box takes the place of WriteDocs' button, which only
    // opens its window
    var trigger = document.querySelector("[data-search-trigger]");
    if (trigger && !document.querySelector(".tp-box")) {
      var mac = /Mac|iPhone|iPad/.test(navigator.userAgent);
      trigger.before(
        el("form", { class: "tp-box", action: RESULTS_URL, role: "search", "data-tp-search": "" }, [
          icon("search"),
          el("input", {
            type: "text",
            name: "q",
            placeholder: "Search",
            "aria-label": "Search the documentation",
            autocomplete: "off",
            autocapitalize: "off",
            spellcheck: "false",
            enterkeyhint: "search",
          }),
          el("kbd", { "aria-hidden": "true" }, [mac ? "⌘ K" : "Ctrl K"]),
        ])
      );
      trigger.hidden = true;
    }
    document.querySelectorAll("[data-tp-search] input").forEach(function (input) {
      if (input.hasAttribute("role")) return;
      input.setAttribute("role", "combobox");
      input.setAttribute("aria-autocomplete", "list");
      input.setAttribute("aria-expanded", "false");
      input.setAttribute("aria-controls", "tp-dd-list");
    });

    var root = resultsPage();
    if (root && !root.dataset.ready) {
      root.dataset.ready = "true";
      // The page belongs to no tab; WriteDocs marks the first one
      document.querySelectorAll(".wd-topbar-tabs [aria-current]").forEach(function (tab) {
        tab.removeAttribute("aria-current");
        tab.classList.remove("active");
      });
      root.querySelector("input").value = new URLSearchParams(location.search).get("q") || "";
      var product = savedProduct();
      if (PRODUCTS.indexOf(product) >= 0) root.querySelector("select").value = product;
      runPage();
    }
  }

  // Where Ctrl K goes: the results page's box, the home page's while the
  // header's is hidden, the header's everywhere else
  function currentBox() {
    var boxes = document.querySelectorAll(".tp-results form, .tp-box, .tph-search");
    return Array.from(boxes).find(function (box) {
      return box.offsetParent && getComputedStyle(box).visibility !== "hidden";
    });
  }

  /* Events --------------------------------------------------------------- */
  document.addEventListener("focusin", function (event) {
    if (event.target.closest("[data-tp-search], .tp-results form")) pagefind();
  });

  document.addEventListener("input", function (event) {
    var box = event.target.closest("[data-tp-search]");
    if (box) {
      if (box.classList.contains("tp-dd-in")) search(event.target);
      else if (phone.matches) openOnPhone(box);
      else search(event.target);
    } else if (event.target.closest(".tp-results form")) {
      saveQuery(event.target.value.trim());
      runPage();
    }
  });

  document.addEventListener("change", function (event) {
    if (!event.target.closest(".tp-results select")) return;
    try {
      localStorage.setItem(PRODUCT_KEY, event.target.value);
    } catch (e) {}
    runPage();
  });

  function openOnPhone(box) {
    open(box);
    search(ownInput());
  }

  document.addEventListener("click", function (event) {
    var ask = event.target.closest("[data-tp-ask]");
    if (ask) {
      var question = ask.classList.contains("tp-ask") ? ask.querySelector("b").textContent : "";
      close();
      return askAi(question);
    }
    if (event.target.closest(".tp-dd-x")) return close();
    if (event.target.closest(".tp-dd a")) return close();
    var box = event.target.closest("[data-tp-search]");
    if (!box || box.classList.contains("tp-dd-in") || event.target.closest("button")) return;
    if (phone.matches) return openOnPhone(box);
    var input = box.querySelector("input");
    input.focus();
    if (!isOpen()) search(input);
  });

  document.addEventListener("pointerdown", function (event) {
    if (isOpen() && !phone.matches && !panel.contains(event.target) && !form.contains(event.target)) close();
  });

  document.addEventListener("focusout", function (event) {
    var to = event.relatedTarget;
    if (isOpen() && !phone.matches && to && !panel.contains(to) && !form.contains(to)) close();
  });

  document.addEventListener("submit", function (event) {
    if (event.target.closest(".tp-results")) {
      event.preventDefault();
      runPage();
    } else if (event.target.matches("[data-tp-search]")) {
      turn++; // results still on their way don't reopen it
      close();
    }
  });

  // On the window and first, so WriteDocs' own Ctrl K doesn't open its window
  window.addEventListener(
    "keydown",
    function (event) {
      if ((event.key === "k" || event.key === "K") && (event.metaKey || event.ctrlKey)) {
        var box = currentBox();
        if (!box) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        if (isOpen()) return liveInput().select();
        if (phone.matches && box.matches("[data-tp-search]")) return openOnPhone(box);
        var input = box.querySelector("input");
        input.focus();
        input.select();
        return;
      }
      if (!isOpen() || event.isComposing) return;
      if (event.key === "Escape") {
        event.preventDefault();
        var back = phone.matches ? null : form.querySelector("input");
        close();
        if (back) back.focus();
      } else if (event.target === liveInput()) {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          setActive(active + (event.key === "ArrowDown" ? 1 : -1));
        } else if (event.key === "Enter" && active >= 0) {
          event.preventDefault();
          options()[active].click();
        }
      }
    },
    true
  );

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", place);
  // Crossing the phone width changes which box is typed in
  phone.addEventListener("change", close);

  mount();
  document.addEventListener("astro:before-swap", close);
  document.addEventListener("astro:after-swap", mount);
  document.addEventListener("astro:page-load", mount);
})();
