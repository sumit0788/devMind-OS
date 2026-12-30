import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { createGraph, placeDust, FORMATIONS } from './graph.js';
import * as shaders from './shaders.js';

const LINK_STEPS = 16;
const FIRST_BLAST = 3.6;
const BLAST_EVERY = 9;
/** Units per second, the same as in the shaders. */
const WAVE_SPEED = 10;
/** The change has burnt out by then. */
const BLAST_LENGTH = 6;

/** Camera, target and turn for each shape the graph takes: burst, layers, ripple, tunnel. */
const VIEWS = [
  { camera: [0, 1.5, 19], target: [0, 0, 0], shift: 1, spin: 1, tilt: 0.12 },
  { camera: [0, 7, 21], target: [0, -0.5, 0], shift: 0, spin: 0.6, tilt: 0 },
  { camera: [0, 13, 15], target: [0, -1, 0], shift: 0, spin: 1, tilt: 0 },
  { camera: [0, 0, 13], target: [0, 0, -20], shift: 0, spin: 0, tilt: 0 },
];

const ease = (t) => t * t * (3 - 2 * t);
const clamp01 = (t) => Math.min(Math.max(t, 0), 1);

/**
 * Draws the graph behind the landing page.
 * - `stage` is the part of the page where the graph can be clicked and dragged.
 * - `sections` are the elements at which the graph changes shape, in page order.
 * - `label` is moved to the file under the pointer, or to the one that just changed.
 * - `onBlast` hears which file changed and how many files that affects.
 * Throws when the browser has no WebGL.
 */
