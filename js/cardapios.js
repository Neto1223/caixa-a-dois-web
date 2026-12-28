// Cardápios sugeridos que mudam toda semana, para não enjoar.
// Kamila: só recombina as refeições que a própria nutricionista montou (mesmas porções), nada inventado.
// Lucas: sugestão geral para ganhar massa, sem nutricionista. O app avisa isso na tela.
import { somaDias } from './util.js?v=1.14.1';

const semanaN = seg => Math.round(new Date(`${seg}T12:00:00Z`).getTime() / (7 * 864e5));

export const MASSA = {
  cafe: [
    'Pão francês (2) com ovos mexidos (3) e queijo (1 fatia); café com leite integral (1 copo); banana (1)',
    'Tapioca (2 médias) com frango desfiado e queijo; café com leite integral (1 copo); mamão (1 fatia)',
    'Cuscuz (1 prato raso) com ovos (3); café com leite integral (1 copo); laranja (1)',
    'Vitamina (leite integral 300 ml, banana, aveia 3 colheres, pasta de amendoim 1 colher); pão integral (2 fatias) com queijo',
    'Panqueca de banana (2 ovos, 1 banana, aveia 3 colheres) com mel; iogurte natural (1 pote); café com leite',
    'Pão integral (3 fatias) com ovos (2) e peito de peru; café com leite integral (1 copo); maçã (1)',
  ],
  colacao: [
    'Iogurte natural (1 pote) com granola (3 colheres) e mel',
    'Pão integral (2 fatias) com pasta de amendoim (1 colher) e banana',
    'Castanhas (1 punhado); fruta (1)',
    'Queijo minas (2 fatias); fruta (1)',
    'Iogurte natural (1 pote) com aveia (2 colheres) e morangos',
  ],
  almoco: [
    'Arroz (4 colheres cheias); feijão (1 concha); frango grelhado (150 g); salada à vontade com azeite; legumes refogados',
    'Arroz (4 colheres cheias); feijão (1 concha); carne moída magra (150 g); batata doce (1 média); salada com azeite',
    'Macarrão (1 prato) à bolonhesa com carne moída (150 g); salada com azeite',
    'Arroz (4 colheres cheias); feijão (1 concha); bife de patinho (150 g); purê de batata (3 colheres); salada',
    'Arroz (4 colheres cheias); lentilha (1 concha); tilápia (180 g); legumes; salada com azeite',
    'Arroz (4 colheres cheias); feijão (1 concha); sobrecoxa assada sem pele (2); farofa (2 colheres); salada',
  ],
  lanche: [
    'Pão francês (2) com frango desfiado e requeijão; suco natural (1 copo)',
    'Batata doce (1 média) com ovos cozidos (2)',
    'Tapioca (1 grande) com queijo e ovo; banana (1)',
    'Pão integral (2 fatias) com atum e tomate; fruta (1)',
    'Cuscuz (1 prato raso) com frango desfiado; fruta (1)',
  ],
  lanche2: [
    'Vitamina de banana (leite integral 300 ml, banana, aveia 2 colheres)',
    'Iogurte natural (1 pote) com banana e mel',
    'Leite integral (1 copo) com achocolatado; pão (1) com queijo',
    'Whey (1 dose, se usar) com leite; banana (1)',
    'Sanduíche de pão integral (2 fatias) com ovo e queijo',
  ],
  jantar: [
    'Arroz (3 colheres cheias); feijão (1 concha); frango (150 g); legumes no vapor',
    'Omelete (3 ovos) com queijo e tomate; arroz (3 colheres cheias); salada com azeite',
    'Escondidinho de carne moída com batata (1 prato); salada',
    'Wrap integral (2) com frango, queijo e salada',
    'Arroz (3 colheres cheias); feijão (1 concha); carne de panela (150 g); legumes',
    'Peixe assado (180 g); batata (2 médias); salada com azeite',
  ],
  ceia: [
    'Leite integral (1 copo) com cacau',
    'Iogurte natural (1 pote) com aveia (2 colheres)',
    'Queijo cottage (3 colheres) com fruta',
    'Pão integral (1 fatia) com pasta de amendoim (1 colher)',
  ],
};

