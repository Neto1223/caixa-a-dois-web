// Lê o texto de uma notificação de banco e tenta descobrir: entrou ou saiu, quanto e onde.
// É de propósito genérico: os bancos mudam o texto com frequência, então procuramos
// padrões comuns ("compra aprovada", "Pix recebido"...) em vez de um formato fixo por banco.

export const BANCOS = {
  'com.nu.production': 'Nubank',
  'com.itau': 'Itaú',
  'com.itau.pf': 'Itaú',
  'br.com.intermedium': 'Inter',
  'com.bradesco': 'Bradesco',
  'br.com.bb.android': 'Banco do Brasil',
  'br.com.gabba.Caixa': 'Caixa',
  'com.santander.app': 'Santander',
  'com.c6bank.app': 'C6 Bank',
  'com.picpay': 'PicPay',
  'com.mercadopago.wallet': 'Mercado Pago',
  'br.com.original.bank': 'Original',
  'com.btg.pactual.banking': 'BTG',
  'br.com.xp.carteira': 'XP',
  'com.sicredi.app': 'Sicredi',
  'br.com.neon': 'Neon',
  'com.next.app': 'next',
  'com.samsung.android.spay': 'Samsung Wallet',
};

export function nomeDoApp(pacote, rotulo) {
  return BANCOS[pacote] || rotulo || pacote || 'App';
}

const RE_VALOR = /R\$\s?(-?\d{1,3}(?:\.\d{3})*(?:,\d{1,2})?|-?\d+(?:,\d{1,2})?)/i;

const ENTRADA = [
  /pix recebido/i, /recebeu (um )?pix/i, /voc[eê] recebeu/i, /transfer[eê]ncia recebida/i,
  /dep[oó]sito (recebido|realizado na sua conta|efetuado)/i, /cr[eé]dito (em conta|recebido)/i,
  /\brecebid[oa]\b/i, /caiu na (sua )?conta/i, /sal[aá]rio/i, /estorno/i, /reembolso/i, /rendimento/i,
  /entrada de/i,
];

const SAIDA = [
  /compra (aprovada|realizada|no (cr[eé]dito|d[eé]bito)|de)/i, /\bcompra\b/i, /pix enviado/i, /voc[eê] (enviou|pagou|fez um pix)/i,
  /pagamento (realizado|efetuado|aprovado|de)/i, /transfer[eê]ncia (enviada|realizada|efetuada)/i,
  /d[eé]bito (autom[aá]tico|em conta|de)/i, /saque/i, /boleto pago/i, /\bpago\b/i,
  /aprovad[ao] no (cr[eé]dito|d[eé]bito)/i, /tarifa/i,
];

// Notificações com R$ que não são movimentação (propaganda, limite, fatura fechada...)
const IGNORAR = [
  /limite (dispon[ií]vel|aumentou|de cr[eé]dito)/i, /oferta/i, /promo[cç][aã]o/i, /cashback de at[eé]/i,
  /fatura (fechou|fechada|vence|dispon[ií]vel)/i, /pagamento (da|de) fatura/i, /fatura (foi )?paga/i, /pagamento recebido/i, /empr[eé]stimo pr[eé]-aprovado/i, /ganhe at[eé]/i,
  /c[oó]digo de (verifica|seguran)/i, /negada/i, /recusada/i, /n[aã]o aprovada/i,
];

// Propaganda: promoções, assinaturas oferecidas, descontos. Só vale quando o texto não fala
// de uma movimentação de verdade (ex.: "Pagamento da assinatura aprovado" continua sendo gasto).
const PROPAGANDA = [
  /promo/i, /oferta/i, /aproveit/i, /desconto/i, /\d+\s?%/, /off/i, /cupom/i, /gr[aá]tis/i,
  /por (apenas|s[oó]|menos de)/i, /a partir de/i, /\/\s?m[eê]s/i, /por m[eê]s/i, /mensalidade de/i,
  /assine/i, /assinar/i, /contrate/i, /garanta/i, /conhe[cç]a/i, /saiba mais/i, /toque (aqui|para)/i,
  /clique/i, /exclusiv/i, /imperd[ií]vel/i, /[uú]ltimos dias/i, /s[oó] hoje/i, /novidade/i, /convid/i,
  /pr[eé]-aprovad/i, /dispon[ií]vel para voc[eê]/i, /loop/i, /pontos/i, /investir|invista/i,
];

