const API = "/api";

const BLOOD_GROUP_LABELS = {
  A_POSITIVE: "A+", A_NEGATIVE: "A-",
  B_POSITIVE: "B+", B_NEGATIVE: "B-",
  AB_POSITIVE: "AB+", AB_NEGATIVE: "AB-",
  O_POSITIVE: "O+", O_NEGATIVE: "O-"
};

function t(key, vars = {}) {
  return window.lifelinkI18n ? window.lifelinkI18n.t(key, vars) : key;
}

function formatBloodGroup(bg) {
  if (!bg) return "Unknown";
  if (typeof bg === "object" && bg.label) return bg.label;
  return BLOOD_GROUP_LABELS[bg] || bg;
}

function setBanner(id, text, type = "") {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = text;
  el.className = "feedback-banner";
  if (type) el.classList.add(`is-${type}`);
}

function formObject(form) {
  return Object.fromEntries(new FormData(form).entries());
}

async function api(url, options = {}) {
  const response = await fetch(url, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options
  });
  if (response.status === 204) return null;
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || body.message || "Request failed. Please check your inputs.");
  return body;
}

function createMetaLine(text) {
  const p = document.createElement("p");
  p.className = "donor-meta";
  p.textContent = text;
  return p;
}

function createPhoneLine(label, phone) {
  const p = document.createElement("p");
  p.className = "donor-meta";
  const prefix = document.createTextNode(`${label}: `);
  const link = document.createElement("a");
  link.className = "call-link";
  link.href = `tel:${phone}`;
  link.textContent = phone;
  p.append(prefix, link);
  return p;
}

async function loadStats() {
  try {
    const stats = await api(`${API}/stats`);
    document.getElementById("statActiveDonors").textContent = stats.activeDonors ?? 0;
    document.getElementById("statGpsDonors").textContent = stats.gpsDonors ?? 0;
    document.getElementById("statPendingRequests").textContent = stats.pendingRequests ?? 0;
    document.getElementById("statCriticalRequests").textContent = stats.criticalRequests ?? 0;
    document.getElementById("statFulfilledRequests").textContent = stats.fulfilledRequests ?? 0;
  } catch {
    // Keep existing stats if endpoint temporarily unavailable
  }
}

function renderDonors(donors, isNearby = false) {
  const container = document.getElementById("donorResults");
  if (!container) return;
  container.replaceChildren();
  if (!donors.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = t("msgNoDonors");
    container.append(empty);
    return;
  }

  donors.forEach(donor => {
    const card = document.createElement("article");
    card.className = "donor-card";

    const top = document.createElement("div");
    top.className = "card-top";
    const name = document.createElement("h3");
    name.textContent = donor.fullName;
    const blood = document.createElement("span");
    blood.className = "blood-pill";
    blood.textContent = formatBloodGroup(donor.bloodGroup);
    top.append(name, blood);

    card.append(
      top,
      createMetaLine(`${t("msgLocality")}: ${donor.village}`),
      createPhoneLine(t("msgMobile"), donor.mobile),
      createMetaLine(donor.shareLocation ? t("msgGpsEnabled") : t("msgGpsDisabled"))
    );

    if (isNearby && typeof donor.distanceKm === "number") {
      const dist = document.createElement("span");
      dist.className = "distance-badge";
      dist.textContent = t("msgApproxDist", { km: donor.distanceKm });
      card.append(dist);
    }

    container.append(card);
  });
}

function renderBloodBanks(banks, isNearby = false) {
  const container = document.getElementById("bankResults");
  if (!container) return;
  container.replaceChildren();
  if (!banks.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = t("msgNoBanks");
    container.append(empty);
    return;
  }

  banks.forEach(bank => {
    const card = document.createElement("article");
    card.className = "donor-card";

    const top = document.createElement("div");
    top.className = "card-top";
    const title = document.createElement("h3");
    title.textContent = bank.name;
    const typePill = document.createElement("span");
    typePill.className = "blood-pill";
    typePill.textContent = bank.facilityType === "HOSPITAL" ? t("optHospital") : t("optBloodBank");
    top.append(title, typePill);

    const badge = document.createElement("span");
    badge.className = "status-pill";
    badge.textContent = bank.available24x7 ? t("msgOpen24x7") : t("msgStdHours");

    card.append(
      top,
      badge,
      createMetaLine(`${t("msgCity")}: ${bank.city}`),
      createMetaLine(`${t("msgAddress")}: ${bank.address}`),
      createPhoneLine(t("msgPhone"), bank.phone)
    );

    if (isNearby && typeof bank.distanceKm === "number") {
      const dist = document.createElement("span");
      dist.className = "distance-badge";
      dist.textContent = t("msgApproxDist", { km: bank.distanceKm });
      card.append(dist);
    }

    const actions = document.createElement("div");
    actions.className = "card-actions";
    const mapLink = document.createElement("a");
    mapLink.className = "btn btn-soft btn-sm";
    mapLink.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${bank.latitude},${bank.longitude}`)}`;
    mapLink.target = "_blank";
    mapLink.rel = "noopener noreferrer";
    mapLink.textContent = t("msgOpenMaps");
    actions.append(mapLink);
    card.append(actions);

    container.append(card);
  });
}

