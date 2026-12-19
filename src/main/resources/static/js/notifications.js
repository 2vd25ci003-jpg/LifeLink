import { getLang } from "/js/i18n.js";

const STORAGE_KEY = "lifelink_notifications";
const MAX_ITEMS = 25;

function labels() {
  const kn = getLang() === "kn";
  return {
    title: kn ? "ಅಧಿಸೂಚನೆಗಳು" : "Notifications",
    markRead: kn ? "ಎಲ್ಲಾ ಓದಿದ್ದೇನೆ" : "Mark all read",
    clearAll: kn ? "ತೆರವುಗೊಳಿಸಿ" : "Clear",
    empty: kn ? "ಇನ್ನೂ ಯಾವುದೇ ಅಧಿಸೂಚನೆಗಳಿಲ್ಲ." : "No notifications yet.",
    alertCritical: kn ? "ಗಂಭೀರ ತುರ್ತು ವಿನಂತಿ" : "Critical Emergency Alert",
    alertPending: kn ? "ಬಾಕಿ ತುರ್ತು ವಿನಂತಿಗಳು" : "Open Emergency Requests",
    alertMatch: kn ? "ನಿಮ್ಮ ರಕ್ತ ಗುಂಪಿಗೆ ಹೊಂದಾಣಿಕೆ ವಿನಂತಿ" : "Matching Blood Request"
  };
}

function loadItems() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveItems(items) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_ITEMS)));
}

function ensureUI() {
  if (!document.getElementById("toastStack")) {
    const stack = document.createElement("div");
    stack.id = "toastStack";
    stack.className = "toast-stack";
    stack.setAttribute("aria-live", "polite");
    document.body.appendChild(stack);
  }

  if (!document.getElementById("notifPanel")) {
    const panel = document.createElement("div");
    panel.id = "notifPanel";
    panel.className = "notif-panel glass-panel";
    panel.hidden = true;
    panel.innerHTML = `
      <div class="notif-header">
        <strong id="notifPanelTitle">Notifications</strong>
        <div style="display:flex; gap:6px;">
          <button type="button" id="notifMarkReadBtn" class="btn btn-secondary btn-sm"></button>
          <button type="button" id="notifClearBtn" class="btn btn-soft btn-sm"></button>
        </div>
      </div>
      <div id="notifList" class="notif-list"></div>
    `;
    document.body.appendChild(panel);

    panel.querySelector("#notifMarkReadBtn").addEventListener("click", () => {
      const items = loadItems().map(i => ({ ...i, read: true }));
      saveItems(items);
      renderPanel();
    });

    panel.querySelector("#notifClearBtn").addEventListener("click", () => {
      saveItems([]);
      renderPanel();
    });

    document.addEventListener("click", (e) => {
      const bell = document.getElementById("notifBellBtn");
      if (!panel.hidden && !panel.contains(e.target) && bell && !bell.contains(e.target)) {
        panel.hidden = true;
      }
    });
  }
}

function renderPanel() {
  ensureUI();
  const l = labels();
  const items = loadItems();
  const unread = items.filter(i => !i.read).length;

  const badge = document.getElementById("notifBadge");
  if (badge) {
    badge.textContent = unread > 9 ? "9+" : String(unread);
    badge.hidden = unread === 0;
  }

  const titleEl = document.getElementById("notifPanelTitle");
  const markBtn = document.getElementById("notifMarkReadBtn");
  const clearBtn = document.getElementById("notifClearBtn");
  if (titleEl) titleEl.textContent = l.title;
  if (markBtn) markBtn.textContent = l.markRead;
  if (clearBtn) clearBtn.textContent = l.clearAll;

  const listEl = document.getElementById("notifList");
  if (!listEl) return;
  listEl.replaceChildren();

  if (!items.length) {
    const empty = document.createElement("p");
    empty.className = "muted-sm";
    empty.style.textAlign = "center";
    empty.style.padding = "16px 0";
    empty.textContent = l.empty;
    listEl.append(empty);
    return;
  }

  items.forEach(item => {
    const row = document.createElement("div");
    row.className = `notif-item notif-${item.type || "info"}${item.read ? "" : " is-unread"}`;
    const head = document.createElement("div");
    head.className = "notif-item-head";
    const strong = document.createElement("strong");
    strong.textContent = item.title;
    const time = document.createElement("span");
    time.textContent = item.time;
    head.append(strong, time);

    const msg = document.createElement("p");
    msg.textContent = item.message;
    row.append(head, msg);
    listEl.append(row);
  });
}

function showToast(title, message, type = "info") {
  ensureUI();
  const stack = document.getElementById("toastStack");
  if (!stack) return;

  const toast = document.createElement("div");
  toast.className = `toast-card glass-panel toast-${type}`;
  const strong = document.createElement("strong");
  strong.textContent = title;
  const p = document.createElement("p");
  p.textContent = message;
  toast.append(strong, p);
  stack.append(toast);

  setTimeout(() => {
    toast.classList.add("is-hiding");
    setTimeout(() => toast.remove(), 300);
  }, 4200);
}

export function pushNotification(title, message, type = "info", withToast = true) {
  const items = loadItems();
  const now = new Date();
  const time = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  items.unshift({ id: Date.now(), title, message, type, time, read: false });
  saveItems(items);
  renderPanel();
  if (withToast) showToast(title, message, type);
}

async function checkLiveDatabaseAlerts() {
  try {
    const res = await fetch("/api/stats");
    if (!res.ok) return;
    const stats = await res.json();
    const l = labels();

    const lastSnap = sessionStorage.getItem("lifelink_last_stats");
    const currentSnap = `${stats.criticalRequests}|${stats.pendingRequests}`;
    if (lastSnap !== currentSnap) {
      sessionStorage.setItem("lifelink_last_stats", currentSnap);
      if (stats.criticalRequests > 0) {
        pushNotification(
          l.alertCritical,
          `${stats.criticalRequests} critical blood request(s) currently active in MySQL.`,
          "alert",
          true
        );
      } else if (stats.pendingRequests > 0 && !lastSnap) {
        pushNotification(
          l.alertPending,
          `${stats.pendingRequests} pending emergency request(s) awaiting coordination.`,
          "info",
          false
        );
      }
    }
  } catch {
    // Ignore transient network errors
  }
}

function initNotifications() {
  ensureUI();
  renderPanel();

  const bellBtn = document.getElementById("notifBellBtn");
  const panel = document.getElementById("notifPanel");
  if (bellBtn && panel) {
    bellBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      panel.hidden = !panel.hidden;
      if (!panel.hidden) {
        const items = loadItems().map(i => ({ ...i, read: true }));
        saveItems(items);
        renderPanel();
      }
    });
  }

  window.addEventListener("lifelink:langchange", renderPanel);
  window.lifelinkNotify = { push: pushNotification };
  checkLiveDatabaseAlerts();
}

initNotifications();
