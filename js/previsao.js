// O "motor": transforma lançamentos (avulsos, mensais e parcelados) em movimentos datados
// e calcula o saldo dia a dia, os alertas e as simulações.
import { somaMeses, somaDias, fimDoMes, diffDias, partes } from './util.js?v=1.15.0';

// Gera as ocorrências de um lançamento entre [de, ate] (inclusive).
export function ocorrencias(l, de, ate) {
  const out = [];
  const sinal = l.tipo === 'entrada' ? 1 : -1;
  const ajustes = l.ajustes || {};
  const ancora = partes(l.data).d;

  const empurra = (dataOriginal, valorCentavos, indice, total) => {
    const aj = ajustes[dataOriginal] || {};
    if (aj.pulado) return;
    const data = aj.data || dataOriginal;
    if (data < de || data > ate) return;
    const valor = aj.valor ?? valorCentavos;
    out.push({
      chave: `${l.id}@${dataOriginal}`,
      id: l.id,
      dataOriginal,
      data,
      descricao: total > 1 ? `${l.descricao} (${indice}/${total})` : l.descricao,
      categoria: l.categoria || '',
      quem: l.quem || 'casal',
      tipo: l.tipo,
      valor: sinal * valor,
      recorrente: l.repetir !== 'once',
      repetir: l.repetir,
      origem: l.origem || 'manual',
      meio: l.meio || '',
    });
  };

  if (!l.repetir || l.repetir === 'once') {
    empurra(l.data, l.valor, 1, 1);
  } else if (l.repetir === 'mensal') {
    // Ajustes podem empurrar uma ocorrência para dentro da janela, então olhamos 1 mês antes.
    for (let i = 0; i < 600; i++) {
      const d = somaMeses(l.data, i, ancora);
      if (l.ate && d > l.ate) break;
      if (d > somaMeses(ate, 1, 31)) break;
      empurra(d, l.valor, i + 1, 1);
    }
  } else if (l.repetir === 'diario') {
    // Uma ocorrência por dia (usado na previsão do gasto do dia a dia).
    let d = l.data > de ? l.data : de;
    const fimJanela = l.ate && l.ate < ate ? l.ate : ate;
    for (let i = 0; d <= fimJanela && i < 4000; i++, d = somaDias(d, 1)) empurra(d, l.valor, 1, 1);
  } else if (l.repetir === 'parcelas') {
    const n = Math.max(1, l.parcelas | 0);
    const base = Math.floor(l.valor / n);
    const resto = l.valor - base * n; // centavos que sobram vão na 1ª parcela
    for (let i = 0; i < n; i++) {
      const d = somaMeses(l.data, i, ancora);
      if (l.ate && d > l.ate) break;
      empurra(d, base + (i === 0 ? resto : 0), i + 1, n);
    }
  }
  return out;
}

// Compra no cartão de crédito não mexe no saldo da conta: ela é paga depois, pela fatura.
export const noCartao = l => l.tipo === 'saida' && l.meio === 'credito';

// Movimentos da conta (padrão) ou, com { cartao: true }, só as compras no crédito.
export function movimentos(lancamentos, de, ate, { cartao = false } = {}) {
  const todos = [];
  for (const l of lancamentos) {
    if (l.apagado) continue;
    if (noCartao(l) !== cartao) continue;
    todos.push(...ocorrencias(l, de, ate));
  }
  todos.sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : a.valor - b.valor));
  return todos;
}

// Saldo de hoje = saldo informado na data-base + tudo o que aconteceu depois dela até hoje.
export function saldoEm(cfg, lancamentos, dia) {
  const base = cfg.saldoBase || 0;
  const desde = cfg.saldoBaseData;
  if (!desde) return base;
  if (dia <= desde) return base;
  const movs = movimentos(lancamentos, somaDias(desde, 1), dia);
  return movs.reduce((s, m) => s + m.valor, base);
}

