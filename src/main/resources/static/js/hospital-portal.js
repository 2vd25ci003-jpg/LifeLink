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
const SESSION_KEY = "lifelink_hospital_session";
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

// ---------- HOSPITAL LOGIN / REGISTER PAGE ----------
const loginForm = document.getElementById("hospLoginForm");
const regForm = document.getElementById("hospRegForm");
const forgotForm = document.getElementById("hospForgotForm");
const tabLogin = document.getElementById("tabHospLoginBtn");
const tabReg = document.getElementById("tabHospRegisterBtn");
const tabForgot = document.getElementById("tabHospForgotBtn");

if (loginForm && regForm) {
  if (localStorage.getItem(SESSION_KEY)) {
    window.location.href = "/hospital-portal.html";
  }

  function showHospTab(mode) {
    tabLogin.classList.toggle("active", mode === "login");
    tabReg.classList.toggle("active", mode === "register");
    if (tabForgot) tabForgot.classList.toggle("active", mode === "forgot");
    loginForm.hidden = mode !== "login";
    regForm.hidden = mode !== "register";
    if (forgotForm) forgotForm.hidden = mode !== "forgot";
  }

  tabLogin.addEventListener("click", () => showHospTab("login"));
  tabReg.addEventListener("click", () => showHospTab("register"));
  tabForgot?.addEventListener("click", () => showHospTab("forgot"));

  forgotForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!forgotForm.checkValidity()) { forgotForm.reportValidity(); return; }
    setBanner("hospForgotMsg", t("msgLoading"), "loading");
    try {
      const data = Object.fromEntries(new FormData(forgotForm).entries());
      const res = await api(`${API}/auth/hospital/forgot-password`, { method: "POST", body: JSON.stringify(data) });
      setBanner("hospForgotMsg", res.message, "success");
      forgotForm.reset();
    } catch (err) {
      setBanner("hospForgotMsg", err.message, "error");
    }
  });

  document.getElementById("hDetectGpsBtn").addEventListener("click", () => {
    if (!navigator.geolocation) {
      setBanner("hospRegMsg", t("msgGpsDenied"), "error");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        document.getElementById("hLat").value = pos.coords.latitude.toFixed(6);
        document.getElementById("hLon").value = pos.coords.longitude.toFixed(6);
        setBanner("hospRegMsg", t("msgGpsEnabled"), "success");
      },
      () => setBanner("hospRegMsg", t("msgGpsDenied"), "error")
    );
  });

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!loginForm.checkValidity()) { loginForm.reportValidity(); return; }
    setBanner("hospLoginMsg", t("msgLoading"), "loading");
    try {
      const data = Object.fromEntries(new FormData(loginForm).entries());
      const session = await api(`${API}/auth/hospital/login`, { method: "POST", body: JSON.stringify(data) });
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      window.location.href = "/hospital-portal.html";
    } catch (err) {
      setBanner("hospLoginMsg", err.message, "error");
    }
  });

  regForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!regForm.checkValidity()) { regForm.reportValidity(); return; }
    const data = Object.fromEntries(new FormData(regForm).entries());
    data.latitude = Number(data.latitude);
    data.longitude = Number(data.longitude);
    data.available24x7 = regForm.elements.available24x7.checked;
    setBanner("hospRegMsg", t("msgLoading"), "loading");
    try {
      const session = await api(`${API}/auth/hospital/register`, { method: "POST", body: JSON.stringify(data) });
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      window.location.href = "/hospital-portal.html";
    } catch (err) {
      setBanner("hospRegMsg", err.message, "error");
    }
  });
}

