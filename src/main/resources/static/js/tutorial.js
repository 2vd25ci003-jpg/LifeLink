import { t } from "/js/i18n.js";

let currentStep = 0;

function getSteps() {
  return [
    {
      title: t("tutReqTitle"),
      items: [t("tutReqStep1"), t("tutReqStep2"), t("tutReqStep3")]
    },
    {
      title: t("tutDonorTitle"),
      items: [t("tutDonorStep1"), t("tutDonorStep2"), t("tutDonorStep3")]
    },
    {
      title: t("tutHospTitle"),
      items: [t("tutHospStep1"), t("tutHospStep2"), t("tutHospStep3")]
    },
    {
      title: t("tutStep4Title"),
      items: [t("tutStep4Item1"), t("tutStep4Item2"), t("tutStep4Item3")]
    }
  ];
}

function ensureTutorialModal() {
  let modal = document.getElementById("tutorialModal");
  if (modal) return modal;

  modal = document.createElement("div");
  modal.id = "tutorialModal";
  modal.className = "modal-backdrop";
  modal.hidden = true;
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");
  modal.innerHTML = `
    <div class="modal-dialog glass-panel tutorial-dialog">
      <div class="card-top" style="margin-bottom: 10px;">
        <div>
          <span class="eyebrow">LIFELINK</span>
          <h2 id="tutTitleText"></h2>
        </div>
        <button type="button" id="tutCloseIcon" class="btn btn-secondary btn-sm">&times;</button>
      </div>
      <p class="muted" id="tutSubText"></p>

      <!-- Highlighted Step Progress Bar -->
      <div class="tut-steps-nav" id="tutStepsNav">
        <button type="button" class="tut-step-pill" data-step="0">1</button>
        <button type="button" class="tut-step-pill" data-step="1">2</button>
        <button type="button" class="tut-step-pill" data-step="2">3</button>
        <button type="button" class="tut-step-pill" data-step="3">4</button>
      </div>
      <div class="tut-progress-track">
        <div id="tutProgressBar" class="tut-progress-bar"></div>
      </div>

      <div id="tutStepCard" class="info-box tut-highlight-card">
        <strong id="tutStepTitle"></strong>
        <ul class="tut-list" id="tutStepList"></ul>
      </div>

      <div class="modal-actions" style="justify-content: space-between;">
        <button type="button" id="tutPrevBtn" class="btn btn-secondary btn-sm"></button>
        <div style="display:flex; gap:8px;">
          <button type="button" id="tutNextBtn" class="btn btn-primary btn-sm"></button>
          <button type="button" id="tutCloseBtn" class="btn btn-outline btn-sm"></button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  const close = () => { modal.hidden = true; };
  modal.addEventListener("click", (e) => { if (e.target === modal) close(); });
  modal.querySelector("#tutCloseBtn").addEventListener("click", close);
  modal.querySelector("#tutCloseIcon").addEventListener("click", close);

  modal.querySelectorAll(".tut-step-pill").forEach(btn => {
    btn.addEventListener("click", () => {
      currentStep = Number(btn.dataset.step);
      renderStep();
    });
  });

  modal.querySelector("#tutPrevBtn").addEventListener("click", () => {
    if (currentStep > 0) {
      currentStep -= 1;
      renderStep();
    }
  });

  modal.querySelector("#tutNextBtn").addEventListener("click", () => {
    const steps = getSteps();
    if (currentStep < steps.length - 1) {
      currentStep += 1;
      renderStep();
    } else {
      close();
    }
  });

  return modal;
}

function renderStep() {
  const modal = ensureTutorialModal();
  const steps = getSteps();
  const step = steps[currentStep];

  modal.querySelector("#tutTitleText").textContent = t("tutTitle");
  modal.querySelector("#tutSubText").textContent = t("tutSubtitle");

  const pct = ((currentStep + 1) / steps.length) * 100;
  modal.querySelector("#tutProgressBar").style.width = `${pct}%`;

  modal.querySelectorAll(".tut-step-pill").forEach((pill, idx) => {
    pill.classList.toggle("is-active", idx === currentStep);
    pill.classList.toggle("is-done", idx < currentStep);
  });

  modal.querySelector("#tutStepTitle").textContent = step.title;
  const list = modal.querySelector("#tutStepList");
  list.replaceChildren();
  step.items.forEach(text => {
    const li = document.createElement("li");
    li.textContent = text;
    list.append(li);
  });

  const prevBtn = modal.querySelector("#tutPrevBtn");
  const nextBtn = modal.querySelector("#tutNextBtn");
  prevBtn.textContent = t("tutPrev");
  prevBtn.disabled = currentStep === 0;
  nextBtn.textContent = currentStep === steps.length - 1 ? t("tutClose") : t("tutNext");
  modal.querySelector("#tutCloseBtn").textContent = t("tutClose");
}

export function openTutorialModal() {
  currentStep = 0;
  ensureTutorialModal();
  renderStep();
  document.getElementById("tutorialModal").hidden = false;
}

function initGuideButton() {
  const btn = document.getElementById("guideBtn");
  if (btn) {
    btn.addEventListener("click", openTutorialModal);
  }
}

initGuideButton();
