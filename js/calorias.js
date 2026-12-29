// Calorias aproximadas do cardápio.
// Valores por 100 g baseados na Tabela TACO (Unicamp) e em rótulos comuns; medidas caseiras
// (colher, concha, pegador, fatia) viram gramas por médias de referência. É estimativa, não substitui a nutricionista.
const sem = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// [padrão do nome, kcal por 100 g (ou 100 ml), porção padrão em g quando não há quantidade, medidas em g]
const ALIMENTOS = [
  [/cafe/, 2, 100, {}],
  [/^ovo|^omelete/, 143, 50, { unidade: 50 }],
  [/pao integral|^pao/, 253, 25, { fatia: 25, unidade: 50 }],
  [/torrada/, 380, 10, { unidade: 10 }],
  [/tapioca/, 240, 50, { colher: 15, unidade: 50 }],
  [/queijo minas|minas frescal/, 264, 30, { fatia: 30 }],
  [/queijo|mussarela/, 330, 25, { fatia: 20 }],
  [/requeijao|cottage|ricota/, 150, 30, { colher: 30 }],
  [/geleia diet|geleia/, 100, 10, { colher: 10 }],
  [/iogurte/, 41, 170, { pote: 170, copo: 200 }],
  [/leite/, 35, 200, { copo: 200, pote: 200, xicara: 240 }],
  [/mamao/, 40, 150, { fatia: 150 }],
  [/melao|melancia|abacaxi/, 35, 150, { fatia: 150 }],
  [/maca/, 56, 130, { unidade: 130 }],
  [/banana/, 92, 80, { unidade: 80 }],
  [/pera/, 53, 130, { unidade: 130 }],
  [/laranja|tangerina|mexerica/, 40, 140, { unidade: 140 }],
  [/morango|uva|kiwi|ameixa|goiaba|manga|fruta/, 50, 100, { unidade: 100 }],
  [/aveia/, 394, 15, { colher: 15 }],
  [/granola/, 420, 20, { colher: 15 }],
  [/arroz/, 128, 100, { 'colher de servir': 50, 'colher de sopa': 25, colher: 25, escumadeira: 90 }],
  [/feijao|lentilha|grao de bico|ervilha/, 76, 140, { concha: 140, colher: 25 }],
  [/macarr/, 124, 110, { pegador: 110, colher: 25 }],
  [/batata doce/, 77, 130, { unidade: 130, colher: 30 }],
  [/batata|mandioca|inhame|pure/, 85, 130, { unidade: 130, colher: 30 }],
  [/sobrecoxa/, 215, 120, { file: 120, unidade: 120 }],
  [/peito de frango|frango/, 159, 120, { file: 100, unidade: 100 }],
  [/carne moida|acem|patinho|bife|carne/, 215, 100, { file: 100, bife: 100, colher: 30 }],
  [/tilapia|peixe|file de peixe/, 130, 120, { file: 120 }],
  [/salmao/, 210, 120, { file: 120 }],
  [/atum|sardinha/, 170, 100, { lata: 100 }],
  [/legumes|abobrinha|brocolis|couve flor|vagem|chuchu|beterraba/, 40, 100, { colher: 25 }],
  [/alface|rucula|agriao|tomate|cenoura|pepino|salsinha|salada|repolho|acelga/, 20, 60, { colher: 15 }],
  [/limonada|suco/, 25, 200, { copo: 200 }],
  [/azeite/, 884, 5, { colher: 8, fio: 5 }],
];
// Partes que são tempero ou modo de preparo e não somam (o pedaço seguinte já tem as calorias)
const IGNORA = /^(com casca|casca|calcio|com calcio|sem pele|sem gordura|cheiro verde|sal|temperos?)$/;

const FRAC = { '½': 0.5, '⅓': 1 / 3, '¼': 0.25, '¾': 0.75 };
function numero(q) {
  const m = q.match(/^\s*(\d+(?:[.,]\d+)?)?\s*(?:e\s*)?([½⅓¼¾])?/);
  const n = (m && m[1] ? Number(m[1].replace(',', '.')) : 0) + (m && m[2] ? FRAC[m[2]] : 0);
  return n || 1;
}
function gramasDe(nome, qtd, al) {
  const [, , padrao, med] = al; const q = sem(qtd || '');
  if (!q) return padrao;
  const g = q.match(/(\d+(?:[.,]\d+)?)\s*(g|ml)\b/); if (g) return Number(g[1].replace(',', '.'));
  const n = numero(q);
  for (const [k, v] of Object.entries(med).sort((a, b) => b[0].length - a[0].length)) if (q.includes(k)) return n * v;
  if (/^\s*[\d½¼¾⅓]+(\s*e\s*½)?\s*$/.test(q)) return n * (med.unidade || padrao);
  if (/colher/.test(q)) return n * 25;
  return n * padrao;
}
// Calorias de um item do cardápio, ex.: "pão integral (2 fatias) com ovos (2)"
export function kcalItem(raw, quem = 'b') {
  const qItem = (String(raw).match(/\(([^)]*)\)/) || [])[1] || '';
  const bolonhesa = /bolonhesa/i.test(raw);
  const pedacos = String(raw).split(/,(?![^(]*\))|\+|\s+e\s+(?![^(]*\))|\s+com\s+(?![^(]*\))|\/(?![^(]*\))/i);
  let total = 0, achou = false, faltou = [];
  pedacos.forEach((pd, i) => {
    const qtd = (pd.match(/\(([^)]*)\)/) || [])[1] || (i === 0 ? qItem : '');
    const nome = sem(pd.replace(/\([^)]*\)/g, '')).replace(/\s+/g, ' ').trim();
    if (!nome || IGNORA.test(nome) || nome.length < 3) return;
    if (bolonhesa && /pegador/.test(sem(qItem))) { // prato de macarrão à bolonhesa: o pegador leva massa e carne
      const n = numero(sem(qItem));
      if (/macarr/.test(nome)) { total += n * 90 * 1.24; achou = true; return; }
      if (/carne|frango/.test(nome)) { total += n * 50 * 2.15; achou = true; return; }
    }
    const al = ALIMENTOS.find(([re]) => re.test(nome));
    if (!al) { faltou.push(nome); return; }
    let g = gramasDe(nome, qtd, al);
    if (/file/.test(sem(qtd)) && /frango|carne/.test(nome)) g = quem === 'a' ? 150 : 100;
    total += g * al[1] / 100; achou = true;
  });
  return { kcal: achou ? Math.round(total) : null, faltou };
}
// Calorias de uma refeição (texto com itens separados por ";")
export function kcalRefeicao(texto, quem = 'b') {
  const itens = String(texto || '').split(';').map(x => x.trim()).filter(Boolean);
  let kcal = 0, algum = false; const faltou = [];
  for (const it of itens) { const r = kcalItem(it, quem); if (r.kcal != null) { kcal += r.kcal; algum = true; } faltou.push(...r.faltou); }
  return { kcal: algum ? Math.round(kcal / 5) * 5 : null, faltou };
}
export function kcalDia(ref, quem = 'b') {
  let total = 0; const porRef = {};
  for (const [k, t] of Object.entries(ref || {})) { const r = kcalRefeicao(t, quem); porRef[k] = r; total += r.kcal || 0; }
  return { total: Math.round(total / 10) * 10, porRef };
}
