import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type { OrganId } from '../data/pathways';
import { BODY_ORGANS, ORGANS, ORGAN_BY_ID, SMALL_INTESTINE_PATH, mulberry32, organAnchor, organColor, organLabel } from './organs';
import { bodyVert, organVert, padVert, pathVert, softFrag, streamFrag, streamVert, tintFrag } from './shaders';

type V3 = [number, number, number];

// Centre-line of the digestive tract, used to route the nutrient stream through the gut.
const GI_ORDER: OrganId[] = ['mouth', 'esophagus', 'stomach', 'smallIntestine', 'largeIntestine'];
const GI_LINE: Record<string, V3[]> = {
  mouth: [[0, 159.5, 9.5], [0, 158.5, 6]],
  esophagus: [[0, 155, 2.5], [0, 150, 0], [0, 140, -2], [0.5, 132, -0.5], [1.5, 128.5, 1.5]],
  stomach: [[4.5, 127.5, 2.5], [7.5, 124.5, 3.5], [7.5, 120, 4.5], [4.5, 117.5, 5.2], [1, 117.5, 4.8], [-1.5, 118.5, 4]],
  smallIntestine: SMALL_INTESTINE_PATH.slice(1),
  largeIntestine: [[-9.2, 104, 4], [-9.2, 113, 4.5], [-7, 116.3, 6.2], [0, 116.8, 7], [7, 116.3, 6.2], [9.2, 113, 4.5], [9.2, 104, 4], [7.5, 96.5, 3.5], [3, 94, 3], [0.5, 91.5, -1.5]],
};

const STREAM_N = 700;
const CAMERA_HOME = new THREE.Vector3(80, 140, 235);
const TARGET_HOME = new THREE.Vector3(0, 108, 0);

interface OrganObj {
  id: OrganId;
  points: THREE.Points;
  mat: THREE.ShaderMaterial;
  active: number;
  involved: number;
  activeTarget: number;
  involvedTarget: number;
}

export class BodyScene {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;
  private composer: EffectComposer;
  private bloom: UnrealBloomPass;
  private clock = new THREE.Clock();
  /** CSS px per world unit at distance 1: makes point sizes world-space (cm). */
  private uScale = { value: 800 };
  private bodyMat?: THREE.ShaderMaterial;
  private organs = new Map<OrganId, OrganObj>();
  private pickers: THREE.Mesh[] = [];
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2(9, 9);
  private hovered: OrganId | null = null;

  // stream state
  private stream!: THREE.Points;
  private streamPos!: Float32Array;
  private streamSize!: Float32Array;
  private streamAlpha!: Float32Array;
  private streamSeed!: Float32Array;
  private streamMat!: THREE.ShaderMaterial;
  private path?: THREE.Points;
  private pathMat!: THREE.ShaderMaterial;
  private lut: THREE.Vector3[] = [];
  private stepU: number[] = [];
  private head = 0;
  private headTarget = 0;
  private activeStep = -1;
  private stepOrgans: OrganId[] = [];
  private color = new THREE.Color('#3ef0ff');
  private pulse = 0;
  private pulseTarget = 0;
  private skin = 0;
  private skinTarget = 0;
  private introStart = -1;
  private targetGoal = TARGET_HOME.clone();
  private userInteracting = false;
  private lastInteraction = 0;

  private labelLayer: HTMLElement;
  private labels = new Map<OrganId, HTMLElement>();
  private activeLabel: HTMLElement;

  onOrganClick?: (id: OrganId) => void;
  onHover?: (id: OrganId | null) => void;

  constructor(private host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(0x03060d, 1);
    host.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(32, 1, 1, 3000);
    this.camera.position.copy(CAMERA_HOME);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(TARGET_HOME);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 45;
    this.controls.maxDistance = 420;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.35;
    this.controls.addEventListener('start', () => { this.userInteracting = true; this.controls.autoRotate = false; });
    this.controls.addEventListener('end', () => { this.userInteracting = false; this.lastInteraction = performance.now(); });

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.75, 0.45, 0.12);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.labelLayer = document.createElement('div');
    this.labelLayer.className = 'hx-labels';
    host.appendChild(this.labelLayer);
    this.activeLabel = document.createElement('div');
    this.activeLabel.className = 'hx-tip';
    this.labelLayer.appendChild(this.activeLabel);