function renderTrackedRequest(req) {
  const container = document.getElementById("requestResults");
  if (!container) return;
  container.replaceChildren();
  const id = req.requestId || req.id;
  const currentStatus = req.requestStatus || req.status;
  const bloodLabel = formatBloodGroup(req.bloodGroup);

  const card = document.createElement("article");
  card.className = "donor-card";

  const top = document.createElement("div");
  top.className = "card-top";
  const title = document.createElement("h3");
  title.textContent = `#${id} — ${req.hospitalName}`;
  const blood = document.createElement("span");
  blood.className = "blood-pill";
  blood.textContent = bloodLabel;
  top.append(title, blood);

  const badges = document.createElement("div");
  badges.style.display = "flex";
  badges.style.gap = "6px";
  badges.style.flexWrap = "wrap";

  const urgency = document.createElement("span");
  urgency.className = `urgency-badge urgency-${req.urgency}`;
  urgency.textContent = req.urgency;

  const status = document.createElement("span");
  status.className = "status-pill";
  status.textContent = `${t("msgStatus")}: ${currentStatus}`;
  badges.append(urgency, status);

  card.append(
    top,
    badges,
    createMetaLine(`${t("msgRequester")}: ${req.requesterName}`),
    createMetaLine(`${t("msgHospital")}: ${req.hospitalName} (${req.location})`),
    createPhoneLine(t("msgContact"), req.requesterMobile || req.contactNumber)
  );

  if (req.requestDetails || req.details) {
    card.append(createMetaLine(`${t("msgNotes")}: ${req.requestDetails || req.details}`));
  }
  container.append(card);
}

// Mobile navigation menu
const navToggle = document.getElementById("navToggle");
const navLinks = document.getElementById("navLinks");
if (navToggle && navLinks) {
  navToggle.addEventListener("click", () => {
    const isOpen = navLinks.classList.toggle("open");
    navToggle.setAttribute("aria-expanded", String(isOpen));
  });
  navLinks.querySelectorAll("a").forEach(link => {
    link.addEventListener("click", () => {
      navLinks.classList.remove("open");
      navToggle.setAttribute("aria-expanded", "false");
    });
  });
}

// Directory search
document.getElementById("searchButton")?.addEventListener("click", async () => {
  const group = document.getElementById("searchGroup").value;
  const village = document.getElementById("searchVillage").value.trim();
  const includeCompatible = document.getElementById("includeCompatible").checked;
  const params = new URLSearchParams();
  if (group) params.set("bloodGroup", group);
  if (village) params.set("village", village);
  if (includeCompatible) params.set("includeCompatible", "true");

  setBanner("searchStatus", t("msgSearching"), "loading");
  try {
    const donors = await api(`${API}/donors?${params.toString()}`);
    renderDonors(donors, false);
    setBanner("searchStatus", `${donors.length}`, "success");
    window.lifelinkNotify?.push(
      donors.length ? "Donor Found" : "Donor Search",
      donors.length ? `Found ${donors.length} matching consenting donor(s).` : t("msgNoDonors"),
      donors.length ? "success" : "info"
    );
  } catch (error) {
    setBanner("searchStatus", error.message, "error");
  }
});

// Nearby radius chips
const nearbyRadiusSelect = document.getElementById("nearbyRadius");
const radiusChips = document.querySelectorAll(".chip[data-radius]");

function syncRadiusChips(value) {
  radiusChips.forEach(chip => {
    chip.classList.toggle("active", chip.dataset.radius === String(value));
  });
}

radiusChips.forEach(chip => {
  chip.addEventListener("click", () => {
    if (nearbyRadiusSelect) nearbyRadiusSelect.value = chip.dataset.radius;
    syncRadiusChips(chip.dataset.radius);
  });
});

