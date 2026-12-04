import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AMINO_FATES } from '../src/data/aminoAcids';
import { type Food, type FoodDb, FEATURED, fromFdc, searchFoods } from '../src/data/foods';
import metabolites from '../src/data/metabolites.json';
import { NUTRIENTS, NUTRIENT_BY_KEY, formatAmount } from '../src/data/nutrients';
import { PATHWAYS } from '../src/data/pathways';
import { BODY_ORGANS, ORGAN_BY_ID } from '../src/scene/organs';

const raw = JSON.parse(readFileSync(new URL('../public/data/foods.json', import.meta.url), 'utf8'));
const db: FoodDb = {
  categories: raw.categories,
  source: raw.source,
  foods: raw.foods.map(([id, name, cat, vec]: [number, string, number, (number | null)[]]): Food => ({
    id, name, category: raw.categories[cat], portions: [], source: 'SR Legacy', lower: name.toLowerCase(),
    values: Object.fromEntries(raw.nutrients.map((k: string, i: number) => [k, vec[i] ?? null])),
  })),
};

describe('data contracts', () => {
  it('foods.json nutrient order matches nutrients.ts', () => {
    expect(raw.nutrients).toEqual(NUTRIENTS.map((n) => n.key));
  });

  it('every nutrient pathway exists', () => {
    for (const n of NUTRIENTS) if (n.pathway) expect(PATHWAYS[n.pathway], n.key).toBeDefined();
  });

  it('every metabolite referenced by a pathway or amino fate is in the registry', () => {
    const reg = metabolites as Record<string, unknown>;
    for (const p of Object.values(PATHWAYS)) {
      for (const st of p.steps) for (const m of st.out ?? []) expect(reg[m], `${p.key}: ${m}`).toBeDefined();
      for (const e of p.end) expect(reg[e.m], `${p.key}: ${e.m}`).toBeDefined();
    }
    for (const a of AMINO_FATES) {
      expect(NUTRIENT_BY_KEY[a.key]).toBeDefined();
      for (const m of [a.m, ...a.becomes]) expect(reg[m], `${a.key}: ${m}`).toBeDefined();
    }
  });

  it('every step organ can be drawn', () => {
    for (const p of Object.values(PATHWAYS)) for (const st of p.steps) expect(ORGAN_BY_ID[st.organ] ?? BODY_ORGANS[st.organ], st.organ).toBeDefined();
  });

  it('HMDB accessions are well-formed', () => {
    for (const [k, m] of Object.entries(metabolites as Record<string, { hmdb?: string }>)) if (m.hmdb) expect(m.hmdb, k).toMatch(/^HMDB\d{7}$/);
  });

  it('matches USDA reference values', () => {
    const banana = db.foods.find((f) => f.name === 'Bananas, raw')!;
    expect(banana.values.energy).toBe(89);
    expect(banana.values.protein).toBeCloseTo(1.09);
    expect(banana.values.potassium).toBe(358);
  });

  it('featured foods all resolve', () => {
    for (const f of FEATURED) expect(db.foods.some((x) => x.name === f.name), f.name).toBe(true);
  });
});

describe('search', () => {
  it('ranks the obvious food first', () => {
    expect(searchFoods(db, 'banana', null)[0].name).toBe('Bananas, raw');
    expect(searchFoods(db, 'broccoli raw', null)[0].name).toBe('Broccoli, raw');
  });
  it('requires every token at a word start', () => {
    for (const f of searchFoods(db, 'egg yolk', null)) expect(f.lower).toMatch(/\begg/);
    expect(searchFoods(db, 'zzqx', null)).toHaveLength(0);
  });
  it('filters by category', () => {
    const r = searchFoods(db, 'raw', 'Fruits and Fruit Juices');
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((f) => f.category === 'Fruits and Fruit Juices')).toBe(true);
  });
});

describe('live API mapping', () => {
  it('maps FDC nutrient ids and ignores kJ energy', () => {
    const f = fromFdc({
      fdcId: 1, description: 'GREEK YOGURT', dataType: 'Branded', servingSize: 170, servingSizeUnit: 'g',
      foodNutrients: [
        { nutrientId: 1003, value: 10, unitName: 'G' },
        { nutrientId: 1008, value: 59, unitName: 'KCAL' },
        { nutrientId: 1062, value: 247, unitName: 'kJ' },
        { nutrientId: 1177, value: 7, unitName: 'UG' },
      ],
    });
    expect(f.name).toBe('Greek Yogurt');
    expect(f.values.protein).toBe(10);
    expect(f.values.energy).toBe(59);
    expect(f.values.folate).toBe(7);
    expect(f.portions[0].grams).toBe(170);
  });
  it('formats amounts', () => {
    expect(formatAmount(12.345, 'g')).toBe('12.3 g');
    expect(formatAmount(0.0456, 'mg')).toBe('0.046 mg');
    expect(formatAmount(null, 'g')).toBe('—');
  });
});
