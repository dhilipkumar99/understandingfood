import { AMINO_FATES } from './data/aminoAcids';
import { FEATURED, type Food, type FoodDb, liveSearch, searchFoods } from './data/foods';
import { foodbUrl, hmdbUrl, metabolite, prettyFormula, pubchemUrl } from './data/metabolites';
import { ATWATER, GROUP_LABELS, NUTRIENTS, NUTRIENT_BY_KEY, type NutrientDef, type NutrientGroup, formatAmount } from './data/nutrients';
import { PATHWAYS, ROUTE_LABEL, type OrganId, type Pathway, type Route } from './data/pathways';
import { BodyScene } from './scene/BodyScene';
import { organColor, organLabel } from './scene/organs';
import { $, debounce, esc, onClick } from './ui/dom';

const GROUP_COLOR: Record<NutrientGroup, string> = {
  energy: '#ffffff', macro: '#3ef0ff', lipid: '#ffc24d', mineral: '#4dffd2', vitamin: '#d4ff4d', other: '#8fb8ff', amino: '#3ef0ff',
};
const PATHWAY_COLOR: Record<string, string> = {
  protein: '#3ef0ff', carbs: '#ff4d6a', sugars: '#ff5fa8', fiber: '#7dff9a', fat: '#ffc24d', satFat: '#ffad33', unsatFat: '#ffe066',
  transFat: '#ff8f40', cholesterol: '#ffb84d', alcohol: '#c07dff', water: '#4da6ff', caffeine: '#d9a066',
};
const ROUTE_ICON: Record<Route, string> = { exhaled: '◌', urine: '◍', feces: '◒', sweat: '◇', stored: '▣', used: '✶' };
const STEP_MS = 5200;

type Mode = 'local' | 'live';

interface State {
  db: FoodDb | null;
  mode: Mode;
  query: string;
  category: string | null;
  results: Food[];
  liveError: string | null;
  liveLoading: boolean;
  food: Food | null;
  portion: number; // index into food.portions, -1 = 100 g
  qty: number;
  nutrient: string | null;
  step: number;
  playing: boolean;
  amino: string | null;
}

export class App {
  private s: State = {
    db: null, mode: 'local', query: '', category: null, results: [], liveError: null, liveLoading: false,
    food: null, portion: -1, qty: 1, nutrient: null, step: 0, playing: true, amino: null,
  };
  private left = $('#left');
  private right = $('#right');
  private timeline = $('#timeline');
  private pop = $('#pop');
  private modal = $('#modal');
  private status = $('#status');
  private timer: number | undefined;
  private liveAbort: AbortController | null = null;
  private liveCache = new Map<number, Food>();

  constructor(private scene: BodyScene) {
    scene.onOrganClick = (id) => this.jumpToOrgan(id);
    scene.onHover = (id) => this.status.classList.toggle('hover', !!id);
    this.bindStatic();
    this.renderLeft();
    this.renderRight();
    this.renderTimeline();
  }

  setDb(db: FoodDb) {
    this.s.db = db;
    this.s.results = searchFoods(db, '', null);
    this.setStatus(`${db.foods.length.toLocaleString()} foods · USDA SR Legacy`, 'ok');
    if (!this.restoreFromHash()) this.renderLeft();
  }

  setStatus(text: string, kind: 'ok' | 'busy' | 'err' = 'ok') {
    this.status.className = `hx-status ${kind}`;
    this.status.innerHTML = `<i></i><span>${esc(text)}</span>`;
  }

  // ───────────────────────────── selection ─────────────────────────────

  selectFood(food: Food, nutrient?: string | null, step = 0) {
    this.s.food = food;
    this.s.portion = food.portions.length ? 0 : -1;
    this.s.qty = 1;
    this.s.amino = null;
    this.pop.hidden = true;
    this.renderLeft();
    const pick = nutrient !== undefined ? nutrient : this.dominantNutrient(food);
    this.selectNutrient(pick, step);
  }

  selectNutrient(key: string | null, step = 0) {
    const def = key ? NUTRIENT_BY_KEY[key] : null;
    const pw = def?.pathway ? PATHWAYS[def.pathway] : null;
    this.s.nutrient = pw ? key : null;
    this.s.step = 0;
    if (pw) {
      this.scene.setJourney(pw.steps.map((st) => st.organ), this.colorFor(key!));
      this.goStep(step, false);
      this.s.playing = true;
      this.schedule();
    } else {
      this.scene.setJourney([], '#3ef0ff');
      this.stopTimer();
    }
    this.left.querySelectorAll('[data-nutrient]').forEach((el) => el.classList.toggle('sel', (el as HTMLElement).dataset.nutrient === key));
    this.renderRight();
    this.renderTimeline();
    this.writeHash();
  }

  goStep(i: number, user = true) {
    const pw = this.pathway();
    if (!pw) return;
    const n = pw.steps.length;
    this.s.step = ((i % n) + n) % n;
    const st = pw.steps[this.s.step];
    this.scene.setStep(this.s.step);
    this.scene.setActiveCaption(`<small>STEP ${this.s.step + 1}/${n} · ${esc(organLabel(st.organ))}</small><b>${esc(st.title)}</b>`);
    if (user) {
      this.s.playing = false;
      this.stopTimer();
    }
    this.syncStepUi();
    this.writeHash();
  }

