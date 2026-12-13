(() => {
  document.documentElement.setAttribute("data-hanyang-dark", "");
  document.documentElement.style.colorScheme = "dark";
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
  }
  document.documentElement.style.setProperty("--hy-symbol-url", `url("${chrome.runtime.getURL("hanyang-symbol.svg")}")`);
})();
