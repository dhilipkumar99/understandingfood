// How each nutrient is digested, absorbed, used and finally excreted.
// Every step names the organ it happens in (drives the 3D view) and the molecules it
// produces (keys into METABOLITES). Content is textbook-level human physiology;
// figures are typical adult values and vary between people.

export type OrganId =
  | 'mouth' | 'esophagus' | 'stomach' | 'liver' | 'gallbladder' | 'pancreas'
  | 'smallIntestine' | 'largeIntestine' | 'lymph' | 'blood' | 'heart' | 'lungs'
  | 'brain' | 'eyes' | 'thyroid' | 'muscle' | 'adipose' | 'kidneys' | 'bladder'
  | 'bone' | 'skin' | 'cells';

export type Route = 'exhaled' | 'urine' | 'feces' | 'sweat' | 'stored' | 'used';

export interface Step {
  organ: OrganId;
  title: string;
  /** Plain-language description of what happens. */
  text: string;
  enzymes?: string[];
  /** Metabolite keys produced (or carried) at this step. */
  out?: string[];
  /** Typical time after eating. */
  time?: string;
}

export interface EndProduct {
  m: string; // metabolite key
  route: Route;
  note: string;
}

export interface Pathway {
  key: string;
  title: string;
  kind: string;
  summary: string;
  steps: Step[];
  end: EndProduct[];
  /** What gut microbes make from what escapes digestion. */
  microbes?: string;
  refs: { label: string; url: string }[];
}

const ods = (name: string) => ({
  label: `NIH ODS fact sheet: ${name.replace(/([a-z])([A-Z0-9])/g, '$1 $2')}`,
  url: `https://ods.od.nih.gov/factsheets/${name}-HealthProfessional/`,
});
const HMDB = { label: 'Human Metabolome Database (HMDB)', url: 'https://hmdb.ca/' };
const FOODB = { label: 'FooDB: food constituents', url: 'https://foodb.ca/' };
const MIMEDB = { label: 'MiMeDB: microbial metabolome', url: 'https://mimedb.org/' };
const FDC = { label: 'USDA FoodData Central', url: 'https://fdc.nal.usda.gov/' };