// ---------- HOSPITAL PORTAL PAGE ----------
const portalRoot = document.getElementById("hospPortalRoot");
if (portalRoot) {
  const raw = localStorage.getItem(SESSION_KEY);
  if (!raw) {
    window.location.href = "/hospital-login.html";
  } else {
    const session = JSON.parse(raw);
    const hospital = session.hospital;

    document.getElementById("hospLogoutBtn").addEventListener("click", () => {
      localStorage.removeItem(SESSION_KEY);
      window.location.href = "/hospital-login.html";
    });

    document.getElementById("hpName").textContent = hospital.name;
    document.getElementById("hpType").textContent = hospital.facilityType;
    document.getElementById("hpCity").textContent = hospital.city;
    document.getElementById("hpAddress").textContent = hospital.address;
    document.getElementById("hpPhone").textContent = hospital.phone;
    document.getElementById("hpLat").value = hospital.latitude;
    document.getElementById("hpLon").value = hospital.longitude;

    let activeFilter = "";

    async function loadRequests() {
      const container = document.getElementById("hpReqResults");
      setBanner("hpReqBanner", t("msgLoading"), "loading");
      try {
        const url = activeFilter ? `${API}/requests?status=${encodeURIComponent(activeFilter)}` : `${API}/requests`;
        const list = await api(url);
        container.replaceChildren();
        if (!list.length) {
          const p = document.createElement("p");
          p.className = "empty-state";
          p.textContent = t("msgNoRequests");
          container.append(p);
          setBanner("hpReqBanner", "", "");
          return;
        }
        list.forEach(req => {
          const id = req.requestId || req.id;
          const bg = fmtBlood(req.bloodGroup);
          const card = document.createElement("article");
          card.className = "donor-card";
          card.innerHTML = `
            <div class="card-top">
              <h3>#${esc(id)} &mdash; ${esc(req.hospitalName)}</h3>
              <span class="blood-pill">${esc(bg)}</span>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <span class="urgency-badge urgency-${esc(req.urgency)}">${esc(req.urgency)}</span>
              <span class="status-pill">${esc(t("msgStatus"))}: ${esc(req.requestStatus)}</span>
            </div>
            <p class="donor-meta">${esc(t("msgRequester"))}: ${esc(req.requesterName)}</p>
            <p class="donor-meta">${esc(t("msgLocality"))}: ${esc(req.location)}</p>
            <p class="donor-meta">${esc(t("msgContact"))}: <a class="call-link" href="tel:${esc(req.requesterMobile)}">${esc(req.requesterMobile)}</a></p>
          `;

          const actions = document.createElement("div");
          actions.className = "card-actions";

          const findBtn = document.createElement("button");
          findBtn.type = "button";
          findBtn.className = "btn btn-soft btn-sm";
          findBtn.textContent = t("msgFindDonors");
          findBtn.addEventListener("click", () => {
            document.getElementById("hpBloodGroup").value = bg;
            document.getElementById("hpCompat").checked = true;
            document.getElementById("hpDonorSearchSection").scrollIntoView({ behavior: "smooth" });
            document.getElementById("hpFindNearbyDonorsBtn").click();
          });

          const sel = document.createElement("select");
          ["PENDING", "CONTACTED", "FULFILLED", "CANCELLED"].forEach(st => {
            const opt = document.createElement("option");
            opt.value = st;
            opt.textContent = st;
            if (st === req.requestStatus) opt.selected = true;
            sel.append(opt);
          });
          sel.addEventListener("change", async () => {
            try {
              await api(`${API}/requests/${id}/status?status=${encodeURIComponent(sel.value)}`, { method: "PATCH" });
              setBanner("hpReqBanner", `#${id} -> ${sel.value}`, "success");
              loadRequests();
            } catch (err) {
              setBanner("hpReqBanner", err.message, "error");
            }
          });

          actions.append(findBtn, sel);
          card.append(actions);
          container.append(card);
        });
        setBanner("hpReqBanner", `${list.length}`, "success");
      } catch (err) {
        setBanner("hpReqBanner", err.message, "error");
      }
    }

    function renderDonors(donors, isNearby) {
      const container = document.getElementById("hpDonorResults");
      container.replaceChildren();
      if (!donors.length) {
        const p = document.createElement("p");
        p.className = "empty-state";
        p.textContent = t("msgNoDonors");
        container.append(p);
        return;
      }
      donors.forEach(d => {
        const bg = fmtBlood(d.bloodGroup);
        const card = document.createElement("article");
        card.className = "donor-card";
        card.innerHTML = `
          <div class="card-top">
            <h3>${esc(d.fullName)}</h3>
            <span class="blood-pill">${esc(bg)}</span>
          </div>
          <p class="donor-meta">${esc(t("lblDonorId"))}: <strong>#${esc(d.donorId)}</strong></p>
          <p class="donor-meta">${esc(t("msgLocality"))}: ${esc(d.village)}</p>
          <p class="donor-meta">${esc(t("msgMobile"))}: <a class="call-link" href="tel:${esc(d.mobile)}">${esc(d.mobile)}</a></p>
          ${d.email ? `<p class="donor-meta">Email: ${esc(d.email)}</p>` : ""}
          <p class="donor-meta">${esc(d.shareLocation ? t("msgGpsEnabled") : t("msgGpsDisabled"))}</p>
        `;
        if (isNearby && typeof d.distanceKm === "number") {
          const badge = document.createElement("span");
          badge.className = "distance-badge";
          badge.textContent = t("msgApproxDist", { km: d.distanceKm });
          card.append(badge);
        }

        const actions = document.createElement("div");
        actions.className = "card-actions";
        const recBtn = document.createElement("button");
        recBtn.type = "button";
        recBtn.className = "btn btn-soft btn-sm";
        recBtn.textContent = t("btnRecordDonation");
        recBtn.addEventListener("click", () => {
          document.getElementById("hdDonorId").value = d.donorId;
          document.getElementById("hdDonorName").value = d.fullName;
          document.getElementById("hdBloodGroup").value = bg;
          document.getElementById("hpDonationForm").scrollIntoView({ behavior: "smooth" });
        });
        actions.append(recBtn);
        card.append(actions);

        container.append(card);
      });
    }

    document.querySelectorAll(".hp-status-chip").forEach(chip => {
      chip.addEventListener("click", () => {
        activeFilter = chip.dataset.status || "";
        document.querySelectorAll(".hp-status-chip").forEach(c => c.classList.toggle("active", c === chip));
        loadRequests();
      });
    });

    document.getElementById("hpRefreshReqBtn").addEventListener("click", loadRequests);

    document.getElementById("hpUseGpsBtn").addEventListener("click", () => {
      if (!navigator.geolocation) { setBanner("hpDonorBanner", t("msgGpsDenied"), "error"); return; }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          document.getElementById("hpLat").value = pos.coords.latitude.toFixed(6);
          document.getElementById("hpLon").value = pos.coords.longitude.toFixed(6);
        },
        () => setBanner("hpDonorBanner", t("msgGpsDenied"), "error")
      );
    });

    document.getElementById("hpFindNearbyDonorsBtn").addEventListener("click", async () => {
      const latStr = document.getElementById("hpLat").value.trim();
      const lonStr = document.getElementById("hpLon").value.trim();
      const lat = Number(latStr);
      const lon = Number(lonStr);
      const radius = Number(document.getElementById("hpRadius").value || 25);
      const bg = document.getElementById("hpBloodGroup").value;
      const compat = document.getElementById("hpCompat").checked;
      if (!latStr || !lonStr || Number.isNaN(lat) || Number.isNaN(lon)) {
        setBanner("hpDonorBanner", t("msgInvalidCoords"), "error");
        return;
      }
      if (lat < -90 || lat > 90 || lon < -180 || lon > 180 || radius <= 0) {
        setBanner("hpDonorBanner", t("msgCoordRange"), "error");
        return;
      }
      const params = new URLSearchParams({ latitude: lat, longitude: lon, radiusKm: radius });
      if (bg) params.set("bloodGroup", bg);
      if (compat) params.set("includeCompatible", "true");
      setBanner("hpDonorBanner", t("msgSearching"), "loading");
      try {
        const donors = await api(`${API}/donors/nearby?${params.toString()}`);
        renderDonors(donors, true);
        setBanner("hpDonorBanner", `${donors.length}`, "success");
      } catch (err) {
        setBanner("hpDonorBanner", err.message, "error");
      }
    });

    async function loadAllDonors() {
      const bg = document.getElementById("hpBloodGroup").value;
      const village = document.getElementById("hpVillage")?.value.trim() || "";
      const compat = document.getElementById("hpCompat").checked;
      const params = new URLSearchParams();
      if (bg) params.set("bloodGroup", bg);
      if (village) params.set("village", village);
      if (compat) params.set("includeCompatible", "true");
      setBanner("hpDonorBanner", t("msgSearching"), "loading");
      try {
        const donors = await api(`${API}/donors?${params.toString()}`);
        renderDonors(donors, false);
        setBanner("hpDonorBanner", `${donors.length}`, "success");
      } catch (err) {
        setBanner("hpDonorBanner", err.message, "error");
      }
    }

    document.getElementById("hpFindAllDonorsBtn").addEventListener("click", loadAllDonors);
    document.getElementById("hpRefreshDonorsBtn")?.addEventListener("click", () => {
      document.getElementById("hpBloodGroup").value = "";
      if (document.getElementById("hpVillage")) document.getElementById("hpVillage").value = "";
      loadAllDonors();
    });

    document.getElementById("hpDeleteBtn").addEventListener("click", async () => {
      try {
        await api(`${API}/blood-banks/${hospital.bankId}`, { method: "DELETE" });
        localStorage.removeItem(SESSION_KEY);
        window.location.href = "/hospital-login.html";
      } catch (err) {
        setBanner("hpReqBanner", err.message, "error");
      }
    });

    async function loadHospitalHistory() {
      const container = document.getElementById("hpHistoryResults");
      if (!container) return;
      container.textContent = t("msgLoading");
      try {
        const list = await api(`${API}/donations`);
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
            <p class="donor-meta">${esc(t("lblDonationDate"))}: ${esc(item.donationDate)} &bull; ${esc(item.certificateCode)}</p>
          `;
          const actions = document.createElement("div");
          actions.className = "card-actions";
          const certBtn = document.createElement("button");
          certBtn.type = "button";
          certBtn.className = "btn btn-soft btn-sm";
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

    document.getElementById("hpDonationForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      if (!form.checkValidity()) { form.reportValidity(); return; }
      const rawData = Object.fromEntries(new FormData(form).entries());
      const payload = {
        donorId: rawData.donorId ? Number(rawData.donorId) : null,
        donorName: rawData.donorName,
        bloodGroup: rawData.bloodGroup,
        unitsMl: Number(rawData.unitsMl),
        hospitalName: hospital.name,
        city: hospital.city,
        donationDate: rawData.donationDate || null,
        notes: rawData.notes || null
      };
      setBanner("hdFormMsg", t("msgLoading"), "loading");
      try {
        const saved = await api(`${API}/donations`, { method: "POST", body: JSON.stringify(payload) });
        setBanner("hdFormMsg", `${saved.certificateCode}`, "success");
        window.lifelinkNotify?.push("Donation Recorded", `Certificate ${saved.certificateCode} issued for ${saved.donorName}.`, "success");
        form.reset();
        loadHospitalHistory();
        window.lifelinkCert?.openCertificateModal(saved);
      } catch (err) {
        setBanner("hdFormMsg", err.message, "error");
      }
    });

    document.getElementById("hpRefreshHistBtn")?.addEventListener("click", loadHospitalHistory);
    window.addEventListener("lifelink:langchange", () => {
      loadRequests();
      loadAllDonors();
      loadHospitalHistory();
    });
    loadRequests();
    loadAllDonors();
    loadHospitalHistory();
  }
}