nearbyRadiusSelect?.addEventListener("change", () => {
  syncRadiusChips(nearbyRadiusSelect.value);
});

// Nearby GPS capture (Donors)
document.getElementById("useMySearchLocBtn")?.addEventListener("click", () => {
  if (!navigator.geolocation) {
    setBanner("searchStatus", t("msgGpsDenied"), "error");
    return;
  }
  setBanner("searchStatus", t("msgLoading"), "loading");
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      document.getElementById("nearbyLat").value = pos.coords.latitude.toFixed(6);
      document.getElementById("nearbyLon").value = pos.coords.longitude.toFixed(6);
      setBanner("searchStatus", t("msgGpsEnabled"), "success");
    },
    () => setBanner("searchStatus", t("msgGpsDenied"), "error")
  );
});

// Nearby donor search
document.getElementById("nearbyButton")?.addEventListener("click", async () => {
  const latStr = document.getElementById("nearbyLat").value.trim();
  const lonStr = document.getElementById("nearbyLon").value.trim();
  const lat = Number(latStr);
  const lon = Number(lonStr);
  const radius = Number(nearbyRadiusSelect?.value || 10);
  const group = document.getElementById("searchGroup").value;
  const includeCompatible = document.getElementById("includeCompatible").checked;

  if (!latStr || !lonStr || Number.isNaN(lat) || Number.isNaN(lon)) {
    setBanner("searchStatus", t("msgInvalidCoords"), "error");
    return;
  }
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180 || radius <= 0) {
    setBanner("searchStatus", t("msgCoordRange"), "error");
    return;
  }

  const params = new URLSearchParams({ latitude: lat, longitude: lon, radiusKm: radius });
  if (group) params.set("bloodGroup", group);
  if (includeCompatible) params.set("includeCompatible", "true");

  setBanner("searchStatus", t("msgSearching"), "loading");
  try {
    const donors = await api(`${API}/donors/nearby?${params.toString()}`);
    renderDonors(donors, true);
    setBanner("searchStatus", `${donors.length}`, "success");
    window.lifelinkNotify?.push(
      donors.length ? "Nearby Donors Found" : "Nearby Search",
      donors.length ? `Found ${donors.length} donor(s) within ${radius} km.` : t("msgNoDonors"),
      donors.length ? "success" : "info"
    );
  } catch (error) {
    setBanner("searchStatus", error.message, "error");
  }
});

// Blood Banks & Hospitals search
document.getElementById("searchBanksBtn")?.addEventListener("click", async () => {
  const type = document.getElementById("bankTypeFilter").value;
  const city = document.getElementById("bankCityFilter").value.trim();
  const params = new URLSearchParams();
  if (type) params.set("type", type);
  if (city) params.set("city", city);

  setBanner("bankStatus", t("msgSearching"), "loading");
  try {
    const banks = await api(`${API}/blood-banks?${params.toString()}`);
    renderBloodBanks(banks, false);
    setBanner("bankStatus", `${banks.length}`, "success");
  } catch (error) {
    setBanner("bankStatus", error.message, "error");
  }
});

document.getElementById("useMyBankLocBtn")?.addEventListener("click", () => {
  if (!navigator.geolocation) {
    setBanner("bankStatus", t("msgGpsDenied"), "error");
    return;
  }
  setBanner("bankStatus", t("msgLoading"), "loading");
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      document.getElementById("bankSearchLat").value = pos.coords.latitude.toFixed(6);
      document.getElementById("bankSearchLon").value = pos.coords.longitude.toFixed(6);
      setBanner("bankStatus", t("msgGpsEnabled"), "success");
    },
    () => setBanner("bankStatus", t("msgGpsDenied"), "error")
  );
});

