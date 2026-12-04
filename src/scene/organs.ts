// Procedural organ point clouds placed inside the brainiact figure.
// Units: centimetres. y is up from the soles (head top ≈ 180), the figure faces +z,
// and the patient's left is +x. Positions are schematic, for teaching.
import * as THREE from 'three';
import type { OrganId } from '../data/pathways';

export interface OrganDef {
  id: OrganId;
  label: string;
  color: string;
  /** Where labels and the nutrient stream point at. */
  anchor: [number, number, number];
  build: (rng: () => number, body: Float32Array) => number[];
}

type V3 = [number, number, number];

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gauss(rng: () => number) {
  return Math.sqrt(-2 * Math.log(rng() + 1e-9)) * Math.cos(2 * Math.PI * rng());
}

/** Points in an ellipsoid, biased to the surface so it reads as a hologram shell. */
function ellipsoid(rng: () => number, c: V3, r: V3, n: number, shell = 0.7, clip?: (p: V3) => boolean): number[] {
  const out: number[] = [];
  let guard = 0;
  while (out.length < n * 3 && guard++ < n * 20) {
    const u = rng() * 2 - 1;
    const th = rng() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    const rad = rng() < shell ? 0.92 + rng() * 0.08 : Math.cbrt(rng());
    const p: V3 = [c[0] + r[0] * s * Math.cos(th) * rad, c[1] + r[1] * u * rad, c[2] + r[2] * s * Math.sin(th) * rad];
    if (clip && !clip(p)) continue;
    out.push(...p);
  }
  return out;
}

/** Points on a tube around a Catmull-Rom curve. radius may vary along t. */
function tube(rng: () => number, pts: V3[], radius: number | ((t: number) => number), n: number, shell = 0.85): number[] {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  const frames = curve.computeFrenetFrames(256, false);
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const t = rng();
    const idx = Math.min(255, Math.floor(t * 256));
    const p = curve.getPointAt(t);
    const N = frames.normals[idx];
    const B = frames.binormals[idx];
    const a = rng() * Math.PI * 2;
    const R = (typeof radius === 'number' ? radius : radius(t)) * (rng() < shell ? 1 : Math.sqrt(rng()));
    out.push(
      p.x + (N.x * Math.cos(a) + B.x * Math.sin(a)) * R,
      p.y + (N.y * Math.cos(a) + B.y * Math.sin(a)) * R,
      p.z + (N.z * Math.cos(a) + B.z * Math.sin(a)) * R,
    );
  }
  return out;
}

function fromBody(rng: () => number, body: Float32Array, keep: (x: number, y: number, z: number) => boolean, n: number, inset = 0.0): number[] {
  const cand: number[] = [];
  for (let i = 0; i < body.length; i += 3) {
    if (keep(body[i], body[i + 1], body[i + 2])) cand.push(i);
  }
  const out: number[] = [];
  for (let k = 0; k < n && cand.length; k++) {
    const i = cand[Math.floor(rng() * cand.length)];
    const s = 1 - inset * rng();
    out.push(body[i] * s, body[i + 1], body[i + 2] * s + (1 - s) * 1.5);
  }
  return out;
}

function snake(): V3[] {
  // serpentine loops of the jejunum/ileum filling the central abdomen
  const pts: V3[] = [[-1, 117, 3]];
  const rows = 6;
  for (let r = 0; r < rows; r++) {
    const y = 112 - r * 2.8;
    const z = 5 + (r % 2) * 2;
    const dir = r % 2 === 0 ? 1 : -1;
    for (let k = 0; k <= 4; k++) {
      const x = dir * (-6 + k * 3);
      pts.push([x, y + Math.sin(k * 1.7) * 0.9, z + Math.cos(k * 1.3) * 1.2]);
    }
  }
  pts.push([-7, 97.5, 3]);
  return pts;
}

export const SMALL_INTESTINE_PATH = snake();