  private jumpToOrgan(id: OrganId) {
    const pw = this.pathway();
    if (!pw) return;
    const idx = pw.steps.findIndex((st, k) => st.organ === id && k > this.s.step);
    const any = idx >= 0 ? idx : pw.steps.findIndex((st) => st.organ === id);
    if (any >= 0) this.goStep(any);
  }

  private pathway(): Pathway | null {
    const def = this.s.nutrient ? NUTRIENT_BY_KEY[this.s.nutrient] : null;
    return def?.pathway ? PATHWAYS[def.pathway] : null;
  }

  private colorFor(key: string) {
    const def = NUTRIENT_BY_KEY[key];
    return PATHWAY_COLOR[def.pathway ?? ''] ?? def.color ?? GROUP_COLOR[def.group];
  }

  private dominantNutrient(food: Food): string | null {
    const v = food.values;
    const kcal = { protein: (v.protein ?? 0) * ATWATER.protein, carbs: (v.carbs ?? 0) * ATWATER.carbs, fat: (v.fat ?? 0) * ATWATER.fat, alcohol: (v.alcohol ?? 0) * ATWATER.alcohol };
    const top = Object.entries(kcal).sort((a, b) => b[1] - a[1])[0];
    if (top[1] > 4) return top[0];
    if ((v.caffeine ?? 0) > 5) return 'caffeine';
    return 'water';
  }

  private grams() {
    const f = this.s.food;
    if (!f) return 100;
    const base = this.s.portion >= 0 && f.portions[this.s.portion] ? f.portions[this.s.portion].grams : 100;
    return base * this.s.qty;
  }

  private amount(key: string): number | null {
    const v = this.s.food?.values[key];
    return v == null ? null : (v * this.grams()) / 100;
  }

  // ───────────────────────────── playback ─────────────────────────────

  private schedule() {
    this.stopTimer();
    if (!this.s.playing || !this.pathway()) return;
    this.timer = window.setTimeout(() => {
      const pw = this.pathway();
      if (!pw) return;
      this.goStep(this.s.step + 1, false);
      this.schedule();
    }, STEP_MS);
    this.syncStepUi();
  }

  private stopTimer() {
    clearTimeout(this.timer);
    this.timer = undefined;
  }

  togglePlay() {
    this.s.playing = !this.s.playing;
    if (this.s.playing) this.schedule();
    else this.stopTimer();
    this.syncStepUi();
  }

  // ───────────────────────────── left panel ─────────────────────────────

  private renderLeft() {
    this.left.innerHTML = this.s.food ? this.foodHtml(this.s.food) : this.searchHtml();
    if (!this.s.food) {
      const input = this.left.querySelector('input[type=search]') as HTMLInputElement;
      input.value = this.s.query;
    }
  }