// anterior: cardápio da semana anterior, para não repetir nenhuma refeição
export function sugerir(q, seg, { exemplos = {}, anterior = {}, extra = 0 } = {}) {
  const n = semanaN(seg) + extra;
  const out = {};
  if (q === 'b') {
    const dias = Object.keys(exemplos).sort();
    if (!dias.length) return null;
    ['cafe', 'colacao', 'almoco', 'lanche', 'lanche2', 'jantar', 'ceia'].forEach((k, j) => {
      const op = [...new Set(dias.map(d => exemplos[d][k]).filter(Boolean))];
      if (!op.length) return;
      let i = (n + j * 2) % op.length;
      if (op.length > 1 && op[i] === anterior[k]) i = (i + 1) % op.length;
      out[k] = op[i];
    });
    return out;
  }
  if (q === 'a') {
    Object.entries(MASSA).forEach(([k, op], j) => {
      let i = (n + j) % op.length;
      if (op[i] === anterior[k]) i = (i + 1) % op.length;
      out[k] = op[i];
    });
    return out;
  }
  return null;
}

// Metas gerais para ganhar massa (ISSN: 1,6 a 2,2 g de proteína por kg; superávit leve)
export function metasMassa(peso) {
  const p = Number(peso) || 72;
  return {
    peso: p,
    protMin: Math.round(p * 1.6), protMax: Math.round(p * 2.2),
    ganhoSemMin: Math.round(p * 0.0025 * 10) / 10, ganhoSemMax: Math.round(p * 0.005 * 10) / 10,
  };
}
export const proximaSeg = seg => somaDias(seg, 7);

// Faixas de preço: trocas dentro dos mesmos grupos de alimento (carne por carne, fruta por fruta,
// leite por leite, pão por pão), como a lista de trocas da nutricionista permite.
export const FAIXAS = [
  ['eco', '💰 Econômico'],
  ['med', '💰💰 Médio'],
  ['caro', '💎 Caprichado'],
];
// [procura, econômico, caprichado] (o médio é o texto original)
const TROCAS_PRECO = [
  [/bife magro grelhado \(1\)|bife grelhado \(1\)/i, 'frango grelhado sem pele (1 filé)', 'filé mignon grelhado (1)'],
  [/bife grelhado \(½\)/i, 'frango grelhado sem pele (½ filé)', 'filé mignon grelhado (½)'],
  [/peixe grelhado \(1 filé\)/i, 'sardinha assada (2)', 'salmão grelhado (1 filé)'],
  [/peito de frango assado \(1 pedaço\)/i, 'sobrecoxa assada sem pele (1)', 'peito de frango assado (1 pedaço)'],
  [/atum com cebola \(2 colheres\)/i, 'sardinha em lata com cebola (2 colheres)', 'salmão desfiado com cebola (2 colheres)'],
  [/carne moída magra/i, 'carne moída de acém sem gordura', 'carne moída de patinho'],
  [/queijo cottage/gi, 'queijo minas frescal', 'queijo cottage'],
  [/melão \(1 fatia\)/gi, 'banana (1)', 'morangos (12)'],
  [/damascos secos \(6\)/i, 'banana (1)', 'damascos secos (6)'],
  [/maçã com casca/i, 'maçã com casca', 'pera com casca'],
  [/pão de aveia \(1 fatia\)/gi, 'pão integral (1 fatia)', 'pão de fermentação natural integral (1 fatia)'],
  [/pão de centeio \(1 fatia\)/gi, 'pão integral (1 fatia)', 'pão de centeio (1 fatia)'],
  [/biscoitos com castanha do pará \(3\)/i, 'biscoitos integrais (3)', 'biscoitos com castanha do pará (3)'],
  // Lucas
  [/tilápia \(180 g\)/i, 'sardinha assada (4)', 'salmão (180 g)'],
  [/peixe assado \(180 g\)/i, 'sardinha assada (4)', 'salmão assado (180 g)'],
  [/bife de patinho \(150 g\)/i, 'bife de acém (150 g)', 'filé mignon (150 g)'],
  [/carne de panela \(150 g\)/i, 'carne de panela de acém (150 g)', 'carne de panela de maminha (150 g)'],
  [/frango grelhado \(150 g\)/i, 'frango grelhado (150 g)', 'filé de frango orgânico grelhado (150 g)'],
  [/whey \(1 dose, se usar\) com leite/i, 'leite integral (1 copo) com aveia', 'whey (1 dose) com leite'],
  [/castanhas \(1 punhado\)/i, 'amendoim torrado sem sal (1 punhado)', 'mix de castanhas (1 punhado)'],
  [/morangos/gi, 'banana', 'frutas vermelhas'],
  [/peito de peru/i, 'ovo cozido', 'peito de peru'],
];
export function naFaixa(cardapio, faixa) {
  if (!cardapio || faixa === 'med') return cardapio;
  const ix = faixa === 'eco' ? 1 : 2;
  return Object.fromEntries(Object.entries(cardapio).map(([k, t]) => {
    let s = String(t || '');
    for (const tr of TROCAS_PRECO) s = s.replace(tr[0], tr[ix]);
    return [k, s];
  }));
}
// Estimativa grosseira por pessoa na semana, com preços médios de supermercado em capital (variam muito)
export const ESTIMATIVA = {
  b: { eco: 'R$ 120 a 160', med: 'R$ 140 a 190', caro: 'R$ 180 a 250' },
  a: { eco: 'R$ 200 a 260', med: 'R$ 240 a 320', caro: 'R$ 320 a 420' },
};