document.getElementById("nearbyBanksBtn")?.addEventListener("click", async () => {
  const latStr = document.getElementById("bankSearchLat").value.trim();
  const lonStr = document.getElementById("bankSearchLon").value.trim();
  const lat = Number(latStr);
  const lon = Number(lonStr);
  const radius = Number(document.getElementById("bankRadiusFilter").value || 25);
  const type = document.getElementById("bankTypeFilter").value;

  if (!latStr || !lonStr || Number.isNaN(lat) || Number.isNaN(lon)) {
    setBanner("bankStatus", t("msgInvalidCoords"), "error");
    return;
  }
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180 || radius <= 0) {
    setBanner("bankStatus", t("msgCoordRange"), "error");
    return;
  }

  const params = new URLSearchParams({ latitude: lat, longitude: lon, radiusKm: radius });
  if (type) params.set("type", type);

  setBanner("bankStatus", t("msgSearching"), "loading");
  try {
    const banks = await api(`${API}/blood-banks/nearby?${params.toString()}`);
    renderBloodBanks(banks, true);
    setBanner("bankStatus", `${banks.length}`, "success");
    window.lifelinkNotify?.push(
      banks.length ? "Blood Banks & Hospitals Found" : "Facility Search",
      banks.length ? `Found ${banks.length} facility/facilities within ${radius} km.` : t("msgNoBanks"),
      banks.length ? "success" : "info"
    );
  } catch (error) {
    setBanner("bankStatus", error.message, "error");
  }
});

// Emergency request submit (No login required)
document.getElementById("requestForm")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const submitBtn = document.getElementById("requestSubmitBtn");

  if (!form.checkValidity()) {
    form.reportValidity();
    return;
  }

  submitBtn.disabled = true;
  setBanner("requestMessage", t("msgLoading"), "loading");
  try {
    const req = await api(`${API}/requests`, { method: "POST", body: JSON.stringify(formObject(form)) });
    const reqId = req.requestId || req.id;
    setBanner("requestMessage", t("msgReqSubmitted", { id: reqId }), "success");
    window.lifelinkNotify?.push("Emergency Request Submitted", `Request #${reqId} (${formatBloodGroup(req.bloodGroup)}) saved in MySQL.`, "alert");
    document.getElementById("requestId").value = reqId;
    form.reset();
    loadStats();
  } catch (error) {
    setBanner("requestMessage", error.message, "error");
  } finally {
    submitBtn.disabled = false;
  }
});

// Track request by ID (No login required)
document.getElementById("statusButton")?.addEventListener("click", async () => {
  const id = document.getElementById("requestId").value.trim();
  if (!id || Number(id) < 1) {
    setBanner("statusResult", t("msgInvalidReqId"), "error");
    return;
  }
  setBanner("statusResult", t("msgLoading"), "loading");
  try {
    const req = await api(`${API}/requests/${encodeURIComponent(id)}`);
    setBanner(
      "statusResult",
      `#${req.requestId || req.id} — ${req.requestStatus || req.status} | ${formatBloodGroup(req.bloodGroup)} | ${req.hospitalName}`,
      "success"
    );
    renderTrackedRequest(req);
  } catch (error) {
    setBanner("statusResult", error.message, "error");
  }
});

// Initial load
loadStats();

// Donation History (Public Read-Only + Certificate Viewer)
function renderDonationHistory(list) {
  const container = document.getElementById("historyResults");
  if (!container) return;
  container.replaceChildren();
  if (!list.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = t("msgNoHistory");
    container.append(empty);
    return;
  }

  list.forEach(item => {
    const card = document.createElement("article");
    card.className = "donor-card";

    const top = document.createElement("div");
    top.className = "card-top";
    const name = document.createElement("h3");
    name.textContent = item.donorName;
    const blood = document.createElement("span");
    blood.className = "blood-pill";
    blood.textContent = `${formatBloodGroup(item.bloodGroup)} • ${item.unitsMl} ml`;
    top.append(name, blood);

    card.append(
      top,
      createMetaLine(`${t("msgHospital")}: ${item.hospitalName} (${item.city})`),
      createMetaLine(`${t("lblDonationDate")}: ${item.donationDate}`),
      createMetaLine(`${t("lblCertCode")}: ${item.certificateCode}`)
    );

    const actions = document.createElement("div");
    actions.className = "card-actions";
    const certBtn = document.createElement("button");
    certBtn.type = "button";
    certBtn.className = "btn btn-soft btn-sm";
    certBtn.textContent = t("btnViewCert");
    certBtn.addEventListener("click", () => {
      window.lifelinkCert?.openCertificateModal(item);
    });
    actions.append(certBtn);
    card.append(actions);

    container.append(card);
  });
}

async function loadDonationHistory() {
  setBanner("historyStatus", t("msgLoading"), "loading");
  try {
    const list = await api(`${API}/donations`);
    renderDonationHistory(list);
    setBanner("historyStatus", `${list.length}`, "success");
  } catch (err) {
    setBanner("historyStatus", err.message, "error");
  }
}

document.getElementById("loadHistoryBtn")?.addEventListener("click", loadDonationHistory);
loadDonationHistory();
