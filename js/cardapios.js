// Cardápios sugeridos que mudam toda semana, para não enjoar.
// Kamila: só recombina as refeições que a própria nutricionista montou (mesmas porções), nada inventado.
// Lucas: sugestão geral para ganhar massa, sem nutricionista. O app avisa isso na tela.
import { somaDias } from './util.js?v=1.29.0';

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
// [alimento, econômico, caprichado]. Só o nome muda; a quantidade entre parênteses fica igual.
// O médio é o texto original. Cada trecho é trocado uma vez só.
const TROCAS_PRECO = [
  // carnes (60 a 90 g de carne magra, frango ou peixe, como na lista de trocas)
  ['peixe grelhado', 'sardinha assada', 'salmão grelhado'],
  ['peixe assado', 'sardinha assada', 'salmão assado'],
  ['peixe', 'sardinha', 'salmão'],
  ['tilápia', 'sardinha', 'salmão'],
  ['bife magro grelhado', 'frango grelhado sem pele', 'filé mignon grelhado'],
  ['bife grelhado', 'frango grelhado sem pele', 'filé mignon grelhado'],
  ['bife magro', 'frango sem pele', 'filé mignon'],
  ['bife de patinho', 'bife de acém', 'filé mignon'],
  ['bife', 'frango', 'filé mignon'],
  ['peito de frango', 'sobrecoxa sem pele', 'filé de frango orgânico'],
  ['frango grelhado', 'sobrecoxa grelhada sem pele', 'filé de frango orgânico grelhado'],
  ['frango desfiado', 'sobrecoxa desfiada', 'frango orgânico desfiado'],
  ['atum', 'sardinha em lata', 'salmão'],
  ['carne moída magra', 'carne moída de acém', 'carne moída de patinho'],
  ['carne moída', 'carne moída de acém', 'carne moída de patinho'],
  ['carne de panela', 'carne de panela de acém', 'carne de panela de maminha'],
  ['peito de peru', 'ovo cozido', 'peito de peru'],
  // leite e queijos
  ['queijo cottage', 'queijo minas frescal', 'queijo cottage'],
  ['cottage', 'minas frescal', 'cottage'],
  ['queijo minas frescal', 'queijo minas frescal', 'queijo cottage'],
  ['iogurte desnatado com cálcio', 'leite desnatado com cálcio', 'iogurte grego zero com cálcio'],
  ['iogurte natural', 'iogurte natural', 'iogurte grego natural'],
  ['requeijão', 'requeijão', 'cream cheese light'],
  // frutas (1 porção = 1 fruta média, 1 fatia de mamão ou melão, 12 morangos)
  ['melão', 'banana', 'morangos'],
  ['damascos secos', 'bananas', 'damascos secos'],
  ['maçã com casca', 'maçã com casca', 'pera com casca'],
  ['banana', 'banana', 'kiwi'],
  ['laranja', 'laranja', 'mirtilos'],
  ['morangos', 'bananas', 'frutas vermelhas'],
  ['uvas', 'laranja', 'uvas sem semente'],
  // pães e cereais
  ['pão de aveia', 'pão integral', 'pão de fermentação natural integral'],
  ['pão de centeio', 'pão integral', 'pão de centeio artesanal'],
  ['biscoitos com castanha do pará', 'biscoitos integrais', 'biscoitos com castanha do pará'],
  ['granola', 'aveia', 'granola sem açúcar'],
  // outros
  ['palmito', 'cenoura', 'palmito pupunha'],
  ['castanhas', 'amendoim torrado sem sal', 'mix de castanhas'],
  ['chia', 'linhaça', 'chia'],
  ['whey', 'leite em pó desnatado', 'whey'],
  ['limonada suíça', 'limonada', 'limonada suíça'],
  ['suco de maracujá', 'limonada', 'suco de maracujá'],
];
const esc = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Mais longo primeiro, para "peixe grelhado" ganhar de "peixe"
const ORDEM = [...TROCAS_PRECO].sort((a, b) => b[0].length - a[0].length);
const RE_PRECO = new RegExp(`(?<![\\p{L}])(${ORDEM.map(t => esc(t[0])).join('|')})(?![\\p{L}])`, 'giu');
const mapaPreco = Object.fromEntries(TROCAS_PRECO.map(t => [t[0].toLowerCase(), t]));
const comoOriginal = (orig, novo) => (orig[0] === orig[0].toUpperCase() ? novo.charAt(0).toUpperCase() + novo.slice(1) : novo);
export function trocar(texto, faixa, trocas) {
  if (faixa === 'med') return texto;
  const ix = faixa === 'eco' ? 1 : 2;
  return String(texto || '').replace(RE_PRECO, m => {
    const t = mapaPreco[m.toLowerCase()]; if (!t || t[ix].toLowerCase() === m.toLowerCase()) return m;
    trocas?.push([m.toLowerCase(), t[ix]]);
    return comoOriginal(m, t[ix]);
  });
}
export function naFaixa(cardapio, faixa) {
  if (!cardapio || faixa === 'med') return cardapio;
  return Object.fromEntries(Object.entries(cardapio).map(([k, t]) => [k, trocar(t, faixa)]));
}
export function trocasDaFaixa(cardapio, faixa) {
  const l = []; for (const t of Object.values(cardapio || {})) trocar(t, faixa, l);
  const vistos = new Set(); return l.filter(([de]) => !vistos.has(de) && vistos.add(de));
}
// Estimativa grosseira por pessoa na semana, com preços médios de supermercado em capital (variam muito)
export const ESTIMATIVA = {
  b: { eco: 'R$ 120 a 160', med: 'R$ 140 a 190', caro: 'R$ 180 a 250' },
  a: { eco: 'R$ 200 a 260', med: 'R$ 240 a 320', caro: 'R$ 320 a 420' },
};

