// Preços de referência tirados da nota fiscal da compra de 29/12/2026 (mercado Condor).
// Servem para estimar quanto a lista de compras vai custar. Preços mudam: é só uma noção.
export const REFERENCIA = { data: '2026-12-29', loja: 'Condor' };

// [padrão do nome do item, preço, unidade de preço, tamanho da embalagem (g, ml ou un), nome na nota, ocasional]
// unidade: 'kg' (preço por kg), 'l' (por litro), 'un' (por unidade/embalagem)
export const PRECOS = [
  [/^ovo/, 12.99, 'un', 30, 'Ovos brancos, cartela com 30'],
  [/^maca(?!rr)/, 5.98, 'un', 850, 'Maçã, pacote 850 g'],
  [/carne moida|acem|patinho/, 38.0, 'kg', 0, 'Carne moída de primeira (açougue)'],
  [/^laranja/, 2.79, 'kg', 0, 'Laranja pera'],
  [/^cenoura/, 6.99, 'kg', 0, 'Cenoura'],
  [/^tomate/, 11.99, 'kg', 0, 'Tomate'],
  [/sobrecoxa/, 11.79, 'un', 1000, 'Sobrecoxa Seara congelada 1 kg'],
  [/^leite/, 7.39, 'un', 1000, 'Leite Piracanjuba desnatado com cálcio 1 L'],
  [/queijo minas|minas frescal/, 67.9, 'kg', 0, 'Queijo minas frescal light'],
  [/^pao/, 12.99, 'un', 450, 'Pão integral Panutri 450 g'],
  [/^limao/, 2.99, 'kg', 0, 'Limão tahiti'],
  [/brocolis/, 5.99, 'un', 1, 'Brócolis'],
  [/^batata(?! doce)/, 3.99, 'kg', 0, 'Batata'],
  [/abobrinha/, 5.99, 'kg', 0, 'Abobrinha'],
  [/^mamao/, 6.99, 'kg', 0, 'Mamão formosa'],
  [/^alface/, 1.99, 'un', 1, 'Alface crespa'],
  [/salsinha|cheiro verde/, 2.79, 'un', 1, 'Salsinha, maço'],
  [/iogurte/, 2.69, 'un', 165, 'Iogurte natural desnatado 165 g'],
  [/azeite/, 29.99, 'un', 500, 'Azeite extra virgem 500 ml'],
  [/macarr|massa|espaguete/, 3.19, 'un', 500, 'Macarrão 500 g'],
  [/extrato de tomate|molho de tomate/, 2.69, 'un', 130, 'Extrato de tomate 130 g'],
  [/geleia/, 25.49, 'un', 260, 'Geleia zero 260 g'],
  [/^cha\b/, 11.99, 'un', 1, 'Chá, caixa com 10'],
  [/suco/, 12.99, 'un', 900, 'Suco de laranja 900 ml'],
  [/^manga/, 5.99, 'kg', 0, 'Manga', true],
  [/morango/, 16.99, 'un', 1, 'Morango, bandeja', true],
  [/abacaxi/, 6.99, 'un', 1, 'Abacaxi', true],
  [/melao/, 8.9, 'kg', 0, 'Melão', true],
  [/detergente/, 2.69, 'un', 1, 'Detergente 500 ml'],
  [/agua sanitaria/, 4.99, 'un', 1, 'Água sanitária 1 L'],
  [/multiuso|limpador|veja/, 7.19, 'un', 1, 'Limpador multiuso 500 ml'],
  [/desinfetante|lysoform/, 19.9, 'un', 1, 'Desinfetante 1 L'],
  [/papel higienico/, 19.99, 'un', 1, 'Papel higiênico, 12 rolos'],
];
const sem = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
export const precoDe = nome => PRECOS.find(([re]) => re.test(sem(nome))) || null;

// Quanto custa a quantidade da semana (t vem da soma do cardápio: g pronto, ml, un, fatias, potes, porções)
export function custoSemana(nome, t) {
  const p = precoDe(nome); if (!p || !t) return null;
  const [, preco, uni, emb] = p; const n = sem(nome);
  const cruG = t.g ? (/arroz/.test(n) ? t.g / 2.5 : /feij|lentilh|grao|ervilh/.test(n) ? t.g / 2.3 : /macarr/.test(n) ? t.g / 2.2 : /frango|sobrecoxa|carne|bife|peixe|file/.test(n) ? t.g * 1.3 : t.g) : 0;
  // gramas por porção quando o cardápio não diz a medida
  const PORCAO = { tomate: 40, cenoura: 30, queijo: 30, geleia: 10, mamao: 150, limao: 50, abobrinha: 40, batata: 100 };
  const porcaoG = Object.entries(PORCAO).find(([k]) => n.includes(k))?.[1] || 0;
  let g = cruG + (t.porcoes && porcaoG ? t.porcoes * porcaoG : 0) + (t.fatias && /mamao/.test(n) ? t.fatias * 150 : 0);
  if (uni === 'kg') return g ? g / 1000 * preco : null;
  if (/^ovo/.test(n)) return t.un ? Math.ceil(t.un / emb) * preco : null;
  if (/^pao/.test(n)) return t.fatias ? Math.ceil(t.fatias / 18) * preco : null;
  if (/^maca(?!rr)/.test(n)) return t.un ? Math.ceil(t.un * 130 / emb) * preco : null;
  if (/^leite/.test(n)) return t.ml || t.potes ? Math.ceil(((t.ml || 0) + (t.potes || 0) * 200) / 1000) * preco : null;
  if (/iogurte/.test(n)) return t.potes || t.ml ? Math.ceil((t.potes || 0) + (t.ml || 0) / emb) * preco : null;
  if (/sobrecoxa/.test(n)) return cruG ? Math.ceil(cruG / emb) * preco : null;
  if (/macarr/.test(n)) return cruG ? Math.ceil(cruG / emb) * preco : null;
  if (/geleia/.test(n)) return t.porcoes ? Math.ceil(t.porcoes * 10 / emb) * preco : null;
  if (/alface/.test(n)) return t.porcoes ? Math.ceil(t.porcoes / 7) * preco : null;
  if (/salsinha/.test(n)) return t.porcoes ? Math.ceil(t.porcoes / 14) * preco : null;
  return preco;
}
export const reaisCurto = v => `R$ ${v.toFixed(2).replace('.', ',')}`;