// Série diária de saldo de 'hoje' até 'ate'. Movimentos extras servem para simular.
export function serie(cfg, lancamentos, hoje, ate, extras = []) {
  const lista = extras.length ? [...lancamentos, ...extras] : lancamentos;
  let saldo = saldoEm(cfg, lista, hoje);
  const movs = movimentos(lista, somaDias(hoje, 1), ate);
  const pontos = [{ data: hoje, saldo }];
  let i = 0;
  for (let d = somaDias(hoje, 1); d <= ate; d = somaDias(d, 1)) {
    while (i < movs.length && movs[i].data === d) { saldo += movs[i].valor; i++; }
    pontos.push({ data: d, saldo });
  }
  return pontos;
}

// Indicadores do topo do Diário: saldo no fim do mês que vem, ponto mais baixo e dias no vermelho.
export function indicadores(cfg, lancamentos, hoje, extras = []) {
  const fimProx = fimDoMes(somaMeses(hoje, 1, 1));
  const pts = serie(cfg, lancamentos, hoje, fimProx, extras);
  let min = pts[0];
  let diasNegativos = 0;
  let primeiroNegativo = null;
  for (const p of pts) {
    if (p.saldo < min.saldo) min = p;
    if (p.saldo < 0) {
      diasNegativos++;
      if (!primeiroNegativo) primeiroNegativo = p.data;
    }
  }
  return {
    saldoHoje: pts[0].saldo,
    fimMesQueVem: { data: fimProx, saldo: pts[pts.length - 1].saldo },
    fimDesteMes: { data: fimDoMes(hoje), saldo: pts.find(p => p.data === fimDoMes(hoje))?.saldo ?? pts[0].saldo },
    pontoMaisBaixo: min,
    diasNegativos,
    primeiroNegativo,
    pontos: pts,
  };
}

// Resumo de um mês: entradas, saídas, por categoria e por pessoa.
export function resumoMes(lancamentos, inicio, fim) {
  const movs = movimentos(lancamentos, inicio, fim);
  const cartao = movimentos(lancamentos, inicio, fim, { cartao: true });
  const r = { entradas: 0, saidas: 0, guardado: 0, porCategoria: {}, porQuem: {}, movimentos: movs,
    noCartao: cartao.reduce((s, m) => s - m.valor, 0), comprasCartao: cartao };
  for (const m of movs) {
    // Ir e voltar da reserva não é gasto nem renda: só dinheiro mudando de lugar.
    if (m.categoria === 'Reserva') { r.guardado -= m.valor; continue; }
    if (m.valor >= 0) r.entradas += m.valor;
    else {
      r.saidas += -m.valor;
      const c = m.categoria || 'Sem categoria';
      r.porCategoria[c] = (r.porCategoria[c] || 0) + -m.valor;
      r.porQuem[m.quem] = (r.porQuem[m.quem] || 0) + -m.valor;
    }
  }
  return r;
}

// Testa uma compra antes de fazer: compara os indicadores com e sem ela.
export function simularCompra(cfg, lancamentos, hoje, { valor, data, parcelas = 1, descricao = 'Simulação' }) {
  const extra = {
    id: '__simulacao__', tipo: 'saida', descricao, valor, data,
    repetir: parcelas > 1 ? 'parcelas' : 'once', parcelas,
  };
  const antes = indicadores(cfg, lancamentos, hoje);
  const depois = indicadores(cfg, lancamentos, hoje, [extra]);
  let veredito = 'cabe';
  if (depois.pontoMaisBaixo.saldo < 0 && antes.pontoMaisBaixo.saldo >= 0) veredito = 'aperta';
  else if (depois.pontoMaisBaixo.saldo < 0) veredito = 'piora';
  return { antes, depois, veredito, diasAMais: depois.diasNegativos - antes.diasNegativos };
}

export function diasAte(hoje, data) { return diffDias(hoje, data); }
