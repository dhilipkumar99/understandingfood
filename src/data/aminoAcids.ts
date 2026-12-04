// What happens to each amino acid released by protein digestion.
// "glucogenic" carbon skeletons can become glucose; "ketogenic" ones become acetyl-CoA/ketones.

export interface AminoFate {
  key: string; // nutrient key in NUTRIENTS
  name: string;
  m: string; // metabolite key
  status: 'essential' | 'conditional' | 'non-essential';
  fate: 'glucogenic' | 'ketogenic' | 'both';
  becomes: string[]; // metabolite keys
  note: string;
}

export const AMINO_FATES: AminoFate[] = [
  { key: 'leu', name: 'Leucine', m: 'leucine', status: 'essential', fate: 'ketogenic', becomes: ['acetoacetate', 'acetylcoa', 'hmb'], note: 'A branched-chain amino acid (BCAA) that switches on mTORC1 and with it muscle protein synthesis. Oxidised mainly in muscle; about 5 % becomes HMB.' },
  { key: 'ile', name: 'Isoleucine', m: 'isoleucine', status: 'essential', fate: 'both', becomes: ['acetylcoa', 'succinylcoa'], note: 'BCAA that is broken down in muscle into acetyl-CoA and succinyl-CoA.' },
  { key: 'val', name: 'Valine', m: 'valine', status: 'essential', fate: 'glucogenic', becomes: ['succinylcoa', 'glucose'], note: 'BCAA whose carbons end up as succinyl-CoA, which can feed glucose production.' },
  { key: 'lys', name: 'Lysine', m: 'lysine', status: 'essential', fate: 'ketogenic', becomes: ['acetylcoa', 'carnitine'], note: 'Broken down through saccharopine. Methylated lysine in proteins is the starting point for carnitine, which carries fat into mitochondria. Often the limiting amino acid in cereals.' },
  { key: 'met', name: 'Methionine', m: 'methionine', status: 'essential', fate: 'glucogenic', becomes: ['sam', 'homocysteine', 'cysteine', 'taurine'], note: 'Becomes SAM, the universal methyl donor. The leftover homocysteine is either recycled (with folate and B12) or turned into cysteine (with B6).' },
  { key: 'trp', name: 'Tryptophan', m: 'tryptophan', status: 'essential', fate: 'both', becomes: ['serotonin', 'melatonin', 'kynurenine', 'nad', 'indole'], note: 'About 95 % goes down the kynurenine pathway toward NAD⁺. About 1–2 % becomes serotonin, and from it melatonin. Gut bacteria turn some into indole.' },
  { key: 'phe', name: 'Phenylalanine', m: 'phenylalanine', status: 'essential', fate: 'both', becomes: ['tyrosine'], note: 'Phenylalanine hydroxylase (which needs BH4) turns it into tyrosine. People with PKU lack this enzyme.' },
  { key: 'thr', name: 'Threonine', m: 'threonine', status: 'essential', fate: 'both', becomes: ['glycine', 'acetylcoa', 'succinylcoa'], note: 'Rich in gut mucins. Broken down to glycine and acetyl-CoA, or to propionyl-CoA.' },
  { key: 'his', name: 'Histidine', m: 'histidine', status: 'essential', fate: 'glucogenic', becomes: ['histamine', 'carnosine', 'glutamate'], note: 'Decarboxylated to histamine, or combined with β-alanine to make carnosine in muscle. Its breakdown to glutamate goes through FIGLU and needs folate.' },
  { key: 'arg', name: 'Arginine', m: 'arginine', status: 'conditional', fate: 'glucogenic', becomes: ['no', 'creatine', 'ornithine', 'urea'], note: 'Nitric-oxide synthase turns it into NO, which widens blood vessels. It also gives the amidino group for creatine and is the step in the urea cycle that releases urea.' },
  { key: 'tyr', name: 'Tyrosine', m: 'tyrosine', status: 'conditional', fate: 'both', becomes: ['dopamine', 'norepinephrine', 'thyroxine', 'melanin', 'fumarate', 'acetoacetate'], note: 'Starting point for dopamine, noradrenaline, adrenaline, the thyroid hormones (T4/T3) and the pigment melanin.' },
  { key: 'cys', name: 'Cysteine', m: 'cysteine', status: 'conditional', fate: 'glucogenic', becomes: ['glutathione', 'taurine', 'sulfate', 'pyruvate'], note: 'Its availability limits how much glutathione the body can make. It is also used for taurine, coenzyme A and sulfate.' },
  { key: 'gly', name: 'Glycine', m: 'glycine', status: 'conditional', fate: 'glucogenic', becomes: ['glutathione', 'creatine', 'heme', 'glycocholicacid', 'serine'], note: 'Every third residue in collagen is glycine. It is used for heme, creatine, glutathione and bile-acid conjugation, and acts as an inhibitory neurotransmitter.' },
  { key: 'pro', name: 'Proline', m: 'proline', status: 'conditional', fate: 'glucogenic', becomes: ['hydroxyproline', 'glutamate'], note: 'Hydroxylated in collagen (a step that needs vitamin C). Broken down to glutamate.' },
  { key: 'glu', name: 'Glutamic acid', m: 'glutamate', status: 'non-essential', fate: 'glucogenic', becomes: ['akg', 'glutamine', 'gaba', 'glutathione'], note: 'Enterocytes burn most dietary glutamate as fuel. In the body it is the central hub for moving amino groups and the brain\'s main excitatory neurotransmitter.' },
  { key: 'asp', name: 'Aspartic acid', m: 'aspartate', status: 'non-essential', fate: 'glucogenic', becomes: ['oxaloacetate', 'urea', 'asparagine'], note: 'Supplies the second nitrogen of urea and is used to build purines and pyrimidines. Transamination turns it into oxaloacetate.' },
  { key: 'ala', name: 'Alanine', m: 'alanine', status: 'non-essential', fate: 'glucogenic', becomes: ['pyruvate', 'glucose'], note: 'Carries nitrogen from muscle to liver in the glucose–alanine cycle, where it becomes pyruvate and then glucose.' },
  { key: 'ser', name: 'Serine', m: 'serine', status: 'non-essential', fate: 'glucogenic', becomes: ['glycine', 'cysteine', 'pyruvate', 'phosphatidylcholine'], note: 'Supplies one-carbon units to folate metabolism and is used to make phosphatidylserine and sphingolipids. Its D-form acts on NMDA receptors.' },
];
