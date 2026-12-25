(() => {
  const root = document.documentElement;
  const isTopFrame = window === window.top;

  // Mark the page scopes used by the stylesheet.
  if (location.hostname === "api.hanyang.ac.kr") {
    root.setAttribute("data-hanyang-login", "");
  }
  if (!isTopFrame && location.pathname.startsWith("/learningx/")) {
    root.setAttribute("data-hanyang-frame", "");
  }

  const themeAttribute = /^\/learningx\/lti\/dashboard(?:\/|$)/.test(location.pathname)
    ? "data-hanyang-dashboard-dark"
    : "data-hanyang-dark";
  const applyTheme = (enabled) => {
    root.toggleAttribute(themeAttribute, enabled);
  };
  applyTheme(true);
  // Listen before reading so changes also reach already open pages and frames.
  let preferenceChanged = false;
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.enabled) {
      preferenceChanged = true;
      applyTheme(changes.enabled.newValue !== false);
    }
  });
  chrome.storage.local.get({ enabled: true }, ({ enabled }) => {
    if (!preferenceChanged) applyTheme(enabled);
  });

  if (location.hostname === "learning.hanyang.ac.kr" && isTopFrame) {
    for (const asset of ["hanyang-symbol", "hy-on", "hy-mooc"]) {
      const url = chrome.runtime.getURL(`${asset}.svg`);
      root.style.setProperty(`--${asset}-url`, `url("${url}")`);
    }
    const fixDashboardLink = (link) => {
      if (link?.matches("a.ic-app-header__logomark[href='#']")) {
        link.setAttribute("href", "/");
      }
    };
    const shortenSidebarLabels = (sidebar) => {
      for (const label of sidebar.querySelectorAll(".menu-item__text")) {
        const name = label.textContent.trim().match(/^(HY-ON|HY-MOOC|하이온|하이모크)\s*(?:Homepage|홈페이지)$/i);
        if (name) label.textContent = name[1];
      }
    };
    document.addEventListener("DOMContentLoaded", () => {
      document.querySelectorAll("a.ic-app-header__logomark[href='#']").forEach(fixDashboardLink);
      const sidebar = document.querySelector(".ic-app-header");
      if (sidebar) {
        shortenSidebarLabels(sidebar);
        // LearningX can append its links after the Canvas sidebar loads.
        new MutationObserver(() => shortenSidebarLabels(sidebar)).observe(sidebar, {
          childList: true,
          subtree: true,
        });
      }
    });
    for (const eventType of ["click", "auxclick"]) {
      document.addEventListener(eventType, (event) => {
        fixDashboardLink(event.target instanceof Element ? event.target.closest("a.ic-app-header__logomark") : null);
      }, true);
    }
  }
})();
