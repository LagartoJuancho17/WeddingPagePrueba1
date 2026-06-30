/* =====================================================================
   Clara & Daniel — A Journey of Love
   Interactive 3D-globe wedding experience (replica build).
   Vanilla JS module + Three.js + GSAP.
   ===================================================================== */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { Line2 } from "three/addons/lines/Line2.js";
import { LineMaterial } from "three/addons/lines/LineMaterial.js";
import { LineGeometry } from "three/addons/lines/LineGeometry.js";

const CFG = window.WeddingApp.config;
const T = CFG.translations;
const LOCS = CFG.locations;
const GLOBE_RADIUS = CFG.GLOBE_RADIUS;
const TARGET = CFG.targetDate;

const isMobile = window.matchMedia("(max-width: 767px)").matches;
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* Camera distances (intro / journey / select-demo) + per-city zoom */
let DIST_INTRO   = isMobile ? 200 : 150;
let DIST_JOURNEY = isMobile ? 75  : 65;
let DIST_SELECT  = isMobile ? 92  : 80;
const DIST_CITY  = () => (window.innerWidth < 768 ? 18 : 15);

/* ---------- tiny DOM helper ---------- */
const $ = (id) => document.getElementById(id);

/* ---------- GSAP (vendored UMD) ---------- */
function loadGsap() {
  return new Promise((res, rej) => {
    if (window.gsap) return res(window.gsap);
    const s = document.createElement("script");
    s.src = "vendor/gsap/gsap.min.js";
    s.onload = () => res(window.gsap);
    s.onerror = rej;
    document.head.appendChild(s);
  });
}
const gsap = await loadGsap();

/* =====================================================================
   STATE
   ===================================================================== */
let lang = "en";
let scene, camera, renderer, controls;
let globeGroup, nebulaGroup;
let lineMatBase, lineMatHi;            // shared Line2 materials
const countryLines = {};               // iso -> [Line2]
const cityNodes = [];                  // { mesh, el, line, side }
let labelLayer, svgCanvas;
let highlightedISO = null, highlightTween = null;

let bgmMuted = false;
let currentCity = -1;                  // active city index in modal (-1 = none)
let seqStep = 0;                        // step within the auto-advance sequence
let busy = false;                       // camera/transition busy lock
let videoActive = false;               // true while the city-video chain owns the screen
let journeyReady = false;               // globe scene built
let sceneBuildPromise = null;

/* nebula bits */
const shootingStars = [];
const orbiters = [];
let shootTimer = 0;

/* mouse parallax */
let mouseNX = 0, mouseNY = 0;

/* =====================================================================
   I18N
   ===================================================================== */
function applyLang() {
  const dict = T[lang];
  document.documentElement.lang = lang;
  $("lang-btn").innerText = lang === "en" ? "ES" : "EN";
  document.querySelectorAll("[data-t]").forEach((el) => {
    const k = el.getAttribute("data-t");
    if (dict[k] != null) el.innerHTML = dict[k];
  });
  // city labels
  cityNodes.forEach((n, i) => { n.el.innerHTML = lang === "en" ? LOCS[i].name : LOCS[i].name_es; });
  // journey nav label, accounting for "(n/total)" during video mode
  refreshJourneyNavLabel();
  // modal header if open
  if (currentCity !== -1 && $("modal").classList.contains("active")) {
    const l = LOCS[currentCity];
    $("modal-city").innerText = lang === "en" ? l.name : l.name_es;
    $("modal-location").innerText = lang === "en" ? l.subname : l.subname_es;
  }
}
function refreshJourneyNavLabel() {
  const base = T[lang].navJourney;
  if (currentCity !== -1 && document.body.classList.contains("video-mode")) {
    $("nav-journey").innerText = `${base} (${seqStep + 1}/${LOCS.length})`;
  } else {
    $("nav-journey").innerText = base;
  }
}
$("lang-btn").onclick = () => { lang = lang === "en" ? "es" : "en"; applyLang(); };

/* =====================================================================
   BGM + MUTE
   ===================================================================== */
const bgm = $("bgm");
bgm.volume = 0.45;
function syncMuteIcons() {
  const icon = bgmMuted ? "volume_off" : "volume_up";
  bgm.muted = bgmMuted;
  $("mute-btn").querySelector("span").innerText = icon;
  const vm = $("video-mute-btn").querySelector("span");
  if (vm) vm.innerText = icon;
}
$("mute-btn").onclick = () => { bgmMuted = !bgmMuted; syncMuteIcons(); };
$("video-mute-btn").onclick = () => { bgmMuted = !bgmMuted; syncMuteIcons(); };

/* =====================================================================
   DARK MODE
   ===================================================================== */
function applyGlobeTheme(dark) {
  const c = dark ? 0xaaaaaa : 0x333333;
  if (lineMatBase) { lineMatBase.color.setHex(c); lineMatBase.opacity = dark ? 0.2 : 0.1; }
  if (lineMatHi) lineMatHi.color.setHex(dark ? 0xffffff : 0x333333);
  cityNodes.forEach((n) => n.mesh.material.color.setHex(c));
}
$("dark-mode-btn").onclick = () => {
  document.body.classList.toggle("dark-theme");
  const dark = document.body.classList.contains("dark-theme");
  $("dark-mode-btn").querySelector("span").innerText = dark ? "light_mode" : "dark_mode";
  localStorage.setItem("cdDark", dark ? "1" : "0");
  applyGlobeTheme(dark);
};
if (localStorage.getItem("cdDark") === "1") {
  document.body.classList.add("dark-theme");
  $("dark-mode-btn").querySelector("span").innerText = "light_mode";
}

/* =====================================================================
   PRELOADER
   ===================================================================== */
const preloader = $("interactive-preloader");
const ring = $("loading-ring");
let progress = 0, preloaderDone = false;
const progTimer = setInterval(() => {
  if (progress < 90) {
    progress += Math.random() * 4;
    if (progress > 90) progress = 90;
    ring.style.setProperty("--p", progress + "%");
    $("preloader-percentage").innerText = Math.floor(progress) + "%";
  }
}, 60);

function finishPreloader() {
  if (preloaderDone) return;
  preloaderDone = true;
  clearInterval(progTimer);
  ring.style.setProperty("--p", "100%");
  $("preloader-percentage").innerText = "100%";
  requestAnimationFrame(() => {
    preloader.style.opacity = "0";
    preloader.style.visibility = "hidden";
    document.body.classList.remove("loading");
    startIntro();
    setTimeout(() => preloader.remove(), 600);
  });
}
$("pl-skip-btn").onclick = (e) => { e.stopPropagation(); finishPreloader(); };
preloader.addEventListener("click", (e) => { if (!e.target.closest("#pl-skip-btn")) finishPreloader(); });
setTimeout(() => $("pl-skip-btn").classList.add("visible"), 900);
// auto-finish once DOM + fonts settle (min display ~1.4s)
const startTime = Date.now();
function maybeFinish() {
  const elapsed = Date.now() - startTime;
  if (elapsed < 1400) setTimeout(finishPreloader, 1400 - elapsed);
  else finishPreloader();
}
if (document.fonts && document.fonts.ready) document.fonts.ready.then(maybeFinish);
setTimeout(finishPreloader, 4000); // hard cap