function achaLugar(texto) {
  const padroes = [
    /\bem\s+([A-Z0-9*][\wÀ-ú*'&.\- ]{1,40}?)(?:\s+(?:no|na|em|para|com|às|as|dia)\b|[.,;!]|\s*$)/,
    /\bpara\s+([A-ZÀ-Ú][\wÀ-ú'&.\- ]{1,40}?)(?:[.,;!]|\s+(?:foi|no|na|com|às)\b|\s*$)/,
    /\bde\s+([A-ZÀ-Ú][\wÀ-ú'&.\- ]{1,40}?)(?:[.,;!]|\s+(?:foi|no|na|com|às|caiu)\b|\s*$)/,
  ];
  for (const re of padroes) {
    const m = texto.match(re);
    if (m) {
      const lugar = m[1].trim().replace(/\s{2,}/g, ' ');
      if (!/^R\$/.test(lugar) && !/^\d/.test(lugar)) return lugar;
    }
  }
  return '';
}

const CATEGORIAS_POR_PALAVRA = [
  [/amazon|mercado ?livre|meli|shopee|magalu|magazine|americanas|shein|aliexpress|renner|c&a|riachuelo/i, 'Compras'],
  [/\bmercado\b(?! ?livre)|supermerc|atacad|assa[ií]|carrefour|p[aã]o de a[cç][uú]car|hortifruti|sacol[aã]o/i, 'Mercado'],
  [/ifood|rappi|restaurante|lanchon|padaria|pizz|burger|mc ?donald|bk |cafe|caf[eé]|bar /i, 'Alimentação fora'],
  [/uber|99|posto|shell|ipiranga|br mania|combust|estaciona|sem parar|veloe|metr[oô]|bilhete/i, 'Transporte'],
  [/farm[aá]cia|drogaria|droga|raia|pacheco|hospital|cl[ií]nica|laborat/i, 'Saúde'],
  [/netflix|spotify|disney|prime video|amazon prime|hbo|max |youtube|apple\.com|google one|deezer|globoplay/i, 'Assinaturas'],
  [/luz|energia|enel|cemig|light|copel|sabesp|[aá]gua|g[aá]s|internet|vivo|claro|tim |oi |aluguel|condom[ií]nio/i, 'Moradia'],
  [/escola|faculdade|curso|udemy|livraria/i, 'Educação'],
  [/cinema|ingresso|show|viagem|hotel|airbnb|booking|latam|gol |azul /i, 'Lazer'],
  [/sal[aá]rio|pagamento de sal|holerite|folha/i, 'Receita'],
];

export function sugereCategoria(texto, tipo) {
  for (const [re, cat] of CATEGORIAS_POR_PALAVRA) if (re.test(texto)) return cat;
  return tipo === 'entrada' ? 'Receita' : '';
}

// Devolve null quando não parece uma movimentação.
// Como foi pago: 'credito' (vai para a fatura), 'debito', 'pix', 'boleto' ou '' (não deu para saber).
export function meioDoPagamento(texto, tipo, pacote = '') {
  const t = texto.toLowerCase();
  if (/\bpix\b/.test(t)) return 'pix';
  if (/d[eé]bito/.test(t) && !/d[eé]bito autom/.test(t)) return 'debito';
  if (/boleto|fatura paga|conta paga/.test(t)) return 'boleto';
  if (/transfer[eê]ncia|\bted\b|\bdoc\b/.test(t)) return 'pix';
  if (tipo === 'saida' && /cr[eé]dito/.test(t) && !/cr[eé]dito (em conta|recebido)/.test(t)) return 'credito';
  // No Nubank, "Compra de R$ X APROVADA em LOJA" sem falar em débito é compra no cartão de crédito.
  if (tipo === 'saida' && pacote === 'com.nu.production' && /\bcompra\b/.test(t)) return 'credito';
  return '';
}

export const NOMES_MEIO = { credito: 'Crédito', debito: 'Débito', pix: 'Pix', boleto: 'Boleto', dinheiro: 'Dinheiro' };

export function lerNotificacao({ titulo = '', texto = '', pacote = '', rotulo = '' }) {
  const tudo = [titulo, texto].filter(Boolean).join(". ").replace(/\s+/g, ' ').trim();
  const mv = tudo.match(RE_VALOR);
  if (!mv) return null;
  if (IGNORAR.some(re => re.test(tudo))) return null;
  const movimentoClaro = /compra (aprovada|realizada)|pix (recebido|enviado)|voc[eê] (recebeu|enviou|pagou)|pagamento (realizado|efetuado|aprovado)|transfer[eê]ncia (recebida|enviada|realizada)|d[eé]bito (autom[aá]tico|em conta)|boleto pago/i.test(tudo);
  if (!movimentoClaro && PROPAGANDA.some(re => re.test(tudo))) return null;

  const valorTxt = mv[1].replace(/\./g, '').replace(',', '.');
  const valor = Math.round(Math.abs(Number(valorTxt)) * 100);
  if (!valor) return null;

  const ehEntrada = ENTRADA.some(re => re.test(tudo));
  const ehSaida = SAIDA.some(re => re.test(tudo));
  let tipo = null;
  if (ehEntrada && !ehSaida) tipo = 'entrada';
  else if (ehSaida && !ehEntrada) tipo = 'saida';
  else if (ehEntrada && ehSaida) {
    // "Você recebeu um Pix" ganha de "Pix": olhamos qual palavra-chave aparece primeiro
    const pe = Math.min(...ENTRADA.map(re => { const m = tudo.match(re); return m ? m.index : Infinity; }));
    const ps = Math.min(...SAIDA.map(re => { const m = tudo.match(re); return m ? m.index : Infinity; }));
    tipo = pe <= ps ? 'entrada' : 'saida';
  }
  // Sem palavra de movimentação (compra, Pix, recebido...) não anotamos: quase sempre é aviso ou propaganda.
  if (!tipo) return null;
  const confianca = 'alta';

  const lugar = achaLugar(texto) || achaLugar(tudo);
  const banco = nomeDoApp(pacote, rotulo);
  const descricao = lugar || (tipo === 'entrada' ? `Entrada ${banco}` : `Saída ${banco}`);

  return {
    tipo,
    valor,
    meio: meioDoPagamento(tudo, tipo, pacote),
    descricao,
    categoria: sugereCategoria(`${lugar} ${tudo}`, tipo),
    banco,
    confianca,
    textoOriginal: tudo,
  };
}
