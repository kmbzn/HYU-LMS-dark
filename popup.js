const toggle = document.querySelector("#enabled");
const status = document.querySelector("#status");

chrome.storage.local.get({ darkModeEnabled: true }, ({ darkModeEnabled }) => {
  toggle.checked = Boolean(darkModeEnabled);
  updateStatus();
});

toggle.addEventListener("change", () => {
  chrome.storage.local.set({ darkModeEnabled: toggle.checked });
  updateStatus();
});

function updateStatus() {
  status.textContent = toggle.checked ? "다크 모드가 켜져 있습니다" : "다크 모드가 꺼져 있습니다";
}