/* =====================================================================
   INTRO
   ===================================================================== */
const introOverlay = $("intro-overlay");
const introPoster = $("intro-poster");
const introVideo = $("intro-video-bg");
let introTL = null;

function playIntroVideo() {
  if (!introVideo) return;
  const reveal = () => { introVideo.classList.add("is-playing"); introPoster.classList.add("is-hidden"); };
  if (introVideo.readyState >= 2) reveal();
  else introVideo.addEventListener("canplay", reveal, { once: true });
  introVideo.preload = "auto";
  introVideo.load();
  introVideo.play().catch(() => {});
}
function playIntroText() {
  if (!gsap) return;
  introTL && introTL.kill();
  gsap.set(".sub-line", { opacity: 0 });
  gsap.set(".title-layout", { opacity: 0 });
  gsap.set("#next-btn", { opacity: 0, pointerEvents: "none" });
  introTL = gsap.timeline();
  introTL
    .to('[data-t="introLine1"]', { opacity: 1, duration: 1 })
    .to('[data-t="introLine1"]', { opacity: 0, duration: 1, delay: 1 })
    .to('[data-t="introLine2"]', { opacity: 1, duration: 1 })
    .to('[data-t="introLine2"]', { opacity: 0, duration: 1, delay: 1 })
    .to(".title-layout", { opacity: 1, duration: 2 })
    .to("#next-btn", { opacity: 1, duration: 2, pointerEvents: "auto" }, "<");
}
function startIntro() {
  playIntroVideo();
  playIntroText();
  buildScene();           // warm up the globe in the background
}

document.addEventListener("mousemove", (e) => {
  if (document.body.classList.contains("intro-mode") && introVideo) {
    const tx = (window.innerWidth - 2 * e.pageX) / 25;
    const ty = (window.innerHeight - 2 * e.pageY) / 25;
    const tr = `translate(${tx}px, ${ty}px)`;
    introVideo.style.transform = tr;
    if (!introPoster.classList.contains("is-hidden")) introPoster.style.transform = tr;
  }
  mouseNX = 2 * (e.clientX / window.innerWidth - 0.5);
  mouseNY = 2 * (e.clientY / window.innerHeight - 0.5);
});

/* =====================================================================
   STAR CANVAS BACKGROUND
   ===================================================================== */
(function initStars() {
  const cv = $("star-canvas");
  const ctx = cv.getContext("2d");
  let w, h, stars = [];
  class Star {
    constructor() { this.reset(true); }
    reset(initial) {
      this.x = Math.random() * w; this.y = Math.random() * h;
      this.vx = 0.2 * (Math.random() - 0.5); this.vy = 0.2 * (Math.random() - 0.5);
      this.tp = Math.random() * Math.PI * 2; this.ts = 0.02 + 0.03 * Math.random();
    }
    update() {
      this.x += this.vx - 0.5 * mouseNX;
      this.y += this.vy - 0.5 * mouseNY;
      if (this.x < 0) this.x = w; if (this.x > w) this.x = 0;
      if (this.y < 0) this.y = h; if (this.y > h) this.y = 0;
      this.tp += this.ts;
    }
    draw() {
      const a = 0.1 + 0.2 * Math.abs(Math.sin(this.tp));
      const r = window.innerWidth < 768 ? 1.25 : 1.5;
      ctx.beginPath(); ctx.arc(this.x, this.y, r, 0, Math.PI * 2);
      const dark = document.body.classList.contains("dark-theme");
      ctx.fillStyle = dark ? `rgba(220,220,220,${a})` : `rgba(51,51,51,${a})`;
      ctx.fill();
    }
  }
  function resize() {
    w = cv.width = window.innerWidth; h = cv.height = window.innerHeight;
    const n = window.innerWidth < 768 ? 28 : 70;
    stars = []; for (let i = 0; i < n; i++) stars.push(new Star());
  }
  window.resizeStarCanvas = resize;
  resize();
  (function loop() {
    if (!(document.body.classList.contains("final-mode") || document.body.classList.contains("intro-mode"))) {
      ctx.clearRect(0, 0, w, h);
      for (const s of stars) { s.update(); s.draw(); }
    }
    requestAnimationFrame(loop);
  })();
})();

/* =====================================================================
   THREE.JS — build the globe scene
   ===================================================================== */
function latLonToVec3(lat, lon, r) {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  return new THREE.Vector3(
    -r * Math.sin(phi) * Math.cos(theta),
     r * Math.cos(phi),
     r * Math.sin(phi) * Math.sin(theta)
  );
}

function buildScene() {
  if (sceneBuildPromise) return sceneBuildPromise;
  sceneBuildPromise = (async () => {
    labelLayer = $("label-layer");
    svgCanvas = $("svg-canvas");

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.z = DIST_INTRO;

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.domElement.id = "three-canvas";
    document.body.appendChild(renderer.domElement);

    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 1;
    controls.enableZoom = true;
    controls.minDistance = 15;
    controls.maxDistance = 100;
    controls.enablePan = false;

    globeGroup = new THREE.Group();
    scene.add(globeGroup);

    // wireframe globe shell
    globeGroup.add(new THREE.Mesh(
      new THREE.SphereGeometry(GLOBE_RADIUS, isMobile ? 18 : 32, isMobile ? 18 : 32),
      new THREE.MeshBasicMaterial({ color: 0xbbbbbb, wireframe: true, transparent: true, opacity: 0.1 })
    ));

    nebulaGroup = new THREE.Group();
    scene.add(nebulaGroup);
    buildNebula();

    // shared country-border materials
    const dark = document.body.classList.contains("dark-theme");
    lineMatBase = new LineMaterial({ color: dark ? 0xaaaaaa : 0x333333, linewidth: 1, transparent: true, opacity: dark ? 0.2 : 0.1 });
    lineMatHi   = new LineMaterial({ color: 0x333333, linewidth: 1.6, transparent: true, opacity: 1 });

    // city markers + HTML labels + connector lines
    LOCS.forEach((loc, i) => {
      const marker = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 12, 12),
        new THREE.MeshBasicMaterial({ color: dark ? 0xaaaaaa : 0x333333 })
      );
      marker.position.copy(latLonToVec3(loc.lat, loc.lon, GLOBE_RADIUS + 0.15));
      globeGroup.add(marker);

      const el = document.createElement("div");
      el.className = `label ${loc.side}-side`;
      el.innerHTML = lang === "en" ? loc.name : loc.name_es;
      el.style.top = loc.top;
      if (loc.side === "left") el.style.left = loc.x; else el.style.right = loc.x;
      el.onclick = () => onCityLabelClick(i);
      el.onmouseenter = () => { if (!inTransition() && !busy && !document.body.classList.contains("video-mode")) highlightCountry(loc.iso); };
      el.onmouseleave = () => { if (!inTransition() && !busy && !document.body.classList.contains("video-mode")) unhighlightCountry(loc.iso); };
      labelLayer.appendChild(el);
      floatLabel(el);

      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      line.setAttribute("stroke", dark ? "#aaa" : "#555");
      line.setAttribute("stroke-width", "1");
      svgCanvas.appendChild(line);

      cityNodes.push({ mesh: marker, el, line, side: loc.side });
    });

    window.addEventListener("resize", onResize);

    journeyReady = true;
    applyLang();
    loadCountryBorders();   // async, decorates the globe
    animate();
  })();
  return sceneBuildPromise;
}

