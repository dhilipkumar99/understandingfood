// Nutrient catalogue. Keys and order must match NUTRIENTS in tools/build_foods.py,
// because public/data/foods.json stores values positionally in this order.

export type NutrientGroup = 'energy' | 'macro' | 'lipid' | 'mineral' | 'vitamin' | 'other' | 'amino';

export interface NutrientDef {
  key: string;
  label: string;
  short?: string;
  unit: 'kcal' | 'g' | 'mg' | 'µg';
  group: NutrientGroup;
  /** FoodData Central nutrient ids (first one with a value wins). */
  fdc: number[];
  /** FDA Daily Value for adults and children ≥4 y (2016/2020 label rule). */
  dv?: number;
  /** Key in PATHWAYS whose journey describes this nutrient. */
  pathway?: string;
  /** Parent nutrient, used to indent sub-rows (e.g. sugars under carbs). */
  parent?: string;
  color?: string;
}

export const NUTRIENTS: NutrientDef[] = [
  { key: 'energy', label: 'Energy', unit: 'kcal', group: 'energy', fdc: [1008], dv: 2000 },
  { key: 'water', label: 'Water', unit: 'g', group: 'other', fdc: [1051], pathway: 'water' },
  { key: 'protein', label: 'Protein', unit: 'g', group: 'macro', fdc: [1003], dv: 50, pathway: 'protein', color: '#3ef0ff' },
  { key: 'fat', label: 'Total fat', unit: 'g', group: 'macro', fdc: [1004], dv: 78, pathway: 'fat', color: '#ffc24d' },
  { key: 'carbs', label: 'Carbohydrate', unit: 'g', group: 'macro', fdc: [1005], dv: 275, pathway: 'carbs', color: '#ff4d6a' },
  { key: 'fiber', label: 'Dietary fiber', unit: 'g', group: 'macro', fdc: [1079], dv: 28, pathway: 'fiber', parent: 'carbs', color: '#7dff9a' },
  { key: 'sugars', label: 'Total sugars', unit: 'g', group: 'macro', fdc: [2000], pathway: 'sugars', parent: 'carbs' },
  { key: 'addedSugars', label: 'Added sugars', unit: 'g', group: 'macro', fdc: [1235], dv: 50, pathway: 'sugars', parent: 'carbs' },
  { key: 'alcohol', label: 'Alcohol (ethanol)', unit: 'g', group: 'macro', fdc: [1018], pathway: 'alcohol', color: '#c07dff' },
  { key: 'satFat', label: 'Saturated fat', unit: 'g', group: 'lipid', fdc: [1258], dv: 20, pathway: 'satFat', parent: 'fat' },
  { key: 'mufa', label: 'Monounsaturated fat', short: 'MUFA', unit: 'g', group: 'lipid', fdc: [1292], pathway: 'unsatFat', parent: 'fat' },
  { key: 'pufa', label: 'Polyunsaturated fat', short: 'PUFA', unit: 'g', group: 'lipid', fdc: [1293], pathway: 'unsatFat', parent: 'fat' },
  { key: 'transFat', label: 'Trans fat', unit: 'g', group: 'lipid', fdc: [1257], pathway: 'transFat', parent: 'fat' },
  { key: 'cholesterol', label: 'Cholesterol', unit: 'mg', group: 'lipid', fdc: [1253], dv: 300, pathway: 'cholesterol' },
  { key: 'calcium', label: 'Calcium', unit: 'mg', group: 'mineral', fdc: [1087], dv: 1300, pathway: 'calcium' },
  { key: 'iron', label: 'Iron', unit: 'mg', group: 'mineral', fdc: [1089], dv: 18, pathway: 'iron' },
  { key: 'magnesium', label: 'Magnesium', unit: 'mg', group: 'mineral', fdc: [1090], dv: 420, pathway: 'magnesium' },
  { key: 'phosphorus', label: 'Phosphorus', unit: 'mg', group: 'mineral', fdc: [1091], dv: 1250, pathway: 'phosphorus' },
  { key: 'potassium', label: 'Potassium', unit: 'mg', group: 'mineral', fdc: [1092], dv: 4700, pathway: 'potassium' },
  { key: 'sodium', label: 'Sodium', unit: 'mg', group: 'mineral', fdc: [1093], dv: 2300, pathway: 'sodium' },
  { key: 'zinc', label: 'Zinc', unit: 'mg', group: 'mineral', fdc: [1095], dv: 11, pathway: 'zinc' },
  { key: 'vitA', label: 'Vitamin A (RAE)', unit: 'µg', group: 'vitamin', fdc: [1106], dv: 900, pathway: 'vitA' },
  { key: 'vitC', label: 'Vitamin C', unit: 'mg', group: 'vitamin', fdc: [1162], dv: 90, pathway: 'vitC' },
  { key: 'vitD', label: 'Vitamin D', unit: 'µg', group: 'vitamin', fdc: [1114], dv: 20, pathway: 'vitD' },
  { key: 'vitE', label: 'Vitamin E', unit: 'mg', group: 'vitamin', fdc: [1109], dv: 15, pathway: 'vitE' },
  { key: 'vitK', label: 'Vitamin K', unit: 'µg', group: 'vitamin', fdc: [1185], dv: 120, pathway: 'vitK' },
  { key: 'thiamin', label: 'Thiamin (B1)', unit: 'mg', group: 'vitamin', fdc: [1165], dv: 1.2, pathway: 'thiamin' },
  { key: 'riboflavin', label: 'Riboflavin (B2)', unit: 'mg', group: 'vitamin', fdc: [1166], dv: 1.3, pathway: 'riboflavin' },
  { key: 'niacin', label: 'Niacin (B3)', unit: 'mg', group: 'vitamin', fdc: [1167], dv: 16, pathway: 'niacin' },
  { key: 'vitB6', label: 'Vitamin B6', unit: 'mg', group: 'vitamin', fdc: [1175], dv: 1.7, pathway: 'vitB6' },
  { key: 'folate', label: 'Folate (DFE)', unit: 'µg', group: 'vitamin', fdc: [1190, 1177], dv: 400, pathway: 'folate' },
  { key: 'vitB12', label: 'Vitamin B12', unit: 'µg', group: 'vitamin', fdc: [1178], dv: 2.4, pathway: 'vitB12' },
  { key: 'choline', label: 'Choline', unit: 'mg', group: 'vitamin', fdc: [1180], dv: 550, pathway: 'choline' },
  { key: 'caffeine', label: 'Caffeine', unit: 'mg', group: 'other', fdc: [1057], pathway: 'caffeine' },
  // amino acids (g)
  { key: 'trp', label: 'Tryptophan', unit: 'g', group: 'amino', fdc: [1210] },
  { key: 'thr', label: 'Threonine', unit: 'g', group: 'amino', fdc: [1211] },
  { key: 'ile', label: 'Isoleucine', unit: 'g', group: 'amino', fdc: [1212] },
  { key: 'leu', label: 'Leucine', unit: 'g', group: 'amino', fdc: [1213] },
  { key: 'lys', label: 'Lysine', unit: 'g', group: 'amino', fdc: [1214] },
  { key: 'met', label: 'Methionine', unit: 'g', group: 'amino', fdc: [1215] },
  { key: 'cys', label: 'Cystine', unit: 'g', group: 'amino', fdc: [1216] },
  { key: 'phe', label: 'Phenylalanine', unit: 'g', group: 'amino', fdc: [1217] },
  { key: 'tyr', label: 'Tyrosine', unit: 'g', group: 'amino', fdc: [1218] },
  { key: 'val', label: 'Valine', unit: 'g', group: 'amino', fdc: [1219] },
  { key: 'arg', label: 'Arginine', unit: 'g', group: 'amino', fdc: [1220] },
  { key: 'his', label: 'Histidine', unit: 'g', group: 'amino', fdc: [1221] },
  { key: 'ala', label: 'Alanine', unit: 'g', group: 'amino', fdc: [1222] },
  { key: 'asp', label: 'Aspartic acid', unit: 'g', group: 'amino', fdc: [1223] },
  { key: 'glu', label: 'Glutamic acid', unit: 'g', group: 'amino', fdc: [1224] },
  { key: 'gly', label: 'Glycine', unit: 'g', group: 'amino', fdc: [1225] },
  { key: 'pro', label: 'Proline', unit: 'g', group: 'amino', fdc: [1226] },
  { key: 'ser', label: 'Serine', unit: 'g', group: 'amino', fdc: [1227] },
];

export const NUTRIENT_BY_KEY: Record<string, NutrientDef> = Object.fromEntries(
  NUTRIENTS.map((n) => [n.key, n]),
);

export const GROUP_LABELS: Record<NutrientGroup, string> = {
  energy: 'Energy',
  macro: 'Macronutrients',
  lipid: 'Fats & sterols',
  mineral: 'Minerals',
  vitamin: 'Vitamins',
  other: 'Other compounds',
  amino: 'Amino acids',
};

/** kcal per gram, Atwater general factors. */
export const ATWATER = { protein: 4, carbs: 4, fat: 9, alcohol: 7 } as const;

export function formatAmount(value: number | null | undefined, unit: string): string {
  if (value == null) return '—';
  const abs = Math.abs(value);
  const digits = abs === 0 ? 0 : abs >= 100 ? 0 : abs >= 10 ? 1 : abs >= 1 ? 2 : 3;
  const s = value.toFixed(digits).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
  return `${s} ${unit}`;
}
