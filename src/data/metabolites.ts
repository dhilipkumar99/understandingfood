import data from './metabolites.json';

export interface Metabolite {
  key: string;
  name: string;
  kind: 'molecule' | 'ion' | 'macro' | 'class';
  cid?: number;
  formula?: string;
  mw?: number;
  hmdb?: string;
}

const RAW = data as Record<string, Omit<Metabolite, 'key'>>;

export function metabolite(key: string): Metabolite {
  const m = RAW[key];
  return m ? { key, ...m } : { key, name: key, kind: 'class' };
}

export function hmdbUrl(m: Metabolite): string {
  return m.hmdb
    ? `https://hmdb.ca/metabolites/${m.hmdb}`
    : `https://hmdb.ca/unearth/q?query=${encodeURIComponent(m.name.replace(/\s*\(.*\)$/, ''))}&searchable=metabolites`;
}

export function pubchemUrl(m: Metabolite): string | null {
  return m.cid ? `https://pubchem.ncbi.nlm.nih.gov/compound/${m.cid}` : null;
}

export function foodbUrl(m: Metabolite): string {
  return `https://foodb.ca/unearth/q?query=${encodeURIComponent(m.name.replace(/\s*\(.*\)$/, ''))}&searchable=compounds`;
}

/** Render a Hill formula with subscripts, e.g. C6H12O6 → C₆H₁₂O₆. */
export function prettyFormula(f?: string): string {
  if (!f) return '';
  const sub = '₀₁₂₃₄₅₆₇₈₉';
  return f.replace(/\d/g, (d) => sub[+d]).replace(/([+-])$/, (s) => (s === '+' ? '⁺' : '⁻'));
}