function floatLabel(el) {
  if (reduceMotion) return;
  const step = () => gsap.to(el, {
    "--fx": (32 * (Math.random() - 0.5)) + "px",
    "--fy": (32 * (Math.random() - 0.5)) + "px",
    duration: 2 + 2 * Math.random(), ease: "sine.inOut", onComplete: () => step()
  });
  step();
}

/* nebula: drifting dust, orbiting wire-planets, occasional shooting stars */
function farPoint(min, max) {
  for (let k = 0; k < 24; k++) {
    const r = min + Math.random() * (max - min);
    const t = Math.random() * Math.PI * 2;
    const p = Math.acos(2 * Math.random() - 1);
    const x = r * Math.sin(p) * Math.cos(t), y = r * Math.sin(p) * Math.sin(t), z = r * Math.cos(p);
    if (z < -8 || Math.hypot(x, y) > 28) return new THREE.Vector3(x, y, z);
  }
  const r = min + Math.random() * (max - min), t = Math.random() * Math.PI * 2;
  return new THREE.Vector3(r * Math.cos(t), (Math.random() - 0.5) * r * 0.35, -0.85 * r);
}
function buildNebula() {
  const dustGeo = new THREE.SphereGeometry(isMobile ? 0.07 : 0.09, 4, 4);
  const dustMat = new THREE.MeshBasicMaterial({ color: 0x555555, transparent: true, opacity: 0.32 });
  const count = isMobile ? 110 : 240;
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(dustGeo, dustMat);
    m.position.copy(farPoint(52, 108));
    nebulaGroup.add(m);
  }
  // a couple of big faint wire spheres (distant "planet")
  const planet = new THREE.Mesh(
    new THREE.SphereGeometry(isMobile ? 2.4 : 2.9, 14, 14),
    new THREE.MeshBasicMaterial({ color: 0xaaaaaa, wireframe: true, transparent: true, opacity: 0.12 })
  );
  planet.position.set(-58, 22, -78);
  nebulaGroup.add(planet);

  // orbiting moons
  const sys = new THREE.Group();
  sys.rotation.x = 0.42; sys.rotation.y = -0.35;
  nebulaGroup.add(sys);
  const defs = isMobile
    ? [{ r: 0.5, o: 56, s: 0.0011, op: 0.1 }, { r: 0.75, o: 78, s: 0.00075, op: 0.11 }, { r: 0.95, o: 98, s: 0.0005, op: 0.12, ring: true }]
    : [{ r: 0.45, o: 54, s: 0.0012, op: 0.09 }, { r: 0.6, o: 72, s: 0.00095, op: 0.1 }, { r: 0.8, o: 92, s: 0.00072, op: 0.11 }, { r: 1, o: 110, s: 0.00052, op: 0.12, ring: true }];
  defs.forEach((d, i) => {
    const holder = new THREE.Group();
    holder.rotation.y = (i / defs.length) * Math.PI * 2 + 0.4 * Math.random();
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(d.r, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0x888888, wireframe: true, transparent: true, opacity: d.op })
    );
    moon.position.x = d.o; holder.add(moon);
    if (d.ring) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.6 * d.r, 2.5 * d.r, 24),
        new THREE.MeshBasicMaterial({ color: 0x999999, wireframe: true, transparent: true, opacity: 0.08, side: THREE.DoubleSide })
      );
      ring.rotation.x = Math.PI / 2; moon.add(ring);
    }
    sys.add(holder);
    orbiters.push({ holder, speed: d.s });
  });
}

let spinValue = 0; // applied to globeGroup.rotation.y during the "spin" demo
function animateNebula() {
  nebulaGroup.rotation.y += 0.00006;
  nebulaGroup.rotation.x = 0.018 * mouseNY;
  nebulaGroup.rotation.z = 0.012 * mouseNX;
  orbiters.forEach((o) => { o.holder.rotation.y += o.speed; });

  // shooting stars
  shootTimer -= 1;
  if (shootTimer <= 0 && Math.random() < (isMobile ? 0.012 : 0.02)) {
    spawnShootingStar();
    shootTimer = isMobile ? 90 : 55;
  }
  for (let i = shootingStars.length - 1; i >= 0; i--) {
    const s = shootingStars[i]; s.life += 1;
    const pos = s.line.geometry.attributes.position.array;
    const dx = s.dir.x * s.speed, dy = s.dir.y * s.speed, dz = s.dir.z * s.speed;
    pos[0] += dx; pos[1] += dy; pos[2] += dz; pos[3] += dx; pos[4] += dy; pos[5] += dz;
    s.line.geometry.attributes.position.needsUpdate = true;
    s.line.material.opacity = 0.22 * (1 - s.life / s.maxLife);
    if (s.life >= s.maxLife) {
      nebulaGroup.remove(s.line); s.line.geometry.dispose(); s.line.material.dispose();
      shootingStars.splice(i, 1);
    }
  }
}
function spawnShootingStar() {
  const max = isMobile ? 2 : 4;
  if (shootingStars.length >= max) return;
  const start = farPoint(58, 92);
  const dir = new THREE.Vector3(0.6 * (Math.random() - 0.5), 0.35 * (Math.random() - 0.5) - 0.15, 0.35 + 0.4 * Math.random()).normalize();
  const end = start.clone().add(dir.clone().multiplyScalar(10 + 8 * Math.random()));
  const geo = new THREE.BufferGeometry().setFromPoints([start, end]);
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0x666666, transparent: true, opacity: 0.22 }));
  nebulaGroup.add(line);
  shootingStars.push({ line, dir, speed: 0.55 + 0.45 * Math.random(), life: 0, maxLife: 55 + 35 * Math.random() });
}

/* country borders from local Natural Earth geojson */
let bordersLoaded = false;
function loadCountryBorders() {
  if (bordersLoaded) return; bordersLoaded = true;
  fetch("vendor/ne_110m_admin_0_countries.geojson")
    .then((r) => r.json())
    .then((data) => {
      data.features.forEach((f) => {
        const iso = f.properties.ADM0_A3;
        const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
        polys.forEach((poly) => {
          poly.forEach((ring) => {
            const pts = [];
            ring.forEach((c) => { const v = latLonToVec3(c[1], c[0], GLOBE_RADIUS + 0.05); pts.push(v.x, v.y, v.z); });
            const g = new LineGeometry(); g.setPositions(pts);
            const l = new Line2(g, lineMatBase);
            globeGroup.add(l);
            if (iso) { (countryLines[iso] = countryLines[iso] || []).push(l); }
          });
        });
      });
    })
    .catch((e) => console.warn("borders load failed", e));
}

