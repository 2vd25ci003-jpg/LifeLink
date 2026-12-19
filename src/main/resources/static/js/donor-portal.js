import { t } from "/js/i18n.js";

const navToggle = document.getElementById("navToggle");
const navLinks = document.getElementById("navLinks");
if (navToggle && navLinks) {
  navToggle.addEventListener("click", () => {
    const isOpen = navLinks.classList.toggle("open");
    navToggle.setAttribute("aria-expanded", String(isOpen));
  });
  navLinks.querySelectorAll("a, button").forEach(el => {
    el.addEventListener("click", () => {
      navLinks.classList.remove("open");
      navToggle.setAttribute("aria-expanded", "false");
    });
  });
}

const API = "/api";
const SESSION_KEY = "lifelink_donor_session";
const BLOOD_LABELS = {
  A_POSITIVE: "A+", A_NEGATIVE: "A-",
  B_POSITIVE: "B+", B_NEGATIVE: "B-",
  AB_POSITIVE: "AB+", AB_NEGATIVE: "AB-",
  O_POSITIVE: "O+", O_NEGATIVE: "O-"
};

function fmtBlood(bg) {
  if (!bg) return "-";
  return BLOOD_LABELS[bg] || bg;
}

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function setBanner(id, text, type = "") {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = text;
  el.className = "feedback-banner";
  if (type) el.classList.add(`is-${type}`);
}

async function api(url, options = {}) {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options
  });
  if (res.status === 204) return null;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || body.message || "Request failed");
  return body;
}

// ---------- LOGIN / REGISTER PAGE ----------
const loginForm = document.getElementById("donorLoginForm");
const regForm = document.getElementById("donorRegForm");
const forgotForm = document.getElementById("donorForgotForm");
const tabLogin = document.getElementById("tabDonorLoginBtn");
const tabReg = document.getElementById("tabDonorRegisterBtn");
const tabForgot = document.getElementById("tabDonorForgotBtn");

if (loginForm && regForm) {
  if (localStorage.getItem(SESSION_KEY)) {
    window.location.href = "/donor-portal.html";
  }

  function showAuthTab(mode) {
    tabLogin.classList.toggle("active", mode === "login");
    tabReg.classList.toggle("active", mode === "register");
    if (tabForgot) tabForgot.classList.toggle("active", mode === "forgot");
    loginForm.hidden = mode !== "login";
    regForm.hidden = mode !== "register";
    if (forgotForm) forgotForm.hidden = mode !== "forgot";
  }

  tabLogin.addEventListener("click", () => showAuthTab("login"));
  tabReg.addEventListener("click", () => showAuthTab("register"));
  tabForgot?.addEventListener("click", () => showAuthTab("forgot"));

  forgotForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!forgotForm.checkValidity()) { forgotForm.reportValidity(); return; }
    setBanner("donorForgotMsg", t("msgLoading"), "loading");
    try {
      const data = Object.fromEntries(new FormData(forgotForm).entries());
      const res = await api(`${API}/auth/donor/forgot-password`, { method: "POST", body: JSON.stringify(data) });
      setBanner("donorForgotMsg", res.message, "success");
      forgotForm.reset();
    } catch (err) {
      setBanner("donorForgotMsg", err.message, "error");
    }
  });

  const regShare = document.getElementById("regShareLocation");
  const regLocFields = document.getElementById("regLocationFields");
  const regLat = document.getElementById("regLat");
  const regLon = document.getElementById("regLon");

  regShare.addEventListener("change", () => {
    regLocFields.hidden = !regShare.checked;
    regLat.required = regShare.checked;
    regLon.required = regShare.checked;
  });

  document.getElementById("regDetectGpsBtn").addEventListener("click", () => {
    if (!navigator.geolocation) {
      setBanner("donorRegMsg", t("msgGpsDenied"), "error");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        regLat.value = pos.coords.latitude.toFixed(6);
        regLon.value = pos.coords.longitude.toFixed(6);
        setBanner("donorRegMsg", t("msgGpsEnabled"), "success");
      },
      () => setBanner("donorRegMsg", t("msgGpsDenied"), "error")
    );
  });

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!loginForm.checkValidity()) { loginForm.reportValidity(); return; }
    setBanner("donorLoginMsg", t("msgLoading"), "loading");
    try {
      const data = Object.fromEntries(new FormData(loginForm).entries());
      const session = await api(`${API}/auth/donor/login`, { method: "POST", body: JSON.stringify(data) });
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      window.location.href = "/donor-portal.html";
    } catch (err) {
      setBanner("donorLoginMsg", err.message, "error");
    }
  });

  regForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!regForm.checkValidity()) { regForm.reportValidity(); return; }
    const data = Object.fromEntries(new FormData(regForm).entries());
    data.consentToContact = regForm.elements.consentToContact.checked;
    data.shareLocation = regShare.checked;
    if (data.shareLocation) {
      const latStr = regLat.value.trim();
      const lonStr = regLon.value.trim();
      if (!latStr || !lonStr || Number.isNaN(Number(latStr)) || Number.isNaN(Number(lonStr))) {
        setBanner("donorRegMsg", t("msgInvalidCoords"), "error");
        return;
      }
      data.latitude = Number(latStr);
      data.longitude = Number(lonStr);
    } else {
      delete data.latitude;
      delete data.longitude;
    }
    setBanner("donorRegMsg", t("msgLoading"), "loading");
    try {
      const donor = await api(`${API}/donors`, { method: "POST", body: JSON.stringify(data) });
      const session = await api(`${API}/auth/donor/login`, {
        method: "POST",
        body: JSON.stringify({ identifier: donor.mobile, password: data.password })
      });
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      window.location.href = "/donor-portal.html";
    } catch (err) {
      setBanner("donorRegMsg", err.message, "error");
    }
  });
}

