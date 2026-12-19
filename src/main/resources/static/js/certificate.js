import { t } from "/js/i18n.js";

const BLOOD_LABELS = {
  A_POSITIVE: "A+", A_NEGATIVE: "A-",
  B_POSITIVE: "B+", B_NEGATIVE: "B-",
  AB_POSITIVE: "AB+", AB_NEGATIVE: "AB-",
  O_POSITIVE: "O+", O_NEGATIVE: "O-"
};

function fmtBlood(bg) {
  return BLOOD_LABELS[bg] || bg || "-";
}

function ensureCertificateModal() {
  let modal = document.getElementById("certModal");
  if (modal) return modal;

  modal = document.createElement("div");
  modal.id = "certModal";
  modal.className = "modal-backdrop";
  modal.hidden = true;
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");
  modal.innerHTML = `
    <div class="modal-dialog cert-dialog glass-panel">
      <div id="certPrintable" class="cert-paper">
        <div class="cert-border-inner">
          <div class="cert-seal">LIFELINK 3D</div>
          <p class="cert-sub" id="certSubText"></p>
          <h2 class="cert-title" id="certHeadingText"></h2>
          <p class="cert-presented" id="certPresentedText"></p>
          <h3 class="cert-donor-name" id="certDonorName"></h3>
          <p class="cert-body" id="certBodyText"></p>
          <div class="cert-meta-row">
            <div><span>Blood Group</span><strong id="certBlood"></strong></div>
            <div><span>Volume</span><strong id="certUnits"></strong></div>
            <div><span>Date</span><strong id="certDate"></strong></div>
            <div><span>Certificate ID</span><strong id="certCode"></strong></div>
          </div>
        </div>
      </div>
      <div class="modal-actions no-print">
        <button type="button" id="certDownloadPngBtn" class="btn btn-primary"></button>
        <button type="button" id="certPrintBtn" class="btn btn-secondary"></button>
        <button type="button" id="certCloseBtn" class="btn btn-outline"></button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  modal.addEventListener("click", (e) => {
    if (e.target === modal) modal.hidden = true;
  });
  modal.querySelector("#certCloseBtn").addEventListener("click", () => {
    modal.hidden = true;
  });
  modal.querySelector("#certPrintBtn").addEventListener("click", () => {
    window.print();
  });
  return modal;
}

function downloadCertificatePng(donation) {
  const canvas = document.createElement("canvas");
  canvas.width = 1400;
  canvas.height = 960;
  const ctx = canvas.getContext("2d");

  // Dark luxury background
  const grad = ctx.createLinearGradient(0, 0, 1400, 960);
  grad.addColorStop(0, "#0b0b10");
  grad.addColorStop(0.5, "#19070d");
  grad.addColorStop(1, "#09090d");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1400, 960);

  // Outer crimson & silver borders
  ctx.strokeStyle = "#e11d48";
  ctx.lineWidth = 8;
  ctx.strokeRect(36, 36, 1328, 888);
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 2;
  ctx.strokeRect(54, 54, 1292, 852);

  // Header badge
  ctx.fillStyle = "#e11d48";
  ctx.fillRect(580, 90, 240, 44);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 20px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("LIFELINK 3D", 700, 119);

  // Sub & Heading
  ctx.fillStyle = "#fda4af";
  ctx.font = "bold 20px sans-serif";
  ctx.fillText(t("certSub"), 700, 185);

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 46px sans-serif";
  ctx.fillText(t("certHeading"), 700, 250);

  ctx.fillStyle = "#cbd5e1";
  ctx.font = "20px sans-serif";
  ctx.fillText(t("certPresentedTo"), 700, 325);

  // Donor Name
  ctx.fillStyle = "#fb7185";
  ctx.font = "bold 56px sans-serif";
  ctx.fillText(donation.donorName, 700, 405);

  ctx.strokeStyle = "rgba(225,29,72,0.5)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(350, 430);
  ctx.lineTo(1050, 430);
  ctx.stroke();

  // Body text (wrapped)
  const blood = fmtBlood(donation.bloodGroup);
  const body = t("certBody", {
    units: donation.unitsMl,
    blood,
    hospital: donation.hospitalName,
    city: donation.city,
    date: donation.donationDate
  });

  ctx.fillStyle = "#e2e8f0";
  ctx.font = "24px sans-serif";
  const words = body.split(" ");
  let line = "";
  let y = 495;
  for (const w of words) {
    const test = line + w + " ";
    if (ctx.measureText(test).width > 960) {
      ctx.fillText(line.trim(), 700, y);
      line = w + " ";
      y += 38;
    } else {
      line = test;
    }
  }
  if (line.trim()) ctx.fillText(line.trim(), 700, y);

  // Metadata footer boxes
  const items = [
    ["BLOOD GROUP", blood],
    ["VOLUME", `${donation.unitsMl} ml`],
    ["DATE", String(donation.donationDate)],
    ["CERTIFICATE ID", donation.certificateCode]
  ];
  items.forEach(([lbl, val], idx) => {
    const bx = 175 + idx * 270;
    ctx.fillStyle = "rgba(255,255,255,0.05)";
    ctx.fillRect(bx, 690, 230, 110);
    ctx.strokeStyle = "rgba(225,29,72,0.45)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx, 690, 230, 110);
    ctx.fillStyle = "#94a3b8";
    ctx.font = "bold 14px sans-serif";
    ctx.fillText(lbl, bx + 115, 728);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 22px sans-serif";
    ctx.fillText(val, bx + 115, 768);
  });

  const link = document.createElement("a");
  link.download = `LifeLink-Certificate-${donation.certificateCode}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}

export function openCertificateModal(donation) {
  const modal = ensureCertificateModal();
  const blood = fmtBlood(donation.bloodGroup);

  modal.querySelector("#certSubText").textContent = t("certSub");
  modal.querySelector("#certHeadingText").textContent = t("certHeading");
  modal.querySelector("#certPresentedText").textContent = t("certPresentedTo");
  modal.querySelector("#certDonorName").textContent = donation.donorName;
  modal.querySelector("#certBodyText").textContent = t("certBody", {
    units: donation.unitsMl,
    blood,
    hospital: donation.hospitalName,
    city: donation.city,
    date: donation.donationDate
  });
  modal.querySelector("#certBlood").textContent = blood;
  modal.querySelector("#certUnits").textContent = `${donation.unitsMl} ml`;
  modal.querySelector("#certDate").textContent = String(donation.donationDate);
  modal.querySelector("#certCode").textContent = donation.certificateCode;

  modal.querySelector("#certDownloadPngBtn").textContent = t("certDownloadPng");
  modal.querySelector("#certPrintBtn").textContent = t("certPrintPdf");
  modal.querySelector("#certCloseBtn").textContent = t("certClose");

  modal.querySelector("#certDownloadPngBtn").onclick = () => downloadCertificatePng(donation);
  modal.hidden = false;
}

window.lifelinkCert = { openCertificateModal };