function highlightCountry(iso) {
  if (!iso || !countryLines[iso]) return;
  if (highlightedISO && highlightedISO !== iso) unhighlightCountry(highlightedISO);
  highlightedISO = iso;
  countryLines[iso].forEach((l) => (l.material = lineMatHi));
  lineMatHi.opacity = 1;
  highlightTween && highlightTween.kill();
  highlightTween = gsap.to(lineMatHi, { opacity: 0.2, duration: 0.6, yoyo: true, repeat: -1, ease: "power1.inOut" });
}
function unhighlightCountry(iso) {
  if (!iso || !countryLines[iso]) return;
  countryLines[iso].forEach((l) => (l.material = lineMatBase));
  highlightTween && (highlightTween.kill(), (highlightTween = null));
  lineMatHi.opacity = 1;
  highlightedISO = null;
}

/* =====================================================================
   RENDER LOOP — projects 3D markers to HTML labels
   ===================================================================== */
const _camDir = new THREE.Vector3();
const _world = new THREE.Vector3();
const _proj = new THREE.Vector3();

function animate() {
  requestAnimationFrame(animate);
  if (!renderer) return;
  if (document.body.classList.contains("gallery-mode") || document.body.classList.contains("final-mode")) return;

  if (document.body.classList.contains("journey-trans-spin") && spinValue > 0) globeGroup.rotation.y += spinValue;
  animateNebula();
  controls.update();
  lineMatBase.resolution.set(window.innerWidth, window.innerHeight);
  lineMatHi.resolution.set(window.innerWidth, window.innerHeight);
  renderer.render(scene, camera);

  if (document.body.classList.contains("intro-mode")) return;

  const halfW = window.innerWidth / 2, halfH = window.innerHeight / 2;
  _camDir.copy(camera.position).normalize();
  const selectDemo = document.body.classList.contains("journey-trans-select");

  cityNodes.forEach((n, i) => {
    if (document.body.classList.contains("journey-trans-spin")) {
      n.mesh.visible = false; n.el.style.display = "none"; n.line.style.display = "none"; return;
    }
    n.mesh.visible = true;
    n.mesh.getWorldPosition(_world);
    _proj.copy(_world).project(camera);
    const frontThresh = selectDemo ? -0.15 : 0.1;
    const facing = n.mesh.getWorldPosition(new THREE.Vector3()).normalize().dot(_camDir) > frontThresh;
    const onScreen = _proj.z < 1 && facing;

    if (selectDemo) {
      n.el.style.display = "block";
      const isCur = i === selectDemoIdx;
      n.el.style.opacity = isCur ? "1" : "0.42";
      if (onScreen) {
        n.line.style.display = "block";
        n.line.style.opacity = isCur ? "0.5" : "0.14";
        drawConnector(n, _proj, halfW, halfH);
      } else n.line.style.display = "none";
      return;
    }

    if (onScreen) {
      n.el.style.display = "block";
      n.line.style.display = "block";
      const dim = currentCity !== -1 && currentCity !== i;
      n.el.style.opacity = dim ? "0.2" : "1";
      n.line.style.opacity = dim ? "0.05" : "0.3";
      drawConnector(n, _proj, halfW, halfH);
    } else {
      n.el.style.display = "none"; n.line.style.display = "none";
    }
  });
}
function drawConnector(n, proj, halfW, halfH) {
  const sx = proj.x * halfW + halfW, sy = -proj.y * halfH + halfH;
  const rect = n.el.getBoundingClientRect();
  const ex = n.side === "left" ? rect.right : rect.left;
  const ey = rect.top + rect.height / 2;
  n.line.setAttribute("x1", sx); n.line.setAttribute("y1", sy);
  n.line.setAttribute("x2", ex); n.line.setAttribute("y2", ey);
}

function onResize() {
  const wasMobile = isMobileNow;
  isMobileNow = window.innerWidth < 768;
  DIST_JOURNEY = isMobileNow ? 75 : 65; DIST_SELECT = isMobileNow ? 92 : 80; DIST_INTRO = isMobileNow ? 200 : 150;
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobileNow ? 1.5 : 2));
  window.resizeStarCanvas && window.resizeStarCanvas();
  positionInstruction();
}
let isMobileNow = isMobile;

/* =====================================================================
   JOURNEY INSTRUCTION POSITIONING (under the globe)
   ===================================================================== */
function instructionTop() {
  const half = 0.5 * window.innerHeight;
  const fov = (camera ? camera.fov : 45) * Math.PI / 180;
  const visibleH = 2 * Math.tan(fov / 2) * DIST_JOURNEY;
  let top = half + (GLOBE_RADIUS / visibleH) * window.innerHeight + (isMobileNow ? 24 : 20);
  const nav = $("bottom-nav");
  if (nav) {
    const limit = nav.getBoundingClientRect().top - (isMobileNow ? 48 : 64);
    if (top > limit) top = limit;
  }
  return top;
}
function positionInstruction() {
  const top = instructionTop() + "px";
  document.documentElement.style.setProperty("--journey-text-top", top);
  const ji = $("journey-instruction");
  if (ji.classList.contains("blinking")) ji.style.top = top;
  const tt = $("transition-screen").querySelector(".transition-text");
  if ($("transition-screen").classList.contains("is-active") && tt) tt.style.top = top;
}

/* =====================================================================
   NAV PROGRESS / MODE HELPERS
   ===================================================================== */
function setNav(which) {
  const fill = $("nav-fill");
  document.querySelectorAll(".nav-item").forEach((e) => e.classList.remove("active"));
  document.querySelectorAll(".nav-dot").forEach((e) => e.classList.remove("active"));
  $("dot-1").classList.add("active");
  if (which === "nav-intro") { fill.style.width = "0%"; $("nav-intro").classList.add("active"); }
  else if (which === "nav-journey") { fill.style.width = "50%"; $("dot-2").classList.add("active"); $("nav-journey").classList.add("active"); }
  else if (which === "nav-wedding") { fill.style.width = "100%"; $("dot-2").classList.add("active"); $("dot-3").classList.add("active"); $("nav-wedding").classList.add("active"); }
}
function inTransition() { return document.body.classList.contains("section-transition-active"); }
function clearModes() {
  document.body.classList.remove("video-mode", "video-playing", "final-mode", "nav-visible", "gallery-mode");
  $("final-screen").classList.remove("show-scroll-hint");
}
function flyCamera(dist, dur, ease, onDone) {
  const target = camera.position.clone().normalize().multiplyScalar(dist);
  gsap.to(camera.position, {
    x: target.x, y: target.y, z: target.z, duration: dur, ease: ease || "power2.inOut",
    onUpdate: () => { camera.lookAt(0, 0, 0); controls.update(); },
    onComplete: onDone
  });
}

/* =====================================================================
   TRANSITION DEMOS (spin + select)
   ===================================================================== */
let selectDemoIdx = -1, selectTimer = null, spinTween = null;
const SELECT_CYCLE = [0, 1, 2, 3, 5, 7];

