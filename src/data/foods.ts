import { NUTRIENTS } from './nutrients';

export type Values = Record<string, number | null>;

export interface Food {
  id: number;
  name: string;
  category: string;
  /** Per 100 g of edible portion. */
  values: Values;
  portions: { label: string; grams: number }[];
  source: 'SR Legacy' | 'Foundation' | 'Branded' | 'Survey (FNDDS)' | string;
  brand?: string;
  lower: string;
}

export interface FoodDb {
  foods: Food[];
  categories: string[];
  source: string;
}

type RawFood = [number, string, number, (number | null)[], [string, number][]];

export async function loadFoods(url: string, onProgress?: (p: number) => void): Promise<FoodDb> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load ${url}: ${res.status}`);
  const total = Number(res.headers.get('content-length')) || 0;
  let text: string;
  if (res.body && total && onProgress) {
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      got += value.length;
      onProgress(Math.min(1, got / total));
    }
    text = new TextDecoder().decode(concat(chunks, got));
  } else {
    text = await res.text();
  }
  const raw = JSON.parse(text) as { nutrients: string[]; categories: string[]; foods: RawFood[]; source: string };
  const keys = raw.nutrients;
  const foods = raw.foods.map(([id, name, cat, vec, por]): Food => {
    const values: Values = {};
    keys.forEach((k, i) => (values[k] = vec[i] ?? null));
    return {
      id,
      name,
      category: raw.categories[cat],
      values,
      portions: por.map(([label, grams]) => ({ label, grams })),
      source: 'SR Legacy',
      lower: name.toLowerCase(),
    };
  });
  return { foods, categories: raw.categories, source: raw.source };
}

function concat(chunks: Uint8Array[], len: number) {
  const out = new Uint8Array(len);
  let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}

const PREFERRED = /\b(raw|cooked|boiled|roasted|baked|brewed|plain|whole|fresh)\b/;
const PENALISED = /\b(infant|babyfood|baby food|formula|usda commodity|restaurant|fast foods?|includes foods for usda)\b/;

/** Token search: every query word must start a word in the name. Ranked for "the obvious food". */
export function searchFoods(db: FoodDb, query: string, category: string | null, limit = 80): Food[] {
  const q = query.toLowerCase().trim();
  const tokens = q.split(/[\s,]+/).filter(Boolean);
  const pool = category ? db.foods.filter((f) => f.category === category) : db.foods;
  if (!tokens.length) return pool.slice(0, limit);
  const res: { f: Food; s: number }[] = [];
  for (const f of pool) {
    let s = 0;
    let ok = true;
    for (const t of tokens) {
      const idx = f.lower.indexOf(t);
      if (idx < 0) { ok = false; break; }
      const wordStart = idx === 0 || /[\s,(/-]/.test(f.lower[idx - 1]);
      if (!wordStart) { ok = false; break; }
      s += idx === 0 ? 30 : Math.max(0, 14 - idx / 4);
      // plural/singular head word ("banana" → "Bananas, raw")
      const head = f.lower.split(',')[0];
      if (head === t || head === t + 's' || head === t + 'es') s += 25;
    }
    if (!ok) continue;
    if (PREFERRED.test(f.lower)) s += 6;
    if (PENALISED.test(f.lower)) s -= 18;
    s -= f.name.length / 12;
    res.push({ f, s });
  }
  res.sort((a, b) => b.s - a.s);
  return res.slice(0, limit).map((r) => r.f);
}

// ───────────────────────── live USDA FoodData Central API ─────────────────────────

const FDC_API = 'https://api.nal.usda.gov/fdc/v1/foods/search';
const ID_TO_KEY = new Map<number, { key: string; rank: number }>();
NUTRIENTS.forEach((n) => n.fdc.forEach((id, rank) => ID_TO_KEY.set(id, { key: n.key, rank })));
// Foundation/Branded foods report energy under Atwater-specific ids too.
ID_TO_KEY.set(2047, { key: 'energy', rank: 1 });
ID_TO_KEY.set(2048, { key: 'energy', rank: 2 });

interface FdcSearchFood {
  fdcId: number;
  description: string;
  dataType: string;
  brandOwner?: string;
  brandName?: string;
  foodCategory?: string;
  servingSize?: number;
  servingSizeUnit?: string;
  householdServingFullText?: string;
  foodNutrients: { nutrientId: number; value: number; unitName: string }[];
}

export async function liveSearch(query: string, apiKey: string, signal?: AbortSignal): Promise<Food[]> {
  const url = new URL(FDC_API);
  url.searchParams.set('api_key', apiKey || 'DEMO_KEY');
  url.searchParams.set('query', query);
  url.searchParams.set('pageSize', '40');
  url.searchParams.set('dataType', 'Foundation,Branded,Survey (FNDDS)');
  const res = await fetch(url, { signal });
  if (res.status === 429) throw new Error('USDA API rate limit reached. Add your own free api.data.gov key in Settings.');
  if (res.status === 403) throw new Error('USDA API key rejected. Check the key in Settings.');
  if (!res.ok) throw new Error(`USDA API error ${res.status}`);
  const json = (await res.json()) as { foods: FdcSearchFood[] };
  return json.foods.map(fromFdc);
}

export function fromFdc(f: FdcSearchFood): Food {
  const values: Values = {};
  const ranks: Record<string, number> = {};
  for (const n of f.foodNutrients ?? []) {
    const hit = ID_TO_KEY.get(n.nutrientId);
    if (!hit || n.value == null) continue;
    if (hit.key === 'energy' && n.unitName && n.unitName.toUpperCase() !== 'KCAL') continue;
    if (ranks[hit.key] === undefined || hit.rank < ranks[hit.key]) {
      values[hit.key] = n.value;
      ranks[hit.key] = hit.rank;
    }
  }
  for (const n of NUTRIENTS) if (!(n.key in values)) values[n.key] = null;
  const portions: Food['portions'] = [];
  if (f.servingSize && (f.servingSizeUnit ?? '').toLowerCase() === 'g') {
    portions.push({ label: f.householdServingFullText ? `1 serving (${f.householdServingFullText})` : '1 serving', grams: f.servingSize });
  }
  const name = titleCase(f.description);
  return {
    id: f.fdcId,
    name,
    category: f.foodCategory ?? f.dataType,
    values,
    portions,
    source: f.dataType,
    brand: f.brandOwner || f.brandName,
    lower: name.toLowerCase(),
  };
}

function titleCase(s: string) {
  if (s !== s.toUpperCase()) return s;
  return s.toLowerCase().replace(/(^|[\s,(/-])([a-z])/g, (_, a, b) => a + b.toUpperCase());
}

export const FEATURED: { label: string; icon: string; name: string }[] = [
  { label: 'Banana', icon: '🍌', name: 'Bananas, raw' },
  { label: 'Egg', icon: '🥚', name: 'Egg, whole, raw, fresh' },
  { label: 'Salmon', icon: '🐟', name: 'Fish, salmon, Atlantic, wild, raw' },
  { label: 'Broccoli', icon: '🥦', name: 'Broccoli, raw' },
  { label: 'Avocado', icon: '🥑', name: 'Avocados, raw, all commercial varieties' },
  { label: 'Lentils', icon: '🫘', name: 'Lentils, mature seeds, cooked, boiled, without salt' },
  { label: 'Chicken', icon: '🍗', name: 'Chicken, broilers or fryers, breast, meat only, cooked, roasted' },
  { label: 'Rice', icon: '🍚', name: 'Rice, white, long-grain, regular, enriched, cooked' },
  { label: 'Milk', icon: '🥛', name: 'Milk, whole, 3.25% milkfat, with added vitamin D' },
  { label: 'Almonds', icon: '🌰', name: 'Nuts, almonds' },
  { label: 'Spinach', icon: '🥬', name: 'Spinach, raw' },
  { label: 'Coffee', icon: '☕', name: 'Beverages, coffee, brewed, prepared with tap water' },
  { label: 'Red wine', icon: '🍷', name: 'Alcoholic beverage, wine, table, red' },
  { label: 'Dark chocolate', icon: '🍫', name: 'Chocolate, dark, 70-85% cacao solids' },
  { label: 'Beef liver', icon: '🥩', name: 'Beef, variety meats and by-products, liver, raw' },
  { label: 'Sweet potato', icon: '🍠', name: 'Sweet potato, cooked, baked in skin, flesh, without salt' },
  { label: 'Greek yogurt', icon: '🥣', name: 'Yogurt, Greek, plain, whole milk' },
  { label: 'Olive oil', icon: '🫒', name: 'Oil, olive, salad or cooking' },
  { label: 'Orange', icon: '🍊', name: 'Oranges, raw, all commercial varieties' },
  { label: 'Sugar', icon: '🍬', name: 'Sugars, granulated' },
];
