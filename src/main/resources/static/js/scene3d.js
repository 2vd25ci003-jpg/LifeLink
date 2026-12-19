import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const canvas = document.getElementById("bg3d");
const loaderOverlay = document.getElementById("loaderOverlay");
const loaderBar = document.getElementById("loaderBar");
const loaderPercent = document.getElementById("loaderPercent");
const webglFallback = document.getElementById("webglFallback");
const motionToggle = document.getElementById("motionToggle");

const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isLowPerf = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) || window.innerWidth < 768;

let reducedMotion = prefersReduced;
let renderer = null;
let scene = null;
let camera = null;
let animationFrameId = null;

const models = {
  redCell: null,
  floatingCells: null,
  heart: null,
  cross: null,
  scanner: null,
  particles: null
};

const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
const cameraTarget = new THREE.Vector3(0, 0, 0);
let currentSection = "home";

function updateLoader(progress) {
  const pct = Math.min(100, Math.round(progress * 100));
  if (loaderBar) loaderBar.style.width = `${pct}%`;
  if (loaderPercent) loaderPercent.textContent = `${pct}%`;
}

function hideLoader() {
  if (!loaderOverlay) return;
  if (window.gsap) {
    window.gsap.to(loaderOverlay, {
      opacity: 0,
      duration: 0.6,
      ease: "power2.out",
      onComplete: () => {
        loaderOverlay.style.display = "none";
      }
    });
  } else {
    loaderOverlay.style.display = "none";
  }
}

function isWebGLAvailable() {
  try {
    const testCanvas = document.createElement("canvas");
    return !!(window.WebGLRenderingContext && (testCanvas.getContext("webgl2") || testCanvas.getContext("webgl")));
  } catch {
    return false;
  }
}

function setupScene() {
  if (!canvas || !isWebGLAvailable()) {
    if (webglFallback) webglFallback.hidden = false;
    if (canvas) canvas.style.display = "none";
    updateLoader(1);
    hideLoader();
    return;
  }

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0xb8d5e6);
  scene.fog = new THREE.FogExp2(0xb8d5e6, 0.042);

  const width = window.innerWidth;
  const height = window.innerHeight;
  camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
  camera.position.set(0, 0.2, 6.2);

  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !isLowPerf,
    powerPreference: "high-performance",
    alpha: false
  });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isLowPerf ? 1.25 : 2));
  renderer.shadowMap.enabled = !isLowPerf;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;

  // Cinematic Crimson + Metallic Silver Lighting
  const ambient = new THREE.AmbientLight(0x2a1216, 0.9);
  scene.add(ambient);

  const crimsonKey = new THREE.PointLight(0xff1e38, 28, 20);
  crimsonKey.position.set(3.2, 2.4, 3.6);
  if (!isLowPerf) {
    crimsonKey.castShadow = true;
    crimsonKey.shadow.mapSize.set(512, 512);
  }
  scene.add(crimsonKey);

  const rimLight = new THREE.DirectionalLight(0xdbe4ff, 2.2);
  rimLight.position.set(-4, 3, -2);
  scene.add(rimLight);

  const underGlow = new THREE.PointLight(0x990f1e, 14, 15);
  underGlow.position.set(-2, -3, 2);
  scene.add(underGlow);

  // Subtle ambient star/medical dust
  const dustCount = isLowPerf ? 120 : 300;
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount * 3; i += 3) {
    dustPos[i] = (Math.random() - 0.5) * 18;
    dustPos[i + 1] = (Math.random() - 0.5) * 12;
    dustPos[i + 2] = (Math.random() - 0.5) * 14 - 2;
  }
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xff3b52,
    size: 0.045,
    transparent: true,
    opacity: 0.65
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  scene.add(dust);

  const manager = new THREE.LoadingManager();
  manager.onProgress = (_url, loaded, total) => {
    if (total > 0) updateLoader(loaded / total);
  };
  manager.onLoad = () => {
    updateLoader(1);
    hideLoader();
  };

  const loader = new GLTFLoader(manager);
  const heroOffsetX = window.innerWidth >= 960 ? 1.85 : 0.0;

  // Priority load: Hero centerpiece (red_blood_cell + medical_scanner)
  loader.load("/assets/3d/red_blood_cell.glb", (gltf) => {
    const obj = gltf.scene;
    obj.position.set(heroOffsetX, 0.15, 0.4);
    obj.rotation.set(0.45, 0.2, -0.25);
    obj.scale.setScalar(isLowPerf ? 0.95 : 1.15);
    scene.add(obj);
    models.redCell = obj;

    if (window.gsap && !reducedMotion) {
      window.gsap.from(obj.scale, { x: 0.1, y: 0.1, z: 0.1, duration: 1.2, ease: "elastic.out(1, 0.6)" });
    }
    lazyLoadSecondaryModels(loader, heroOffsetX);
  }, undefined, () => {
    hideLoader();
  });

  // Fallback timeout in case network/assets take too long
  setTimeout(hideLoader, 3500);

  // Mouse parallax (desktop mouse only so mobile touch taps don't jump camera)
  window.addEventListener("pointermove", (e) => {
    if (e.pointerType && e.pointerType !== "mouse") return;
    pointer.targetX = (e.clientX / window.innerWidth - 0.5) * 2;
    pointer.targetY = -(e.clientY / window.innerHeight - 0.5) * 2;
  }, { passive: true });

  window.addEventListener("resize", onResize);

  const clock = new THREE.Clock();
  function animate() {
    animationFrameId = requestAnimationFrame(animate);
    const t = clock.getElapsedTime();

    pointer.x += (pointer.targetX - pointer.x) * 0.05;
    pointer.y += (pointer.targetY - pointer.y) * 0.05;

    if (!reducedMotion) {
      if (models.redCell) {
        models.redCell.rotation.y += 0.005;
        models.redCell.rotation.x = 0.45 + Math.sin(t * 0.9) * 0.12;
        models.redCell.position.y = 0.15 + Math.sin(t * 1.4) * 0.14;
      }
      if (models.scanner) {
        models.scanner.rotation.z += 0.004;
        models.scanner.rotation.x = 0.7 + Math.cos(t * 0.6) * 0.08;
      }
      if (models.floatingCells) {
        models.floatingCells.rotation.y -= 0.0025;
        models.floatingCells.position.y = Math.sin(t * 0.8) * 0.18;
      }
      if (models.heart) {
        const beat = 1 + Math.pow(Math.sin(t * 3.2), 6) * 0.08;
        models.heart.scale.setScalar(0.85 * beat);
        models.heart.rotation.y += 0.006;
      }
      if (models.cross) {
        models.cross.rotation.y -= 0.007;
        models.cross.position.y = -0.3 + Math.sin(t * 1.2) * 0.1;
      }
      if (models.particles) {
        models.particles.rotation.y += 0.002;
      }
      dust.rotation.y = t * 0.02;
    }

    camera.position.x += (pointer.x * 0.35 - (camera.position.x - (camera.userData.baseX || 0))) * 0.04;
    camera.position.y += (pointer.y * 0.25 - (camera.position.y - (camera.userData.baseY || 0.2))) * 0.04;
    camera.lookAt(cameraTarget);

    renderer.render(scene, camera);
  }
  animate();
}