// Quantas refeições por dia: junta refeições vizinhas sem tirar nada, então o total do dia é o mesmo
// Menos refeições por dia: as que saem são espalhadas por tipo de alimento,
// e o almoço e o jantar ganham porções maiores (antes ia tudo para o café, que ficava enorme).
const SAI = { 7: [], 6: ['lanche2'], 5: ['lanche2', 'ceia'], 4: ['colacao', 'lanche2', 'ceia'] };
// Para onde vai cada alimento, em ordem de preferência (a primeira refeição que ainda não está cheia)
const DESTINO = {
  colacao: c => c === 'fruta' || c === 'outro' ? ['almoco', 'lanche'] : ['lanche', 'cafe', 'almoco'],  // fruta vira sobremesa do almoço
  lanche2: () => ['lanche'],
  ceia: c => c === 'carbo' || c === 'prot' ? ['lanche'] : ['jantar', 'lanche'],              // iogurte ou fruta: sobremesa do jantar
};
const CHEIA = { cafe: 4, lanche: 3, almoco: 7, jantar: 7 };
const REFORCO = { 6: 1, 5: 1.25, 4: 1.5 };   // quanto o almoço e o jantar crescem
export function porRefeicoes(cardapio, n) {
  if (!cardapio || !SAI[n]) return cardapio;
  const L = {};
  for (const [k, t] of Object.entries(cardapio)) L[k] = t ? itens(t) : [];
  const f = REFORCO[n] || 1;
  if (f > 1) for (const k of ['almoco', 'jantar']) {
    L[k] = (L[k] || []).map(it => {
      const c = categoria(it.nome);
      return (c === 'prot' || c === 'carbo' || c === 'leg') && it.qtd ? { ...it, qtd: escala(it.qtd, f) } : it;
    });
  }
  for (const sai of SAI[n]) {
    for (const it of L[sai] || []) {
      const opc = DESTINO[sai](categoria(it.nome) || 'outro').filter(k => k in L);
      const dest = opc.find(k => L[k].length < (CHEIA[k] || 6)) || (opc.length > 1 ? opc[opc.length - 1] : null);
      if (!dest) continue; // refeição já cheia: o almoço e o jantar maiores compensam
      if (!L[dest]) L[dest] = [];
      if (L[dest].some(x => sem(x.nome) === sem(it.nome))) continue;   // não repete alimento
      if (categoria(it.nome) === 'carbo' && ['cafe', 'lanche'].includes(dest) && L[dest].filter(x => categoria(x.nome) === 'carbo').length >= 2) continue; // no máximo 2 pães/carbos no lanche e no café
      L[dest].push(it);
    }
    delete L[sai];
  }
  const out = {};
  for (const [k, l] of Object.entries(L)) out[k] = l.length ? juntar(l) : '';
  return out;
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
  if (/^(arroz|macarr|batata|pao|tapioca|cuscuz|sanduiche|crepioca|biscoit|panqueca|torrada|aveia|granola|mandioca|inhame|wrap)/.test(n)) return 'carbo';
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
  if (/^\s*\d+(?:[.,]\d+)?\s*(g|ml)\b/i.test(String(q))) return String(q).replace(/^\s*\d+(?:[.,]\d+)?/, String(Math.round(n * f / 10) * 10)); // gramas: de 10 em 10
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
