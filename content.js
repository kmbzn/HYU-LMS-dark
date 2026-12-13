(() => {
  if (location.hostname === "api.hanyang.ac.kr") {
    document.documentElement.setAttribute("data-hanyang-login", "");
  }
  if (location.hostname === "learning.hanyang.ac.kr" && window === window.top) {
    const fixDashboardLink = (link) => {
      if (link?.matches("a.ic-app-header__logomark[href='#']")) {
        link.setAttribute("href", "/");
      }
    };
    document.addEventListener("DOMContentLoaded", () => {
      document.querySelectorAll("a.ic-app-header__logomark[href='#']").forEach(fixDashboardLink);
    });
    for (const eventType of ["click", "auxclick"]) {
      document.addEventListener(eventType, (event) => {
        fixDashboardLink(event.target instanceof Element ? event.target.closest("a.ic-app-header__logomark") : null);
      }, true);
    }
  }
  if (window !== window.top && location.pathname.startsWith("/learningx/")) {
    document.documentElement.setAttribute("data-hanyang-frame", "");
    if (location.pathname.includes("/learningx_board/total_board")) document.documentElement.setAttribute("data-hanyang-total-board", "");
  }
  document.documentElement.style.setProperty("--hy-symbol-url", `url("${chrome.runtime.getURL("hanyang-symbol.svg")}")`);
  const apply = (enabled) => {
    document.documentElement.toggleAttribute("data-hanyang-dark", enabled);
    document.documentElement.style.colorScheme = enabled ? "dark" : "light";
  };

  // Apply the default immediately while the saved preference is loading.
  apply(true);
  chrome.storage.local.get({ darkModeEnabled: true }, ({ darkModeEnabled }) => {
    apply(Boolean(darkModeEnabled));
  });

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === "local" && changes.darkModeEnabled) {
      apply(Boolean(changes.darkModeEnabled.newValue));
    }
  });
})();