function lazyLoadSecondaryModels(loader, heroOffsetX) {
  loader.load("/assets/3d/medical_scanner.glb", (gltf) => {
    const obj = gltf.scene;
    obj.position.set(heroOffsetX, 0.1, -0.6);
    obj.rotation.set(0.7, -0.2, 0);
    obj.scale.setScalar(1.05);
    scene.add(obj);
    models.scanner = obj;
  });

  loader.load("/assets/3d/floating_blood_cells.glb", (gltf) => {
    const obj = gltf.scene;
    obj.position.set(-2.4, 0.3, -2.2);
    scene.add(obj);
    models.floatingCells = obj;
  });

  loader.load("/assets/3d/anatomical_heart.glb", (gltf) => {
    const obj = gltf.scene;
    obj.position.set(2.3, -0.2, -3.6);
    obj.scale.setScalar(0.85);
    scene.add(obj);
    models.heart = obj;
  });

  loader.load("/assets/3d/medical_cross.glb", (gltf) => {
    const obj = gltf.scene;
    obj.position.set(-2.2, -0.3, -3.4);
    obj.scale.setScalar(0.65);
    scene.add(obj);
    models.cross = obj;
  });

  loader.load("/assets/3d/medical_particles.glb", (gltf) => {
    const obj = gltf.scene;
    obj.position.set(heroOffsetX * 0.5, 0, -0.8);
    scene.add(obj);
    models.particles = obj;
  });
}

function onResize() {
  if (!camera || !renderer) return;
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);

  const heroOffsetX = window.innerWidth >= 960 ? 1.85 : 0.0;
  if (models.redCell) models.redCell.position.x = heroOffsetX;
  if (models.scanner) models.scanner.position.x = heroOffsetX;
  if (models.particles) models.particles.position.x = heroOffsetX * 0.5;
}

const SECTION_CAMERA = {
  home:     { x: 0,    y: 0.2,  z: 6.2, tx: 0.3,  ty: 0.0,  tz: 0 },
  register: { x: -1.4, y: 0.35, z: 5.0, tx: -1.2, ty: 0.2,  tz: -1.5 },
  search:   { x: 1.5,  y: 0.4,  z: 4.8, tx: 1.5,  ty: 0.1,  tz: -0.6 },
  request:  { x: 1.6,  y: -0.1, z: 3.4, tx: 2.0,  ty: -0.2, tz: -3.5 },
  track:    { x: -1.2, y: 0.1,  z: 4.2, tx: -1.6, ty: -0.2, tz: -3.2 }
};

export function transitionToSection(sectionId) {
  if (!camera || !SECTION_CAMERA[sectionId] || currentSection === sectionId) return;
  currentSection = sectionId;
  const cfg = SECTION_CAMERA[sectionId];
  camera.userData.baseX = cfg.x;
  camera.userData.baseY = cfg.y;

  if (window.gsap && !reducedMotion) {
    window.gsap.to(camera.position, {
      x: cfg.x, y: cfg.y, z: cfg.z,
      duration: 1.25,
      ease: "power3.inOut"
    });
    window.gsap.to(cameraTarget, {
      x: cfg.tx, y: cfg.ty, z: cfg.tz,
      duration: 1.25,
      ease: "power3.inOut"
    });
  } else {
    camera.position.set(cfg.x, cfg.y, cfg.z);
    cameraTarget.set(cfg.tx, cfg.ty, cfg.tz);
  }
}

export function init3DNavigation() {
  const sections = ["home", "register", "search", "request", "track"];
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          transitionToSection(entry.target.id);
        }
      }
    },
    { threshold: 0.35 }
  );

  sections.forEach(id => {
    const el = document.getElementById(id);
    if (el) observer.observe(el);
  });

  if (motionToggle) {
    const syncLabel = () => {
      motionToggle.textContent = reducedMotion ? "3D Motion: Off" : "3D Motion: On";
      motionToggle.setAttribute("aria-pressed", String(reducedMotion));
    };
    syncLabel();
    motionToggle.addEventListener("click", () => {
      reducedMotion = !reducedMotion;
      syncLabel();
    });
  }
}

setupScene();
init3DNavigation();
