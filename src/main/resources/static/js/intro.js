import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const introOverlay = document.getElementById("startupIntro");
const introCanvas = document.getElementById("intro3d");
const skipBtn = document.getElementById("skipIntroBtn");
const introTitle = document.getElementById("introTitle");
const introTagline = document.getElementById("introTagline");
const ecgPath = document.getElementById("introEcgPath");
const progressBar = document.getElementById("loaderBar");

const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let dismissed = false;
let rafId = null;
let renderer = null;

function finishIntro() {
  if (dismissed || !introOverlay) return;
  dismissed = true;

  if (window.gsap && !prefersReduced) {
    window.gsap.to(introOverlay, {
      opacity: 0,
      scale: 1.04,
      duration: 0.55,
      ease: "power3.inOut",
      onComplete: cleanup
    });
  } else {
    cleanup();
  }
}

function cleanup() {
  if (rafId) cancelAnimationFrame(rafId);
  if (renderer) renderer.dispose();
  if (introOverlay) introOverlay.style.display = "none";
}

function playTimeline(emblem) {
  const gsap = window.gsap;
  if (!gsap || prefersReduced) {
    if (introTitle) introTitle.style.opacity = "1";
    if (introTagline) introTagline.style.opacity = "1";
    setTimeout(finishIntro, 450);
    return;
  }

  const tl = gsap.timeline({ onComplete: finishIntro });

  if (emblem) {
    emblem.scale.setScalar(0.12);
    emblem.rotation.y = -Math.PI * 1.5;
    tl.to(emblem.scale, { x: 1.0, y: 1.0, z: 1.0, duration: 0.9, ease: "elastic.out(1, 0.55)" }, 0)
      .to(emblem.rotation, { y: 0.2, duration: 1.1, ease: "power3.out" }, 0);
  }

  if (progressBar) {
    tl.to(progressBar, { width: "100%", duration: 2.35, ease: "power1.inOut" }, 0);
  }

  if (introTitle) {
    tl.to(introTitle, {
      opacity: 1,
      y: 0,
      letterSpacing: "0.14em",
      duration: 0.75,
      ease: "power3.out"
    }, 0.45);
  }

  if (ecgPath) {
    tl.to(ecgPath, {
      strokeDashoffset: 0,
      duration: 0.95,
      ease: "power2.inOut"
    }, 0.85);
  }

  if (introTagline) {
    tl.to(introTagline, {
      opacity: 0.92,
      duration: 0.6,
      ease: "power2.out"
    }, 1.35);
  }

  if (emblem) {
    tl.to(emblem.scale, { x: 1.35, y: 1.35, z: 1.35, duration: 0.45, ease: "power2.in" }, 2.1);
  }
}

function initIntro() {
  if (!introOverlay) return;
  if (skipBtn) skipBtn.addEventListener("click", finishIntro);

  if (prefersReduced || !introCanvas) {
    playTimeline(null);
    return;
  }

  try {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 30);
    camera.position.set(0, 0, 4.6);

    renderer = new THREE.WebGLRenderer({ canvas: introCanvas, alpha: true, antialias: true });
    renderer.setSize(240, 240);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;

    const key = new THREE.PointLight(0xff1e38, 26, 16);
    key.position.set(2.4, 2.2, 3.2);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0xe2e8f0, 2.5);
    rim.position.set(-3, 2, 2);
    scene.add(rim);

    scene.add(new THREE.AmbientLight(0x3a1018, 1.0));

    let emblem = null;
    const loader = new GLTFLoader();
    loader.load(
      "/assets/3d/lifelink_intro.glb",
      (gltf) => {
        emblem = gltf.scene;
        scene.add(emblem);
        playTimeline(emblem);
      },
      undefined,
      () => playTimeline(null)
    );

    const animate = () => {
      if (dismissed) return;
      rafId = requestAnimationFrame(animate);
      if (emblem) emblem.rotation.y += 0.008;
      renderer.render(scene, camera);
    };
    animate();

    // Safety fallback
    setTimeout(finishIntro, 3800);
  } catch {
    playTimeline(null);
  }
}

initIntro();
