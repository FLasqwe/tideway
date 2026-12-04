// TIDEWAY: хромированная яхта на шейдерном море. Процедурная модель на three.js.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export function mountShip(stage) {
  const canvas = stage.querySelector('canvas');
  const coarse = matchMedia('(pointer: coarse)').matches;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const posterMode = /[?&]poster/.test(location.search);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: posterMode });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, coarse ? 1.25 : 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 80);
  const LOOK = new THREE.Vector3(0, 0.35, 0);

  /* ── окружение для отражений: светлое небо, тёмное море, софтбоксы ── */
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = new THREE.Scene();
  const gc = document.createElement('canvas'); gc.width = 4; gc.height = 256;
  const g = gc.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.4, '#eef3f4'); gr.addColorStop(0.49, '#b8cacd'); gr.addColorStop(0.53, '#1d5a64'); gr.addColorStop(1, '#04141a');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  const skyTex = new THREE.CanvasTexture(gc); skyTex.colorSpace = THREE.SRGBColorSpace;
  env.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide })));
  const panel = (w, h, x, y, z, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
  panel(12, 3, -5, 9, 6, '#ffffff', 3.2);
  panel(2.2, 10, 10, 3, 1, '#ffffff', 2.4);
  panel(8, 1.4, 0, 5, -10, '#ffffff', 1.8);
  panel(5, 2.5, -10, 1.2, -2, '#ff6a45', 0.9);
  scene.environment = pmrem.fromScene(env, 0.015).texture;
  const sunDir = new THREE.Vector3(-0.45, 0.75, 0.5).normalize();
  const sun = new THREE.DirectionalLight(0xffffff, 1.1); sun.position.copy(sunDir).multiplyScalar(10); scene.add(sun);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x1d5a64, 0.35));

  /* ── материалы ── */
  const chrome = new THREE.MeshPhysicalMaterial({ color: 0xf2f5f6, metalness: 1, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.04 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x050d10, metalness: 0.95, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 0.55 });
  const coralM = new THREE.MeshPhysicalMaterial({ color: 0xff6a45, metalness: 0.3, roughness: 0.25, clearcoat: 1, side: THREE.DoubleSide });
  // текстура борта: глубокий морской цвет, коралловая полоса, серебряная ватерлиния, тёмные окна
  const hc = document.createElement('canvas'); hc.width = 1024; hc.height = 256;
  const h = hc.getContext('2d');
  h.fillStyle = '#0f3440'; h.fillRect(0, 0, 1024, 256);
  const shade = h.createLinearGradient(0, 0, 0, 256); shade.addColorStop(0, 'rgba(255,255,255,.06)'); shade.addColorStop(1, 'rgba(0,0,0,.35)'); h.fillStyle = shade; h.fillRect(0, 0, 1024, 256);
  h.fillStyle = '#ff6a45'; h.fillRect(0, 12, 1024, 9);
  h.fillStyle = '#dfe7e9'; h.fillRect(0, 26, 1024, 3);
  h.fillStyle = '#e9eef0'; h.fillRect(0, 150, 1024, 5);
  h.fillStyle = '#071a20'; h.fillRect(0, 155, 1024, 101);
  h.fillStyle = '#04090b';
  const slot = (x, w) => { h.beginPath(); if (h.roundRect) h.roundRect(x, 58, w, 16, 8); else h.rect(x, 58, w, 16); h.fill(); };
  slot(300, 120); slot(440, 150); slot(610, 90);
  for (let i = 0; i < 4; i++) { h.beginPath(); h.arc(250 - i * 34, 66, 6, 0, 7); h.fill(); }
  const hullTex = new THREE.CanvasTexture(hc); hullTex.colorSpace = THREE.SRGBColorSpace; hullTex.anisotropy = 4;
  const hullMat = new THREE.MeshPhysicalMaterial({ map: hullTex, metalness: 0.45, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.03, side: THREE.DoubleSide });
  const teak = new THREE.MeshStandardMaterial({ color: 0xcbb393, roughness: 0.55, metalness: 0 });

  /* ── корпус: лофт по шпангоутам ── */
  const L = 4.2, ST = 90, HALF = 16;
  const sOf = i => i / (ST - 1);
  const halfW = s => s < 0.62 ? 0.6 * (0.9 + 0.1 * Math.sin(Math.PI * Math.min(1, s / 0.62) * 0.5)) : 0.6 * Math.pow(Math.cos(((s - 0.62) / 0.38) * Math.PI / 2), 0.85);
  const deckY = s => 0.4 + 0.2 * Math.pow(s, 2.6);
  const keelY = s => -0.3 + 0.36 * Math.pow(Math.max(0, (s - 0.7) / 0.3), 2.2) + 0.08 * Math.pow(Math.max(0, (0.12 - s) / 0.12), 2);
  const rake = (s, v) => v * 0.42 * Math.pow(s, 5); // наклонный форштевень
  const pos = [], uv = [], idx = [];
  const ring = 2 * HALF + 1;
  for (let i = 0; i < ST; i++) {
    const s = sOf(i), w = halfW(s), dy = deckY(s), ky = keelY(s);
    for (let j = 0; j < ring; j++) {
      const side = j < HALF ? 1 : -1, k = j < HALF ? j : 2 * HALF - j; // 0..HALF..0
      const t = k / HALF; // 0 у палубы, 1 у киля
      const z = side * w * Math.pow(Math.cos(t * Math.PI / 2), 0.55) * (1 + 0.04 * (1 - t));
      const y = dy + (ky - dy) * Math.pow(Math.sin(t * Math.PI / 2), 1.25);
      const x = -L / 2 + s * L + rake(s, 1 - t);
      pos.push(x, y, z); uv.push(s, 1 - t);
    }
  }
  for (let i = 0; i < ST - 1; i++) for (let j = 0; j < ring - 1; j++) {
    const a = i * ring + j, b = a + ring;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  let hullGeo = new THREE.BufferGeometry();
  hullGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  hullGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  hullGeo.setIndex(idx); hullGeo.computeVertexNormals();
  const yacht = new THREE.Group(), body = new THREE.Group(); yacht.add(body);
  body.add(new THREE.Mesh(hullGeo, hullMat));
  // транец
  const tr = new THREE.Shape(); { const s = 0, w = halfW(s), dy = deckY(s), ky = keelY(s);
    for (let k = 0; k <= HALF; k++) { const t = k / HALF; const z = w * Math.pow(Math.cos(t * Math.PI / 2), 0.55) * (1 + 0.04 * (1 - t)); const y = dy + (ky - dy) * Math.pow(Math.sin(t * Math.PI / 2), 1.25); k ? tr.lineTo(z, y) : tr.moveTo(z, y); }
    for (let k = HALF; k >= 0; k--) { const t = k / HALF; const z = -w * Math.pow(Math.cos(t * Math.PI / 2), 0.55) * (1 + 0.04 * (1 - t)); const y = dy + (ky - dy) * Math.pow(Math.sin(t * Math.PI / 2), 1.25); tr.lineTo(z, y); } }
  const trGeo = new THREE.ShapeGeometry(tr); trGeo.rotateY(-Math.PI / 2); trGeo.translate(-L / 2 + 0.001, 0, 0);
  body.add(new THREE.Mesh(trGeo, new THREE.MeshPhysicalMaterial({ color: 0x0f3440, metalness: 0.45, roughness: 0.2, clearcoat: 1, side: THREE.DoubleSide })));
  // палуба из тика
  const dpos = [], didx = [];
  for (let i = 0; i < ST; i++) { const s = sOf(i), w = halfW(s) * 1.035, y = deckY(s), x = -L / 2 + s * L + rake(s, 1); for (let k = 0; k <= 6; k++) { const z = -w + (2 * w * k) / 6; dpos.push(x, y + 0.025 * (1 - Math.pow(z / (w || 1), 2)), z); } }
  for (let i = 0; i < ST - 1; i++) for (let k = 0; k < 6; k++) { const a = i * 7 + k, b = a + 7; didx.push(a, a + 1, b, b, a + 1, b + 1); }
  const deck = new THREE.BufferGeometry(); deck.setAttribute('position', new THREE.Float32BufferAttribute(dpos, 3)); deck.setIndex(didx); deck.computeVertexNormals();
  body.add(new THREE.Mesh(deck, teak));
  // кормовая платформа
  const plat = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 1.08), teak); plat.position.set(-L / 2 - 0.1, 0.02, 0); body.add(plat);

  /* ── надстройка: хромированные ярусы с лентами тёмного стекла ── */
  function plan(x0, x1, hw, nose) {
    const sh = new THREE.Shape();
    sh.moveTo(x0, -hw * 0.92); sh.quadraticCurveTo(x0, -hw, x0 + 0.06, -hw);
    sh.lineTo(x1 - nose, -hw);
    sh.bezierCurveTo(x1 - nose * 0.35, -hw, x1, -hw * 0.45, x1, 0);
    sh.bezierCurveTo(x1, hw * 0.45, x1 - nose * 0.35, hw, x1 - nose, hw);
    sh.lineTo(x0 + 0.06, hw); sh.quadraticCurveTo(x0, hw, x0, hw * 0.92); sh.closePath();
    return sh;
  }
  function slab(sh, y, hgt, mat, bevel = 0.018) {
    const geo = new THREE.ExtrudeGeometry(sh, { depth: hgt, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 28 });
    geo.rotateX(Math.PI / 2); geo.translate(0, y + hgt, 0);
    const m = new THREE.Mesh(geo, mat); body.add(m); return y + hgt + bevel;
  }
  function tier(x0, x1, hw, nose, y, hb, hg, hr) {
    let yy = slab(plan(x0, x1, hw, nose), y, hb, chrome);
    yy = slab(plan(x0 + 0.04, x1 - 0.05, hw - 0.03, nose * 0.95), yy, hg, glass, 0.008);
    yy = slab(plan(x0 - 0.06, x1 + 0.07, hw + 0.035, nose * 1.04), yy, hr, chrome, 0.012);
    return yy;
  }
  const y0 = deckY(0.45);
  let y1 = tier(-1.55, 0.95, 0.5, 0.95, y0, 0.06, 0.17, 0.035);
  let y2 = tier(-1.25, 0.42, 0.43, 0.7, y1, 0.03, 0.15, 0.03);
  let y3 = tier(-0.95, -0.05, 0.35, 0.45, y2, 0.02, 0.11, 0.025);
  // радарная арка
  const arch = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.55, y3, -0.3), new THREE.Vector3(-0.68, y3 + 0.24, -0.22), new THREE.Vector3(-0.74, y3 + 0.3, 0), new THREE.Vector3(-0.68, y3 + 0.24, 0.22), new THREE.Vector3(-0.55, y3, 0.3)]);
  body.add(new THREE.Mesh(new THREE.TubeGeometry(arch, 40, 0.028, 12, false), chrome));
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.08, 24, 16), chrome); dome.scale.y = 0.7; dome.position.set(-0.74, y3 + 0.36, 0); body.add(dome);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.32, 8), chrome); ant.position.set(-0.8, y3 + 0.45, 0.14); ant.rotation.z = 0.25; body.add(ant);
  // флаг на корме
  const fgeo = new THREE.PlaneGeometry(0.24, 0.15, 10, 3); fgeo.translate(-0.12, 0, 0);
  const flag = new THREE.Mesh(fgeo, coralM); flag.position.set(-L / 2 + 0.06, deckY(0) + 0.42, 0); body.add(flag);
  const fpole = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.42, 8), chrome); fpole.position.set(-L / 2 + 0.07, deckY(0) + 0.24, 0); body.add(fpole);
  const fBase = fgeo.attributes.position.array.slice();
  // леера на носу
  for (const side of [1, -1]) {
    const pts = []; for (let s = 0.5; s <= 0.985; s += 0.035) pts.push(new THREE.Vector3(-L / 2 + s * L + rake(s, 1) - 0.02, deckY(s) + 0.1, side * halfW(s) * 0.93));
    body.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.009, 6, false), chrome));
    pts.forEach((p, n) => { if (n % 3) return; const st = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.1, 6), chrome); st.position.set(p.x, p.y - 0.05, p.z); body.add(st); });
  }
  yacht.position.y = 0.06;
  scene.add(yacht);

  /* ── море: шейдерные волны, кильватер, мягкие края ── */
  const seaU = { uT: { value: 0 }, uYaw: { value: 0 }, uWake: { value: 0.6 }, uSun: { value: sunDir }, uCam: { value: camera.position }, uRes: { value: new THREE.Vector2(1, 1) } };
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(26, 26, coarse ? 64 : 140, coarse ? 64 : 140), new THREE.ShaderMaterial({
    uniforms: seaU, transparent: true, depthWrite: false, extensions: { derivatives: true }, defines: coarse ? { LITE: 1 } : {},
    vertexShader: `
      uniform float uT; varying vec3 vW;
      float wav(vec2 p){ return sin(p.x*1.3+uT*1.1)*0.035 + sin(p.y*1.7-uT*1.4)*0.028 + sin((p.x+p.y)*2.6+uT*2.0)*0.012 + sin((p.x-p.y)*4.1-uT*2.6)*0.006; }
      void main(){ vec3 p = position.xzy; p.z = -p.z; p.y = wav(p.xz); vec4 w = modelMatrix*vec4(p,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `
      uniform float uT, uYaw, uWake; uniform vec3 uSun, uCam; uniform vec2 uRes; varying vec3 vW;
      float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
      #ifdef LITE
      #define OCT 2
      #else
      #define OCT 4
      #endif
      float fbm(vec2 p){ float s=0.0,a=0.5; for(int i=0;i<OCT;i++){ s+=vn(p)*a; p*=2.03; a*=0.5; } return s*(OCT==2?1.33:1.0); }
      void main(){
        vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); if(n.y<0.0) n=-n;
        #ifndef LITE
        // мелкая рябь: возмущаем нормаль шумом, чтобы на воде играли блики (на телефоне пропускаем)
        vec2 q = vW.xz*3.2 + vec2(uT*0.55, uT*0.35);
        float h0 = fbm(q), e = 0.06;
        vec2 gd = vec2(fbm(q+vec2(e,0.0))-h0, fbm(q+vec2(0.0,e))-h0)/e;
        n = normalize(n - vec3(gd.x, 0.0, gd.y)*0.07);
        #endif
        vec3 v = normalize(uCam - vW);
        float fres = pow(1.0 - max(dot(n, v), 0.0), 4.0);
        vec3 deep = vec3(0.02,0.12,0.15), shal = vec3(0.07,0.27,0.31), sky = vec3(0.55,0.74,0.75);
        vec3 col = mix(deep, shal, clamp(vW.y*9.0+0.45,0.0,1.0));
        col = mix(col, sky, fres*0.5);
        float spec = pow(max(dot(reflect(-uSun, n), v), 0.0), 140.0);
        col += vec3(1.0)*spec*1.8 + vec3(1.0)*pow(max(dot(reflect(-uSun, n), v), 0.0), 600.0)*2.5;
        // координаты в системе яхты
        float c = cos(uYaw), s = sin(uYaw);
        vec2 l = vec2(vW.x*c - vW.z*s, vW.x*s + vW.z*c);
        // кильватер за кормой
        float back = -l.x - 2.05;
        float spread = 0.32 + max(back,0.0)*0.22;
        float wake = smoothstep(spread, spread*0.25, abs(l.y)) * step(0.0, back) * exp(-max(back,0.0)*0.22);
        float flow = fbm(vec2(l.x*2.2 + uT*2.4, l.y*3.5));
        float foam = wake * smoothstep(0.35, 0.75, flow + wake*0.35) * uWake;
        // усы от носа
        float bx = l.x - 1.6; float vline = abs(abs(l.y) - max(-bx,0.0)*0.42 - 0.05);
        foam += smoothstep(0.07, 0.0, vline) * step(bx, 0.0) * exp(-max(-bx,0.0)*0.5) * smoothstep(0.3,0.7,fbm(l*6.0+uT*3.0)) * 0.9;
        // пена вдоль борта и тень под корпусом
        float hull = length(vec2(l.x/2.2, l.y/0.66));
        foam += smoothstep(1.08, 1.0, hull) * smoothstep(0.9, 1.0, hull) * smoothstep(0.35, 0.8, fbm(l*7.0 - uT*2.0)) * 0.8;
        col = mix(col, col*0.55, smoothstep(1.25, 0.85, hull) * 0.6);
        col = mix(col, vec3(0.97,0.99,0.99), clamp(foam,0.0,1.0));
        // мягкие края: море растворяется в фоне страницы
        float r = length(vec2(vW.x/1.0, vW.z/0.7));
        float a = 1.0 - smoothstep(2.4, 6.4, r);
        a *= smoothstep(-5.0, -1.2, vW.z) * 0.6 + 0.4 * step(-1.2, vW.z) + 0.4 * (1.0 - step(-1.2, vW.z)) * smoothstep(-5.0, -1.2, vW.z);
        // края кадра растворяются прямо в шейдере, без CSS-маски поверх канваса
        vec2 sc = gl_FragCoord.xy / uRes;
        a *= smoothstep(0.0, 0.2, sc.x) * smoothstep(1.0, 0.8, sc.x) * smoothstep(0.0, 0.22, sc.y);
        gl_FragColor = vec4(col, a);
        #include <colorspace_fragment>
      }`
  }));
  sea.position.y = 0; scene.add(sea);

  /* ── размер и камера ── */
  let W = 0, H = 0, narrow = false;
  let camDist = 9, camY = 1.8;
  function resize() {
    W = stage.clientWidth; H = stage.clientHeight; narrow = W / H < 1.05;
    renderer.setSize(W, H, false); camera.aspect = W / H;
    renderer.getDrawingBufferSize(seaU.uRes.value);
    // дистанция подбирается так, чтобы яхта целиком помещалась по ширине при любом повороте
    const hfov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
    camDist = Math.max(8.2, 2.55 / Math.sin(hfov / 2));
    camY = camDist * 0.2;
    LOOK.y = narrow ? 0.55 : 0.4;
    camera.position.set(0.2, camY, camDist);
    camera.lookAt(LOOK); camera.updateProjectionMatrix();
  }
  resize(); new ResizeObserver(resize).observe(stage);

  /* ── взаимодействие ── */
  const BASE = -0.5;
  let yaw = BASE, yawV = 0, aimYaw = 0, aimPitch = 0, dragging = false, lastX = 0, sx = 0, sy = 0, moved = false, boost = 0;
  const hint = stage.querySelector('.ship__hint');
  if (!coarse) addEventListener('pointermove', e => {
    const r = stage.getBoundingClientRect();
    aimYaw = ((e.clientX - (r.left + r.width / 2)) / innerWidth) * 0.7;
    aimPitch = ((e.clientY - (r.top + r.height / 2)) / innerHeight);
  }, { passive: true });
  stage.addEventListener('pointerdown', e => { dragging = true; moved = false; lastX = sx = e.clientX; sy = e.clientY; });
  addEventListener('pointermove', e => {
    if (!dragging) return;
    const dx = e.clientX - lastX; lastX = e.clientX;
    if (!moved && Math.abs(e.clientX - sx) > 6 && Math.abs(e.clientX - sx) > Math.abs(e.clientY - sy)) moved = true;
    if (moved) { yawV = dx * 0.011; yaw += dx * 0.011; hint && hint.classList.add('off'); }
  }, { passive: true });
  addEventListener('pointerup', () => { if (dragging && !moved) { boost = 1; hint && hint.classList.add('off'); } dragging = false; });
  addEventListener('pointercancel', () => dragging = false);

  /* ── цикл ── */
  let visible = true, t = 0, last = performance.now(), dead = false;
  // страховка для слабых телефонов: если 3D идёт медленнее ~22 кадров/с, выключаем его и оставляем снимок яхты
  const probe = []; let probeLast = 0;
  function giveUp() { dead = true; stage.classList.remove('ready'); stage.classList.add('lite'); renderer.setAnimationLoop(null); renderer.dispose(); }
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) last = performance.now(); }).observe(stage);
  stage.classList.add('ready');
  function frame(now) {
    if (dead) return;
    requestAnimationFrame(frame);
    if (!visible) { probeLast = 0; return; }
    if (probe.length < 60) { if (probeLast) probe.push(now - probeLast); probeLast = now;
      if (probe.length === 60) { const sorted = [...probe].sort((a, b) => a - b); if (sorted[30] > 45) return giveUp(); } }
    if (coarse && now - last < 30) return; // телефон: ~30 кадров в секунду
    const dt = Math.min(0.05, (now - last) / 1000); last = now; if (!reduce) t += dt;
    if (!dragging) { yaw += yawV; yawV *= 0.94; if (Math.abs(yawV) < 0.002) { const tgt = BASE + aimYaw + Math.round((yaw - BASE) / (Math.PI * 2)) * Math.PI * 2; yaw += (tgt - yaw) * 0.035; } }
    boost *= 0.985;
    yacht.rotation.y = yaw;
    body.position.y = Math.sin(t * 1.2) * 0.035 + boost * 0.05;
    body.rotation.z = Math.sin(t * 0.9) * 0.022 + boost * 0.07 + Math.max(-0.12, Math.min(0.12, yawV * 2));
    body.rotation.x = Math.sin(t * 0.75 + 1) * 0.03 - Math.max(-0.08, Math.min(0.08, yawV * 1.2));
    camera.position.y = camY + aimPitch * 0.4; camera.lookAt(LOOK);
    seaU.uT.value = t * (1 + boost * 1.5); seaU.uYaw.value = yaw; seaU.uWake.value = 0.65 + boost * 0.6;
    const fa = fgeo.attributes.position;
    for (let i = 0; i < fa.count; i++) { const bx = fBase[i * 3]; fa.setZ(i, Math.sin(bx * 14 + t * 8) * 0.025 * (-bx / 0.24)); }
    fa.needsUpdate = true;
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
}