// ---------- DONOR PORTAL PAGE ----------
const portalRoot = document.getElementById("donorPortalRoot");
if (portalRoot) {
  const raw = localStorage.getItem(SESSION_KEY);
  if (!raw) {
    window.location.href = "/donor-login.html";
  } else {
    let session = JSON.parse(raw);
    let donor = session.donor;

    document.getElementById("donorLogoutBtn").addEventListener("click", () => {
      localStorage.removeItem(SESSION_KEY);
      window.location.href = "/donor-login.html";
    });

    function renderProfile(d) {
      donor = d;
      session.donor = d;
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      document.getElementById("dpId").textContent = `#${d.donorId}`;
      document.getElementById("dpName").textContent = d.fullName;
      document.getElementById("dpBlood").textContent = fmtBlood(d.bloodGroup);
      document.getElementById("dpMobile").textContent = d.mobile;
      document.getElementById("dpVillage").textContent = d.village;
      document.getElementById("dpActive").textContent = d.active ? "ACTIVE" : "PAUSED";

      document.getElementById("dpEditName").value = d.fullName;
      document.getElementById("dpEditBlood").value = fmtBlood(d.bloodGroup);
      document.getElementById("dpEditVillage").value = d.village;
      document.getElementById("dpEditEmail").value = d.email || "";
      document.getElementById("dpShareLoc").checked = !!d.shareLocation;
      document.getElementById("dpGpsBox").hidden = !d.shareLocation;
    }

    async function refreshDonor() {
      try {
        const fresh = await api(`${API}/donors/${donor.donorId}`);
        renderProfile(fresh);
      } catch {
        localStorage.removeItem(SESSION_KEY);
        window.location.href = "/donor-login.html";
      }
    }

    async function loadMatchingRequests() {
      const container = document.getElementById("dpMatchingResults");
      container.textContent = t("msgLoading");
      try {
        const all = await api(`${API}/requests`);
        const myBg = fmtBlood(donor.bloodGroup);
        const open = all.filter(r =>
          (r.requestStatus === "PENDING" || r.requestStatus === "CONTACTED") &&
          fmtBlood(r.bloodGroup) === myBg
        );
        container.replaceChildren();
        if (!open.length) {
          const p = document.createElement("p");
          p.className = "empty-state";
          p.textContent = t("msgNoRequests");
          container.append(p);
          return;
        }
        open.forEach(req => {
          const card = document.createElement("article");
          card.className = "donor-card";
          card.innerHTML = `
            <div class="card-top">
              <h3>#${esc(req.requestId)} &mdash; ${esc(req.hospitalName)}</h3>
              <span class="blood-pill">${esc(fmtBlood(req.bloodGroup))}</span>
            </div>
            <span class="urgency-badge urgency-${esc(req.urgency)}">${esc(req.urgency)}</span>
            <p class="donor-meta">${esc(t("msgRequester"))}: ${esc(req.requesterName)}</p>
            <p class="donor-meta">${esc(t("msgLocality"))}: ${esc(req.location)}</p>
            <p class="donor-meta">${esc(t("msgContact"))}: <a class="call-link" href="tel:${esc(req.requesterMobile)}">${esc(req.requesterMobile)}</a></p>
          `;
          container.append(card);
        });
      } catch (err) {
        container.textContent = err.message;
      }
    }

    document.getElementById("dpPauseBtn").addEventListener("click", async () => {
      try {
        const updated = await api(`${API}/donors/${donor.donorId}/availability?active=false`, { method: "PATCH" });
        renderProfile(updated);
        setBanner("dpAvailMsg", "PAUSED", "success");
      } catch (err) { setBanner("dpAvailMsg", err.message, "error"); }
    });

    document.getElementById("dpActivateBtn").addEventListener("click", async () => {
      try {
        const updated = await api(`${API}/donors/${donor.donorId}/availability?active=true`, { method: "PATCH" });
        renderProfile(updated);
        setBanner("dpAvailMsg", "ACTIVE", "success");
      } catch (err) { setBanner("dpAvailMsg", err.message, "error"); }
    });

    document.getElementById("dpShareLoc").addEventListener("change", (e) => {
      document.getElementById("dpGpsBox").hidden = !e.target.checked;
    });

    document.getElementById("dpDetectGpsBtn").addEventListener("click", () => {
      if (!navigator.geolocation) { setBanner("dpUpdateMsg", t("msgGpsDenied"), "error"); return; }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          document.getElementById("dpEditLat").value = pos.coords.latitude.toFixed(6);
          document.getElementById("dpEditLon").value = pos.coords.longitude.toFixed(6);
          setBanner("dpUpdateMsg", t("msgGpsEnabled"), "success");
        },
        () => setBanner("dpUpdateMsg", t("msgGpsDenied"), "error")
      );
    });

    document.getElementById("dpUpdateForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      if (!form.checkValidity()) { form.reportValidity(); return; }
      const share = document.getElementById("dpShareLoc").checked;
      const lat = document.getElementById("dpEditLat").value;
      const lon = document.getElementById("dpEditLon").value;
      const payload = {
        fullName: document.getElementById("dpEditName").value.trim(),
        mobile: donor.mobile,
        bloodGroup: document.getElementById("dpEditBlood").value,
        village: document.getElementById("dpEditVillage").value.trim(),
        email: document.getElementById("dpEditEmail").value.trim() || null,
        consentToContact: true,
        shareLocation: share,
        latitude: share && lat !== "" ? Number(lat) : null,
        longitude: share && lon !== "" ? Number(lon) : null,
        active: donor.active
      };
      setBanner("dpUpdateMsg", t("msgLoading"), "loading");
      try {
        const updated = await api(`${API}/donors/${donor.donorId}`, { method: "PUT", body: JSON.stringify(payload) });
        renderProfile(updated);
        setBanner("dpUpdateMsg", "Profile updated in MySQL!", "success");
        window.lifelinkNotify?.push("Profile Updated", "Donor profile & GPS settings saved.", "success");
        loadMatchingRequests();
      } catch (err) {
        setBanner("dpUpdateMsg", err.message, "error");
      }
    });

    const delBox = document.getElementById("dpDeleteConfirmBox");
    document.getElementById("dpDeleteBtn").addEventListener("click", () => {
      if (delBox) delBox.hidden = false;
    });
    document.getElementById("dpCancelDeleteBtn")?.addEventListener("click", () => {
      if (delBox) delBox.hidden = true;
    });
    document.getElementById("dpConfirmDeleteBtn")?.addEventListener("click", async () => {
      setBanner("dpAvailMsg", t("msgLoading"), "loading");
      try {
        await api(`${API}/donors/${donor.donorId}`, { method: "DELETE" });
        localStorage.removeItem(SESSION_KEY);
        window.location.href = "/donor-login.html";
      } catch (err) {
        setBanner("dpAvailMsg", err.message, "error");
      }
    });

    document.getElementById("dpRefreshReqBtn").addEventListener("click", loadMatchingRequests);

    async function loadDonorHistory() {
      const container = document.getElementById("dpHistoryResults");
      if (!container) return;
      container.textContent = t("msgLoading");
      try {
        const list = await api(`${API}/donations?donorId=${donor.donorId}`);
        container.replaceChildren();
        if (!list.length) {
          const p = document.createElement("p");
          p.className = "empty-state";
          p.textContent = t("msgNoHistory");
          container.append(p);
          return;
        }
        list.forEach(item => {
          const card = document.createElement("article");
          card.className = "donor-card";
          card.innerHTML = `
            <div class="card-top">
              <h3>${esc(item.donorName)}</h3>
              <span class="blood-pill">${esc(fmtBlood(item.bloodGroup))} &bull; ${esc(item.unitsMl)} ml</span>
            </div>
            <p class="donor-meta">${esc(t("msgHospital"))}: ${esc(item.hospitalName)} (${esc(item.city)})</p>
            <p class="donor-meta">${esc(t("lblDonationDate"))}: ${esc(item.donationDate)}</p>
            <p class="donor-meta">${esc(t("lblCertCode"))}: ${esc(item.certificateCode)}</p>
          `;
          const actions = document.createElement("div");
          actions.className = "card-actions";
          const certBtn = document.createElement("button");
          certBtn.type = "button";
          certBtn.className = "btn btn-primary btn-sm";
          certBtn.textContent = t("btnViewCert");
          certBtn.addEventListener("click", () => window.lifelinkCert?.openCertificateModal(item));
          actions.append(certBtn);
          card.append(actions);
          container.append(card);
        });
      } catch (err) {
        container.textContent = err.message;
      }
    }

    document.getElementById("dpRefreshHistBtn")?.addEventListener("click", loadDonorHistory);
    window.addEventListener("lifelink:langchange", () => {
      loadMatchingRequests();
      loadDonorHistory();
    });

    renderProfile(donor);
    refreshDonor().then(() => {
      loadMatchingRequests();
      loadDonorHistory();
    });
  }
}