export function createBlastScene({ container, label, stage, sections, reducedMotion, onBlast }) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
  container.appendChild(renderer.domElement);

  const small = window.innerWidth < 768;
  const graph = createGraph();
  const count = graph.files.length;
  const scene = new THREE.Scene();
  const world = new THREE.Group();
  scene.add(world);
  const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 160);

  // One row per shape with positions, and a last row with what the shaders need to know about each file.
  const data = new Float32Array(count * (FORMATIONS + 1) * 4);
  graph.positions.forEach((shape, row) => shape.forEach((p, i) => data.set(p, (row * count + i) * 4)));
  const infoRow = FORMATIONS * count * 4;
  graph.files.forEach((file, i) => {
    const size = 0.135 + 0.04 * Math.sqrt(graph.importedBy[i].length);
    data.set([99, file.layer, size, (i * 0.618) % 1], infoRow + i * 4);
  });
  const files = new THREE.DataTexture(data, count, FORMATIONS + 1, THREE.RGBAFormat, THREE.FloatType);
  files.needsUpdate = true;

  const uniforms = {
    uTime: { value: 0 },
    uForm: { value: 0 },
    uIntro: { value: reducedMotion ? 1 : 0 },
    uBlast: { value: 99 },
    uForce: { value: reducedMotion ? 0 : 1 },
    uOrigin: { value: new THREE.Vector3() },
    uFiles: { value: files },
    uHover: { value: -1 },
    uDim: { value: 1 },
    uScale: { value: 1 },
    uFocus: { value: 0 },
    uFocusDistance: { value: 19 },
    uFlash: { value: 0 },
    uFireSize: { value: 1 },
    uSeed: { value: 0 },
  };
  const material = (vertexShader, fragmentShader, options) => new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, ...options });
  const glow = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  const disposables = [files];
  const add = (object) => {
    object.frustumCulled = false;
    disposables.push(object.geometry, object.material);
    world.add(object);
    return object;
  };
  const seeds = (length) => new THREE.BufferAttribute(Float32Array.from({ length }, (_, i) => (i * 0.6180339) % 1), 1);

  // Files: six-sided crystals with a short waist
  const crystal = new THREE.LatheGeometry([[0, -1.45], [0.74, -0.42], [0.74, 0.42], [0, 1.45]].map(([x, y]) => new THREE.Vector2(x, y)), 6);
  const fileGeometry = new THREE.InstancedBufferGeometry();
  fileGeometry.setIndex(crystal.getIndex());
  fileGeometry.setAttribute('position', crystal.getAttribute('position'));
  fileGeometry.setAttribute('aIndex', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count }, (_, i) => i), 1));
  fileGeometry.instanceCount = count;
  crystal.dispose();
  add(new THREE.Mesh(fileGeometry, material(shaders.fileVertex, shaders.fileFragment, { side: THREE.DoubleSide })));

  // Imports between them
  const links = { aPair: [], aAlong: [], aSide: [], aSeed: [] };
  const corners = [];
  graph.imports.forEach(([from, to], n) => {
    for (let s = 0; s <= LINK_STEPS; s++) {
      const first = links.aAlong.length;
      for (const side of [-1, 1]) {
        links.aPair.push(from, to);
        links.aAlong.push(s / LINK_STEPS);
        links.aSide.push(side);
        links.aSeed.push((n * 0.618) % 1);
      }
      if (s < LINK_STEPS) corners.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
    }
  });
  const linkGeometry = new THREE.BufferGeometry();
  linkGeometry.setIndex(corners);
  linkGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(links.aAlong.length * 3), 3));
  Object.entries(links).forEach(([name, values]) => linkGeometry.setAttribute(name, new THREE.Float32BufferAttribute(values, name === 'aPair' ? 2 : 1)));
  add(new THREE.Mesh(linkGeometry, material(shaders.linkVertex, shaders.linkFragment, { ...glow, side: THREE.DoubleSide })));

  // Dust
  const dustCount = small ? 2200 : 5500;
  const dustGeometry = new THREE.BufferGeometry();
  placeDust(dustCount).forEach((shape, i) => dustGeometry.setAttribute(i ? `aShape${i}` : 'position', new THREE.BufferAttribute(shape, 3)));
  dustGeometry.setAttribute('aSeed', seeds(dustCount));
  add(new THREE.Points(dustGeometry, material(shaders.dustVertex, shaders.dustFragment, glow)));

  // The explosion: fire, sparks and splinters
  const fire = add(new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), material(shaders.fireVertex, shaders.fireFragment, {
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  })));
  fire.renderOrder = 1;

  const sparkCount = small ? 260 : 620;
  const sparkGeometry = new THREE.BufferGeometry();
  sparkGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(sparkCount * 6), 3));
  sparkGeometry.setAttribute('aSeed', new THREE.BufferAttribute(Float32Array.from({ length: sparkCount * 2 }, (_, i) => (Math.floor(i / 2) * 0.6180339) % 1), 1));
  sparkGeometry.setAttribute('aTail', new THREE.BufferAttribute(Float32Array.from({ length: sparkCount * 2 }, (_, i) => i % 2), 1));
  const sparks = add(new THREE.LineSegments(sparkGeometry, material(shaders.sparkVertex, shaders.sparkFragment, glow)));
  sparks.renderOrder = 2;

  const splinter = new THREE.TetrahedronGeometry(1, 0);
  const shardGeometry = new THREE.InstancedBufferGeometry();
  shardGeometry.setAttribute('position', splinter.getAttribute('position'));
  shardGeometry.instanceCount = small ? 60 : 150;
  shardGeometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: shardGeometry.instanceCount }, (_, i) => (i * 0.6180339) % 1), 1));
  splinter.dispose();
  const shards = add(new THREE.Mesh(shardGeometry, material(shaders.shardVertex, shaders.shardFragment, { side: THREE.DoubleSide })));

  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: small ? 0 : 4 });
  const composer = new EffectComposer(renderer, target);
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.5, 0.6, 0.55);
  const lens = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uCentre: { value: new THREE.Vector2(0.5, 0.5) }, uAspect: { value: 1 }, uRadius: { value: 0 }, uBend: { value: 0 }, uGrain: { value: 0 } },
    vertexShader: shaders.lensVertex,
    fragmentShader: shaders.lensFragment,
  });
  const output = new OutputPass();
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(bloom);
  composer.addPass(lens);
  composer.addPass(output);

  let width = 1;
  let height = 1;
  let stops = [];
  let stageEnd = 1;
  let pixelRatio = Math.min(window.devicePixelRatio, small ? 1.5 : 1.75);
  let dirty = true;

  const measure = () => {
    stops = sections.map((element) => element.getBoundingClientRect().top + window.scrollY);
    stageEnd = stage.getBoundingClientRect().bottom + window.scrollY;
    dirty = true;
  };
  const resize = () => {
    width = container.clientWidth || 1;
    height = container.clientHeight || 1;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
    composer.setPixelRatio(pixelRatio);
    composer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    lens.uniforms.uAspect.value = camera.aspect;
    uniforms.uScale.value = (height * pixelRatio) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    measure();
  };

  /** Which shape the page is scrolled to. A section takes over while it moves up through the window. */
  const formAt = (scroll) => stops.reduce((form, top) => form + clamp01((scroll + height - top) / (height * 0.85)), 0);

  // ---- Changing a file ----
  let epicentre = -1;
  let nextBlast = FIRST_BLAST;
  let shake = 0;
  let clock = 0;

  const blast = (index) => {
    const hops = graph.spread(index);
    graph.files.forEach((_, i) => { data[infoRow + i * 4] = hops.get(i) ?? 99; });
    files.needsUpdate = true;
    epicentre = index;
    localPosition(index, uniforms.uOrigin.value);
    uniforms.uBlast.value = 0;
    uniforms.uSeed.value = (index * 7.31) % 50;
    shake = reducedMotion ? 0 : 1;
    nextBlast = clock + BLAST_EVERY;
    onBlast({ file: graph.files[index].name, affected: hops.size - 1, total: count });
  };
  // Changes that are worth watching: neither nothing nor everything.
  const interesting = graph.files.map((_, i) => i).filter((i) => { const n = graph.spread(i).size; return n > 12 && n < 130; });
  const blastRandom = () => blast(interesting[Math.floor(Math.random() * interesting.length)]);

  // ---- Pointer ----
  const pointer = { x: 0, y: 0, inside: false, down: null };
  let spinSpeed = 0;
  let hover = -1;
  const scratch = new THREE.Vector3();

  /** Same place as in the shaders, without the shockwave. */
  function localPosition(index, out) {
    const from = Math.min(Math.floor(uniforms.uForm.value), FORMATIONS - 1);
    const seed = data[infoRow + index * 4 + 3];
    const k = ease(clamp01((uniforms.uForm.value - from) * 1.7 - seed * 0.7));
    const a = graph.positions[from][index];
    const b = graph.positions[Math.min(from + 1, FORMATIONS - 1)][index];
    return out.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k);
  }
  const toScreen = (index) => {
    const p = localPosition(index, scratch).applyMatrix4(world.matrixWorld).project(camera);
    return { x: (p.x * 0.5 + 0.5) * width, y: (0.5 - p.y * 0.5) * height, visible: p.z < 1 };
  };
  const nearestFile = (reach) => {
    let best = -1;
    let distance = reach;
    for (let i = 0; i < count; i++) {
      const p = toScreen(i);
      const d = Math.hypot(p.x - pointer.x, p.y - pointer.y);
      if (p.visible && d < distance) { best = i; distance = d; }
    }
    return best;
  };
  /** The graph only reacts where nothing else on the page wants the pointer. */
  const onStage = (event) => event.target instanceof Element && stage.contains(event.target) && !event.target.closest('a, button, [data-blast-ignore]');

  const onMove = (event) => {
    if (pointer.down) {
      spinSpeed += (event.clientX - pointer.x) * 0.012;
      pointer.down.moved += Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y);
    }
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.inside = event.pointerType === 'mouse' && Boolean(onStage(event));
    dirty = true;
  };
  const onDown = (event) => {
    if (event.button !== 0 || !onStage(event)) return;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.down = { moved: 0 };
  };
  const onUp = () => {
    const click = pointer.down && pointer.down.moved < 8;
    pointer.down = null;
    if (!click) return;
    const file = nearestFile(140);
    if (file >= 0) blast(file);
  };
  const onCancel = () => { pointer.down = null; };
  const onScroll = () => { dirty = true; };

  // ---- Frames ----
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();
  const look = new THREE.Vector3();
  const sway = new THREE.Vector2();
  let turn = 0.4;
  let form = 0;
  let frame = 0;
  let last = performance.now();
  const pace = { frames: 0, time: 0 };

  /** Gives up sharpness first and glow second when the graphics card cannot keep up. */
  const keepPace = (delta) => {
    if (clock < 3 || delta > 0.25) return;
    pace.frames++;
    pace.time += delta;
    if (pace.frames < 50) return;
    const slow = pace.time / pace.frames > 1 / 42;
    pace.frames = 0;
    pace.time = 0;
    if (!slow) return;
    if (pixelRatio > 1) pixelRatio = Math.max(1, pixelRatio - 0.4);
    else if (bloom.enabled) bloom.enabled = false;
    else if (pixelRatio > 0.7) pixelRatio = 0.7;
    else return;
    resize();
  };

  const placeCamera = (delta) => {
    const a = VIEWS[Math.min(Math.floor(form), FORMATIONS - 1)];
    const b = VIEWS[Math.min(Math.floor(form) + 1, FORMATIONS - 1)];
    const k = ease(form - Math.floor(form));
    const blend = (key) => a[key] + (b[key] - a[key]) * k;

    // Next to the headline on wide screens, below it on narrow ones.
    const wide = width >= 1024;
    const view = blend('shift');
    camera.setViewOffset(width, height, wide ? -width * 0.23 * view : 0, wide ? 0 : -height * 0.2 * view, width, height);

    turn += delta * (0.11 + spinSpeed);
    turn = THREE.MathUtils.euclideanModulo(turn + Math.PI, Math.PI * 2) - Math.PI;
    spinSpeed *= Math.exp(-delta * 2.6);
    world.rotation.set(blend('tilt'), turn * blend('spin'), 0);

    from.fromArray(a.camera).lerp(to.fromArray(b.camera), k);
    look.fromArray(a.target).lerp(to.fromArray(b.target), k);
    if (!wide) from.multiplyScalar(1 + 0.45 * (1 - clamp01(form - 2)));
    if (!reducedMotion) {
      sway.lerp(to.set((pointer.x / width - 0.5) * 2, (pointer.y / height - 0.5) * 2, 0), 1 - Math.exp(-delta * 3));
      from.x += sway.x * 1.6;
      from.y -= sway.y * 1.1;
      from.z += (1 - uniforms.uIntro.value) ** 3 * 26;
      const jolt = shake * shake * 0.22;
      from.x += Math.sin(clock * 71) * jolt;
      from.y += Math.sin(clock * 83 + 1) * jolt;
      shake *= Math.exp(-delta * 3.2);
    }
    // Lean in on the file that changed.
    if (epicentre >= 0 && !reducedMotion) {
      const pull = uniforms.uFocus.value * (1 - clamp01(form * 2));
      scratch.copy(uniforms.uOrigin.value).applyMatrix4(world.matrixWorld);
      from.lerp(scratch, pull * 0.2);
      look.lerp(scratch, pull * 0.3);
    }
    camera.position.copy(from);
    camera.lookAt(look);
    uniforms.uFocusDistance.value = from.distanceTo(look);
    camera.updateMatrixWorld();
    world.updateMatrixWorld();
  };

  /** Everything about the explosion that is the same for the whole picture. */
  const burn = (burning) => {
    const age = uniforms.uBlast.value;
    const rise = ease(clamp01(age / 0.35));
    const target = burning ? rise * (1 - ease(clamp01((age - 3.2) / 2))) : 0;
    uniforms.uFocus.value += (target - uniforms.uFocus.value) * 0.2;
    uniforms.uFlash.value = burning && !reducedMotion ? Math.exp(-age * 2.4) * (1 - Math.exp(-age * 40)) : 0;
    uniforms.uFireSize.value = 0.45 + 1.75 * (1 - Math.exp(-age * 4.2)) + age * 0.22;
    fire.visible = sparks.visible = shards.visible = burning && !reducedMotion;
    fire.visible &&= age < 2.7;
  };
  /** Runs once the camera is in place, because the wave is bent into the finished picture. */
  const bendLight = () => {
    const age = uniforms.uBlast.value;
    const active = !reducedMotion && epicentre >= 0 && age < 1.6;
    lens.uniforms.uGrain.value = reducedMotion ? 0 : clock % 1;
    lens.uniforms.uBend.value = active ? 0.05 * Math.exp(-age * 2.1) * uniforms.uDim.value : 0;
    if (!active) return;
    const p = scratch.copy(uniforms.uOrigin.value).applyMatrix4(world.matrixWorld);
    const distance = p.distanceTo(camera.position);
    p.project(camera);
    lens.uniforms.uCentre.value.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5);
    lens.uniforms.uRadius.value = (age * WAVE_SPEED) / (2 * distance * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
  };

  const moveLabel = () => {
    const burning = uniforms.uBlast.value < 2.6 ? epicentre : -1;
    const file = hover >= 0 ? hover : burning;
    const onScreen = form < 0.4 && window.scrollY < stageEnd - height * 0.6;
    const p = file >= 0 && onScreen ? toScreen(file) : null;
    const show = Boolean(p?.visible) && p.x > 0 && p.x < width - 60;
    label.style.opacity = show ? '1' : '0';
    if (!show) return;
    label.textContent = graph.files[file].name;
    label.style.color = file === burning ? '#fda4af' : '#e2e8f0';
    label.style.transform = `translate(${Math.min(p.x + 16, width - label.offsetWidth - 8)}px, ${p.y - 12}px)`;
  };

  const render = (now) => {
    frame = requestAnimationFrame(render);
    const delta = Math.min((now - last) / 1000, 0.05);
    keepPace((now - last) / 1000);
    last = now;
    clock += delta;

    const burning = uniforms.uBlast.value < BLAST_LENGTH;
    // The first moments play in slow motion.
    if (burning) uniforms.uBlast.value += delta * (0.5 + 0.5 * clamp01(uniforms.uBlast.value / 1.4));
    // Without motion there is nothing to draw until something happens.
    if (reducedMotion && !burning && !dirty) return;
    dirty = false;

    if (!reducedMotion) {
      uniforms.uTime.value = clock;
      uniforms.uIntro.value = clamp01(clock / 2.8);
      form += (formAt(window.scrollY) - form) * (1 - Math.exp(-delta * 5));
      if (clock > nextBlast) {
        if (form < 0.3 && !pointer.down && hover < 0) blastRandom();
        else nextBlast = clock + 1;
      }
    }
    uniforms.uForm.value = Math.min(form, FORMATIONS - 1);
    // Behind text the graph steps back.
    const scrolled = clamp01((window.scrollY + height - stageEnd) / (height * 0.9));
    uniforms.uDim.value = 1 - 0.62 * ease(scrolled);

    burn(burning);
    placeCamera(reducedMotion ? 0 : delta);
    bendLight();
    hover = pointer.inside && !pointer.down && form < 0.4 ? nearestFile(44) : -1;
    uniforms.uHover.value = hover;
    moveLabel();
    composer.render(delta);
  };

  const watcher = new ResizeObserver(resize);
  watcher.observe(container);
  const pageWatcher = new ResizeObserver(measure);
  pageWatcher.observe(document.body);
  const listeners = { pointermove: onMove, pointerdown: onDown, pointerup: onUp, pointercancel: onCancel, scroll: onScroll };
  Object.entries(listeners).forEach(([name, listener]) => window.addEventListener(name, listener, { passive: true }));
  resize();
  frame = requestAnimationFrame(render);

  return {
    blast: blastRandom,
    dispose() {
      cancelAnimationFrame(frame);
      watcher.disconnect();
      pageWatcher.disconnect();
      Object.entries(listeners).forEach(([name, listener]) => window.removeEventListener(name, listener));
      disposables.forEach((item) => item.dispose());
      bloom.dispose();
      lens.dispose();
      output.dispose();
      composer.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