function startSpinDemo() {
  document.body.classList.add("journey-trans-demo", "journey-trans-spin");
  document.body.classList.remove("journey-trans-select");
  stopSelectDemo();
  gsap.set("#label-layer", { opacity: 0 });
  cityNodes.forEach((n) => { n.mesh.visible = false; n.el.style.display = "none"; n.line.style.display = "none"; });
  controls.autoRotate = false;
  spinValue = 0.002;
  spinTween && spinTween.kill();
  spinTween = gsap.timeline()
    .to({ v: 0.002 }, { v: 0.07, duration: 1.4, ease: "power2.in", onUpdate: function () { spinValue = this.targets()[0].v; } })
    .to({ v: 0.07 }, { v: 0.07, duration: 0.5 })
    .to({ v: 0.07 }, { v: 0.002, duration: 1.4, ease: "power2.out", onUpdate: function () { spinValue = this.targets()[0].v; } });
  gsap.set("#trans-spin-demo", { opacity: 0 });
  gsap.to("#trans-spin-demo", { opacity: 0.85, duration: 0.6 });
}
function stopSpinDemo() {
  spinTween && (spinTween.kill(), (spinTween = null));
  spinValue = 0;
  gsap.set("#trans-spin-demo", { opacity: 0 });
}
function startSelectDemo() {
  document.body.classList.remove("journey-trans-spin");
  document.body.classList.add("journey-trans-select");
  stopSpinDemo();
  cityNodes.forEach((n) => { n.mesh.visible = true; n.el.style.removeProperty("display"); n.line.style.removeProperty("display"); });
  gsap.set("#label-layer", { opacity: 1 });
  gsap.set("#svg-canvas", { opacity: 1 });
  controls.autoRotate = false;
  // ease camera to a framing that shows the select region
  controls.autoRotate = false;
  const framed = latLonToVec3(34, -74, DIST_SELECT);
  gsap.killTweensOf(camera.position);
  gsap.to(camera.position, {
    x: framed.x, y: framed.y, z: framed.z, duration: 1, ease: "power2.inOut",
    onUpdate: () => { camera.lookAt(0, 0, 0); controls.update(); },
    onComplete: runSelectCycle
  });
}
function runSelectCycle() {
  let k = 0;
  const step = () => {
    const idx = SELECT_CYCLE[k % SELECT_CYCLE.length];
    selectDemoIdx = idx;
    cityNodes.forEach((n, i) => n.el.classList.toggle("label-demo-highlight", i === idx));
    const loc = LOCS[idx];
    if (loc) { if (highlightedISO && highlightedISO !== loc.iso) unhighlightCountry(highlightedISO); highlightCountry(loc.iso); }
    moveSelectCursor(cityNodes[idx].el);
    k++;
  };
  step();
  selectTimer = setInterval(step, 1300);
}
function moveSelectCursor(el) {
  const cur = $("trans-select-cursor");
  if (!cur || !el) return;
  const r = el.getBoundingClientRect();
  gsap.to(cur, { opacity: 1, left: r.left + r.width / 2, top: r.top + r.height / 2, duration: 0.45, ease: "power2.out" });
}
function stopSelectDemo() {
  selectTimer && (clearInterval(selectTimer), (selectTimer = null));
  selectDemoIdx = -1;
  highlightedISO && unhighlightCountry(highlightedISO);
  cityNodes.forEach((n) => n.el.classList.remove("label-demo-highlight"));
  gsap.to("#trans-select-cursor", { opacity: 0, duration: 0.3 });
}
function stopDemos() {
  stopSpinDemo(); stopSelectDemo();
  document.body.classList.remove("journey-trans-spin", "journey-trans-select");
  gsap.set("#trans-select-cursor", { opacity: 0 });
  gsap.set("#label-layer", { opacity: 1 });
  cityNodes.forEach((n) => { n.mesh.visible = true; n.el.style.removeProperty("display"); n.line.style.removeProperty("display"); n.el.style.removeProperty("opacity"); n.line.style.removeProperty("opacity"); });
  controls.autoRotate = true; controls.autoRotateSpeed = 1;
}

/* play the transition text lines, firing onLineStart for each */
function playTransLines(textEl, opts) {
  const { onLineStart, fadeIn = 1, hold = 1.1, fadeOut = 1 } = opts || {};
  const lines = textEl.querySelectorAll(".trans-line");
  gsap.set(lines, { opacity: 0 });
  const tl = gsap.timeline();
  lines.forEach((line) => {
    tl.call(() => onLineStart && onLineStart(line))
      .to(line, { opacity: 1, duration: fadeIn, ease: "power2.inOut" })
      .to(line, { opacity: 0, duration: fadeOut, delay: hold, ease: "power2.inOut" });
  });
  return tl;
}

/* =====================================================================
   SECTION NAVIGATION
   ===================================================================== */
function resetTransients() {
  gsap.killTweensOf(camera ? camera.position : {});
  stopDemos();
  document.body.classList.remove("journey-trans-demo");
  gsap.set("#transition-screen", { visibility: "hidden", opacity: 0 });
  gsap.set("#final-transition-screen", { visibility: "hidden", opacity: 0 });
  const tt = $("transition-screen").querySelector(".transition-text");
  if (tt) gsap.set(tt.querySelectorAll(".trans-line"), { opacity: 0 });
}
function hideStaticOverlays() {
  ["intro-overlay", "transition-screen", "final-transition-screen", "final-screen", "gallery-screen"].forEach((id) => {
    const el = $(id); el.style.visibility = "hidden"; el.style.opacity = "0";
  });
  $("transition-screen").classList.remove("is-active");
}

/* ---- INTRO ---- */
function goIntro() {
  resetTransients(); hideStaticOverlays(); clearModes();
  setNav("nav-intro");
  $("modal").classList.remove("active"); $("modal-video").pause();
  currentCity = -1; refreshJourneyNavLabel();
  $("journey-instruction").classList.remove("blinking");
  $("star-canvas").style.opacity = "0";
  document.body.classList.add("intro-mode");
  $("intro-overlay").style.visibility = "visible"; $("intro-overlay").style.opacity = "1";
  gsap.to($("persistent-header"), { opacity: 0, duration: 1 });
  $("persistent-header").style.pointerEvents = "none";
  if (journeyReady) {
    gsap.to(["#three-canvas", "#svg-canvas"], { opacity: 1, duration: 1 });
    controls.autoRotate = true;
    flyCamera(DIST_INTRO, 1.5);
  }
  introVideo.currentTime = 0; playIntroVideo(); playIntroText();
}

