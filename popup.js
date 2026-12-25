const checkbox = document.getElementById("enabled");
chrome.storage.local.get({ enabled: true }, ({ enabled }) => {
  checkbox.checked = enabled;
  checkbox.disabled = false;
});
checkbox.addEventListener("change", () => {
  chrome.storage.local.set({ enabled: checkbox.checked });
});