// Quantas refeições por dia: junta refeições vizinhas sem tirar nada, então o total do dia é o mesmo
const JUNTAR = {
  7: [],
  6: [['lanche', 'lanche2']],
  5: [['lanche', 'lanche2'], ['jantar', 'ceia']],
  4: [['cafe', 'colacao'], ['lanche', 'lanche2'], ['jantar', 'ceia']],
};
export function porRefeicoes(cardapio, n) {
  if (!cardapio || !JUNTAR[n]) return cardapio;
  const c = { ...cardapio };
  for (const [fica, sai] of JUNTAR[n]) {
    if (c[sai]) c[fica] = [c[fica], c[sai]].filter(Boolean).join('; ');
    delete c[sai];
  }
  return c;
}
export const REFEICOES_PADRAO = { a: 6, b: 7 };

// ---------- Cardápio do Lucas a partir do da Kamila ----------
// Mesmos alimentos (a compra fica parecida), porções de quem quer ganhar massa.
export const HORARIOS_PADRAO = {
  b: { cafe: '07:00', colacao: '09:30', almoco: '12:00', lanche: '14:30', lanche2: '17:00', jantar: '19:30', ceia: '21:30' },
  a: { cafe: '07:30', colacao: '10:00', almoco: '12:00', lanche: '16:00', lanche2: '17:30', jantar: '19:30', ceia: '22:00' },
};
const sem = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const itens = t => String(t || '').split(';').map(x => x.trim()).filter(Boolean).map(x => {
  const m = x.match(/\(([^)]*)\)/);
  return { raw: x, nome: x.replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').trim(), qtd: m ? m[1].trim() : '' };
});
// Troca só a primeira quantidade, mantendo o resto do texto como a nutricionista escreveu
const juntar = l => l.map(i => (i.qtd ? (/\(/.test(i.raw) ? i.raw.replace(/\([^)]*\)/, `(${i.qtd})`) : `${i.raw} (${i.qtd})`) : i.raw)).join('; ');
export function categoria(nome) {
  const n = sem(nome);
  if (/^(arroz|macarr|batata|pao|tapioca|cuscuz|biscoit|panqueca|torrada|aveia|granola|mandioca|inhame|wrap)/.test(n)) return 'carbo';
  if (/bife|frango|peixe|atum|sardinha|carne|file|salmao|tilapia|peito de|sobrecoxa|\bovos?\b|omelete|escondidinho/.test(n)) return 'prot';
  if (/feijao|lentilha|grao de bico|ervilha/.test(n)) return 'leg';
  if (/leite|iogurte|queijo|cottage|ricota|requeijao/.test(n)) return 'lat';
  if (/mamao|melao|banana|maca|pera|morango|uva|laranja|abacaxi|kiwi|ameixa|damasco|manga|goiaba|tangerina|mexerica|frutas/.test(n)) return 'fruta';
  if (/limonada|suco|agua|cafe|cha\b/.test(n)) return 'bebida';
  return 'outro';
}
const FRAC = { '½': 0.5, '⅓': 1 / 3, '¼': 0.25, '¾': 0.75 };
const numDe = q => { const m = String(q).match(/^\s*(½|⅓|¼|¾|\d+(?:[.,]\d+)?)/); return m ? (FRAC[m[1]] ?? Number(m[1].replace(',', '.'))) : null; };
const PLURAL = { pegador: 'pegadores', fatia: 'fatias', colher: 'colheres', concha: 'conchas', pote: 'potes', copo: 'copos', 'pedaço': 'pedaços', 'filé': 'filés', xícara: 'xícaras' };
function escala(q, f) {
  const n = numDe(q); if (n == null) return q;
  const v = Math.round(n * f * 2) / 2;
  const txt = v === 0.5 ? '½' : Number.isInteger(v) ? String(v) : `${Math.floor(v)} e ½`;
  let resto = String(q).replace(/^\s*(½|⅓|¼|¾|\d+(?:[.,]\d+)?)/, '').trim();
  if (v > 1) resto = resto.replace(/^(\S+)/, w => PLURAL[w] || w);
  return `${txt}${resto ? ` ${resto}` : ''}`;
}
function porcaoMassa(i) {
  const c = categoria(i.nome); const n = sem(i.nome); const meia = numDe(i.qtd) === 0.5;
  if (c === 'prot') {
    if (/\bovos?\b|omelete/.test(n)) return { ...i, qtd: '3' };
    if (/atum|sardinha em lata/.test(n)) return { ...i, qtd: '1 lata' };
    if (/peixe|salmao|tilapia|sardinha/.test(n)) return { ...i, qtd: meia ? '150 g' : '180 g' };
    if (/escondidinho|bolonhesa/.test(n)) return { ...i, qtd: '1 prato cheio' };
    return { ...i, qtd: meia ? '120 g' : '150 g' };
  }
  if (c === 'carbo' || c === 'leg' || c === 'lat') return { ...i, qtd: i.qtd ? escala(i.qtd, 2) : i.qtd };
  return i;
}
// Para completar a proteína do dia sem trazer alimento muito diferente da compra
const EXTRA_MASSA = { cafe: 'ovos mexidos (2)', lanche: 'pão integral (2 fatias) com ovos (2)', ceia: 'pão integral (1 fatia)' };
export function derivarDaKamila(refB) {
  if (!refB) return null;
  const out = {};
  for (const [k, t] of Object.entries(refB)) {
    if (!t) continue;
    const l = itens(t).map(porcaoMassa);
    if (EXTRA_MASSA[k] && !l.some(i => /\bovos?\b/.test(sem(i.nome)) && k !== 'ceia')) l.push(itens(EXTRA_MASSA[k])[0]);
    if (k === 'lanche' && l.length === 1 && categoria(l[0].nome) === 'fruta') l.push(itens('iogurte (1 pote)')[0]);
    out[k] = juntar(l);
  }
  return out;
}