  private searchHtml() {
    const db = this.s.db;
    const live = this.s.mode === 'live';
    const cats = db?.categories ?? [];
    const featured = !this.s.query && !this.s.category && !live;
    return `
      <div class="hx-sec-head"><span class="hx-idx">01</span><h2>Select food</h2><span class="hx-dim">${db ? (live ? 'USDA live API' : `${db.foods.length.toLocaleString()} in database`) : 'loading…'}</span></div>
      <div class="hx-search">
        <span aria-hidden="true">⌕</span>
        <input type="search" placeholder="${live ? 'Search branded & Foundation foods…' : 'Search foods: banana, salmon, lentils…'}" aria-label="Search foods" autocomplete="off" spellcheck="false" />
        <kbd>/</kbd>
      </div>
      <div class="hx-seg" role="tablist">
        <button role="tab" data-mode="local" class="${!live ? 'on' : ''}">SR Legacy <small>offline</small></button>
        <button role="tab" data-mode="live" class="${live ? 'on' : ''}">FoodData Central <small>live · branded</small></button>
      </div>
      ${!live ? `<select class="hx-select" id="cat" aria-label="Food category"><option value="">All categories</option>${cats.map((c) => `<option ${c === this.s.category ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>` : ''}
      ${featured ? `<div class="hx-label">Quick picks</div><div class="hx-chips">${FEATURED.map((f) => `<button class="hx-chip" data-featured="${esc(f.name)}"><span>${f.icon}</span>${esc(f.label)}</button>`).join('')}</div><div class="hx-label">Browse</div>` : ''}
      <div class="hx-results" id="results">${this.resultsHtml()}</div>
      <footer class="hx-foot">Nutrient data: <a href="https://fdc.nal.usda.gov/" target="_blank" rel="noopener">USDA FoodData Central</a> (public domain). Metabolites: <a href="https://hmdb.ca" target="_blank" rel="noopener">HMDB</a>, <a href="https://pubchem.ncbi.nlm.nih.gov" target="_blank" rel="noopener">PubChem</a>, <a href="https://foodb.ca" target="_blank" rel="noopener">FooDB</a>, <a href="https://mimedb.org" target="_blank" rel="noopener">MiMeDB</a>.</footer>`;
  }

  private resultsHtml() {
    if (this.s.mode === 'live') {
      if (this.s.liveLoading) return `<div class="hx-empty"><span class="hx-spin"></span> Querying api.nal.usda.gov…</div>`;
      if (this.s.liveError) return `<div class="hx-empty err">${esc(this.s.liveError)}</div>`;
      if (!this.s.query) return `<div class="hx-empty">Type to search the live USDA catalogue, which has more than 400,000 branded products, Foundation foods and survey foods. The shared demo key allows only a few searches an hour, so add your own free key in ⚙ Settings.</div>`;
    }
    if (!this.s.db && this.s.mode === 'local') return `<div class="hx-empty"><span class="hx-spin"></span> Loading database…</div>`;
    if (!this.s.results.length) return `<div class="hx-empty">No foods match “${esc(this.s.query)}”.</div>`;
    return this.s.results
      .map((f) => {
        const v = f.values;
        return `<button class="hx-row" data-food="${f.id}">
          <span class="hx-row-name">${highlight(f.name, this.s.query)}${f.brand ? `<em>${esc(f.brand)}</em>` : ''}</span>
          <span class="hx-row-meta"><b>${v.energy != null ? Math.round(v.energy) : '—'}</b> kcal · P ${fmt1(v.protein)} · C ${fmt1(v.carbs)} · F ${fmt1(v.fat)}</span>
        </button>`;
      })
      .join('');
  }

  private foodHtml(f: Food) {
    const g = this.grams();
    const v = f.values;
    const kcal = this.amount('energy');
    const parts = [
      { k: 'protein', label: 'Protein', kcal: (v.protein ?? 0) * ATWATER.protein, color: '#3ef0ff' },
      { k: 'carbs', label: 'Carbs', kcal: (v.carbs ?? 0) * ATWATER.carbs, color: '#ff4d6a' },
      { k: 'fat', label: 'Fat', kcal: (v.fat ?? 0) * ATWATER.fat, color: '#ffc24d' },
      { k: 'alcohol', label: 'Alcohol', kcal: (v.alcohol ?? 0) * ATWATER.alcohol, color: '#c07dff' },
    ].filter((p) => p.kcal > 0);
    const total = parts.reduce((a, p) => a + p.kcal, 0) || 1;
    let acc = 0;
    const R = 46;
    const C = 2 * Math.PI * R;
    const arcs = parts
      .map((p) => {
        const len = (p.kcal / total) * C;
        const dash = `${Math.max(0, len - 2)} ${C}`;
        const off = -acc;
        acc += len;
        return `<circle r="${R}" cx="60" cy="60" stroke="${p.color}" stroke-dasharray="${dash}" stroke-dashoffset="${off}" data-nutrient-ring="${p.k}"><title>${p.label}: ${Math.round((p.kcal / total) * 100)} % of calories</title></circle>`;
      })
      .join('');

    const portionOpts = [
      ...f.portions.map((p, i) => `<option value="${i}" ${i === this.s.portion ? 'selected' : ''}>${esc(p.label)} · ${fmtG(p.grams)}</option>`),
      `<option value="-1" ${this.s.portion < 0 ? 'selected' : ''}>100 g</option>`,
    ].join('');

    const groups: NutrientGroup[] = ['macro', 'lipid', 'vitamin', 'mineral', 'other'];
    const rows = groups
      .map((grp) => {
        const list = NUTRIENTS.filter((n) => n.group === grp && f.values[n.key] != null);
        if (!list.length) return '';
        return `<div class="hx-group"><div class="hx-label">${GROUP_LABELS[grp]}</div>${list.map((n) => this.nutrientRow(n)).join('')}</div>`;
      })
      .join('');

    const aminos = AMINO_FATES.filter((a) => (f.values[a.key] ?? 0) > 0);
    const aminoMax = Math.max(...aminos.map((a) => f.values[a.key] ?? 0), 0.0001);
    const aminoHtml = aminos.length
      ? `<div class="hx-group"><div class="hx-label">Amino acid profile <span class="hx-dim">· what the protein breaks into</span></div>
          <div class="hx-amino-grid">${aminos
            .sort((a, b) => (f.values[b.key] ?? 0) - (f.values[a.key] ?? 0))
            .map((a) => `<button class="hx-amino ${a.status}" data-amino="${a.key}" title="${esc(a.name)}: ${formatAmount(this.amount(a.key), 'g')}">
              <span>${esc(a.name.replace(/ acid$/, ''))}</span><i style="--w:${(((f.values[a.key] ?? 0) / aminoMax) * 100).toFixed(1)}%"></i><b>${formatAmount(this.amount(a.key), 'g')}</b></button>`)
            .join('')}</div><div class="hx-legend"><span class="essential">essential</span><span class="conditional">conditional</span><span class="non-essential">non-essential</span></div></div>`
      : '';

    const fdcLink = `https://fdc.nal.usda.gov/food-details/${f.id}/nutrients`;
    return `
      <div class="hx-sec-head"><button class="hx-back" id="back" title="Back to search (Esc)">←</button><span class="hx-idx">02</span><h2>Food profile</h2></div>
      <div class="hx-food">
        <div class="hx-food-title">${esc(f.name)}</div>
        <div class="hx-food-meta"><span class="hx-tag">${esc(f.category)}</span><a href="${fdcLink}" target="_blank" rel="noopener">FDC #${f.id} ↗</a><span class="hx-dim">${esc(f.source)}</span></div>
        ${f.brand ? `<div class="hx-dim">${esc(f.brand)}</div>` : ''}
      </div>
      <div class="hx-portion">
        <select class="hx-select" id="portion" aria-label="Portion">${portionOpts}</select>
        <div class="hx-qty"><button data-qty="-1" aria-label="Less">−</button><input id="qty" type="number" min="0.25" step="0.25" value="${this.s.qty}" aria-label="Quantity" /><button data-qty="1" aria-label="More">+</button></div>
      </div>
      <div class="hx-energy">
        <svg viewBox="0 0 120 120" class="hx-ring" aria-hidden="true"><circle r="${R}" cx="60" cy="60" class="track"/>${arcs}</svg>
        <div class="hx-energy-num"><b>${kcal != null ? Math.round(kcal) : '—'}</b><span>kcal</span><small>${fmtG(g)}</small></div>
        <div class="hx-energy-legend">${parts.map((p) => `<button data-nutrient="${p.k}" style="--c:${p.color}"><i></i>${p.label}<b>${Math.round((p.kcal / total) * 100)}%</b></button>`).join('')}</div>
      </div>
      <div class="hx-hint">Pick any nutrient to see what your body turns it into.</div>
      ${rows}
      ${aminoHtml}
      <footer class="hx-foot">Values per portion are scaled from USDA's per-100 g data. %DV uses FDA label Daily Values (2,000 kcal diet).</footer>`;
  }

  private nutrientRow(n: NutrientDef) {
    const amt = this.amount(n.key);
    const dv = n.dv && amt != null ? (amt / n.dv) * 100 : null;
    const clickable = !!n.pathway;
    const color = clickable ? this.colorFor(n.key) : '#6b7a90';
    return `<button class="hx-nrow ${n.parent ? 'sub' : ''} ${clickable ? '' : 'static'} ${this.s.nutrient === n.key ? 'sel' : ''}" ${clickable ? `data-nutrient="${n.key}"` : 'disabled'} style="--c:${color}">
      <span class="hx-nlabel">${esc(n.label)}</span>
      <span class="hx-nval">${formatAmount(amt, n.unit)}</span>
      <span class="hx-ndv">${dv != null ? `${dv < 1 && dv > 0 ? '<1' : Math.round(dv)}%` : ''}</span>
      <span class="hx-nbar"><i style="width:${dv != null ? Math.min(100, dv).toFixed(1) : 0}%"></i></span>
    </button>`;
  }

  // ───────────────────────────── right panel ─────────────────────────────

  private renderRight() {
    const pw = this.pathway();
    if (!pw) {
      this.right.classList.add('empty');
      this.right.innerHTML = `
        <div class="hx-sec-head"><span class="hx-idx">03</span><h2>Metabolic breakdown</h2></div>
        <div class="hx-intro">
          <p>Choose a food, then a nutrient. The hologram traces where it is digested, absorbed, used and broken down, and this panel lists the molecules it becomes.</p>
          <ol>
            <li><b>Digestion</b>: enzymes in the mouth, stomach, pancreas and gut wall</li>
            <li><b>Absorption</b>: transporters, the portal vein and the lymph</li>
            <li><b>Metabolism</b>: liver, muscle, fat tissue, brain and mitochondria</li>
            <li><b>By-products</b>: what you exhale, excrete or store</li>
          </ol>
          <p class="hx-dim">Molecule names link to HMDB and PubChem. Formulas and IDs were resolved against PubChem.</p>
        </div>`;
      return;
    }
    this.right.classList.remove('empty');
    const key = this.s.nutrient!;
    const def = NUTRIENT_BY_KEY[key];
    const amt = this.amount(key);
    const color = this.colorFor(key);
    const portionLabel = this.s.food ? (this.s.portion >= 0 ? `${this.s.qty !== 1 ? `${this.s.qty} × ` : ''}${this.s.food.portions[this.s.portion]?.label}` : `${fmtG(this.grams())}`) : '';

    const steps = pw.steps
      .map((st, i) => `
        <li class="hx-step ${i === this.s.step ? 'on' : ''}" data-step="${i}" style="--oc:${organColor(st.organ)}">
          <button class="hx-step-head" data-step-go="${i}">
            <span class="hx-step-n">${String(i + 1).padStart(2, '0')}</span>
            <span class="hx-step-t"><small>${esc(organLabel(st.organ))}${st.time ? ` · ${esc(st.time)}` : ''}</small>${esc(st.title)}</span>
          </button>
          <div class="hx-step-body">
            <p>${esc(st.text)}</p>
            ${st.enzymes?.length ? `<div class="hx-kv"><span>Enzymes / transporters</span><div>${st.enzymes.map((e) => `<i class="hx-enz">${esc(e)}</i>`).join('')}</div></div>` : ''}
            ${st.out?.length ? `<div class="hx-kv"><span>Produces / carries</span><div>${st.out.map((m) => this.molChip(m)).join('')}</div></div>` : ''}
          </div>
        </li>`)
      .join('');

    const byRoute = new Map<Route, typeof pw.end>();
    pw.end.forEach((e) => byRoute.set(e.route, [...(byRoute.get(e.route) ?? []), e]));
    const routes = (['exhaled', 'urine', 'feces', 'sweat', 'stored', 'used'] as Route[]).filter((r) => byRoute.has(r));
    const endHtml = routes
      .map((r) => `<div class="hx-route r-${r}"><div class="hx-route-h"><span>${ROUTE_ICON[r]}</span>${ROUTE_LABEL[r]}</div>${byRoute
        .get(r)!
        .map((e) => `<div class="hx-end">${this.molChip(e.m)}<small>${esc(e.note)}</small></div>`)
        .join('')}</div>`)
      .join('');

    const aminoHtml = pw.key === 'protein' && this.s.food ? this.aminoDetailHtml() : '';

    this.right.innerHTML = `
      <div class="hx-sec-head"><span class="hx-idx">03</span><h2>Metabolic breakdown</h2></div>
      <div class="hx-nut" style="--c:${color}">
        <div class="hx-nut-kind">${esc(pw.kind)}</div>
        <div class="hx-nut-title">${esc(def.label === pw.title ? def.label : `${def.label}`)}</div>
        ${amt != null ? `<div class="hx-nut-amt"><b>${formatAmount(amt, def.unit)}</b><span>in ${esc(portionLabel)}</span>${def.dv ? `<em>${Math.round((amt / def.dv) * 100)}% DV</em>` : ''}</div>` : ''}
        ${def.pathway !== key && pw.title !== def.label ? `<div class="hx-dim">Follows the <b>${esc(pw.title)}</b> pathway</div>` : ''}
        <p>${esc(pw.summary)}</p>
      </div>
      <div class="hx-label">Metabolic sequence <span class="hx-dim">· ${pw.steps.length} stages · click the hologram's organs</span></div>
      <ol class="hx-steps">${steps}</ol>
      ${aminoHtml}
      <div class="hx-label">End products &amp; by-products</div>
      <div class="hx-routes">${endHtml}</div>
      ${pw.microbes ? `<div class="hx-microbes"><div class="hx-label">Gut microbiome</div><p>${esc(pw.microbes)}</p></div>` : ''}
      <div class="hx-label">Sources</div>
      <div class="hx-refs">${pw.refs.map((r) => `<a href="${r.url}" target="_blank" rel="noopener">${esc(r.label)} ↗</a>`).join('')}</div>
      <footer class="hx-foot">For learning, not medical advice. Rates, yields and percentages are typical adult values and vary between people.</footer>`;
  }

  private aminoDetailHtml() {
    const f = this.s.food!;
    const list = AMINO_FATES.filter((a) => f.values[a.key] != null);
    if (!list.length) return `<div class="hx-label">Amino acids</div><div class="hx-empty">USDA has no amino-acid profile for this food.</div>`;
    return `<div class="hx-label">Amino acids released <span class="hx-dim">· and what each becomes</span></div>
      <div class="hx-aminos">${list
        .map((a) => `<div class="hx-afate ${this.s.amino === a.key ? 'open' : ''}" data-afate="${a.key}">
          <button class="hx-afate-h" data-amino="${a.key}"><span class="dot ${a.status}"></span><b>${esc(a.name)}</b><span class="hx-dim">${formatAmount(this.amount(a.key), 'g')}</span><i class="fate ${a.fate}">${a.fate}</i></button>
          <div class="hx-afate-b"><p>${esc(a.note)}</p><div>${a.becomes.map((m) => this.molChip(m)).join('')}</div></div>
        </div>`)
        .join('')}</div>`;
  }

  private molChip(key: string) {
    const m = metabolite(key);
    return `<button class="hx-mol k-${m.kind}" data-mol="${esc(key)}">${esc(m.name)}${m.formula ? `<sub>${esc(prettyFormula(m.formula))}</sub>` : ''}</button>`;
  }

  private showMolecule(key: string, anchor: HTMLElement) {
    const m = metabolite(key);
    const where: string[] = [];
    Object.values(PATHWAYS).forEach((p) => {
      if (p.steps.some((st) => st.out?.includes(key)) || p.end.some((e) => e.m === key)) where.push(p.title);
    });
    AMINO_FATES.forEach((a) => { if (a.m === key || a.becomes.includes(key)) where.push(`${a.name} (protein)`); });
    const pc = pubchemUrl(m);
    this.pop.innerHTML = `
      <button class="hx-pop-x" aria-label="Close">×</button>
      <div class="hx-pop-kind">${m.kind === 'molecule' ? 'Metabolite' : m.kind === 'ion' ? 'Ion' : m.kind === 'macro' ? 'Macromolecule / structure' : 'Compound class'}</div>
      <div class="hx-pop-name">${esc(m.name)}</div>
      ${m.formula ? `<div class="hx-pop-formula">${esc(prettyFormula(m.formula))}${m.mw ? `<span>${m.mw.toFixed(2)} g/mol</span>` : ''}</div>` : ''}
      <div class="hx-pop-ids">
        ${m.hmdb ? `<a href="${hmdbUrl(m)}" target="_blank" rel="noopener">${m.hmdb} ↗</a>` : m.kind !== 'macro' ? `<a href="${hmdbUrl(m)}" target="_blank" rel="noopener">Search HMDB ↗</a>` : ''}
        ${pc ? `<a href="${pc}" target="_blank" rel="noopener">PubChem CID ${m.cid} ↗</a>` : ''}
        ${m.kind === 'molecule' ? `<a href="${foodbUrl(m)}" target="_blank" rel="noopener">FooDB ↗</a>` : ''}
      </div>
      ${where.length ? `<div class="hx-pop-where"><span>Appears in</span>${where.map((w) => `<i>${esc(w)}</i>`).join('')}</div>` : ''}`;
    this.pop.hidden = false;
    const r = anchor.getBoundingClientRect();
    const pw = 300;
    const x = Math.min(window.innerWidth - pw - 12, Math.max(12, r.left - pw - 12 > 12 ? r.left - pw - 12 : r.right + 12));
    const y = Math.min(window.innerHeight - 260, Math.max(70, r.top - 20));
    this.pop.style.left = `${x}px`;
    this.pop.style.top = `${y}px`;
  }

  // ───────────────────────────── timeline ─────────────────────────────

  private renderTimeline() {
    const pw = this.pathway();
    if (!pw) {
      this.timeline.innerHTML = `<div class="hx-tl-idle"><span class="hx-pulse"></span>${this.s.food ? 'This food has no traceable nutrients. Try another.' : 'Awaiting food selection · drag to rotate · scroll to zoom'}</div>`;
      return;
    }
    this.timeline.innerHTML = `
      <button class="hx-tl-btn" id="tl-prev" aria-label="Previous step">‹</button>
      <button class="hx-tl-btn play" id="tl-play" aria-label="Play or pause"></button>
      <div class="hx-tl-track" style="--c:${this.colorFor(this.s.nutrient!)}">
        <div class="hx-tl-fill"></div>
        ${pw.steps.map((st, i) => `<button class="hx-tl-node" data-step-go="${i}" style="--oc:${organColor(st.organ)}" title="${esc(st.title)}"><i></i><span>${esc(organLabel(st.organ).split(' ·')[0])}</span></button>`).join('')}
      </div>
      <button class="hx-tl-btn" id="tl-next" aria-label="Next step">›</button>`;
    this.syncStepUi();
  }

  private syncStepUi() {
    const pw = this.pathway();
    if (!pw) return;
    const n = pw.steps.length;
    this.timeline.querySelectorAll('.hx-tl-node').forEach((el, i) => {
      el.classList.toggle('on', i === this.s.step);
      el.classList.toggle('done', i < this.s.step);
    });
    const fill = this.timeline.querySelector('.hx-tl-fill') as HTMLElement | null;
    if (fill) fill.style.width = `${n > 1 ? (this.s.step / (n - 1)) * 100 : 0}%`;
    const play = this.timeline.querySelector('#tl-play');
    if (play) {
      play.innerHTML = this.s.playing ? '<span class="bars"></span>' : '▶';
      play.classList.toggle('on', this.s.playing);
    }
    this.right.querySelectorAll('.hx-step').forEach((el, i) => el.classList.toggle('on', i === this.s.step));
    const active = this.right.querySelector('.hx-step.on') as HTMLElement | null;
    if (active && !this.right.matches(':hover')) {
      const top = active.offsetTop - this.right.clientHeight / 3;
      this.right.scrollTo({ top, behavior: 'smooth' });
    }
  }

  // ───────────────────────────── events ─────────────────────────────

  private bindStatic() {
    const runSearch = debounce(() => this.runSearch(), 140);
    const runLive = debounce(() => this.runSearch(), 450);

    this.left.addEventListener('input', (e) => {
      const t = e.target as HTMLInputElement;
      if (t.type === 'search') {
        this.s.query = t.value;
        (this.s.mode === 'live' ? runLive : runSearch)();
      }
    });
    this.left.addEventListener('change', (e) => {
      const t = e.target as HTMLElement;
      if (t.id === 'cat') {
        this.s.category = (t as HTMLSelectElement).value || null;
        this.renderLeft();
        this.runSearch();
      } else if (t.id === 'portion') {
        this.s.portion = Number((t as HTMLSelectElement).value);
        this.refreshAmounts();
      } else if (t.id === 'qty') {
        const q = Number((t as HTMLInputElement).value);
        if (q > 0) { this.s.qty = q; this.refreshAmounts(); }
      }
    });
    onClick(this.left, '[data-mode]', (el) => {
      this.s.mode = el.dataset.mode as Mode;
      this.s.liveError = null;
      this.s.results = this.s.mode === 'local' && this.s.db ? searchFoods(this.s.db, this.s.query, this.s.category) : [];
      this.renderLeft();
      if (this.s.mode === 'live' && this.s.query) this.runSearch();
      (this.left.querySelector('input[type=search]') as HTMLInputElement)?.focus();
    });
    onClick(this.left, '[data-featured]', (el) => {
      const f = this.s.db?.foods.find((x) => x.name === el.dataset.featured);
      if (f) this.selectFood(f);
    });
    onClick(this.left, '[data-food]', (el) => {
      const id = Number(el.dataset.food);
      const f = this.s.mode === 'live' ? this.liveCache.get(id) : this.s.db?.foods.find((x) => x.id === id);
      if (f) this.selectFood(f);
    });
    onClick(this.left, '#back', () => this.back());
    onClick(this.left, '[data-nutrient]', (el) => this.selectNutrient(el.dataset.nutrient!));
    onClick(this.left, '[data-amino]', (el) => {
      this.s.amino = el.dataset.amino!;
      if (this.s.nutrient !== 'protein') this.selectNutrient('protein');
      else this.renderRight();
      const card = this.right.querySelector(`[data-afate="${this.s.amino}"]`) as HTMLElement | null;
      card?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    onClick(this.left, '[data-qty]', (el) => {
      this.s.qty = Math.max(0.25, this.s.qty + Number(el.dataset.qty) * (this.s.qty < 1 || (this.s.qty === 1 && el.dataset.qty === '-1') ? 0.25 : 1));
      this.refreshAmounts();
    });

    onClick(this.right, '[data-step-go]', (el) => this.goStep(Number(el.dataset.stepGo)));
    onClick(this.right, '[data-amino]', (el) => {
      const k = el.dataset.amino!;
      this.s.amino = this.s.amino === k ? null : k;
      this.right.querySelectorAll('.hx-afate').forEach((c) => c.classList.toggle('open', (c as HTMLElement).dataset.afate === this.s.amino));
    });
    const molHandler = (el: HTMLElement, e: MouseEvent) => { e.stopPropagation(); this.showMolecule(el.dataset.mol!, el); };
    onClick(this.right, '[data-mol]', molHandler);
    onClick(this.pop, '.hx-pop-x', () => (this.pop.hidden = true));
    document.addEventListener('click', (e) => {
      if (!this.pop.hidden && !this.pop.contains(e.target as Node) && !(e.target as HTMLElement).closest('[data-mol]')) this.pop.hidden = true;
    });

    onClick(this.timeline, '[data-step-go]', (el) => this.goStep(Number(el.dataset.stepGo)));
    onClick(this.timeline, '#tl-prev', () => this.goStep(this.s.step - 1));
    onClick(this.timeline, '#tl-next', () => this.goStep(this.s.step + 1));
    onClick(this.timeline, '#tl-play', () => this.togglePlay());

    $('#btn-view').addEventListener('click', () => this.scene.resetView());
    $('#btn-help').addEventListener('click', () => this.openHelp());
    $('#btn-settings').addEventListener('click', () => this.openSettings());
    this.modal.addEventListener('click', (e) => { if (e.target === this.modal || (e.target as HTMLElement).closest('[data-close]')) this.modal.hidden = true; });

    window.addEventListener('keydown', (e) => {
      const typing = (e.target as HTMLElement).matches('input, select, textarea');
      if (e.key === 'Escape') {
        if (!this.modal.hidden) this.modal.hidden = true;
        else if (!this.pop.hidden) this.pop.hidden = true;
        else if (typing) (e.target as HTMLElement).blur();
        else if (this.s.food) this.back();
        return;
      }
      if (typing) return;
      if (e.key === '/') { e.preventDefault(); if (this.s.food) this.back(); (this.left.querySelector('input[type=search]') as HTMLInputElement)?.focus(); }
      else if (e.key === 'ArrowRight') this.goStep(this.s.step + 1);
      else if (e.key === 'ArrowLeft') this.goStep(this.s.step - 1);
      else if (e.key === ' ') { e.preventDefault(); this.togglePlay(); }
      else if (e.key === 'r' || e.key === 'R') this.scene.resetView();
      else if (e.key === '?') this.openHelp();
    });
    window.addEventListener('hashchange', () => this.restoreFromHash());
  }

  private back() {
    this.s.food = null;
    this.selectNutrient(null);
    this.renderLeft();
    (this.left.querySelector('input[type=search]') as HTMLInputElement)?.focus();
  }

  private refreshAmounts() {
    const scroll = this.left.scrollTop;
    this.renderLeft();
    this.left.scrollTop = scroll;
    const rs = this.right.scrollTop;
    this.renderRight();
    this.right.scrollTop = rs;
  }

  private async runSearch() {
    if (this.s.mode === 'local') {
      if (!this.s.db) return;
      this.s.results = searchFoods(this.s.db, this.s.query, this.s.category);
      const box = this.left.querySelector('#results');
      if (box) box.innerHTML = this.resultsHtml();
      // featured chips only show on an empty query: re-render the shell when that flips
      const hasChips = !!this.left.querySelector('.hx-chips');
      if (hasChips !== (!this.s.query && !this.s.category)) {
        const input = this.left.querySelector('input[type=search]') as HTMLInputElement;
        const pos = input?.selectionStart ?? 0;
        this.renderLeft();
        const ni = this.left.querySelector('input[type=search]') as HTMLInputElement;
        ni.focus();
        ni.setSelectionRange(pos, pos);
      }
      return;
    }
    const q = this.s.query.trim();
    this.liveAbort?.abort();
    if (q.length < 2) { this.s.results = []; this.s.liveError = null; this.updateResults(); return; }
    this.liveAbort = new AbortController();
    this.s.liveLoading = true;
    this.s.liveError = null;
    this.updateResults();
    this.setStatus('Querying USDA FoodData Central…', 'busy');
    try {
      const foods = await liveSearch(q, localStorage.getItem('fdcKey') ?? '', this.liveAbort.signal);
      foods.forEach((f) => this.liveCache.set(f.id, f));
      this.s.results = foods;
      this.setStatus(`${foods.length} live results · FoodData Central`, 'ok');
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      this.s.liveError = (err as Error).message || 'Network error reaching api.nal.usda.gov';
      this.setStatus('USDA API unavailable', 'err');
    } finally {
      this.s.liveLoading = false;
      this.updateResults();
    }
  }

  private updateResults() {
    const box = this.left.querySelector('#results');
    if (box) box.innerHTML = this.resultsHtml();
  }

  // ───────────────────────────── modals ─────────────────────────────

  private openSettings() {
    const card = this.modal.firstElementChild as HTMLElement;
    const key = localStorage.getItem('fdcKey') ?? '';
    card.innerHTML = `
      <h3 id="modal-title">Data sources</h3>
      <p><b>Offline database</b>: all 7,793 foods from USDA FoodData Central <i>SR Legacy</i>, preprocessed into this app (per 100 g). It needs no network connection or API key.</p>
      <p><b>Live search</b>: queries <code>api.nal.usda.gov/fdc/v1</code> for Foundation, Branded and FNDDS survey foods. The shared <code>DEMO_KEY</code> is heavily rate-limited, so get a free key at <a href="https://fdc.nal.usda.gov/api-key-signup" target="_blank" rel="noopener">fdc.nal.usda.gov/api-key-signup</a>.</p>
      <label class="hx-field"><span>FoodData Central API key</span><input id="fdc-key" type="password" placeholder="DEMO_KEY" value="${esc(key)}" autocomplete="off" /></label>
      <p class="hx-dim">The key is stored only in this browser (localStorage) and sent only to api.nal.usda.gov.</p>
      <div class="hx-modal-actions"><button class="hx-btn" data-close>Cancel</button><button class="hx-btn primary" id="save-key">Save</button></div>`;
    this.modal.hidden = false;
    (card.querySelector('#fdc-key') as HTMLInputElement).focus();
    card.querySelector('#save-key')!.addEventListener('click', () => {
      const v = (card.querySelector('#fdc-key') as HTMLInputElement).value.trim();
      if (v) localStorage.setItem('fdcKey', v);
      else localStorage.removeItem('fdcKey');
      this.modal.hidden = true;
      this.setStatus(v ? 'API key saved' : 'Using DEMO_KEY', 'ok');
    });
  }

  private openHelp() {
    const card = this.modal.firstElementChild as HTMLElement;
    card.innerHTML = `
      <h3 id="modal-title">How to use Metabolica</h3>
      <ol class="hx-help">
        <li><b>Pick a food</b> from the quick picks or search 7,793 USDA foods. Switch to <i>FoodData Central live</i> for branded products.</li>
        <li><b>Set the portion</b> to see real amounts and % Daily Value.</li>
        <li><b>Click a nutrient</b> (protein, fiber, iron, vitamin C…) to trace it through the hologram, stage by stage.</li>
        <li><b>Click any molecule</b> to see its formula and links to HMDB, PubChem and FooDB.</li>
      </ol>
      <table class="hx-keys">
        <tr><td><kbd>/</kbd></td><td>Search</td><td><kbd>Space</kbd></td><td>Play / pause</td></tr>
        <tr><td><kbd>←</kbd> <kbd>→</kbd></td><td>Previous / next stage</td><td><kbd>R</kbd></td><td>Reset camera</td></tr>
        <tr><td><kbd>Esc</kbd></td><td>Back / close</td><td>Drag · Scroll</td><td>Rotate · Zoom</td></tr>
      </table>
      <p class="hx-dim">The organ layout is schematic. The physiology is textbook-level and simplified for learning; it is not medical advice.</p>
      <div class="hx-modal-actions"><button class="hx-btn primary" data-close>Got it</button></div>`;
    this.modal.hidden = false;
  }

  // ───────────────────────────── URL state ─────────────────────────────

  private writeHash() {
    const f = this.s.food;
    if (!f || f.source !== 'SR Legacy') {
      if (location.hash) history.replaceState(null, '', location.pathname + location.search);
      return;
    }
    const h = `#food=${f.id}${this.s.nutrient ? `&n=${this.s.nutrient}` : ''}`;
    if (location.hash !== h) history.replaceState(null, '', h);
  }

  private restoreFromHash(): boolean {
    const p = new URLSearchParams(location.hash.slice(1));
    const id = Number(p.get('food'));
    if (!id || !this.s.db) return false;
    if (this.s.food?.id === id && (p.get('n') ?? null) === this.s.nutrient) return true;
    const f = this.s.db.foods.find((x) => x.id === id);
    if (!f) return false;
    const n = p.get('n');
    this.selectFood(f, n && NUTRIENT_BY_KEY[n]?.pathway ? n : undefined);
    return true;
  }
}

function fmt1(v: number | null | undefined) {
  return v == null ? '—' : v >= 10 ? Math.round(v).toString() : v.toFixed(1);
}
function fmtG(g: number) {
  return `${g >= 100 ? Math.round(g) : +g.toFixed(1)} g`;
}
function highlight(name: string, q: string) {
  const tokens = q.toLowerCase().split(/[\s,]+/).filter((t) => t.length > 0);
  let out = esc(name);
  for (const t of tokens) {
    const re = new RegExp(`(^|[\\s,(/-])(${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'ig');
    out = out.replace(re, '$1<mark>$2</mark>');
  }
  return out;
}
