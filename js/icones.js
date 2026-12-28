// Ícones do app (traço simples, 24x24) e a cor de cada categoria e tipo de movimento.
const P = {
  casa: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/>',
  carrinho: '<circle cx="9" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/><path d="M3 4h2.5l2.2 11h10.6L21 8H7"/>',
  talheres: '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10"/><path d="M17 21V3c-2.5 1-3.5 4-3.5 7h3.5"/>',
  carro: '<path d="M5 16V11l2-5h10l2 5v5"/><path d="M3 16h18v3H3z"/><circle cx="7.5" cy="16" r="1.5"/><circle cx="16.5" cy="16" r="1.5"/><path d="M5 11h14"/>',
  coracao: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  play: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9l5 3-5 3z"/>',
  sacola: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  ingresso: '<path d="M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4z"/><path d="M14 7v10" stroke-dasharray="2 2"/>',
  livro: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/><path d="M8 7h7"/>',
  recibo: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  cartao: '<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 15h4"/>',
  cofrinho: '<path d="M5 11a7 6 0 0 1 12-3h2v3l2 1v3h-2.5A7 6 0 0 1 14 18v2h-3v-1.5a7 7 0 0 1-2 0V20H6v-2.5A6 6 0 0 1 5 11z"/><circle cx="15" cy="11" r=".8"/>',
  moedas: '<ellipse cx="12" cy="7" rx="7" ry="3"/><path d="M5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7"/><path d="M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5"/>',
  cafe: '<path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 10h1.5a2.5 2.5 0 0 1 0 5H17"/><path d="M8 3v3M12 3v3"/>',
  porcento: '<path d="M19 5L5 19"/><circle cx="7" cy="7" r="2.2"/><circle cx="17" cy="17" r="2.2"/>',
  brilho: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>',
  pontos: '<circle cx="6" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18" cy="12" r="1.3"/>',
  entrou: '<path d="M17 7L7 17"/><path d="M7 9v8h8"/>',
  saiu: '<path d="M7 17L17 7"/><path d="M9 7h8v8"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  menos: '<path d="M5 12h14"/>',
  frasco: '<path d="M9 3h6M10 3v6L4 19a1.5 1.5 0 0 0 1.3 2h13.4A1.5 1.5 0 0 0 20 19L14 9V3"/>',
  sino: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
  calendario: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  alvo: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".8"/>',
  arquivo: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><path d="M9 13l3 3 3-3M12 16V9"/>',
  raio: '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>',
};

export function icone(nome, extra = '') {
  return `<svg class="ic ${extra}" viewBox="0 0 24 24" aria-hidden="true">${P[nome] || P.pontos}</svg>`;
}

// Categoria → ícone e cor (as cores vêm do CSS: --c-<cor> e --c-<cor>-claro)
const CAT = {
  'Moradia': ['casa', 'laranja'],
  'Mercado': ['carrinho', 'verde'],
  'Alimentação fora': ['talheres', 'rosa'],
  'Transporte': ['carro', 'azul'],
  'Saúde': ['coracao', 'vermelho'],
  'Assinaturas': ['play', 'roxo'],
  'Compras': ['sacola', 'rosa'],
  'Lazer': ['ingresso', 'amarelo'],
  'Educação': ['livro', 'azul'],
  'Despesas fixas': ['recibo', 'laranja'],
  'Cartão de crédito': ['cartao', 'roxo'],
  'Investimentos': ['moedas', 'azul'],
  'Reserva': ['cofrinho', 'azul'],
  'Receita': ['moedas', 'verde'],
  'Dia a dia': ['cafe', 'rosa'],
  'Taxas': ['porcento', 'cinza'],
  'Cuidados pessoais': ['brilho', 'rosa'],
};

export function corDe(categoria, tipo) {
  if (CAT[categoria]) return CAT[categoria][1];
  return tipo === 'entrada' ? 'verde' : 'cinza';
}

export function bolinha(categoria, tipo) {
  const [ic, cor] = CAT[categoria] || [tipo === 'entrada' ? 'entrou' : 'pontos', tipo === 'entrada' ? 'verde' : 'cinza'];
  return `<span class="bola c-${cor}">${icone(ic)}</span>`;
}

// Tipos de movimento usados na tabela e nos atalhos
export const TIPOS = {
  entradas: ['entrou', 'verde'],
  contas: ['recibo', 'laranja'],
  diaadia: ['cafe', 'rosa'],
  reserva: ['cofrinho', 'azul'],
  cartao: ['cartao', 'roxo'],
};
export const bolinhaTipo = (t, peq = false) => `<span class="bola c-${TIPOS[t][1]} ${peq ? 'peq' : ''}">${icone(TIPOS[t][0])}</span>`;