    this.addPad();
    this.addStream();

    const ro = new ResizeObserver(() => this.resize());
    ro.observe(host);
    this.resize();

    this.renderer.domElement.addEventListener('pointermove', (e) => this.onPointer(e));
    this.renderer.domElement.addEventListener('pointerleave', () => this.pointer.set(9, 9));
    this.renderer.domElement.addEventListener('click', () => {
      if (this.hovered) this.onOrganClick?.(this.hovered);
    });

    this.renderer.setAnimationLoop(() => this.tick());
  }

  // ───────────────────────────── loading ─────────────────────────────

  async load(bodyUrl: string) {
    const buf = await (await fetch(bodyUrl)).arrayBuffer();
    const raw = new Int16Array(buf);
    const pos = new Float32Array(raw.length);
    for (let i = 0; i < raw.length; i++) pos[i] = raw[i] / 10;
    this.addBody(pos);
    this.addOrgans(pos);
    this.introStart = this.clock.getElapsedTime();
  }

  private addBody(pos: Float32Array) {
    const n = pos.length / 3;
    const rng = mulberry32(11);
    const start = new Float32Array(pos.length);
    const rand = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      // fly in from a wide helix, echoing brainiact's particle transform intro
      const a = rng() * Math.PI * 2;
      const r = 120 + rng() * 260;
      start[i * 3] = Math.cos(a) * r;
      start[i * 3 + 1] = pos[i * 3 + 1] + (rng() - 0.5) * 260;
      start[i * 3 + 2] = Math.sin(a) * r;
      rand[i] = rng();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aStart', new THREE.BufferAttribute(start, 3));
    g.setAttribute('aRand', new THREE.BufferAttribute(rand, 1));
    this.bodyMat = new THREE.ShaderMaterial({
      vertexShader: bodyVert,
      fragmentShader: softFrag,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uIntro: { value: 0 },
        uSize: { value: 0.3 },
        uPixelRatio: { value: this.renderer.getPixelRatio() }, uScale: this.uScale,
        uScanY: { value: -50 },
        uPulse: { value: 0 },
        uSkin: { value: 0 },
        uBase: { value: new THREE.Color('#2f6fd6') },
        uScan: { value: new THREE.Color('#9ff3ff') },
        uPulseColor: { value: this.color.clone() },
      },
    });
    const pts = new THREE.Points(g, this.bodyMat);
    pts.frustumCulled = false;
    this.scene.add(pts);
  }

  private addOrgans(body: Float32Array) {
    ORGANS.forEach((def, k) => {
      const rng = mulberry32(100 + k);
      const arr = new Float32Array(def.build(rng, body));
      const n = arr.length / 3;
      const rand = new Float32Array(n);
      for (let i = 0; i < n; i++) rand[i] = rng();
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      g.setAttribute('aRand', new THREE.BufferAttribute(rand, 1));
      const mat = new THREE.ShaderMaterial({
        vertexShader: organVert,
        fragmentShader: softFrag,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uSize: { value: 0.36 },
          uPixelRatio: { value: this.renderer.getPixelRatio() }, uScale: this.uScale,
          uActive: { value: 0 },
          uInvolved: { value: 0 },
          uReveal: { value: 0 },
          uColor: { value: new THREE.Color(def.color) },
          uCenter: { value: new THREE.Vector3(...def.anchor) },
        },
      });
      const points = new THREE.Points(g, mat);
      points.frustumCulled = false;
      this.scene.add(points);
      this.organs.set(def.id, { id: def.id, points, mat, active: 0, involved: 0, activeTarget: 0, involvedTarget: 0 });

      // invisible pick volume
      g.computeBoundingSphere();
      const bs = g.boundingSphere!;
      const radius = def.id === 'blood' || def.id === 'bone' || def.id === 'muscle' || def.id === 'adipose' || def.id === 'lymph' ? 3.5 : Math.min(bs.radius, 9);
      const picker = new THREE.Mesh(new THREE.SphereGeometry(radius, 10, 8), new THREE.MeshBasicMaterial({ visible: false }));
      picker.position.set(...(def.id === 'blood' || def.id === 'bone' || def.id === 'muscle' || def.id === 'adipose' || def.id === 'lymph' ? def.anchor : [bs.center.x, bs.center.y, bs.center.z] as V3));
      picker.userData.organ = def.id;
      this.scene.add(picker);
      this.pickers.push(picker);
    });
  }

  private addPad() {
    const pts: number[] = [];
    const ring: number[] = [];
    for (let r = 0; r < 7; r++) {
      const R = 14 + r * 9;
      const n = Math.floor(R * 5);
      for (let i = 0; i < n; i++) {
        if (r % 2 === 1 && (i % 12) < 3) continue; // dashed rings
        const a = (i / n) * Math.PI * 2;
        pts.push(Math.cos(a) * R, -1.5, Math.sin(a) * R);
        ring.push(r);
      }
    }
    for (let s = 0; s < 24; s++) {
      const a = (s / 24) * Math.PI * 2;
      for (let d = 14; d < 70; d += 1.6) {
        pts.push(Math.cos(a) * d, -1.5, Math.sin(a) * d);
        ring.push(7);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    g.setAttribute('aRing', new THREE.Float32BufferAttribute(ring, 1));
    const mat = new THREE.ShaderMaterial({
      vertexShader: padVert,
      fragmentShader: tintFrag,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uPixelRatio: { value: this.renderer.getPixelRatio() }, uScale: this.uScale, uColor: { value: new THREE.Color('#3aa8ff') } },
    });
    const p = new THREE.Points(g, mat);
    p.userData.tick = (t: number) => (mat.uniforms.uTime.value = t);
    this.scene.add(p);
  }

  private addStream() {
    this.streamPos = new Float32Array(STREAM_N * 3);
    this.streamSize = new Float32Array(STREAM_N);
    this.streamAlpha = new Float32Array(STREAM_N);
    this.streamSeed = new Float32Array(STREAM_N * 4);
    const rng = mulberry32(5);
    for (let i = 0; i < this.streamSeed.length; i++) this.streamSeed[i] = rng();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.streamPos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.streamSize, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(this.streamAlpha, 1).setUsage(THREE.DynamicDrawUsage));
    this.streamMat = new THREE.ShaderMaterial({
      vertexShader: streamVert,
      fragmentShader: streamFrag,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uPixelRatio: { value: this.renderer.getPixelRatio() }, uScale: this.uScale, uColor: { value: this.color } },
    });
    this.stream = new THREE.Points(g, this.streamMat);
    this.stream.frustumCulled = false;
    this.stream.renderOrder = 10;
    this.scene.add(this.stream);

    this.pathMat = new THREE.ShaderMaterial({
      vertexShader: pathVert,
      fragmentShader: tintFrag,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uHead: { value: 0 }, uTime: { value: 0 }, uPixelRatio: { value: this.renderer.getPixelRatio() }, uScale: this.uScale, uColor: { value: this.color } },
    });
  }

  // ───────────────────────────── journey ─────────────────────────────

  /** Show a nutrient's route through the body. Pass [] to clear. */
  setJourney(organs: OrganId[], color: string) {
    this.color.set(color);
    this.bodyMat?.uniforms.uPulseColor.value.set(color);
    this.stepOrgans = organs;
    const involved = new Set(organs);
    this.organs.forEach((o) => (o.involvedTarget = involved.has(o.id) ? 1 : 0));
    this.buildRoute(organs);
    this.activeStep = -1;
    this.head = 0;
    this.headTarget = 0;
    this.rebuildLabels();
  }

  setStep(i: number) {
    if (!this.stepOrgans.length) return;
    i = Math.max(0, Math.min(this.stepOrgans.length - 1, i));
    this.activeStep = i;
    this.headTarget = this.stepU[i] ?? 0;
    const id = this.stepOrgans[i];
    this.organs.forEach((o) => (o.activeTarget = o.id === id ? 1 : 0));
    this.pulseTarget = id === 'cells' ? 1 : 0;
    this.skinTarget = id === 'skin' ? 1 : 0;
    const a = organAnchor(id);
    // drift the orbit target towards the active organ, but keep the whole torso framed
    this.targetGoal.set(a[0] * 0.35, THREE.MathUtils.clamp(a[1], 85, 160) * 0.55 + TARGET_HOME.y * 0.45, 0);
    this.labels.forEach((el, k) => el.classList.toggle('on', k === id));
  }

  setActiveCaption(html: string) {
    this.activeLabel.innerHTML = html;
  }

  /** Highlight an organ without a journey (hover in the UI). */
  flashOrgan(id: OrganId | null) {
    this.organs.forEach((o) => {
      if (this.activeStep < 0) o.activeTarget = o.id === id ? 0.8 : 0;
    });
  }

  resetView() {
    this.camera.position.copy(CAMERA_HOME);
    this.targetGoal.copy(TARGET_HOME);
    this.controls.autoRotate = true;
  }

  private buildRoute(organs: OrganId[]) {
    if (this.path) {
      this.scene.remove(this.path);
      this.path.geometry.dispose();
      this.path = undefined;
    }
    this.lut = [];
    this.stepU = [];
    if (!organs.length) return;

    const pts: THREE.Vector3[] = [];
    const marks: number[] = [];
    const push = (p: V3) => {
      const v = new THREE.Vector3(...p);
      if (!pts.length || pts[pts.length - 1].distanceToSquared(v) > 0.25) pts.push(v);
    };
    let prev: OrganId | null = null;
    for (const id of organs) {
      if (prev === null) {
        if (GI_ORDER.includes(id) && id !== 'mouth') GI_LINE.mouth.forEach(push);
        else if (!GI_ORDER.includes(id)) push(GI_LINE.mouth[0]);
      }
      if (prev && prev !== id) this.routeBetween(prev, id).forEach(push);
      push(organAnchor(id));
      marks.push(pts.length - 1);
      prev = id;
    }
    if (pts.length === 1) pts.push(pts[0].clone().add(new THREE.Vector3(0, 0.01, 0)));

    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
    const N = 1400;
    const lens = curve.getLengths(N);
    const total = lens[N];
    this.lut = curve.getSpacedPoints(N);
    // arc-length fraction for each mark: closest LUT sample to that control point
    this.stepU = marks.map((mi) => {
      const target = pts[mi];
      let best = 0;
      let bd = Infinity;
      for (let k = 0; k <= N; k++) {
        const d = this.lut[k].distanceToSquared(target);
        if (d < bd) { bd = d; best = k; }
      }
      return best / N;
    });
    // enforce monotonic order
    for (let i = 1; i < this.stepU.length; i++) this.stepU[i] = Math.max(this.stepU[i], this.stepU[i - 1]);
    void total;

    const pos = new Float32Array((N + 1) * 3);
    const us = new Float32Array(N + 1);
    this.lut.forEach((p, k) => { pos.set([p.x, p.y, p.z], k * 3); us[k] = k / N; });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aU', new THREE.BufferAttribute(us, 1));
    this.path = new THREE.Points(g, this.pathMat);
    this.path.frustumCulled = false;
    this.path.renderOrder = 9;
    this.scene.add(this.path);
  }

  private routeBetween(a: OrganId, b: OrganId): V3[] {
    const ia = GI_ORDER.indexOf(a);
    const ib = GI_ORDER.indexOf(b);
    if (ia >= 0 && ib > ia) {
      // follow the gut forward
      const out: V3[] = [];
      for (let k = ia + 1; k <= ib; k++) out.push(...(k === ib ? GI_LINE[GI_ORDER[k]].slice(0, Math.ceil(GI_LINE[GI_ORDER[k]].length / 2)) : GI_LINE[GI_ORDER[k]]));
      return out;
    }
    // otherwise travel through the circulation: arc out via a vessel waypoint
    const pa = organAnchor(a);
    const pb = organAnchor(b);
    const mid: V3 = [(pa[0] + pb[0]) / 2 * 0.4, (pa[1] + pb[1]) / 2, Math.min(pa[2], pb[2]) - 3];
    return [mid];
  }

  private rebuildLabels() {
    this.labels.forEach((el) => el.remove());
    this.labels.clear();
    const seen = new Set<OrganId>();
    this.stepOrgans.forEach((id, i) => {
      if (seen.has(id)) return;
      seen.add(id);
      const el = document.createElement('button');
      el.className = 'hx-organ';
      el.style.setProperty('--c', organColor(id));
      el.innerHTML = `<i></i><span>${organLabel(id)}</span>`;
      el.addEventListener('click', () => this.onOrganClick?.(id));
      el.dataset.step = String(i);
      this.labelLayer.appendChild(el);
      this.labels.set(id, el);
    });
  }

  // ───────────────────────────── loop ─────────────────────────────

  private onPointer(e: PointerEvent) {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  }

  private resize() {
    const w = this.host.clientWidth || 1;
    const h = this.host.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.bloom.setSize(w, h);
    this.camera.aspect = w / h;
    // keep the figure framed on narrow screens
    this.camera.fov = w / h < 0.8 ? 46 : 32;
    this.camera.updateProjectionMatrix();
    this.uScale.value = (h * 0.5) / Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2);
  }

  private tick() {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.getElapsedTime();
    const k = 1 - Math.pow(0.002, dt); // frame-rate independent easing

    if (this.bodyMat) {
      const u = this.bodyMat.uniforms;
      u.uTime.value = t;
      if (this.introStart >= 0) u.uIntro.value = Math.min(1, (t - this.introStart) / 3.6);
      u.uScanY.value = -10 + ((t * 28) % 230);
      this.pulse += (this.pulseTarget - this.pulse) * k;
      this.skin += (this.skinTarget - this.skin) * k;
      u.uPulse.value = this.pulse;
      u.uSkin.value = this.skin;
    }
    const reveal = this.introStart >= 0 ? THREE.MathUtils.clamp((t - this.introStart - 1.8) / 1.6, 0, 1) : 0;
    this.organs.forEach((o) => {
      o.active += (o.activeTarget - o.active) * k;
      o.involved += (o.involvedTarget - o.involved) * k;
      o.mat.uniforms.uTime.value = t;
      o.mat.uniforms.uActive.value = o.active;
      o.mat.uniforms.uInvolved.value = o.involved;
      o.mat.uniforms.uReveal.value = reveal;
    });
    this.scene.children.forEach((c) => c.userData.tick?.(t));

    // stream
    this.head += (this.headTarget - this.head) * (1 - Math.pow(0.08, dt));
    this.pathMat.uniforms.uHead.value = this.head;
    this.pathMat.uniforms.uTime.value = t;
    this.updateStream(t);

    // camera target drift & auto-rotate resume
    if (!this.userInteracting) {
      this.controls.target.lerp(this.targetGoal, 1 - Math.pow(0.25, dt));
      if (!this.controls.autoRotate && performance.now() - this.lastInteraction > 12000) this.controls.autoRotate = true;
    }
    this.controls.update();

    this.updatePick();
    this.updateLabels();
    this.composer.render();
  }

  private updateStream(t: number) {
    const s = this.streamSeed;
    const n = this.lut.length - 1;
    const has = n > 0 && this.activeStep >= 0;
    const anchor = has ? organAnchor(this.stepOrgans[this.activeStep]) : [0, 0, 0];
    const tmp = new THREE.Vector3();
    for (let i = 0; i < STREAM_N; i++) {
      const a = s[i * 4], b = s[i * 4 + 1], c = s[i * 4 + 2], d = s[i * 4 + 3];
      if (!has) {
        this.streamAlpha[i] = 0;
        continue;
      }
      if (i < STREAM_N * 0.62) {
        // trickle flowing from the mouth up to the current head
        const speed = 0.05 + a * 0.05;
        const u = ((b + t * speed) % 1) * this.head;
        const p = this.lut[Math.min(n, Math.floor(u * n))];
        const j = 0.35 + c * 0.9;
        tmp.set(p.x + Math.sin(t * 2 + d * 30) * j, p.y + Math.cos(t * 1.7 + a * 30) * j, p.z + Math.sin(t * 1.3 + b * 30) * j);
        const fadeTail = Math.min(1, (this.head - u) * 30 + 0.2);
        this.streamAlpha[i] = (0.35 + 0.5 * c) * fadeTail;
        this.streamSize[i] = 0.45 + d * 0.75;
      } else {
        // swarm orbiting the active organ
        const R = 2.2 + a * 5.5;
        const th = b * 6.283 + t * (0.4 + c * 0.9);
        const ph = Math.acos(2 * d - 1);
        tmp.set(anchor[0] + R * Math.sin(ph) * Math.cos(th), anchor[1] + R * Math.cos(ph) * 0.9, anchor[2] + R * Math.sin(ph) * Math.sin(th));
        const arrived = this.head >= this.headTarget - 0.01 ? 1 : 0.15;
        this.streamAlpha[i] = (0.25 + 0.55 * c) * arrived * (0.6 + 0.4 * Math.sin(t * 4 + a * 20));
        this.streamSize[i] = 0.4 + c * 0.8;
      }
      this.streamPos[i * 3] = tmp.x;
      this.streamPos[i * 3 + 1] = tmp.y;
      this.streamPos[i * 3 + 2] = tmp.z;
    }
    const g = this.stream.geometry;
    g.attributes.position.needsUpdate = true;
    g.attributes.aSize.needsUpdate = true;
    g.attributes.aAlpha.needsUpdate = true;
  }

  private updatePick() {
    if (this.pointer.x > 2) {
      if (this.hovered) { this.hovered = null; this.onHover?.(null); this.renderer.domElement.style.cursor = ''; }
      return;
    }
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hit = this.raycaster.intersectObjects(this.pickers, false)[0];
    const id = (hit?.object.userData.organ as OrganId) ?? null;
    if (id !== this.hovered) {
      this.hovered = id;
      this.renderer.domElement.style.cursor = id ? 'pointer' : '';
      this.onHover?.(id);
    }
  }

  private project(p: V3, out: { x: number; y: number; vis: boolean }) {
    const v = new THREE.Vector3(...p).project(this.camera);
    out.x = (v.x * 0.5 + 0.5) * this.host.clientWidth;
    out.y = (-v.y * 0.5 + 0.5) * this.host.clientHeight;
    out.vis = v.z < 1;
    return out;
  }

  private updateLabels() {
    const o = { x: 0, y: 0, vis: false };
    this.labels.forEach((el, id) => {
      this.project(organAnchor(id), o);
      el.style.transform = `translate(${o.x.toFixed(1)}px, ${o.y.toFixed(1)}px)`;
      el.style.display = o.vis ? '' : 'none';
    });
    const id = this.activeStep >= 0 ? this.stepOrgans[this.activeStep] : this.hovered;
    if (id && (this.activeStep >= 0 || this.hovered)) {
      this.project(organAnchor(id), o);
      this.activeLabel.style.transform = `translate(${o.x.toFixed(1)}px, ${o.y.toFixed(1)}px)`;
      this.activeLabel.style.opacity = o.vis ? '1' : '0';
      this.activeLabel.style.setProperty('--c', organColor(id));
      if (this.activeStep < 0) this.activeLabel.innerHTML = `<b>${organLabel(id)}</b>`;
    } else {
      this.activeLabel.style.opacity = '0';
    }
  }

  static organIds(): OrganId[] {
    return [...ORGANS.map((o) => o.id), ...(Object.keys(BODY_ORGANS) as OrganId[])];
  }

  static hasGeometry(id: OrganId) {
    return !!ORGAN_BY_ID[id];
  }
}