export const PATHWAYS: Record<string, Pathway> = {
  // ───────────────────────────────── MACRONUTRIENTS ─────────────────────────────────
  protein: {
    key: 'protein',
    title: 'Protein',
    kind: 'Macronutrient · 4 kcal/g',
    summary:
      'Proteins are chains of amino acids. Digestion cuts them back into single amino acids and short peptides, which the body reuses to build its own proteins. Amino acids it cannot store are stripped of nitrogen, which leaves as urea, while their carbon skeletons are burned or turned into glucose and ketones.',
    steps: [
      { organ: 'mouth', title: 'Mechanical breakdown', time: '0 min', text: 'Chewing tears food into a moist bolus and increases surface area. Saliva has no meaningful protease, so the protein chains are still intact.', out: ['bolus'] },
      { organ: 'stomach', title: 'Acid denaturation and pepsin', time: '0–4 h', text: 'Hydrochloric acid (pH 1.5–3.5) unfolds proteins. Chief cells release pepsinogen, which the acid activates to pepsin; pepsin cuts the chains into large polypeptides. Roughly 10–20 % of protein digestion happens here.', enzymes: ['Pepsin', 'HCl'], out: ['polypeptides'] },
      { organ: 'pancreas', title: 'Pancreatic proteases', time: '1–4 h', text: 'Acid chyme reaching the duodenum triggers secretin and CCK. The pancreas releases trypsinogen (activated by brush-border enteropeptidase), which in turn activates chymotrypsin, elastase and carboxypeptidases A and B.', enzymes: ['Trypsin', 'Chymotrypsin', 'Elastase', 'Carboxypeptidase A/B'], out: ['oligopeptides'] },
      { organ: 'smallIntestine', title: 'Brush border & absorption', time: '1–5 h', text: 'Aminopeptidases and dipeptidases on the villi finish the job. Free amino acids enter enterocytes through sodium-coupled transporters; di- and tripeptides enter through PepT1 and are split inside the cell. Enterocytes burn much of the dietary glutamate, glutamine and aspartate as their own fuel.', enzymes: ['Aminopeptidase N', 'Dipeptidyl peptidase IV', 'PepT1 transporter'], out: ['leucine', 'glutamine', 'glutamate', 'alanine'] },
      { organ: 'liver', title: 'Portal hub: build, swap, deaminate', time: '2–6 h', text: 'Amino acids reach the liver through the portal vein. It uses them to make plasma proteins (albumin, clotting factors) and swaps amino groups between molecules (transamination by ALT/AST, vitamin B6 dependent). Surplus amino acids are deaminated by glutamate dehydrogenase, releasing ammonia.', enzymes: ['ALT', 'AST', 'Glutamate dehydrogenase'], out: ['akg', 'ammonia', 'glutamate'] },
      { organ: 'muscle', title: 'Muscle protein synthesis & BCAA burn', time: '1–24 h', text: 'Leucine switches on mTORC1 and with it muscle protein synthesis. Muscle, not liver, oxidises most branched-chain amino acids (leucine, isoleucine, valine) and returns the nitrogen to the liver as alanine and glutamine (the glucose-alanine cycle).', enzymes: ['BCAT2', 'BCKDH complex', 'mTORC1'], out: ['alanine', 'glutamine'] },
      { organ: 'liver', title: 'Urea cycle & carbon skeletons', time: '2–12 h', text: 'Ammonia is toxic, so the liver binds it with CO₂ into carbamoyl phosphate and runs it through the urea cycle (ornithine → citrulline → argininosuccinate → arginine) to make urea. Glucogenic skeletons become glucose; ketogenic ones (leucine, lysine) become acetyl-CoA or ketone bodies.', enzymes: ['CPS1', 'OTC', 'Arginase 1'], out: ['urea', 'citrulline', 'ornithine', 'glucose', 'acetylcoa'] },
      { organ: 'cells', title: 'Oxidation for energy', time: 'hours', text: 'Carbon skeletons enter the citric acid cycle and are oxidised to CO₂ and water, producing ATP. Creatine, made from arginine, glycine and methionine, breaks down without enzymes to creatinine at a steady rate.', out: ['co2', 'water', 'creatinine', 'atp'] },
      { organ: 'kidneys', title: 'Nitrogen excretion', time: 'hours', text: 'The kidneys filter urea, creatinine and ammonium out of the blood. About 85–90 % of urinary nitrogen is urea. Ammonium excretion also helps the body get rid of acid.', out: ['urea', 'creatinine', 'ammonia'] },
      { organ: 'largeIntestine', title: 'Microbial putrefaction', time: '8–48 h', text: 'Protein that escapes digestion is fermented by colonic bacteria into branched-chain fatty acids, ammonia, hydrogen sulfide, phenols and indoles. The liver sulfates p-cresol and indole into p-cresyl sulfate and indoxyl sulfate, which leave in urine.', out: ['isovalerate', 'h2s', 'indole', 'pcresol', 'indoxylsulfate', 'pcresylsulfate'] },
    ],
    end: [
      { m: 'urea', route: 'urine', note: 'Main nitrogen waste. A typical diet excretes about 20–35 g/day.' },
      { m: 'co2', route: 'exhaled', note: 'From oxidised carbon skeletons' },
      { m: 'water', route: 'urine', note: 'Metabolic water from oxidation' },
      { m: 'creatinine', route: 'urine', note: 'Steady breakdown of muscle creatine' },
      { m: 'ammonia', route: 'urine', note: 'As ammonium (NH₄⁺), part of acid–base balance' },
      { m: 'indoxylsulfate', route: 'urine', note: 'Microbial tryptophan product, sulfated in the liver' },
      { m: 'pcresylsulfate', route: 'urine', note: 'Microbial tyrosine product, sulfated in the liver' },
      { m: 'bodyprotein', route: 'stored', note: 'Muscle, enzymes and hormones. There is no dedicated amino-acid store.' },
    ],
    microbes: 'Bacteroides, Clostridium and Proteobacteria ferment undigested protein into branched-chain fatty acids, ammonia, H₂S, indoles and phenols.',
    refs: [HMDB, MIMEDB, FDC],
  },

  carbs: {
    key: 'carbs',
    title: 'Carbohydrate',
    kind: 'Macronutrient · 4 kcal/g',
    summary:
      'Starches and sugars are broken down to single sugars (glucose, fructose and galactose) before they can be absorbed. Glucose is the body\'s universal fuel. It is burned for ATP, stored as glycogen in liver and muscle, or, when there is a lot of it, turned into fat.',
    steps: [
      { organ: 'mouth', title: 'Salivary amylase', time: '0–1 min', text: 'Salivary α-amylase starts cutting the α-1,4 bonds in starch, giving maltose, maltotriose and α-limit dextrins. This is why bread tastes sweet if you chew it for a long time.', enzymes: ['Salivary α-amylase'], out: ['maltose', 'dextrins'] },
      { organ: 'stomach', title: 'Acid pause', time: '0–2 h', text: 'Stomach acid inactivates salivary amylase, although starch inside the bolus keeps being digested for a while. The stomach itself does not digest carbohydrate.', out: ['dextrins'] },
      { organ: 'pancreas', title: 'Pancreatic amylase', time: '0.5–2 h', text: 'In the duodenum, pancreatic α-amylase breaks the remaining starch into maltose, maltotriose and limit dextrins.', enzymes: ['Pancreatic α-amylase'], out: ['maltose'] },
      { organ: 'smallIntestine', title: 'Brush border → monosaccharides', time: '0.5–3 h', text: 'Maltase-glucoamylase, sucrase-isomaltase and lactase on the villi release free glucose, fructose and galactose. SGLT1 pulls glucose and galactose in together with sodium; GLUT5 carries fructose; GLUT2 moves them into portal blood.', enzymes: ['Maltase-glucoamylase', 'Sucrase-isomaltase', 'Lactase', 'SGLT1 / GLUT5 / GLUT2'], out: ['glucose', 'fructose', 'galactose'] },
      { organ: 'pancreas', title: 'Insulin response', time: '15–60 min', text: 'Rising blood glucose makes pancreatic β-cells release insulin, which tells liver, muscle and fat to take up and store glucose. Gut hormones (GLP-1, GIP) boost the insulin response.', out: ['insulin'] },
      { organ: 'liver', title: 'Glycogen & lipogenesis', time: '0.5–4 h', text: 'Glucokinase traps glucose as glucose-6-phosphate. The liver stores about 100 g as glycogen. Beyond that, excess carbon can be turned into fatty acids (de novo lipogenesis) and shipped out as VLDL triglycerides.', enzymes: ['Glucokinase', 'Glycogen synthase', 'ACC / FAS'], out: ['g6p', 'glycogen', 'triglyceride'] },
      { organ: 'muscle', title: 'Muscle glycogen & glycolysis', time: '0.5–4 h', text: 'Insulin moves GLUT4 transporters to the surface of muscle cells. Muscle stores about 400 g of glycogen for its own use. Glycolysis splits glucose into pyruvate; during hard effort pyruvate becomes lactate, which the liver recycles to glucose (Cori cycle).', enzymes: ['Hexokinase', 'PFK-1', 'Lactate dehydrogenase'], out: ['pyruvate', 'lactate', 'glycogen'] },
      { organ: 'brain', title: 'Brain fuel', time: 'continuous', text: 'The brain burns about 120 g of glucose a day (around 20 % of resting energy use), taking it up through GLUT1 and GLUT3 without needing insulin.', out: ['glucose'] },
      { organ: 'cells', title: 'Citric acid cycle → ATP', time: 'continuous', text: 'In mitochondria, pyruvate dehydrogenase (which needs B1, B2, B3 and B5) turns pyruvate into acetyl-CoA. The citric acid cycle and oxidative phosphorylation then oxidise it completely, giving about 30–32 ATP per glucose.', enzymes: ['Pyruvate dehydrogenase', 'Citrate synthase', 'ATP synthase'], out: ['acetylcoa', 'citrate', 'co2', 'water', 'atp'] },
      { organ: 'lungs', title: 'Exhale the carbon', time: 'continuous', text: 'Blood carries CO₂, mostly as bicarbonate, to the lungs, where it is exhaled. Every carbon atom of an oxidised glucose leaves this way.', out: ['co2'] },
    ],
    end: [
      { m: 'co2', route: 'exhaled', note: 'C₆H₁₂O₆ + 6 O₂ → 6 CO₂ + 6 H₂O' },
      { m: 'water', route: 'urine', note: 'Also leaves in breath and sweat' },
      { m: 'glycogen', route: 'stored', note: '~100 g in the liver, ~400 g in muscle' },
      { m: 'triglyceride', route: 'stored', note: 'Only when intake is consistently above what is burned' },
      { m: 'lactate', route: 'used', note: 'Recycled to glucose by the liver (Cori cycle)' },
    ],
    refs: [HMDB, FDC],
  },

  sugars: {
    key: 'sugars',
    title: 'Sugars',
    kind: 'Simple carbohydrates · 4 kcal/g',
    summary:
      'Sucrose is split into glucose and fructose, and lactose into glucose and galactose. Glucose goes into the general bloodstream. Fructose and galactose are handled almost entirely by the gut and liver. Fructose skips glycolysis\'s main control step, which makes it especially easy for the liver to turn into fat.',
    steps: [
      { organ: 'mouth', title: 'Oral bacteria feast', time: '0–30 min', text: 'Streptococcus mutans and other plaque bacteria ferment sugars into lactic acid. The acid dissolves tooth enamel, which is why sugar causes cavities.', out: ['lactate'] },
      { organ: 'smallIntestine', title: 'Disaccharide splitting', time: '0.5–2 h', text: 'Sucrase splits sucrose into glucose and fructose; lactase splits lactose into glucose and galactose. About 65–70 % of adults worldwide make less lactase after childhood, so their lactose passes on to the colon.', enzymes: ['Sucrase-isomaltase', 'Lactase'], out: ['glucose', 'fructose', 'galactose'] },
      { organ: 'smallIntestine', title: 'Intestinal fructose handling', time: '0.5–2 h', text: 'At moderate doses the small intestine itself turns much of the fructose into glucose and organic acids (ketohexokinase, then aldolase B). Large doses overflow to the liver and colon.', enzymes: ['Ketohexokinase (KHK)', 'GLUT5'], out: ['fructose', 'glucose'] },
      { organ: 'liver', title: 'Fructolysis', time: '0.5–3 h', text: 'Fructokinase turns fructose into fructose-1-phosphate, and aldolase B splits that into DHAP and glyceraldehyde. This skips phosphofructokinase, the main brake on glycolysis, so the carbon goes freely to glucose, glycogen, lactate or new fatty acids. Fast phosphorylation uses up ATP, and the breakdown of the resulting AMP raises uric acid.', enzymes: ['Fructokinase (KHK)', 'Aldolase B'], out: ['f1p', 'glucose', 'glycogen', 'triglyceride', 'uricacid'] },
      { organ: 'liver', title: 'Galactose → glucose (Leloir)', time: '0.5–3 h', text: 'Galactokinase, GALT and UDP-galactose 4-epimerase convert galactose into glucose-1-phosphate, which joins glycogen or glucose metabolism.', enzymes: ['Galactokinase', 'GALT', 'GALE'], out: ['glucose'] },
      { organ: 'pancreas', title: 'Insulin spike', time: '15–45 min', text: 'Glucose from sugars arrives fast, so blood glucose and insulin rise quickly. Fructose barely raises insulin on its own.', out: ['insulin'] },
      { organ: 'cells', title: 'Burned for ATP', time: 'continuous', text: 'Glucose goes through glycolysis, the citric acid cycle and oxidative phosphorylation and ends up as CO₂ and water.', out: ['pyruvate', 'co2', 'water', 'atp'] },
      { organ: 'adipose', title: 'Overflow to fat', time: 'hours', text: 'Triglycerides from fructose-driven lipogenesis in the liver travel in VLDL and are stored in fat tissue when energy intake exceeds what is burned.', out: ['triglyceride'] },
      { organ: 'largeIntestine', title: 'Malabsorbed sugar fermentation', time: '2–12 h', text: 'Lactose in lactase non-persistent people, or excess fructose, is fermented by colonic bacteria into hydrogen, methane, CO₂ and short-chain fatty acids. This causes bloating and is what hydrogen breath tests measure.', out: ['h2', 'methane', 'acetate'] },
    ],
    end: [
      { m: 'co2', route: 'exhaled', note: 'Complete oxidation' },
      { m: 'water', route: 'urine', note: 'Metabolic water' },
      { m: 'glycogen', route: 'stored', note: 'Liver and muscle' },
      { m: 'triglyceride', route: 'stored', note: 'Fat from fructose-driven lipogenesis' },
      { m: 'uricacid', route: 'urine', note: 'Rises after large fructose loads' },
      { m: 'h2', route: 'exhaled', note: 'If sugar reaches the colon (breath-test marker)' },
    ],
    refs: [HMDB, FDC],
  },

  fiber: {
    key: 'fiber',
    title: 'Dietary fiber',
    kind: 'Non-digestible carbohydrate · ~2 kcal/g via microbes',
    summary:
      'Human enzymes cannot break the β-glycosidic bonds in fiber, so it reaches the colon intact. There, trillions of bacteria ferment the soluble part into short-chain fatty acids (acetate, propionate and butyrate) that feed the gut lining and signal throughout the body. Insoluble fiber adds bulk to stool.',
    steps: [
      { organ: 'stomach', title: 'Gel formation', time: '0–3 h', text: 'Soluble fibers such as β-glucan, pectin and psyllium soak up water and form a thick gel. This slows stomach emptying and helps you feel full.', out: ['fibergel'] },
      { organ: 'smallIntestine', title: 'Passes undigested', time: '1–5 h', text: 'No human enzyme can cut cellulose, hemicellulose, inulin or resistant starch. The gel slows glucose absorption and traps bile acids, so the liver has to use more cholesterol to make new bile acids, which lowers LDL.', out: ['cholicacid'] },
      { organ: 'largeIntestine', title: 'Microbial fermentation', time: '6–48 h', text: 'Bacteroides, Bifidobacterium, Ruminococcus and Faecalibacterium break down fermentable fiber into acetate, propionate and butyrate (roughly 60:20:20), along with H₂, CO₂ and, in some people, methane.', out: ['acetate', 'propionate', 'butyrate', 'h2', 'co2', 'methane'] },
      { organ: 'largeIntestine', title: 'Butyrate feeds the colon', time: '6–48 h', text: 'Colonocytes get about 60–70 % of their energy from butyrate. Butyrate also strengthens tight junctions, inhibits histone deacetylases and helps regulatory T cells develop, which calms inflammation.', out: ['butyrate', 'ketonebhb', 'co2'] },
      { organ: 'liver', title: 'Propionate & acetate signalling', time: 'hours', text: 'Propionate is mostly taken up by the liver, where it is a substrate for glucose production. Acetate travels further and is used by muscle, fat and brain. Short-chain fatty acids act on FFAR2/FFAR3 receptors to release GLP-1 and PYY, which signal fullness.', out: ['propionate', 'acetate', 'glucose'] },
      { organ: 'lungs', title: 'Breath gases', time: 'hours', text: 'Some of the hydrogen and methane made in the colon diffuses into the blood and is exhaled. The rest leaves as flatus.', out: ['h2', 'methane'] },
    ],
    end: [
      { m: 'butyrate', route: 'used', note: 'Fuel for colon cells' },
      { m: 'acetate', route: 'used', note: 'Burned by peripheral tissues' },
      { m: 'propionate', route: 'used', note: 'Used by the liver to make glucose' },
      { m: 'h2', route: 'exhaled', note: 'Also leaves as flatus' },
      { m: 'methane', route: 'exhaled', note: 'Made by methanogens (Methanobrevibacter) in some people' },
      { m: 'stoolbulk', route: 'feces', note: 'Insoluble fiber plus bacterial biomass' },
    ],
    microbes: 'Fiber-degrading bacteria such as Bacteroides, Bifidobacterium, Ruminococcus bromii, Faecalibacterium prausnitzii and Roseburia make the SCFAs; archaea such as Methanobrevibacter smithii use up hydrogen to make methane.',
    refs: [MIMEDB, HMDB, FOODB],
  },

  fat: {
    key: 'fat',
    title: 'Fat (triglycerides)',
    kind: 'Macronutrient · 9 kcal/g',
    summary:
      'Dietary fat is mostly triglyceride: three fatty acids on a glycerol backbone. Bile emulsifies it, lipase takes it apart, and the gut wall rebuilds it into chylomicrons that travel through the lymph. The fatty acids are either burned in mitochondria (β-oxidation) or stored in fat tissue. Most of the mass of burned fat leaves the body as exhaled CO₂.',
    steps: [
      { organ: 'mouth', title: 'Lingual lipase', time: '0 min', text: 'Glands on the tongue secrete lingual lipase. It is important in infants but plays only a minor role in adults.', enzymes: ['Lingual lipase'], out: ['triglyceride'] },
      { organ: 'stomach', title: 'Gastric lipase & emulsion', time: '0–4 h', text: 'Gastric lipase hydrolyses about 10–30 % of triglycerides, and churning breaks fat into droplets. Fat in the duodenum slows stomach emptying.', enzymes: ['Gastric lipase'], out: ['dag', 'fattyacid'] },
      { organ: 'gallbladder', title: 'Bile emulsification', time: '0.5–4 h', text: 'CCK makes the gallbladder contract. Bile salts made in the liver (glycocholic and taurocholic acid) coat the droplets and form mixed micelles with a huge surface area.', out: ['glycocholicacid', 'taurocholicacid'] },
      { organ: 'pancreas', title: 'Pancreatic lipase', time: '0.5–4 h', text: 'Pancreatic lipase, anchored by colipase, splits each triglyceride into two free fatty acids and a 2-monoacylglycerol. Cholesterol esterase and phospholipase A₂ handle other lipids.', enzymes: ['Pancreatic lipase + colipase', 'Phospholipase A₂', 'Cholesterol esterase'], out: ['fattyacid', 'mag'] },
      { organ: 'smallIntestine', title: 'Re-packing into chylomicrons', time: '1–5 h', text: 'Micelles deliver the fats to enterocytes, which re-assemble triglycerides and package them with cholesterol and apoB-48 into chylomicrons. Short- and medium-chain fatty acids (≤12 C) skip this and go straight into portal blood.', enzymes: ['MGAT / DGAT', 'MTP'], out: ['chylomicron', 'triglyceride'] },
      { organ: 'lymph', title: 'Lymphatic detour', time: '2–6 h', text: 'Chylomicrons are too large for capillaries. They enter lacteals and travel up the thoracic duct into the left subclavian vein, bypassing the liver. Lymph turns milky after a fatty meal for this reason.', out: ['chylomicron'] },
      { organ: 'adipose', title: 'Storage in fat tissue', time: '2–8 h', text: 'Lipoprotein lipase on capillary walls releases fatty acids from the chylomicrons. Adipocytes rebuild them into triglycerides and store them in lipid droplets. When energy is needed, hormone-sensitive lipase and ATGL release them again.', enzymes: ['Lipoprotein lipase', 'ATGL', 'HSL'], out: ['triglyceride', 'glycerol', 'fattyacid'] },
      { organ: 'muscle', title: 'Fuel for muscle & heart', time: 'hours', text: 'Muscle and heart take up fatty acids for fuel. The heart gets about 60–90 % of its ATP from fat.', out: ['fattyacid'] },
      { organ: 'cells', title: 'β-oxidation', time: 'hours', text: 'The carnitine shuttle (CPT1) carries fatty acids into mitochondria, where each turn of β-oxidation cuts off two carbons as acetyl-CoA. Full oxidation of one palmitate gives about 106 ATP. Glycerol goes to the liver for glucose production.', enzymes: ['CPT1', 'Acyl-CoA dehydrogenases', 'Thiolase'], out: ['carnitine', 'acetylcoa', 'co2', 'water', 'atp'] },
      { organ: 'liver', title: 'Ketone bodies', time: 'fasting / low-carb', text: 'When carbohydrate is scarce, the liver turns acetyl-CoA into acetoacetate and β-hydroxybutyrate, which brain, heart and muscle can burn. Some acetoacetate breaks down on its own into acetone, which is exhaled.', enzymes: ['HMG-CoA synthase 2', 'BDH1'], out: ['acetoacetate', 'ketonebhb', 'acetone'] },
      { organ: 'lungs', title: 'Fat leaves as CO₂', time: 'continuous', text: 'Tracing the atoms of oxidised fat shows that about 84 % of the mass is exhaled as CO₂ and about 16 % leaves as water (Meerman & Brown, BMJ 2014).', out: ['co2', 'acetone'] },
    ],
    end: [
      { m: 'co2', route: 'exhaled', note: '~84 % of oxidised fat mass' },
      { m: 'water', route: 'urine', note: '~16 %, via urine, sweat and breath' },
      { m: 'triglyceride', route: 'stored', note: 'Adipose tissue: the body\'s largest energy reserve' },
      { m: 'acetone', route: 'exhaled', note: 'Ketosis marker with a fruity smell' },
      { m: 'ketonebhb', route: 'used', note: 'Burned by brain and heart' },
      { m: 'fattyacid', route: 'feces', note: 'Normally less than 7 g/day; more if digestion is impaired' },
    ],
    refs: [HMDB, FOODB, FDC],
  },

  satFat: {
    key: 'satFat',
    title: 'Saturated fat',
    kind: 'Fatty acids with no C=C double bonds',
    summary:
      'Palmitic (C16:0) and stearic (C18:0) acids dominate, with lauric (C12:0) and myristic (C14:0) acids common in coconut and dairy fat. They are digested like other fats, but they change how the liver handles LDL cholesterol, and medium-chain types follow a faster portal route.',
    steps: [
      { organ: 'smallIntestine', title: 'Micelles → chylomicrons', time: '1–5 h', text: 'Long-chain saturated fats are packaged into chylomicrons. Medium-chain triglycerides (C8–C10, as in MCT oil and part of coconut fat) are absorbed directly into portal blood.', out: ['palmiticacid', 'stearicacid', 'chylomicron'] },
      { organ: 'liver', title: 'LDL receptor down-regulation', time: 'days–weeks', text: 'Diets rich in lauric, myristic and palmitic acids reduce LDL-receptor activity in the liver, so LDL cholesterol rises in the blood. Stearic acid is largely neutral because the enzyme SCD1 desaturates much of it to oleic acid.', enzymes: ['SCD1 (Δ9-desaturase)'], out: ['oleicacid', 'ldl'] },
      { organ: 'liver', title: 'Fast-track MCT oxidation', time: '0.5–3 h', text: 'Medium-chain fatty acids enter mitochondria without the carnitine shuttle and are oxidised quickly, often producing ketones.', out: ['acetylcoa', 'acetoacetate', 'ketonebhb'] },
      { organ: 'muscle', title: 'Lipid intermediates', time: 'hours–days', text: 'When more palmitate arrives than can be burned, it can build up as diacylglycerols and ceramides in muscle and liver. These molecules interfere with insulin signalling.', out: ['dag', 'ceramide'] },
      { organ: 'adipose', title: 'Storage', time: 'hours', text: 'Saturated fatty acids are stored in fat tissue as part of triglycerides.', out: ['triglyceride'] },
      { organ: 'cells', title: 'β-oxidation', time: 'hours', text: 'Saturated fatty acids are efficient fuel: β-oxidation cuts them into acetyl-CoA units, which are oxidised to CO₂ and water.', out: ['acetylcoa', 'co2', 'water', 'atp'] },
    ],
    end: [
      { m: 'co2', route: 'exhaled', note: 'Complete oxidation' },
      { m: 'water', route: 'urine', note: 'Metabolic water' },
      { m: 'triglyceride', route: 'stored', note: 'Adipose tissue' },
      { m: 'ldl', route: 'stored', note: 'Higher LDL-C in blood (cardiovascular risk factor)' },
    ],
    refs: [HMDB, FOODB],
  },

  unsatFat: {
    key: 'unsatFat',
    title: 'Unsaturated fat (MUFA & PUFA)',
    kind: 'Fatty acids with one or more C=C double bonds',
    summary:
      'Monounsaturated fats (mainly oleic acid) and polyunsaturated fats (omega-6 linoleic and omega-3 α-linolenic, EPA and DHA) give energy, but they also end up in cell membranes and are turned into powerful signalling molecules called eicosanoids and resolvins. The body cannot make linoleic or α-linolenic acid, so they are essential.',
    steps: [
      { organ: 'smallIntestine', title: 'Digest & absorb', time: '1–5 h', text: 'They are digested and absorbed like other dietary fats, through micelles and then chylomicrons.', out: ['oleicacid', 'linoleicacid', 'alacid', 'chylomicron'] },
      { organ: 'liver', title: 'Desaturation & elongation', time: 'days', text: 'FADS2, elongases and FADS1 lengthen and desaturate the chains: linoleic acid becomes arachidonic acid, and α-linolenic acid becomes EPA and then DHA. Conversion to DHA is inefficient (under about 5 %), which is why oily fish matter.', enzymes: ['FADS2 (Δ6)', 'ELOVL5/2', 'FADS1 (Δ5)'], out: ['arachidonicacid', 'epa', 'dha'] },
      { organ: 'cells', title: 'Built into membranes', time: 'days–weeks', text: 'PUFAs are built into membrane phospholipids, where they set membrane fluidity and how receptors behave.', out: ['phosphatidylcholine'] },
      { organ: 'brain', title: 'DHA for brain & retina', time: 'weeks', text: 'DHA makes up 10–20 % of brain fatty acids and more than 50 % of the fatty acids in retinal photoreceptor membranes. It crosses into the brain as lysophosphatidylcholine through MFSD2A.', out: ['dha'] },
      { organ: 'blood', title: 'Eicosanoid signalling', time: 'minutes on demand', text: 'COX and LOX enzymes turn arachidonic acid into prostaglandins, thromboxanes and leukotrienes, which drive inflammation and clotting. EPA and DHA give rise to resolvins, protectins and maresins, which help end inflammation.', enzymes: ['COX-1/2', '5-LOX', '15-LOX'], out: ['pge2', 'txa2', 'resolvin'] },
      { organ: 'cells', title: 'β-oxidation', time: 'hours', text: 'Most unsaturated fat is simply burned for energy. Extra isomerase and reductase steps deal with the double bonds.', enzymes: ['Enoyl-CoA isomerase', '2,4-Dienoyl-CoA reductase'], out: ['acetylcoa', 'co2', 'water', 'atp'] },
      { organ: 'cells', title: 'Peroxidation by-products', time: 'continuous', text: 'Their double bonds make PUFAs prone to oxidation, which produces malondialdehyde and 4-hydroxynonenal. Vitamin E and glutathione peroxidase limit the damage.', out: ['mda', 'hne'] },
    ],
    end: [
      { m: 'co2', route: 'exhaled', note: 'Complete oxidation' },
      { m: 'water', route: 'urine', note: 'Metabolic water' },
      { m: 'phosphatidylcholine', route: 'stored', note: 'Built into cell membranes' },
      { m: 'triglyceride', route: 'stored', note: 'Adipose tissue' },
      { m: 'mda', route: 'urine', note: 'Lipid peroxidation marker' },
    ],
    refs: [HMDB, FOODB],
  },

  transFat: {
    key: 'transFat',
    title: 'Trans fat',
    kind: 'Unsaturated fat with a trans double bond',
    summary:
      'Industrial trans fat (mainly elaidic acid, from partial hydrogenation of oils) and ruminant trans fat (vaccenic acid, in dairy and beef) are absorbed and burned like other fats. Industrial trans fat both raises LDL and lowers HDL cholesterol.',
    steps: [
      { organ: 'smallIntestine', title: 'Absorbed like other fats', time: '1–5 h', text: 'Trans fats are absorbed through micelles and packaged into chylomicrons like other long-chain fatty acids.', out: ['elaidicacid', 'chylomicron'] },
      { organ: 'liver', title: 'Lipoprotein disruption', time: 'weeks', text: 'Trans fats increase the activity of cholesteryl ester transfer protein and change how the liver handles lipoproteins. The result is higher LDL and lower HDL, the worst lipid profile of any fat.', out: ['ldl'] },
      { organ: 'cells', title: 'Membrane incorporation', time: 'days', text: 'Their straight shape makes them pack like saturated fats once they are built into membrane phospholipids.', out: ['phosphatidylcholine'] },
      { organ: 'cells', title: 'β-oxidation', time: 'hours', text: 'Trans fats are eventually oxidised to CO₂ and water like other fats.', out: ['co2', 'water', 'atp'] },
    ],
    end: [
      { m: 'co2', route: 'exhaled', note: 'Complete oxidation' },
      { m: 'ldl', route: 'stored', note: 'Raised LDL-C, lowered HDL-C' },
    ],
    refs: [HMDB, FOODB],
  },

  cholesterol: {
    key: 'cholesterol',
    title: 'Cholesterol',
    kind: 'Sterol · no calories',
    summary:
      'Cholesterol is not burned for energy. The body builds membranes, steroid hormones, vitamin D and bile acids from it. The liver makes about 1 g a day and cuts back when more comes from food. The body gets rid of cholesterol by turning it into bile acids and excreting it in feces.',
    steps: [
      { organ: 'smallIntestine', title: 'NPC1L1 uptake', time: '1–5 h', text: 'NPC1L1 (the target of the drug ezetimibe) absorbs about 50 % of dietary cholesterol, though this varies a lot between people. ABCG5/G8 pumps plant sterols and some cholesterol back out. ACAT2 esterifies the rest into chylomicrons.', enzymes: ['NPC1L1', 'ABCG5/G8', 'ACAT2'], out: ['cholesterol', 'chylomicron'] },
      { organ: 'lymph', title: 'To the liver via remnants', time: '2–8 h', text: 'After lipoprotein lipase has unloaded their triglycerides, chylomicron remnants still carry the cholesterol and are taken up by the liver.', out: ['chylomicron'] },
      { organ: 'liver', title: 'Feedback & export', time: 'hours', text: 'Incoming cholesterol switches off SREBP2, which lowers HMG-CoA reductase (the statin target) and LDL-receptor production. The liver exports cholesterol in VLDL, which becomes LDL in the blood.', enzymes: ['HMG-CoA reductase', 'SREBP2'], out: ['ldl'] },
      { organ: 'liver', title: 'Bile acid synthesis', time: 'hours', text: 'CYP7A1 turns cholesterol into the primary bile acids cholic acid and chenodeoxycholic acid, which are then conjugated with glycine or taurine. About 95 % of bile acids are reabsorbed and reused (enterohepatic circulation).', enzymes: ['CYP7A1', 'BAAT'], out: ['cholicacid', 'cdca', 'glycocholicacid', 'taurocholicacid'] },
      { organ: 'cells', title: 'Membranes & hormones', time: 'days', text: 'Cells take up LDL through its receptor. Adrenals and gonads turn cholesterol into pregnenolone and from there cortisol, aldosterone, testosterone and estradiol. Skin turns 7-dehydrocholesterol into vitamin D₃.', out: ['pregnenolone', 'cortisol', 'testosterone'] },
      { organ: 'blood', title: 'HDL reverse transport', time: 'continuous', text: 'HDL collects surplus cholesterol from tissues through ABCA1 and returns it to the liver.', out: ['hdl'] },
      { organ: 'largeIntestine', title: 'Microbial conversion', time: '12–48 h', text: 'Gut bacteria convert bile acids that escape reabsorption into the secondary bile acids deoxycholic and lithocholic acid, and reduce cholesterol to coprostanol, which is not absorbed.', out: ['deoxycholicacid', 'lithocholicacid', 'coprostanol'] },
    ],
    end: [
      { m: 'deoxycholicacid', route: 'feces', note: 'Main way the body gets rid of cholesterol' },
      { m: 'coprostanol', route: 'feces', note: 'Microbial reduction product' },
      { m: 'cholesterol', route: 'feces', note: 'Unabsorbed dietary cholesterol plus cholesterol from bile' },
      { m: 'cortisol', route: 'urine', note: 'Steroid hormones leave as conjugates' },
      { m: 'ldl', route: 'stored', note: 'Circulating lipoprotein cholesterol' },
    ],
    microbes: 'Bacteria with bile salt hydrolase and 7α-dehydroxylase (for example Clostridium scindens) make secondary bile acids; Eubacterium coprostanoligenes makes coprostanol.',
    refs: [HMDB, MIMEDB],
  },

  alcohol: {
    key: 'alcohol',
    title: 'Alcohol (ethanol)',
    kind: 'Energy source · 7 kcal/g',
    summary:
      'Ethanol needs no digestion. It is absorbed quickly and spreads through all body water. The liver oxidises it to toxic acetaldehyde and then to acetate at a fixed rate of roughly 7–10 g per hour, about one standard drink.',
    steps: [
      { organ: 'stomach', title: 'Gastric absorption & first pass', time: '0–30 min', text: 'About 20 % of alcohol is absorbed through the stomach wall. Gastric alcohol dehydrogenase removes a small share first. This share is smaller in women and much smaller on an empty stomach.', enzymes: ['Gastric ADH'], out: ['ethanol'] },
      { organ: 'smallIntestine', title: 'Rapid uptake', time: '15–90 min', text: 'About 80 % is absorbed in the small intestine by simple diffusion. Blood alcohol peaks 30–90 minutes after drinking.', out: ['ethanol'] },
      { organ: 'brain', title: 'CNS effects', time: '5–90 min', text: 'Ethanol crosses the blood–brain barrier. It boosts GABA-A receptors and blocks NMDA glutamate receptors, causing sedation and loss of coordination, and it triggers dopamine release.', out: ['ethanol'] },
      { organ: 'liver', title: 'ADH → acetaldehyde', time: '0.5–12 h', text: 'Alcohol dehydrogenase oxidises ethanol to acetaldehyde, a reactive carcinogen that causes much of the hangover. Heavy drinking also induces CYP2E1 (MEOS). The NADH this produces pushes the liver toward making fat (fatty liver).', enzymes: ['ADH1B', 'CYP2E1', 'Catalase'], out: ['acetaldehyde'] },
      { organ: 'liver', title: 'ALDH2 → acetate', time: '0.5–12 h', text: 'Mitochondrial ALDH2 converts acetaldehyde to acetate. The ALDH2*2 variant, common in East Asia, works poorly, so acetaldehyde builds up and causes the alcohol flush.', enzymes: ['ALDH2'], out: ['acetate'] },
      { organ: 'cells', title: 'Acetate burned peripherally', time: 'hours', text: 'Acetate leaves the liver and is turned into acetyl-CoA in muscle, heart and brain, then oxidised in the citric acid cycle.', out: ['acetylcoa', 'co2', 'water'] },
      { organ: 'lungs', title: 'Unchanged excretion', time: 'hours', text: 'About 2–10 % leaves unchanged in breath (the basis of breathalysers), urine and sweat. A small amount is conjugated to ethyl glucuronide, which shows up in urine tests for days.', out: ['ethanol', 'etg'] },
    ],
    end: [
      { m: 'co2', route: 'exhaled', note: 'From acetate oxidation' },
      { m: 'water', route: 'urine', note: 'Alcohol suppresses ADH (vasopressin), which increases urine output' },
      { m: 'ethanol', route: 'exhaled', note: 'Breath:blood ratio ≈ 1:2100' },
      { m: 'etg', route: 'urine', note: 'Detectable for up to about 80 h' },
    ],
    refs: [HMDB],
  },

  water: {
    key: 'water',
    title: 'Water',
    kind: 'About 60 % of body mass',
    summary:
      'Water does not need digesting. It follows dissolved particles across the gut wall, and the kidneys keep body water within about 1 % of normal under the control of vasopressin (ADH). Burning food also makes about 250–350 mL of metabolic water a day.',
    steps: [
      { organ: 'stomach', title: 'Little absorption', time: '0–30 min', text: 'Very little water is absorbed in the stomach. It passes quickly into the duodenum, especially when the stomach is empty.', out: ['water'] },
      { organ: 'smallIntestine', title: 'Osmotic uptake', time: '10–60 min', text: 'About 8–9 L of water a day pass through the gut, counting drinks plus digestive secretions. Around 80 % is absorbed in the small intestine, following sodium and glucose transport.', out: ['water'] },
      { organ: 'largeIntestine', title: 'Final reclaim', time: 'hours', text: 'The colon absorbs most of what remains. Only about 100–200 mL a day leaves in feces.', out: ['water'] },
      { organ: 'brain', title: 'Osmostat', time: 'continuous', text: 'Hypothalamic osmoreceptors sense plasma osmolality (about 285 mOsm/kg). When it rises they trigger thirst and vasopressin release.', out: ['vasopressin'] },
      { organ: 'kidneys', title: 'Aquaporin control', time: '30–120 min', text: 'Vasopressin inserts aquaporin-2 channels in the collecting ducts so water is reabsorbed. Without it, urine is dilute. Typical urine output is 1–2 L/day.', out: ['water'] },
      { organ: 'skin', title: 'Insensible losses', time: 'continuous', text: 'About 400 mL a day evaporates from the skin and another 400 mL leaves in breath, before counting any sweat.', out: ['water'] },
    ],
    end: [
      { m: 'water', route: 'urine', note: '~1–2 L/day' },
      { m: 'water', route: 'exhaled', note: '~400 mL/day as breath vapour' },
      { m: 'water', route: 'sweat', note: '~400 mL/day insensible, plus active sweat' },
      { m: 'water', route: 'feces', note: '~100–200 mL/day' },
    ],
    refs: [HMDB],
  },

  caffeine: {
    key: 'caffeine',
    title: 'Caffeine',
    kind: 'Methylxanthine alkaloid',
    summary:
      'Caffeine is almost completely absorbed. It keeps you alert by blocking adenosine receptors, the brain\'s fatigue signal. The liver enzyme CYP1A2 breaks it down, mainly into paraxanthine, with a half-life of about 3–7 hours.',
    steps: [
      { organ: 'stomach', title: 'Near-total absorption', time: '15–45 min', text: 'About 99 % is absorbed in the stomach and small intestine, and blood levels peak after 30–120 minutes.', out: ['caffeine'] },
      { organ: 'brain', title: 'Adenosine blockade', time: '15 min–6 h', text: 'Caffeine crosses the blood–brain barrier and blocks A1 and A2A adenosine receptors. This indirectly increases dopamine and noradrenaline signalling, which raises alertness.', out: ['caffeine'] },
      { organ: 'liver', title: 'CYP1A2 demethylation', time: '1–12 h', text: 'CYP1A2 does about 95 % of caffeine metabolism. It makes paraxanthine (about 84 %), theobromine (about 12 %) and theophylline (about 4 %). Smoking speeds this up; pregnancy and oral contraceptives slow it down.', enzymes: ['CYP1A2', 'CYP2E1', 'NAT2', 'Xanthine oxidase'], out: ['paraxanthine', 'theobromine', 'theophylline'] },
      { organ: 'heart', title: 'Cardio & metabolic effects', time: '30 min–4 h', text: 'Paraxanthine releases fatty acids from fat tissue. Theophylline relaxes airway smooth muscle. All three slightly raise heart rate and blood pressure in people who rarely drink coffee.', out: ['fattyacid'] },
      { organ: 'kidneys', title: 'Urinary metabolites', time: '2–24 h', text: 'Less than 3 % is excreted unchanged. Urine contains 1-methylxanthine, 1-methyluric acid, 1,7-dimethyluric acid and AFMU. Caffeine also has a mild diuretic effect.', out: ['methylxanthine1', 'methyluricacid1'] },
    ],
    end: [
      { m: 'methyluricacid1', route: 'urine', note: 'Major end metabolite' },
      { m: 'methylxanthine1', route: 'urine', note: 'From paraxanthine' },
      { m: 'paraxanthine', route: 'urine', note: 'Partly excreted unchanged' },
      { m: 'caffeine', route: 'urine', note: 'Less than 3 % unchanged' },
    ],
    refs: [HMDB, FOODB],
  },

  // ───────────────────────────────── MINERALS ─────────────────────────────────
  sodium: {
    key: 'sodium', title: 'Sodium', kind: 'Electrolyte · main extracellular cation',
    summary: 'Nearly all dietary sodium is absorbed. It sets the volume of fluid outside cells and powers nerve impulses and nutrient transport. The kidneys adjust how much they excrete to match intake.',
    steps: [
      { organ: 'smallIntestine', title: '~98 % absorbed', time: '0.5–3 h', text: 'Sodium is absorbed together with glucose and amino acids (SGLT1) and exchanged for hydrogen ions (NHE3). Water follows. This is the principle behind oral rehydration solution.', out: ['sodium', 'water'] },
      { organ: 'blood', title: 'Extracellular fluid', time: 'continuous', text: 'Plasma sodium is about 135–145 mmol/L. It holds water outside cells, so it sets blood volume and pressure.', out: ['sodium'] },
      { organ: 'cells', title: 'Na⁺/K⁺-ATPase', time: 'continuous', text: 'The sodium pump pushes 3 Na⁺ out for every 2 K⁺ it brings in, using a large share of resting ATP. The resulting gradient drives action potentials and secondary transport.', out: ['atp'] },
      { organ: 'kidneys', title: 'Renal fine-tuning', time: 'hours–days', text: 'The kidneys filter about 25,000 mmol a day and reabsorb more than 99 %. Aldosterone (via the RAAS) increases reabsorption, and natriuretic peptides increase excretion.', out: ['sodium'] },
      { organ: 'skin', title: 'Sweat', time: 'variable', text: 'Sweat contains roughly 20–80 mmol/L of sodium, so heavy sweating can remove a lot.', out: ['sodium'] },
    ],
    end: [
      { m: 'sodium', route: 'urine', note: '~90 % of intake' },
      { m: 'sodium', route: 'sweat', note: 'Variable' },
    ],
    refs: [HMDB, FDC],
  },

  potassium: {
    key: 'potassium', title: 'Potassium', kind: 'Electrolyte · main intracellular cation',
    summary: 'About 98 % of the body\'s potassium is inside cells. The ratio of potassium inside to outside sets the electrical charge across every membrane, so blood levels are held within a narrow range to keep the heart beating normally.',
    steps: [
      { organ: 'smallIntestine', title: 'Passive absorption', time: '0.5–3 h', text: 'About 85–90 % of dietary potassium is absorbed, mostly by passive diffusion.', out: ['potassium'] },
      { organ: 'cells', title: 'Shifted into cells', time: 'minutes', text: 'Insulin and adrenaline (through β2 receptors) speed up the Na⁺/K⁺-ATPase and move potassium into cells. This buffers the blood after a meal.', out: ['potassium'] },
      { organ: 'heart', title: 'Cardiac rhythm', time: 'continuous', text: 'Plasma potassium of 3.5–5.0 mmol/L keeps the heart\'s resting potential stable. Values too high or too low trigger arrhythmias.', out: ['potassium'] },
      { organ: 'kidneys', title: 'Aldosterone-driven secretion', time: 'hours', text: 'About 90 % of intake is excreted in urine. Aldosterone drives secretion in the collecting duct, and a high potassium intake also helps the body excrete sodium.', out: ['potassium'] },
      { organ: 'largeIntestine', title: 'Fecal share', time: '1–2 days', text: 'About 10 % leaves in feces.', out: ['potassium'] },
    ],
    end: [
      { m: 'potassium', route: 'urine', note: '~90 %' },
      { m: 'potassium', route: 'feces', note: '~10 %' },
    ],
    refs: [ods('Potassium'), HMDB],
  },

  calcium: {
    key: 'calcium', title: 'Calcium', kind: 'Mineral · 99 % in bone',
    summary: 'Only about 25–35 % of dietary calcium is absorbed, more when intake is low and vitamin D status is good. Nearly all of it ends up in bone as hydroxyapatite. Parathyroid hormone and calcitriol hold blood calcium within a tight range, because nerves, muscles and blood clotting depend on it.',
    steps: [
      { organ: 'stomach', title: 'Acid solubilisation', time: '0–2 h', text: 'Stomach acid frees calcium from its salts. Calcium carbonate supplements need acid; calcium citrate does not.', out: ['calcium'] },
      { organ: 'smallIntestine', title: 'Active & passive uptake', time: '1–4 h', text: 'In the duodenum, calcitriol drives active transport through the cell (TRPV6, calbindin-D9k, PMCA1b). Lower down, calcium passes passively between cells. Oxalate (in spinach) and phytate (in bran) bind calcium and block absorption.', enzymes: ['TRPV6', 'Calbindin-D9k', 'PMCA1b'], out: ['calcium'] },
      { organ: 'blood', title: 'Tight hormonal control', time: 'continuous', text: 'Blood calcium is about 2.2–2.6 mmol/L, half of it ionised. When it drops, PTH releases calcium from bone and increases calcitriol production; calcitonin works the other way.', out: ['calcium', 'calcitriol'] },
      { organ: 'bone', title: 'Hydroxyapatite', time: 'weeks–years', text: 'Osteoblasts deposit calcium as Ca₁₀(PO₄)₆(OH)₂ and osteoclasts resorb it. About 10 % of the adult skeleton is replaced each year.', out: ['hydroxyapatite'] },
      { organ: 'muscle', title: 'Contraction & signalling', time: 'milliseconds', text: 'Calcium released from the sarcoplasmic reticulum binds troponin and starts muscle contraction. It also triggers neurotransmitter release and blood clotting (factor IV).', out: ['calcium'] },
      { organ: 'kidneys', title: 'Reabsorb or excrete', time: 'hours', text: 'The kidneys reabsorb about 98 % of filtered calcium; PTH increases that. Calcium that is excreted can combine with oxalate to form kidney stones.', out: ['calcium', 'oxalate'] },
    ],
    end: [
      { m: 'calcium', route: 'feces', note: 'Unabsorbed calcium plus calcium from gut secretions' },
      { m: 'calcium', route: 'urine', note: '~100–250 mg/day' },
      { m: 'hydroxyapatite', route: 'stored', note: '~1 kg in the adult skeleton' },
      { m: 'calcium', route: 'sweat', note: 'Small amount' },
    ],
    refs: [ods('Calcium'), HMDB],
  },

  iron: {
    key: 'iron', title: 'Iron', kind: 'Trace mineral · oxygen transport',
    summary: 'The body has no active way to excrete iron, so it controls iron at the point of absorption through the liver hormone hepcidin. Heme iron from meat is absorbed far better than non-heme iron from plants. Most iron sits in hemoglobin and is recycled from old red cells.',
    steps: [
      { organ: 'stomach', title: 'Acid & vitamin C', time: '0–2 h', text: 'Acid and vitamin C keep non-heme iron soluble and reduce Fe³⁺ to Fe²⁺. Tea polyphenols, phytate and calcium reduce absorption.', out: ['iron', 'ascorbicacid'] },
      { organ: 'smallIntestine', title: 'DMT1 & heme uptake', time: '1–4 h', text: 'In the duodenum, DcytB reduces iron and DMT1 imports it. Heme is absorbed whole and heme oxygenase frees the iron inside the cell. Typical absorption is 15–35 % for heme iron and 2–20 % for non-heme iron.', enzymes: ['DcytB', 'DMT1', 'Heme oxygenase-1'], out: ['iron'] },
      { organ: 'liver', title: 'Hepcidin gatekeeper', time: 'hours', text: 'When iron stores are full, or during inflammation, the liver secretes hepcidin. Hepcidin destroys ferroportin, the only iron exporter, so iron stays in enterocytes and is lost when they shed. The liver also stores iron as ferritin.', out: ['ferritin', 'hepcidin'] },
      { organ: 'blood', title: 'Transferrin transport', time: 'continuous', text: 'Hephaestin oxidises iron back to Fe³⁺, which then binds transferrin. Cells take it up through transferrin receptor 1.', out: ['transferrin'] },
      { organ: 'bone', title: 'Marrow → hemoglobin', time: 'days', text: 'About 70 % of body iron is in hemoglobin. Bone marrow makes around 2 million red cells per second, each packed with heme.', out: ['heme', 'hemoglobin'] },
      { organ: 'muscle', title: 'Myoglobin & cytochromes', time: 'continuous', text: 'Myoglobin stores oxygen in muscle. Iron–sulfur clusters and cytochromes run the electron transport chain in mitochondria.', out: ['heme'] },
      { organ: 'liver', title: 'Red-cell recycling', time: '~120 days', text: 'Macrophages break down old red cells and recover about 20–25 mg of iron a day. The heme is turned into biliverdin and then bilirubin, which the liver conjugates and sends into bile.', enzymes: ['Heme oxygenase', 'Biliverdin reductase', 'UGT1A1'], out: ['biliverdin', 'bilirubin'] },
      { organ: 'largeIntestine', title: 'Pigment waste', time: '1–2 days', text: 'Gut bacteria convert bilirubin to urobilinogen. Most becomes stercobilin, which colours feces brown; some is reabsorbed and leaves as urobilin, which colours urine yellow. The body loses only about 1–2 mg of iron a day, through shed cells and bleeding.', out: ['stercobilin', 'urobilin'] },
    ],
    end: [
      { m: 'stercobilin', route: 'feces', note: 'Heme breakdown pigment' },
      { m: 'urobilin', route: 'urine', note: 'Heme breakdown pigment' },
      { m: 'iron', route: 'feces', note: 'Unabsorbed iron and shed enterocytes' },
      { m: 'ferritin', route: 'stored', note: 'Liver, spleen and marrow (~1 g in men)' },
      { m: 'hemoglobin', route: 'used', note: '~2.5 g of body iron' },
    ],
    refs: [ods('Iron'), HMDB],
  },

  magnesium: {
    key: 'magnesium', title: 'Magnesium', kind: 'Mineral · enzyme cofactor',
    summary: 'Magnesium is a cofactor for more than 300 enzymes. Every reaction that uses ATP actually uses Mg-ATP. About 30–40 % of intake is absorbed, and the kidneys fine-tune how much is kept.',
    steps: [
      { organ: 'smallIntestine', title: 'Paracellular + TRPM6/7', time: '1–6 h', text: 'Most magnesium passes between cells in the ileum. TRPM6/7 channels carry some through the cells, especially in the colon when intake is low.', enzymes: ['TRPM6', 'TRPM7'], out: ['magnesium'] },
      { organ: 'bone', title: '50–60 % in bone', time: 'weeks', text: 'Bone holds a large magnesium reserve that exchanges slowly with the blood.', out: ['magnesium'] },
      { organ: 'cells', title: 'Mg-ATP & 300+ enzymes', time: 'continuous', text: 'Magnesium stabilises ATP, DNA and RNA, and is needed by kinases, by glycolytic enzymes and for DNA replication. It also acts as a natural calcium channel blocker.', out: ['atp'] },
      { organ: 'muscle', title: 'Muscle relaxation', time: 'continuous', text: 'Magnesium competes with calcium and helps muscle relax after contraction. Deficiency causes cramps and tremor.', out: ['magnesium'] },
      { organ: 'kidneys', title: 'Thick ascending limb', time: 'hours', text: 'About 95 % of filtered magnesium is reabsorbed, mostly in the loop of Henle. The excess is excreted in urine.', out: ['magnesium'] },
    ],
    end: [
      { m: 'magnesium', route: 'urine', note: 'Main regulated route' },
      { m: 'magnesium', route: 'feces', note: 'Unabsorbed ~60 %' },
      { m: 'magnesium', route: 'stored', note: 'Bone and muscle' },
    ],
    refs: [ods('Magnesium'), HMDB],
  },

  phosphorus: {
    key: 'phosphorus', title: 'Phosphorus', kind: 'Mineral · ATP & bone',
    summary: 'Phosphate is in ATP, DNA, RNA, phospholipids and bone mineral. It is absorbed efficiently (55–70 %). The hormones FGF23 and PTH tell the kidneys how much to excrete.',
    steps: [
      { organ: 'smallIntestine', title: 'NaPi-IIb uptake', time: '1–4 h', text: 'Phosphate is absorbed through the cells (NaPi-IIb, boosted by calcitriol) and between them. Phytate phosphorus in grains is poorly absorbed because humans lack phytase.', enzymes: ['NaPi-IIb', 'Alkaline phosphatase'], out: ['phosphate'] },
      { organ: 'bone', title: '85 % in hydroxyapatite', time: 'weeks–years', text: 'Phosphate and calcium crystallise together as bone mineral.', out: ['hydroxyapatite'] },
      { organ: 'cells', title: 'Energy & information', time: 'continuous', text: 'Phosphate forms the high-energy bonds of ATP and the backbone of DNA and RNA. It is also in phospholipid membranes, 2,3-BPG in red cells, and the phosphorylation signals that switch proteins on and off.', out: ['atp', 'phosphatidylcholine'] },
      { organ: 'kidneys', title: 'FGF23 / PTH control', time: 'hours', text: 'FGF23 from bone and PTH both remove NaPi-IIa transporters from the proximal tubule, so more phosphate is excreted.', out: ['phosphate'] },
    ],
    end: [
      { m: 'phosphate', route: 'urine', note: 'Main regulated route (~2/3)' },
      { m: 'phosphate', route: 'feces', note: '~1/3, including phytate phosphorus' },
      { m: 'hydroxyapatite', route: 'stored', note: 'Bone' },
    ],
    refs: [ods('Phosphorus'), HMDB],
  },

  zinc: {
    key: 'zinc', title: 'Zinc', kind: 'Trace mineral · catalytic & structural',
    summary: 'Zinc is part of about 10 % of all human proteins, including about 300 enzymes and the zinc-finger proteins that regulate genes. The body has no dedicated zinc store, so it depends on a steady supply. Losses go mainly into feces through pancreatic secretions.',
    steps: [
      { organ: 'smallIntestine', title: 'ZIP4 import', time: '1–4 h', text: 'ZIP4 transporters import zinc freed by digestion. Phytate binds zinc strongly and is the main thing blocking absorption from plant foods.', enzymes: ['ZIP4', 'ZnT1', 'Metallothionein'], out: ['zinc'] },
      { organ: 'liver', title: 'Albumin & metallothionein', time: 'hours', text: 'Zinc travels bound to albumin. The liver holds a small exchangeable pool on metallothionein, which increases during infection.', out: ['zinc'] },
      { organ: 'cells', title: 'Enzymes & zinc fingers', time: 'continuous', text: 'Zinc is the catalytic metal in carbonic anhydrase, alcohol dehydrogenase, Cu/Zn-SOD and DNA polymerases. It also holds the shape of zinc-finger transcription factors. T-cell immunity, taste and wound healing all depend on it.', out: ['zinc'] },
      { organ: 'pancreas', title: 'Enteropancreatic loop', time: 'hours', text: 'The pancreas secretes zinc into the gut with digestive juice. How much is reabsorbed is the main way the body balances zinc.', out: ['zinc'] },
      { organ: 'largeIntestine', title: 'Fecal excretion', time: '1–2 days', text: 'Most zinc leaves in feces. Urine and sweat carry only small amounts.', out: ['zinc'] },
    ],
    end: [
      { m: 'zinc', route: 'feces', note: 'Main route' },
      { m: 'zinc', route: 'urine', note: 'About 0.5 mg/day' },
      { m: 'zinc', route: 'sweat', note: 'Small' },
    ],
    refs: [ods('Zinc'), HMDB],
  },

  // ───────────────────────────────── VITAMINS ─────────────────────────────────
  vitA: {
    key: 'vitA', title: 'Vitamin A', kind: 'Fat-soluble vitamin',
    summary: 'Vitamin A comes preformed as retinyl esters from animal foods, or as provitamin A carotenoids such as β-carotene from plants. The body turns it into retinal, which lets the eye see, and retinoic acid, which switches genes on and off. The liver stores up to a year\'s supply.',
    steps: [
      { organ: 'smallIntestine', title: 'Micelle uptake & β-carotene cleavage', time: '1–5 h', text: 'Retinyl esters are hydrolysed to retinol. In the enterocyte, BCO1 cleaves β-carotene into retinal, which is reduced to retinol. Fat in the meal is needed for absorption.', enzymes: ['BCO1', 'LRAT'], out: ['retinol', 'betacarotene'] },
      { organ: 'lymph', title: 'Chylomicron transport', time: '2–6 h', text: 'Retinol is re-esterified and carried in chylomicrons through the lymph.', out: ['chylomicron'] },
      { organ: 'liver', title: 'Stellate-cell storage', time: 'months', text: 'Hepatic stellate cells hold 80–90 % of the body\'s vitamin A as retinyl esters. The liver releases it bound to RBP4 and transthyretin.', out: ['retinol'] },
      { organ: 'eyes', title: 'Vision cycle', time: 'milliseconds', text: 'In the retina, retinol becomes 11-cis-retinal, which binds opsin to form rhodopsin. A photon flips it to all-trans, which starts the signal of sight.', out: ['retinal'] },
      { organ: 'cells', title: 'Retinoic acid → genes', time: 'hours', text: 'Retinoic acid binds RAR/RXR nuclear receptors, which control genes for epithelial integrity, immune function and embryonic development.', out: ['retinoicacid'] },
      { organ: 'kidneys', title: 'Catabolism & excretion', time: 'days', text: 'CYP26 enzymes oxidise retinoic acid. Its glucuronides leave in bile (feces) and urine.', enzymes: ['CYP26A1/B1'], out: ['retinoicacid'] },
    ],
    end: [
      { m: 'retinoicacid', route: 'urine', note: 'As oxidised metabolites and glucuronides' },
      { m: 'retinoicacid', route: 'feces', note: 'Via bile' },
      { m: 'retinol', route: 'stored', note: 'Liver stellate cells' },
    ],
    refs: [ods('VitaminA'), HMDB],
  },

  vitC: {
    key: 'vitC', title: 'Vitamin C', kind: 'Water-soluble vitamin',
    summary: 'Humans lost the enzyme to make ascorbate (GULO) millions of years ago. Vitamin C is a cofactor for building collagen, carnitine and noradrenaline, and it is the main water-soluble antioxidant. Absorption becomes less efficient at high doses, and the kidneys excrete the excess.',
    steps: [
      { organ: 'smallIntestine', title: 'SVCT1 transport', time: '0.5–3 h', text: 'The sodium-dependent transporter SVCT1 absorbs 70–90 % of intakes between 30 and 180 mg, but less than 50 % of doses above 1 g. Dehydroascorbate enters through GLUT transporters.', enzymes: ['SVCT1', 'GLUT1/3'], out: ['ascorbicacid'] },
      { organ: 'blood', title: 'Plasma saturation', time: 'hours', text: 'Plasma vitamin C levels off at about 70–80 µmol/L at intakes around 200 mg/day.', out: ['ascorbicacid'] },
      { organ: 'skin', title: 'Collagen hydroxylation', time: 'days', text: 'Prolyl and lysyl hydroxylases need vitamin C to stabilise the collagen triple helix. Without it, collagen weakens, which is what happens in scurvy.', enzymes: ['Prolyl 4-hydroxylase', 'Lysyl hydroxylase'], out: ['hydroxyproline'] },
      { organ: 'cells', title: 'Cofactor & antioxidant', time: 'continuous', text: 'Vitamin C is needed to make carnitine and noradrenaline (by dopamine β-hydroxylase). It also donates electrons to neutralise radicals and recharge vitamin E, becoming dehydroascorbate in the process.', enzymes: ['Dopamine β-hydroxylase'], out: ['dehydroascorbicacid', 'norepinephrine', 'carnitine'] },
      { organ: 'kidneys', title: 'Threshold excretion', time: '2–12 h', text: 'Above saturation, extra ascorbate spills into urine unchanged. Some is broken down to oxalate, which is why megadoses can raise kidney-stone risk.', out: ['ascorbicacid', 'oxalate'] },
    ],
    end: [
      { m: 'ascorbicacid', route: 'urine', note: 'Excess above saturation' },
      { m: 'oxalate', route: 'urine', note: 'Breakdown product' },
    ],
    refs: [ods('VitaminC'), HMDB],
  },

  vitD: {
    key: 'vitD', title: 'Vitamin D', kind: 'Fat-soluble vitamin / prohormone',
    summary: 'Vitamin D comes from food (D₂ or D₃) or from skin exposed to UVB. Either way it needs two hydroxylations, first in the liver and then in the kidney, before it becomes calcitriol, the hormone that tells the gut to absorb calcium and phosphate.',
    steps: [
      { organ: 'smallIntestine', title: 'Micelles & chylomicrons', time: '1–5 h', text: 'Vitamin D is absorbed with dietary fat and carried in chylomicrons. Skin makes D₃ separately, when UVB converts 7-dehydrocholesterol.', out: ['cholecalciferol'] },
      { organ: 'liver', title: '25-hydroxylation', time: 'hours–days', text: 'CYP2R1 makes calcidiol (25(OH)D). This is the main circulating form, with a half-life of about 2–3 weeks, and the one blood tests measure.', enzymes: ['CYP2R1'], out: ['calcidiol'] },
      { organ: 'kidneys', title: '1α-hydroxylation', time: 'hours', text: 'CYP27B1 makes calcitriol (1,25(OH)₂D), the active hormone. PTH increases its production; FGF23 and high phosphate reduce it.', enzymes: ['CYP27B1'], out: ['calcitriol'] },
      { organ: 'smallIntestine', title: 'VDR → calcium uptake', time: 'hours', text: 'Calcitriol binds VDR in enterocytes and increases TRPV6 and calbindin, so more calcium and phosphate are absorbed.', out: ['calcium'] },
      { organ: 'bone', title: 'Mineralisation', time: 'weeks', text: 'Calcitriol supports bone remodelling and mineralisation. Deficiency causes rickets in children and osteomalacia in adults.', out: ['hydroxyapatite'] },
      { organ: 'adipose', title: 'Fat storage', time: 'months', text: 'Fat tissue holds a slowly released reserve of vitamin D, which is why people with obesity often need higher intakes.', out: ['cholecalciferol'] },
      { organ: 'liver', title: 'CYP24A1 inactivation', time: 'days', text: 'CYP24A1 inactivates calcitriol to calcitroic acid, which is excreted mainly in bile.', enzymes: ['CYP24A1'], out: ['calcitroicacid'] },
    ],
    end: [
      { m: 'calcitroicacid', route: 'feces', note: 'Via bile' },
      { m: 'calcidiol', route: 'stored', note: 'Circulating reserve' },
      { m: 'cholecalciferol', route: 'stored', note: 'Adipose tissue' },
    ],
    refs: [ods('VitaminD'), HMDB],
  },

  vitE: {
    key: 'vitE', title: 'Vitamin E', kind: 'Fat-soluble antioxidant',
    summary: 'Of the eight forms of vitamin E, the body keeps mostly RRR-α-tocopherol, which a liver protein selects. It sits in membranes and stops lipid peroxidation chain reactions.',
    steps: [
      { organ: 'smallIntestine', title: 'Absorbed with fat', time: '1–5 h', text: 'Vitamin E is absorbed in micelles with dietary fat (absorption is variable, roughly 10–80 %) and packaged into chylomicrons.', out: ['tocopherol', 'chylomicron'] },
      { organ: 'lymph', title: 'Chylomicron route', time: '2–6 h', text: 'Vitamin E reaches the liver in chylomicron remnants.', out: ['chylomicron'] },
      { organ: 'liver', title: 'α-TTP selection', time: 'hours', text: 'α-Tocopherol transfer protein loads α-tocopherol into VLDL. Other forms, such as γ-tocopherol and the tocotrienols, are broken down instead.', enzymes: ['α-TTP'], out: ['tocopherol'] },
      { organ: 'cells', title: 'Membrane antioxidant', time: 'continuous', text: 'Vitamin E gives a hydrogen atom to lipid peroxyl radicals, which ends the chain reaction. Vitamin C then regenerates it.', out: ['tocopherol'] },
      { organ: 'liver', title: 'ω-hydroxylation', time: 'days', text: 'CYP4F2 shortens the side chain to make carboxychromanols and finally α-CEHC.', enzymes: ['CYP4F2'], out: ['acehc'] },
    ],
    end: [
      { m: 'acehc', route: 'urine', note: 'Water-soluble end metabolite' },
      { m: 'tocopherol', route: 'feces', note: 'Unabsorbed vitamin E plus vitamin E in bile' },
      { m: 'tocopherol', route: 'stored', note: 'Adipose tissue and membranes' },
    ],
    refs: [ods('VitaminE'), HMDB],
  },

  vitK: {
    key: 'vitK', title: 'Vitamin K', kind: 'Fat-soluble vitamin',
    summary: 'Phylloquinone (K₁) from leafy greens and menaquinones (K₂) from fermented foods and gut bacteria let the enzyme γ-glutamyl carboxylase activate clotting factors and bone proteins. Each molecule is recycled thousands of times.',
    steps: [
      { organ: 'smallIntestine', title: 'Micellar absorption', time: '1–5 h', text: 'Vitamin K is absorbed with dietary fat; absorption from leafy greens is low (about 5–15 %).', out: ['phylloquinone', 'chylomicron'] },
      { organ: 'liver', title: 'Activating clotting factors', time: 'hours', text: 'γ-Glutamyl carboxylase activates clotting factors II, VII, IX and X and proteins C and S. Vitamin K epoxide reductase (VKORC1, the enzyme warfarin blocks) recycles the vitamin.', enzymes: ['GGCX', 'VKORC1'], out: ['phylloquinone'] },
      { organ: 'bone', title: 'Osteocalcin', time: 'days', text: 'Vitamin K activates osteocalcin in bone and matrix Gla protein in blood vessels, which helps keep calcium out of artery walls.', out: ['menaquinone4'] },
      { organ: 'cells', title: 'Conversion to MK-4', time: 'days', text: 'Tissues convert phylloquinone into menaquinone-4 using the enzyme UBIAD1.', enzymes: ['UBIAD1'], out: ['menaquinone4'] },
      { organ: 'liver', title: 'Catabolism', time: 'days', text: 'The side chain is shortened, and the products are conjugated and excreted in bile and urine.', out: ['phylloquinone'] },
    ],
    end: [
      { m: 'phylloquinone', route: 'feces', note: 'Most excretion via bile' },
      { m: 'phylloquinone', route: 'urine', note: 'As shortened, conjugated metabolites' },
    ],
    microbes: 'Gut bacteria make menaquinones (MK-7 to MK-13), but it is unclear how much of these the body absorbs.',
    refs: [ods('VitaminK'), HMDB, MIMEDB],
  },

  thiamin: {
    key: 'thiamin', title: 'Thiamin (B1)', kind: 'Water-soluble vitamin',
    summary: 'Thiamin pyrophosphate (TPP) is the cofactor that lets the body burn carbohydrates and branched-chain amino acids. The body stores only about 30 mg, so deficiency (beriberi, Wernicke encephalopathy) can develop within weeks.',
    steps: [
      { organ: 'smallIntestine', title: 'THTR1/2 transporters', time: '1–4 h', text: 'The THTR1 and THTR2 transporters absorb thiamin. Alcohol inhibits this step.', enzymes: ['THTR1', 'THTR2'], out: ['thiamine'] },
      { organ: 'cells', title: 'Activated to TPP', time: 'hours', text: 'Thiamin pyrophosphokinase adds two phosphates to make thiamin pyrophosphate.', enzymes: ['Thiamin pyrophosphokinase'], out: ['tpp'] },
      { organ: 'brain', title: 'Glucose-dependent brain', time: 'continuous', text: 'TPP is needed by pyruvate dehydrogenase, α-ketoglutarate dehydrogenase and transketolase. The brain runs on glucose, so it is the first organ to fail when thiamin runs out.', enzymes: ['Pyruvate dehydrogenase', 'α-KGDH', 'Transketolase', 'BCKDH'], out: ['acetylcoa'] },
      { organ: 'kidneys', title: 'Urinary excretion', time: 'hours', text: 'Excess thiamin and its acid breakdown products are excreted in urine.', out: ['thiamine'] },
    ],
    end: [
      { m: 'thiamine', route: 'urine', note: 'Excess and breakdown products' },
      { m: 'tpp', route: 'used', note: 'Body pool ~30 mg; half-life about 1–3 weeks' },
    ],
    refs: [ods('Thiamin'), HMDB],
  },

  riboflavin: {
    key: 'riboflavin', title: 'Riboflavin (B2)', kind: 'Water-soluble vitamin',
    summary: 'Riboflavin becomes FMN and FAD, the flavin cofactors used by the electron transport chain, fatty-acid oxidation and many redox enzymes. The excess is what turns urine bright yellow.',
    steps: [
      { organ: 'smallIntestine', title: 'Release & RFVT3 uptake', time: '1–4 h', text: 'FAD and FMN from food are hydrolysed to free riboflavin, which the RFVT3 transporter absorbs.', enzymes: ['RFVT3', 'FAD pyrophosphatase'], out: ['riboflavin'] },
      { organ: 'cells', title: '→ FMN → FAD', time: 'hours', text: 'Riboflavin kinase makes FMN, and FAD synthetase turns FMN into FAD.', enzymes: ['Riboflavin kinase', 'FAD synthetase'], out: ['fmn', 'fad'] },
      { organ: 'cells', title: 'Flavoproteins at work', time: 'continuous', text: 'Flavins are cofactors for complex I and II of the respiratory chain, acyl-CoA dehydrogenases, glutathione reductase and MTHFR. They also help activate vitamin B6 and folate.', out: ['fad', 'atp'] },
      { organ: 'kidneys', title: 'Yellow urine', time: '2–8 h', text: 'Unused riboflavin is excreted within hours and turns urine fluorescent yellow.', out: ['riboflavin'] },
    ],
    end: [{ m: 'riboflavin', route: 'urine', note: 'Fluorescent yellow' }],
    refs: [ods('Riboflavin'), HMDB],
  },

  niacin: {
    key: 'niacin', title: 'Niacin (B3)', kind: 'Water-soluble vitamin',
    summary: 'Nicotinic acid and nicotinamide are made into NAD⁺ and NADP⁺, the electron carriers used in more than 400 reactions. The body can also make niacin from tryptophan; about 60 mg of tryptophan gives 1 mg of niacin.',
    steps: [
      { organ: 'smallIntestine', title: 'Absorption', time: '0.5–3 h', text: 'Niacin is absorbed quickly in the stomach and small intestine.', out: ['nicotinamide'] },
      { organ: 'liver', title: 'NAD⁺ synthesis', time: 'hours', text: 'Nicotinic acid enters NAD⁺ synthesis through the Preiss–Handler pathway, and nicotinamide through the salvage pathway (NAMPT). The liver can also make NAD⁺ from tryptophan through the kynurenine pathway.', enzymes: ['NAMPT', 'NMNAT', 'NAPRT'], out: ['nad'] },
      { organ: 'cells', title: 'Redox & signalling', time: 'continuous', text: 'NAD⁺ and NADH carry electrons in glycolysis, the citric acid cycle and β-oxidation. NADPH powers fat synthesis and antioxidant defence. NAD⁺ is also used up by sirtuins, PARPs (which repair DNA) and CD38.', out: ['nad', 'atp'] },
      { organ: 'liver', title: 'Methylation', time: 'hours', text: 'NNMT methylates surplus nicotinamide to N1-methylnicotinamide, which is then oxidised to 2-PY and 4-PY.', enzymes: ['NNMT', 'Aldehyde oxidase'], out: ['mnam'] },
      { organ: 'kidneys', title: 'Excretion', time: 'hours', text: 'N1-methylnicotinamide and the pyridones leave in urine.', out: ['mnam'] },
    ],
    end: [{ m: 'mnam', route: 'urine', note: 'Main metabolite' }],
    refs: [ods('Niacin'), HMDB],
  },

  vitB6: {
    key: 'vitB6', title: 'Vitamin B6', kind: 'Water-soluble vitamin',
    summary: 'Pyridoxal 5′-phosphate (PLP), the active form of vitamin B6, is a cofactor for about 140 reactions, especially amino-acid transamination and the synthesis of serotonin, dopamine, GABA and heme. Muscle holds most of the body\'s B6, bound to glycogen phosphorylase.',
    steps: [
      { organ: 'smallIntestine', title: 'Dephosphorylate & absorb', time: '1–4 h', text: 'Phosphatases strip the phosphate from food B6, and the jejunum absorbs pyridoxine, pyridoxal and pyridoxamine passively.', out: ['pyridoxine'] },
      { organ: 'liver', title: '→ PLP', time: 'hours', text: 'Pyridoxal kinase and PNPO (an enzyme that needs FMN) make PLP, which travels in blood bound to albumin.', enzymes: ['Pyridoxal kinase', 'PNPO'], out: ['plp'] },
      { organ: 'brain', title: 'Neurotransmitters', time: 'continuous', text: 'PLP-dependent decarboxylases make serotonin, dopamine, GABA and histamine.', enzymes: ['AADC', 'GAD'], out: ['serotonin', 'dopamine', 'gaba'] },
      { organ: 'muscle', title: 'Glycogen phosphorylase', time: 'continuous', text: 'About 70–80 % of body B6 sits in muscle as the cofactor of glycogen phosphorylase.', out: ['plp'] },
      { organ: 'kidneys', title: '4-Pyridoxic acid', time: 'hours', text: 'Aldehyde oxidase converts pyridoxal to 4-pyridoxic acid, which is excreted in urine.', enzymes: ['Aldehyde oxidase'], out: ['pyridoxicacid'] },
    ],
    end: [{ m: 'pyridoxicacid', route: 'urine', note: 'Main end product' }],
    refs: [ods('VitaminB6'), HMDB],
  },

  folate: {
    key: 'folate', title: 'Folate (B9)', kind: 'Water-soluble vitamin',
    summary: 'Folate carries one-carbon units for building DNA (thymidylate and purines) and for recycling homocysteine to methionine, which provides methyl groups for DNA, proteins and neurotransmitters. Folic acid (in supplements) is absorbed better than folate from food, which is what the "DFE" in dietary folate equivalents accounts for.',
    steps: [
      { organ: 'smallIntestine', title: 'Deconjugate & absorb', time: '1–4 h', text: 'Glutamate carboxypeptidase II trims polyglutamate food folate to the monoglutamate form, which PCFT absorbs in the jejunum.', enzymes: ['GCPII', 'PCFT', 'DHFR'], out: ['folicacid'] },
      { organ: 'liver', title: '→ 5-methyl-THF', time: 'hours', text: 'Folate is reduced and methylated to 5-methyltetrahydrofolate, the main circulating form. The liver holds about half of the body\'s folate.', enzymes: ['DHFR', 'MTHFR'], out: ['mthf', 'thf'] },
      { organ: 'bone', title: 'DNA synthesis in marrow', time: 'days', text: 'Thymidylate synthase uses methylene-THF to make thymidine. Without enough folate, dividing marrow cells grow large but cannot divide properly (megaloblastic anemia).', enzymes: ['Thymidylate synthase'], out: ['thf'] },
      { organ: 'cells', title: 'Methionine cycle', time: 'continuous', text: 'Methionine synthase, which needs B12, moves a methyl group from 5-MTHF onto homocysteine to make methionine and then SAM. Low folate makes homocysteine rise.', enzymes: ['Methionine synthase', 'MAT'], out: ['methionine', 'sam', 'homocysteine'] },
      { organ: 'kidneys', title: 'Excretion', time: 'days', text: 'Folate breakdown products (p-aminobenzoylglutamate and its acetylated form) leave in urine, and some folate leaves in bile.', out: ['folicacid'] },
    ],
    end: [
      { m: 'folicacid', route: 'urine', note: 'Breakdown products' },
      { m: 'mthf', route: 'stored', note: 'Liver ~50 % of body folate' },
    ],
    refs: [ods('Folate'), HMDB],
  },

  vitB12: {
    key: 'vitB12', title: 'Vitamin B12', kind: 'Water-soluble vitamin (cobalamin)',
    summary: 'B12 has the most complicated absorption route of any vitamin. It is handed from protein to haptocorrin to intrinsic factor before the terminal ileum can take it up. Only bacteria can make it, so it comes from animal foods or supplements. The liver keeps a reserve that lasts years.',
    steps: [
      { organ: 'stomach', title: 'Release & haptocorrin', time: '0–2 h', text: 'Acid and pepsin free B12 from food proteins. It then binds haptocorrin from saliva, and parietal cells release intrinsic factor.', enzymes: ['Pepsin', 'Haptocorrin', 'Intrinsic factor'], out: ['cobalamin'] },
      { organ: 'smallIntestine', title: 'IF hand-off & ileal uptake', time: '2–6 h', text: 'Pancreatic proteases break down haptocorrin, and B12 binds intrinsic factor. The cubam receptor in the terminal ileum takes up the IF–B12 complex.', enzymes: ['Trypsin', 'Cubilin/amnionless'], out: ['cobalamin'] },
      { organ: 'blood', title: 'Transcobalamin', time: 'hours', text: 'Transcobalamin II (holoTC) delivers B12 to cells through the CD320 receptor.', out: ['cobalamin'] },
      { organ: 'cells', title: 'Two cofactors', time: 'continuous', text: 'Methylcobalamin lets methionine synthase recycle homocysteine. Adenosylcobalamin lets methylmalonyl-CoA mutase turn odd-chain fatty acids and some amino acids into succinyl-CoA. Deficiency raises methylmalonic acid and homocysteine.', enzymes: ['Methionine synthase', 'Methylmalonyl-CoA mutase'], out: ['methionine', 'mma', 'succinylcoa'] },
      { organ: 'liver', title: '2–5 mg reserve', time: 'years', text: 'The liver stores enough B12 for 3–5 years, and bile B12 is efficiently reabsorbed.', out: ['cobalamin'] },
      { organ: 'brain', title: 'Myelin maintenance', time: 'months', text: 'Long-term deficiency damages myelin and causes subacute combined degeneration of the spinal cord.', out: ['sam'] },
    ],
    end: [
      { m: 'cobalamin', route: 'feces', note: 'Biliary losses not reabsorbed' },
      { m: 'cobalamin', route: 'stored', note: 'Liver 2–5 mg' },
      { m: 'mma', route: 'urine', note: 'Rises in deficiency (diagnostic marker)' },
    ],
    refs: [ods('VitaminB12'), HMDB],
  },

  choline: {
    key: 'choline', title: 'Choline', kind: 'Essential nutrient',
    summary: 'Choline is used to make phosphatidylcholine membranes, the neurotransmitter acetylcholine, and the methyl donor betaine. Gut microbes turn unabsorbed choline into trimethylamine, which the liver oxidises to TMAO.',
    steps: [
      { organ: 'smallIntestine', title: 'Absorption', time: '1–4 h', text: 'Phospholipase A₂ releases lysophosphatidylcholine from phosphatidylcholine, and free choline is absorbed by transporters.', enzymes: ['Phospholipase A₂', 'CTL1'], out: ['choline', 'phosphatidylcholine'] },
      { organ: 'liver', title: 'PC synthesis & VLDL export', time: 'hours', text: 'The CDP-choline (Kennedy) pathway makes phosphatidylcholine, which the liver needs to export fat as VLDL. Choline deficiency causes fatty liver.', enzymes: ['CCT', 'PEMT'], out: ['phosphocholine', 'phosphatidylcholine'] },
      { organ: 'liver', title: 'Betaine methyl donation', time: 'hours', text: 'Choline is oxidised to betaine, and BHMT uses betaine to remethylate homocysteine to methionine.', enzymes: ['Choline dehydrogenase', 'BHMT'], out: ['betaine', 'methionine'] },
      { organ: 'brain', title: 'Acetylcholine', time: 'continuous', text: 'Choline acetyltransferase makes acetylcholine, which carries signals for memory, muscle activation and parasympathetic control.', enzymes: ['ChAT'], out: ['acetylcholine'] },
      { organ: 'largeIntestine', title: 'Microbial TMA', time: '4–24 h', text: 'Gut bacteria with CutC/D enzymes split unabsorbed choline (and carnitine) into trimethylamine.', enzymes: ['CutC/D (bacterial)'], out: ['tma'] },
      { organ: 'liver', title: 'FMO3 → TMAO', time: 'hours', text: 'FMO3 oxidises trimethylamine to TMAO. In observational studies, high plasma TMAO is linked to cardiovascular risk.', enzymes: ['FMO3'], out: ['tmao'] },
      { organ: 'kidneys', title: 'Excretion', time: 'hours', text: 'TMAO and betaine leave in urine.', out: ['tmao', 'betaine'] },
    ],
    end: [
      { m: 'tmao', route: 'urine', note: 'Microbe–liver co-metabolite' },
      { m: 'betaine', route: 'urine', note: 'Small fraction' },
      { m: 'phosphatidylcholine', route: 'stored', note: 'Cell membranes' },
    ],
    microbes: 'Bacteria with cutC/D, including some Clostridia and Proteobacteria, convert choline to trimethylamine.',
    refs: [ods('Choline'), HMDB, MIMEDB],
  },
};

/** Alias some nutrient keys to the journeys above. */
export function pathwayFor(key: string): Pathway | undefined {
  return PATHWAYS[key];
}

export const ROUTE_LABEL: Record<Route, string> = {
  exhaled: 'Exhaled',
  urine: 'Urine',
  feces: 'Feces',
  sweat: 'Sweat & skin',
  stored: 'Stored',
  used: 'Used up',
};