export const ORGANS: OrganDef[] = [
  { id: 'brain', label: 'Brain', color: '#b38cff', anchor: [0, 171, 1], build: (r) => ellipsoid(r, [0, 170.5, 1], [6.3, 5.6, 7.6], 2200, 0.55) },
  { id: 'eyes', label: 'Eyes · retina', color: '#9fe8ff', anchor: [3, 166, 8], build: (r) => [...ellipsoid(r, [-3.1, 166, 8.2], [1.2, 1.2, 1.2], 120, 0.9), ...ellipsoid(r, [3.1, 166, 8.2], [1.2, 1.2, 1.2], 120, 0.9)] },
  { id: 'mouth', label: 'Mouth', color: '#ff8fb1', anchor: [0, 159.5, 9], build: (r) => ellipsoid(r, [0, 159.5, 8], [2.6, 1.3, 2.4], 380, 0.8) },
  { id: 'thyroid', label: 'Thyroid', color: '#ffb36b', anchor: [0, 151, 5], build: (r) => [...ellipsoid(r, [-1.4, 151, 4.5], [1, 1.8, 0.8], 70), ...ellipsoid(r, [1.4, 151, 4.5], [1, 1.8, 0.8], 70)] },
  { id: 'esophagus', label: 'Esophagus', color: '#ff9f9f', anchor: [0, 143, -1], build: (r) => tube(r, [[0, 158, 6], [0, 155, 2.5], [0, 150, 0], [0, 140, -2], [0.5, 132, -0.5], [1.5, 128.5, 1.5]], 0.85, 520) },
  { id: 'lungs', label: 'Lungs', color: '#6fd3ff', anchor: [-8, 138, 0], build: (r) => [...ellipsoid(r, [-7.6, 136.5, -0.5], [5.4, 9.5, 6.2], 1100, 0.75), ...ellipsoid(r, [7.6, 136.5, -0.5], [5, 9.2, 6], 1000, 0.75, (p) => !(p[0] < 6 && p[1] < 134 && p[2] > 0))] },
  { id: 'heart', label: 'Heart', color: '#ff3b5c', anchor: [2, 133, 4], build: (r) => ellipsoid(r, [1.8, 133, 3.6], [3.8, 4.4, 3.4], 650, 0.55) },
  { id: 'liver', label: 'Liver', color: '#c8643c', anchor: [-6, 124, 4], build: (r) => ellipsoid(r, [-4.5, 124, 3.5], [9.5, 4.6, 6.2], 1500, 0.6, (p) => p[0] < 5 - (p[1] - 120) * 0.6) },
  { id: 'gallbladder', label: 'Gallbladder', color: '#7dff6a', anchor: [-5, 119.5, 8], build: (r) => ellipsoid(r, [-5, 119.8, 7.8], [1.2, 2.1, 1.2], 170, 0.8) },
  { id: 'stomach', label: 'Stomach', color: '#ff6f91', anchor: [6, 123, 4], build: (r) => tube(r, [[1.5, 128.5, 1.5], [4.5, 127.5, 2.5], [7.5, 124.5, 3.5], [7.5, 120, 4.5], [4.5, 117.5, 5.2], [1, 117.5, 4.8], [-1.5, 118.5, 4]], (t) => 1.6 + 2.6 * Math.sin(Math.PI * Math.min(1, t * 1.15)), 1300, 0.7) },
  { id: 'pancreas', label: 'Pancreas', color: '#ffd166', anchor: [3, 117, -1], build: (r) => tube(r, [[-2.5, 115.8, 0.5], [1, 116.6, -0.8], [5, 117.6, -1.6], [8.5, 119, -2.2]], (t) => 1.3 - 0.5 * t, 520, 0.6) },
  { id: 'kidneys', label: 'Kidneys', color: '#ff9e5e', anchor: [6.5, 113, -7], build: (r) => [...ellipsoid(r, [-6.3, 112.5, -7], [2.4, 4.4, 2.2], 330, 0.8), ...ellipsoid(r, [6.6, 113.5, -7], [2.4, 4.4, 2.2], 330, 0.8)] },
  { id: 'smallIntestine', label: 'Small intestine', color: '#ff8a5c', anchor: [0, 105, 6], build: (r) => tube(r, SMALL_INTESTINE_PATH, 1.15, 2600, 0.8) },
  { id: 'largeIntestine', label: 'Large intestine', color: '#d49a6a', anchor: [-9, 106, 4], build: (r) => tube(r, [[-7.5, 97, 3], [-9.2, 104, 4], [-9.2, 113, 4.5], [-7, 116.3, 6.2], [0, 116.8, 7], [7, 116.3, 6.2], [9.2, 113, 4.5], [9.2, 104, 4], [7.5, 96.5, 3.5], [3, 94, 3], [0.5, 91.5, -1.5], [0, 86, -4]], (t) => (t < 0.06 ? 2.8 : t > 0.88 ? 1.7 : 2.2), 2200, 0.8) },
  { id: 'bladder', label: 'Bladder', color: '#ffe36b', anchor: [0, 89.5, 6], build: (r) => ellipsoid(r, [0, 89.5, 5.5], [3.8, 3, 3], 330, 0.85) },
  { id: 'lymph', label: 'Lymph · thoracic duct', color: '#b9ffef', anchor: [1, 128, -6], build: (r) => [
      ...tube(r, [[0, 108, -6], [0.5, 120, -7], [1, 135, -6.5], [2.5, 146, -3], [5.5, 148, 0]], 0.45, 420, 1),
      ...ellipsoid(r, [0, 108, -6], [1.2, 2, 1.2], 60),
      ...ellipsoid(r, [-6, 150, 2], [1, 1, 1], 30), ...ellipsoid(r, [6, 150, 2], [1, 1, 1], 30),
      ...ellipsoid(r, [-10, 92, 4], [1, 1, 1], 30), ...ellipsoid(r, [10, 92, 4], [1, 1, 1], 30),
    ] },
  { id: 'blood', label: 'Bloodstream', color: '#ff2e4d', anchor: [1, 120, -4.5], build: (r) => [
      ...tube(r, [[1.8, 133, 3], [1.5, 140, 1], [0, 142, -2], [-0.5, 138, -4.5], [0.5, 125, -5], [0.5, 105, -4.8], [0, 95, -3]], 0.7, 700, 1),
      ...tube(r, [[0, 95, -3], [-5, 88, -1], [-8.5, 70, 0], [-8.5, 45, -1], [-8, 15, -1]], 0.45, 450, 1),
      ...tube(r, [[0, 95, -3], [5, 88, -1], [8.5, 70, 0], [8.5, 45, -1], [8, 15, -1]], 0.45, 450, 1),
      ...tube(r, [[0, 142, -2], [-2, 150, 1], [-2.5, 160, 2], [-2, 168, 1]], 0.35, 200, 1),
      ...tube(r, [[0, 142, -2], [2, 150, 1], [2.5, 160, 2], [2, 168, 1]], 0.35, 200, 1),
      ...tube(r, [[0, 142, -2], [-10, 146, -1], [-18, 140, -1], [-21, 120, -1], [-23, 100, 0]], 0.35, 260, 1),
      ...tube(r, [[0, 142, -2], [10, 146, -1], [18, 140, -1], [21, 120, -1], [23, 100, 0]], 0.35, 260, 1),
      ...tube(r, [[0.3, 121, -5], [-4, 121, 0], [-6, 123, 3]], 0.45, 120, 1), // portal-ish
    ] },
  { id: 'muscle', label: 'Skeletal muscle', color: '#ff6b6b', anchor: [-9, 70, 2], build: (r) => [
      ...ellipsoid(r, [-8.5, 68, 1], [5.6, 15, 5.6], 600, 0.6), ...ellipsoid(r, [8.5, 68, 1], [5.6, 15, 5.6], 600, 0.6),
      ...ellipsoid(r, [-8, 32, -1.5], [3.8, 10, 4], 300, 0.6), ...ellipsoid(r, [8, 32, -1.5], [3.8, 10, 4], 300, 0.6),
      ...ellipsoid(r, [-20.5, 132, -1], [3.4, 9, 3.4], 260, 0.6), ...ellipsoid(r, [20.5, 132, -1], [3.4, 9, 3.4], 260, 0.6),
    ] },
  { id: 'adipose', label: 'Adipose tissue', color: '#ffd38a', anchor: [10, 100, 10], build: (r, body) => [
      ...fromBody(r, body, (x, y, z) => y > 86 && y < 118 && Math.abs(x) < 15.5 && (z > 7 || z < -9), 1300, 0.12),
      ...fromBody(r, body, (x, y) => y > 70 && y < 90 && Math.abs(x) > 6 && Math.abs(x) < 15, 500, 0.1),
    ] },
  { id: 'bone', label: 'Bone & marrow', color: '#e8f1ff', anchor: [9, 66, 0], build: (r) => {
      const out: number[] = [];
      out.push(...tube(r, [[0, 152, -6], [0, 140, -9], [0, 125, -9.5], [0, 110, -8], [0, 97, -7]], 0.9, 520, 0.6)); // spine
      out.push(...ellipsoid(r, [0, 92, -2], [12.5, 4.5, 7], 500, 0.95, (p) => Math.abs(p[1] - 92) < 3.2)); // pelvis ring
      for (const s of [-1, 1]) {
        out.push(...tube(r, [[s * 9.5, 89, -1], [s * 9, 70, 0.5], [s * 8.2, 48, 0]], 1.1, 360, 0.6)); // femur
        out.push(...tube(r, [[s * 8.2, 46, 0], [s * 7.8, 25, -1], [s * 7.5, 8, -2]], 0.9, 260, 0.6)); // tibia
        out.push(...tube(r, [[s * 18, 146, -1], [s * 20.5, 132, -1], [s * 21.5, 118, -1]], 0.8, 200, 0.6)); // humerus
      }
      for (let i = 0; i < 7; i++) {
        const y = 145 - i * 3.2;
        out.push(...ellipsoid(r, [0, y, -0.5], [12.5 - Math.abs(i - 3) * 0.6, 0.35, 9.5], 120, 1));
      }
      out.push(...ellipsoid(r, [0, 170, 0.5], [8.4, 9.2, 10], 700, 0.97, (p) => p[1] > 163 || p[2] < -2)); // skull
      return out;
    } },
];

export const ORGAN_BY_ID = Object.fromEntries(ORGANS.map((o) => [o.id, o])) as Record<OrganId, OrganDef>;

/** Organs without their own geometry light up the whole body (cells) or its surface (skin). */
export const BODY_ORGANS: Partial<Record<OrganId, { label: string; anchor: V3; color: string }>> = {
  cells: { label: 'Every cell · mitochondria', anchor: [12, 112, 8], color: '#7dfcff' },
  skin: { label: 'Skin', anchor: [-14, 120, 10], color: '#f0f6ff' },
};

export function organAnchor(id: OrganId): V3 {
  return (ORGAN_BY_ID[id]?.anchor ?? BODY_ORGANS[id]?.anchor ?? [0, 115, 0]) as V3;
}
export function organLabel(id: OrganId): string {
  return ORGAN_BY_ID[id]?.label ?? BODY_ORGANS[id]?.label ?? id;
}
export function organColor(id: OrganId): string {
  return ORGAN_BY_ID[id]?.color ?? BODY_ORGANS[id]?.color ?? '#ffffff';
}

export { gauss };