/* ---- JOURNEY (with intro->journey transition demo) ---- */
async function goJourneyWithDemo(after) {
  await buildScene();
  resetTransients(); hideStaticOverlays();
  clearModes();
  document.body.classList.remove("intro-mode", "final-mode", "gallery-mode");
  document.body.classList.add("section-transition-active");
  $("star-canvas").style.opacity = "1";
  $("journey-instruction").classList.remove("blinking");
  gsap.to($("persistent-header"), { opacity: 1, duration: 1 });
  $("persistent-header").style.pointerEvents = "auto";

  const ts = $("transition-screen");
  const textEl = ts.querySelector(".transition-text");
  let phase = null;
  const tl = gsap.timeline();
  tl.set(["#intro-overlay", "#final-screen", "#gallery-screen"], { visibility: "hidden", opacity: 0 })
    .set(ts, { visibility: "visible", opacity: 1 })
    .call(() => { ts.classList.add("is-active"); positionInstruction(); })
    .set(["#three-canvas", "#svg-canvas"], { opacity: 1 })
    .set("#label-layer", { opacity: 0 })
    .call(() => document.body.classList.add("journey-trans-demo"))
    .add(playTransLines(textEl, {
      onLineStart: (line) => {
        const ph = line.dataset.phase;
        if (ph && ph !== phase) { phase = ph; if (ph === "spin") startSpinDemo(); else if (ph === "select") { startSelectDemo(); positionInstruction(); } }
      }
    }))
    .call(() => stopDemos())
    .to(ts, { opacity: 0, duration: 0.5, ease: "power2.inOut", onComplete: () => finishJourney(after) });

  // overall camera glide inward
  const aim = camera.position.clone().normalize().multiplyScalar(DIST_SELECT);
  gsap.to(camera.position, { x: aim.x, y: aim.y, z: aim.z, duration: 2.5, ease: "power3.inOut", onUpdate: () => controls.update() });
}
function finishJourney(after) {
  const ts = $("transition-screen");
  ts.classList.remove("is-active");
  const tt = ts.querySelector(".transition-text"); tt && tt.style.removeProperty("top");
  gsap.set(ts, { visibility: "hidden", opacity: 0 });
  document.body.classList.remove("journey-trans-demo", "section-transition-active");
  gsap.set(["#three-canvas", "#svg-canvas", "#label-layer"], { opacity: 1 });
  cityNodes.forEach((n) => { n.mesh.visible = true; n.el.style.removeProperty("display"); n.line.style.removeProperty("display"); });
  controls.autoRotate = true; controls.autoRotateSpeed = 1;
  $("journey-instruction").classList.add("blinking");
  positionInstruction();
  preloadVideo(0);
  after && after();
}
/* quick journey view (no demo) used when returning from wedding/gallery */
function quickJourney() {
  resetTransients(); hideStaticOverlays(); clearModes();
  document.body.classList.remove("intro-mode", "final-mode", "gallery-mode");
  gsap.set($("persistent-header"), { opacity: 1 }); $("persistent-header").style.pointerEvents = "auto";
  gsap.set(["#three-canvas", "#svg-canvas", "#label-layer"], { opacity: 1 });
  $("star-canvas").style.opacity = "1";
  cityNodes.forEach((n) => { n.mesh.visible = true; n.el.style.removeProperty("display"); n.line.style.removeProperty("display"); });
  const aim = camera.position.clone().normalize().multiplyScalar(DIST_JOURNEY);
  camera.position.copy(aim); camera.lookAt(0, 0, 0); controls.autoRotate = true; controls.autoRotateSpeed = 1; controls.update();
  currentCity = -1; refreshJourneyNavLabel();
  $("journey-instruction").classList.add("blinking"); positionInstruction();
  preloadVideo(0);
}

/* ---- WEDDING ---- */
function enterWeddingTransition(after) {
  resetTransients(); hideStaticOverlays(); clearModes();
  document.body.classList.remove("intro-mode", "gallery-mode");
  document.body.classList.add("section-transition-active");
  $("journey-instruction").classList.remove("blinking");
  $("star-canvas").style.opacity = "1";
  gsap.to($("persistent-header"), { opacity: 1, duration: 1 });
  $("persistent-header").style.pointerEvents = "auto";

  const fts = $("final-transition-screen");
  const textEl = fts.querySelector(".transition-text");
  const tl = gsap.timeline();
  tl.set(["#three-canvas", "#svg-canvas", "#label-layer"], { opacity: 0 })
    .set($("final-screen"), { visibility: "visible", opacity: 0 })
    .set(fts, { visibility: "visible", opacity: 1 })
    .add(playTransLines(textEl, { fadeIn: 0.7, hold: 0.7, fadeOut: 0.7 }))
    .call(() => after && after())
    .to(fts, { opacity: 0, duration: 0.75, ease: "power2.inOut", onComplete: () => { gsap.set(fts, { visibility: "hidden", opacity: 0 }); document.body.classList.remove("section-transition-active"); } })
    .to($("final-screen"), { opacity: 1, duration: 0.75, ease: "power2.inOut" }, "<");
}
function showWedding() {
  setNav("nav-wedding");
  clearModes();
  document.body.classList.add("final-mode");
  $("intro-overlay").style.visibility = "hidden"; $("intro-overlay").style.opacity = "0";
  gsap.to($("persistent-header"), { opacity: 1, duration: 1 });
  const fs = $("final-screen");
  fs.classList.add("show-scroll-hint");
  setTimeout(() => fs.classList.remove("show-scroll-hint"), 3000);
  setTimeout(updateScrollHint, 500);
  if (journeyReady) flyCamera(DIST_JOURNEY, 1.5, "power2.inOut", () => { controls.autoRotate = true; });
}

/* =====================================================================
   CITY VIDEO MODAL + AUTO ADVANCE
   ===================================================================== */
const modal = $("modal");
const modalVideo = $("modal-video");
const preloadCache = new Set();

function preloadVideo(i) {
  if (!LOCS[i] || preloadCache.has(i)) return;
  preloadCache.add(i);
  const v = document.createElement("video");
  v.muted = true; v.preload = "auto"; v.src = LOCS[i].video;
  v.load();
}
function onCityLabelClick(i) {
  if (inTransition()) {
    // user clicked a label during the demo: jump straight in
    resetTransients(); stopDemos();
    document.body.classList.remove("section-transition-active");
    gsap.set($("transition-screen"), { visibility: "hidden", opacity: 0 });
  }
  seqStep = 0;
  openCity(i);
}
function openCity(i) {
  if (busy) return;
  videoActive = true;
  highlightedISO && unhighlightCountry(highlightedISO);
  currentCity = i;
  setNav("nav-journey");
  refreshJourneyNavLabel();
  document.body.classList.add("video-mode");
  document.body.classList.remove("nav-visible");
  $("bottom-nav").style.pointerEvents = "none";
  $("journey-instruction").classList.remove("blinking");

  const loc = LOCS[i];
  highlightCountry(loc.iso);
  preloadVideo(i);
  busy = true;
  controls.autoRotate = false;

  const world = new THREE.Vector3();
  cityNodes[i].mesh.getWorldPosition(world);
  const dest = world.clone().normalize().multiplyScalar(DIST_CITY());
  gsap.to(camera.position, {
    x: dest.x, y: dest.y, z: dest.z, duration: 1.5, ease: "power2.inOut",
    onUpdate: () => camera.lookAt(0, 0, 0),
    onComplete: () => playCityVideo(loc, i).finally(() => { busy = false; })
  });
}
async function playCityVideo(loc, i) {
  $("modal-city").innerText = lang === "en" ? loc.name : loc.name_es;
  $("modal-location").innerText = lang === "en" ? loc.subname : loc.subname_es;
  modal.classList.remove("active", "preparing");
  modalVideo.pause();
  modalVideo.src = loc.video;
  modalVideo.muted = true;
  modalVideo.classList.add;
  modal.classList.add("preparing");
  modalVideo.load();
  await new Promise((res) => {
    if (modalVideo.readyState >= 3) return res();
    const done = () => res();
    modalVideo.addEventListener("canplay", done, { once: true });
    setTimeout(done, 8000);
  });
  try { await modalVideo.play(); } catch (e) {}
  modal.classList.remove("preparing");
  modal.classList.add("active");
  document.body.classList.add("video-playing", "nav-visible");
  preloadVideo((i + 1) % LOCS.length);
}
modalVideo.onended = () => {
  if (!videoActive) return;            // a manual nav cancelled the chain
  seqStep++;
  if (seqStep >= LOCS.length) {
    videoActive = false;
    closeModalToGlobe(() => { currentCity = -1; refreshJourneyNavLabel(); enterWeddingTransition(showWedding); });
  } else {
    const next = (currentCity + 1) % LOCS.length;
    preloadVideo(next);
    closeModalToGlobe(() => { if (videoActive) openCity(next); });
  }
};
function closeModalToGlobe(cb) {
  if (currentCity !== -1) { const l = LOCS[currentCity]; l.iso && unhighlightCountry(l.iso); }
  modal.classList.remove("active", "preparing");
  modalVideo.pause(); modalVideo.removeAttribute("src"); modalVideo.load();
  document.body.classList.remove("video-mode", "video-playing", "nav-visible");
  $("bottom-nav").style.pointerEvents = "auto";
  syncMuteIcons();
  $("journey-instruction").classList.add("blinking");
  busy = true;
  flyCamera(DIST_JOURNEY, 1.2, "power2.out", () => { controls.autoRotate = true; busy = false; positionInstruction(); cb && cb(); });
}
$("video-stop-btn").onclick = () => {
  videoActive = false;
  closeModalToGlobe(() => { currentCity = -1; seqStep = 0; refreshJourneyNavLabel(); setNav("nav-journey"); });
};
$("video-skip-btn").onclick = () => {
  videoActive = false;
  closeModalToGlobe(() => { currentCity = -1; seqStep = 0; refreshJourneyNavLabel(); enterWeddingTransition(showWedding); });
};