// ---------- Marmitas ----------
// Gramas aproximadas de cada porção caseira (alimento pronto)
function gramas(i, quem) {
  const n = sem(i.nome); const q = sem(i.qtd); const v = numDe(i.qtd) ?? 1;
  const g = q.match(/(\d+)\s*g\b/); if (g) return Number(g[1]);
  const c = categoria(i.nome);
  if (c === 'prot') {
    if (/\bovos?\b/.test(n)) return v * 50;
    if (/lata/.test(q)) return 120 * v;
    if (/colher/.test(q)) return 20 * v;
    return (quem === 'b' ? 90 : 150) * v;
  }
  if (/colher/.test(q) && !/arroz/.test(n)) return 25 * v;
  if (/arroz/.test(n)) return (/cheia/.test(q) ? 35 : 25) * (/colher de servir/.test(q) ? 2 : 1) * v;
  if (c === 'leg') return 140 * v;
  if (/macarr/.test(n)) return 110 * v;
  if (/batata|mandioca|inhame/.test(n)) return 130 * v;
  if (/colher/.test(q)) return 25 * v;
  return null;
}
const SALADA = /^(alface|rucula|agriao|almeirao|couve(?!-flor)|tomate|pepino|acelga|escarola|chicoria|salada|repolho cru)/;
const COZIDO = /vapor|cozid|abafad|refogad|saute|assad|grelhad|pure|panqueca|bolonhesa|escondidinho|legumes/;
export function marmitas(menus) {
  // menus: { a: ref, b: ref }
  const porPessoa = {}; const totais = {};
  for (const [q, ref] of Object.entries(menus)) {
    if (!ref) continue;
    porPessoa[q] = ['almoco', 'jantar'].filter(k => ref[k]).map(k => {
      const l = itens(ref[k]);
      const vai = l.filter(i => ['prot', 'carbo', 'leg'].includes(categoria(i.nome)) || (COZIDO.test(sem(i.nome)) && !SALADA.test(sem(i.nome))));
      const salada = l.filter(i => !vai.includes(i) && categoria(i.nome) === 'outro');
      for (const i of vai) {
        const nome = i.nome.replace(/\s+(com cebola|grelhad[oa]|assad[oa])$/i, '').trim();
        const k2 = sem(nome);
        const t = (totais[k2] ||= { nome: nome.charAt(0).toUpperCase() + nome.slice(1), cat: categoria(i.nome), g: 0, semPeso: false, quem: new Set() });
        const gr = gramas(i, q); if (gr == null) t.semPeso = true; else t.g += gr * 7;
        t.quem.add(q);
      }
      return { refeicao: k, vai, salada };
    });
  }
  return { porPessoa, totais: Object.values(totais).sort((x, y) => ['prot', 'carbo', 'leg', 'outro'].indexOf(x.cat) - ['prot', 'carbo', 'leg', 'outro'].indexOf(y.cat)) };
}