/* =====================================================================
   COUNTDOWN
   ===================================================================== */
function tickCountdown() {
  const now = new Date();
  if (TARGET.getTime() - now.getTime() <= 0) { ["d-months","d-days","d-hours","d-mins","d-secs"].forEach(id=>$(id).innerText="00"); return; }
  let months = (TARGET.getFullYear() - now.getFullYear()) * 12 + (TARGET.getMonth() - now.getMonth());
  let anchor = new Date(now); anchor.setMonth(anchor.getMonth() + months);
  if (anchor > TARGET) { months--; anchor = new Date(now); anchor.setMonth(anchor.getMonth() + months); }
  const diff = TARGET - anchor;
  const days = Math.floor(diff / 864e5);
  const hours = Math.floor((diff % 864e5) / 36e5);
  const mins = Math.floor((diff % 36e5) / 6e4);
  const secs = Math.floor((diff % 6e4) / 1e3);
  $("d-months").innerText = String(months).padStart(2, "0");
  $("d-days").innerText = String(days).padStart(2, "0");
  $("d-hours").innerText = String(hours).padStart(2, "0");
  $("d-mins").innerText = String(mins).padStart(2, "0");
  $("d-secs").innerText = String(secs).padStart(2, "0");
}
setInterval(tickCountdown, 1000); tickCountdown();

/* =====================================================================
   WEDDING TABS + SCROLL HINT
   ===================================================================== */
const contentWrap = document.querySelector(".final-content-wrapper");
let scrollHintTimer, scrollbarTimer;
function updateScrollHint() {
  const ind = $("wedding-scroll-indicator");
  scrollHintTimer && clearTimeout(scrollHintTimer);
  if (contentWrap && contentWrap.scrollHeight > contentWrap.clientHeight + 10) {
    ind.classList.add("visible");
    scrollHintTimer = setTimeout(() => ind.classList.remove("visible"), 1200);
  } else ind.classList.remove("visible");
}
document.querySelectorAll(".wedding-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".wedding-tab").forEach((t) => t.classList.remove("active"));
    document.querySelectorAll(".tab-content").forEach((c) => c.classList.remove("active"));
    tab.classList.add("active");
    const tc = $(tab.dataset.target); tc.classList.add("active");
    if (tab.dataset.target === "tab-timeline") tc.querySelectorAll(".timeline-item").forEach((it) => { it.style.animation = "none"; void it.offsetWidth; it.style.animation = ""; });
    setTimeout(updateScrollHint, 300);
  });
});
if (contentWrap) {
  contentWrap.addEventListener("scroll", () => {
    const ind = $("wedding-scroll-indicator");
    if (ind.classList.contains("visible")) { ind.classList.remove("visible"); scrollHintTimer && clearTimeout(scrollHintTimer); }
    const max = contentWrap.scrollHeight - contentWrap.clientHeight;
    const fill = $("wedding-scrollbar-fill"), cont = $("wedding-scrollbar-container");
    if (max > 0) {
      fill.style.height = (contentWrap.scrollTop / max) * 100 + "%";
      cont.classList.add("is-scrolling");
      clearTimeout(scrollbarTimer); scrollbarTimer = setTimeout(() => cont.classList.remove("is-scrolling"), 1000);
    } else fill.style.height = "0%";
  });
}

/* =====================================================================
   FAQ ACCORDION
   ===================================================================== */
const faqItems = document.querySelectorAll(".faq-item");
faqItems.forEach((item) => {
  const q = item.querySelector(".faq-question");
  q.addEventListener("click", () => {
    const open = item.classList.contains("active");
    faqItems.forEach((it) => { it.classList.remove("active"); it.querySelector(".faq-question").setAttribute("aria-expanded", "false"); });
    if (!open) { item.classList.add("active"); q.setAttribute("aria-expanded", "true"); }
  });
});

/* =====================================================================
   RSVP
   ===================================================================== */
const rsvpOverlay = $("rsvp-overlay");
function closeRsvp() { rsvpOverlay.classList.remove("active"); }
$("rsvp-btn").onclick = () => {
  $("rsvp-form-section").style.display = "block";
  $("rsvp-success").style.display = "none";
  $("rsvp-form").reset();
  $("rsvp-conditional").style.display = "none";
  $("rsvp-plus-one-field").style.display = "none";
  rsvpOverlay.classList.add("active");
};
$("rsvp-close-btn").onclick = closeRsvp;
$("rsvp-done-btn").onclick = closeRsvp;
rsvpOverlay.onclick = (e) => { if (e.target === rsvpOverlay) closeRsvp(); };
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && rsvpOverlay.classList.contains("active")) closeRsvp(); });
document.querySelectorAll('input[name="attending"]').forEach((r) => {
  r.onchange = () => {
    const yes = document.querySelector('input[name="attending"]:checked')?.value === "yes";
    $("rsvp-conditional").style.display = yes ? "block" : "none";
    if (!yes) $("rsvp-plus-one-field").style.display = "none";
  };
});
$("rsvp-guests").onchange = () => {
  const plus = $("rsvp-guests").value === "+1";
  $("rsvp-plus-one-field").style.display = plus ? "block" : "none";
  if (!plus) $("rsvp-plus-name").value = "";
};
$("rsvp-form").onsubmit = async (e) => {
  e.preventDefault();
  const btn = $("rsvp-submit-btn"); const txt = btn.querySelector(".btn-text");
  btn.disabled = true; txt.innerText = T[lang].rsvpSending;
  // local demo: no backend — just acknowledge
  await new Promise((r) => setTimeout(r, 600));
  btn.disabled = false; txt.innerText = T[lang].rsvpSubmit;
  $("rsvp-form-section").style.display = "none";
  $("rsvp-success").style.display = "block";
};

/* =====================================================================
   GALLERY (local images + in-memory uploads + lightbox)
   ===================================================================== */
const galleryScreen = $("gallery-screen");
const grid = $("gallery-grid");
let photos = [];        // {full, thumb}
let lbIndex = 0;
let returnSection = "nav-wedding";

function renderGallery() {
  $("gallery-loading").style.display = "none";
  if (!photos.length) { grid.innerHTML = ""; $("gallery-empty").style.display = "flex"; return; }
  $("gallery-empty").style.display = "none";
  grid.innerHTML = "";
  photos.forEach((p, i) => {
    const cell = document.createElement("div"); cell.className = "gallery-grid-item";
    const img = document.createElement("img"); img.src = p.thumb; img.alt = `Gallery photo ${i + 1}`; img.loading = "lazy";
    img.onclick = () => { lbIndex = i; openLightbox(); };
    cell.appendChild(img); grid.appendChild(cell);
    setTimeout(() => cell.classList.add("visible"), 60 * i);
  });
}
function openGallery() {
  const active = document.querySelector(".nav-item.active");
  if (active) returnSection = active.id;
  resetTransients(); hideStaticOverlays(); clearModes();
  modal.classList.remove("active"); modalVideo.pause();
  document.body.classList.remove("intro-mode");
  document.body.classList.add("gallery-mode");
  $("star-canvas").style.opacity = "1";
  $("intro-overlay").style.visibility = "hidden"; $("intro-overlay").style.opacity = "0";
  gsap.to(["#three-canvas", "#svg-canvas", "#label-layer"], { opacity: 0, duration: 0.5 });
  gsap.to($("persistent-header"), { opacity: 1, duration: 1 }); $("persistent-header").style.pointerEvents = "auto";
  galleryScreen.style.visibility = "visible";
  gsap.to(galleryScreen, { opacity: 1, duration: 1 });
  $("journey-instruction").classList.remove("blinking");
  if (!photos.length) { photos = CFG.gallery.slice(); }
  renderGallery();
}
$("gallery-open-btn").onclick = openGallery;
$("gallery-detail-btn").onclick = openGallery;
$("gallery-close-btn").onclick = () => {
  const el = $(returnSection) || $("nav-wedding");
  el.click();
};

// uploads -> in-memory preview
function handleFiles(files) {
  const status = $("gallery-upload-status");
  status.innerText = T[lang].galleryUpload;
  Array.from(files).forEach((f) => { const url = URL.createObjectURL(f); photos.unshift({ full: url, thumb: url }); });
  status.innerText = "";
  renderGallery();
}
$("gallery-upload-btn").onclick = () => $("gallery-file-input").click();
$("gallery-camera-btn").onclick = () => $("gallery-camera-input").click();
$("gallery-file-input").onchange = (e) => { if (e.target.files.length) handleFiles(e.target.files); e.target.value = ""; };
$("gallery-camera-input").onchange = (e) => { if (e.target.files.length) handleFiles(e.target.files); e.target.value = ""; };

// lightbox
const lightbox = $("gallery-lightbox");
function openLightbox() { renderLightbox(); lightbox.classList.add("active"); }
function renderLightbox() {
  const p = photos[lbIndex]; if (!p) return;
  $("lightbox-img").src = p.full;
  $("lightbox-counter").innerText = `${lbIndex + 1} / ${photos.length}`;
}
function closeLightbox() { lightbox.classList.remove("active"); $("lightbox-img").src = ""; }
document.querySelector(".lightbox-close").onclick = closeLightbox;
$("lightbox-img").onclick = closeLightbox;
document.querySelector(".lightbox-prev").onclick = (e) => { e.stopPropagation(); lbIndex = (lbIndex - 1 + photos.length) % photos.length; renderLightbox(); };
document.querySelector(".lightbox-next").onclick = (e) => { e.stopPropagation(); lbIndex = (lbIndex + 1) % photos.length; renderLightbox(); };
lightbox.onclick = (e) => { if (e.target === lightbox) closeLightbox(); };
document.querySelector(".lightbox-download").onclick = () => { const p = photos[lbIndex]; if (p) window.open(p.full, "_blank"); };
document.addEventListener("keydown", (e) => {
  if (!lightbox.classList.contains("active")) return;
  if (e.key === "Escape") closeLightbox();
  if (e.key === "ArrowLeft") { lbIndex = (lbIndex - 1 + photos.length) % photos.length; renderLightbox(); }
  if (e.key === "ArrowRight") { lbIndex = (lbIndex + 1) % photos.length; renderLightbox(); }
});

/* =====================================================================
   NAV BUTTONS + EXPLORE
   ===================================================================== */
/* Cancel any in-flight city-video chain so manual navigation always wins. */
function cancelVideo() {
  videoActive = false; busy = false;
  if (camera) gsap.killTweensOf(camera.position);
  modal.classList.remove("active", "preparing");
  modalVideo.pause();
  document.body.classList.remove("video-mode", "video-playing", "nav-visible");
  if (currentCity !== -1) { const l = LOCS[currentCity]; if (l && l.iso) unhighlightCountry(l.iso); }
  currentCity = -1; seqStep = 0;
  $("bottom-nav").style.pointerEvents = "auto";
}

$("next-btn").onclick = () => { bgm.play().catch(() => {}); setNav("nav-journey"); goJourneyWithDemo(); };
$("persistent-header").onclick = () => $("nav-intro").click();

$("nav-intro").onclick = async () => {
  cancelVideo();
  bgm.pause();
  goIntro();
};
$("nav-journey").onclick = () => {
  cancelVideo();
  setNav("nav-journey");
  bgm.play().catch(() => {});
  refreshJourneyNavLabel();
  if (!journeyReady || document.body.classList.contains("intro-mode")) goJourneyWithDemo(() => { currentCity = -1; controls.autoRotate = true; });
  else { buildScene().then(quickJourney); }
};
$("nav-wedding").onclick = () => {
  cancelVideo();
  setNav("nav-wedding");
  bgm.play().catch(() => {});
  buildScene().then(() => {
    if (document.body.classList.contains("gallery-mode")) {
      resetTransients(); hideStaticOverlays();
      gsap.set(["#three-canvas", "#svg-canvas", "#label-layer"], { opacity: 0 });
      gsap.set($("final-screen"), { visibility: "visible", opacity: 1 });
      showWedding();
    } else if (journeyReady) {
      enterWeddingTransition(showWedding);
    }
  });
};

/* =====================================================================
   INIT
   ===================================================================== */
syncMuteIcons();
applyLang();
if (document.body.classList.contains("dark-theme")) applyGlobeTheme(true);
