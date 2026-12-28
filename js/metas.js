// Metas do casal: gasto do dia a dia (limite), quanto guardar por mês e os números do mês.
import * as D from './dados.js';
import { resumoMes, movimentos } from './previsao.js';
import { hojeISO, somaDias, somaMeses, fimDoMes, diffDias, partes, iso, reais, paraCentavos, escapar as e } from './util.js';

export const CAT_DIA = 'Dia a dia';
export const metas = () => ({ diaADiaMes: 0, guardarPct: 20, reservaMeses: 6, ...(D.get().cfg.metas || {}) });
export const limiteDia = () => Math.round((metas().diaADiaMes * 12) / 365);

// Modo da previsão (escolha de cada aparelho): 'provavel' conta o dia a dia; 'anotado' só o cadastrado.
export const modo = () => (D.get().local.modoPrevisao === 'anotado' ? 'anotado' : 'provavel');

// Quanto vocês gastam por dia no dia a dia: média real dos últimos 30 dias quando já há
// pelo menos 14 dias de histórico; antes disso, o valor combinado em Metas.
export function gastoPorDia(hoje = hojeISO()) {
  const avulsos = D.lista().filter(l => (!l.repetir || l.repetir === 'once') && l.tipo === 'saida' && l.data < hoje);
  const primeiro = avulsos.reduce((m, l) => (l.data < m ? l.data : m), hoje);
  const dias = Math.min(30, diffDias(primeiro, hoje));
  if (dias >= 14) {
    const ini = somaDias(hoje, -dias);
    const total = -movimentos(D.lista(), ini, somaDias(hoje, -1)).filter(ehDiaADia).reduce((s, x) => s + x.valor, 0);
    return { valor: Math.round(total / dias), fonte: 'real', dias };
  }
  return { valor: limiteDia(), fonte: 'combinado', dias };
}

// Lançamento "de mentira" que coloca o gasto do dia a dia nos dias que ainda vão chegar.
export function comPrevisao(lista, hoje = hojeISO(), { sempre = false } = {}) {
  if (!sempre && modo() === 'anotado') return lista;
  const v = gastoPorDia(hoje).valor;
  if (!v) return lista;
  return [...lista, { id: '__diaadia__', tipo: 'saida', descricao: 'Dia a dia (previsto)', valor: v, data: somaDias(hoje, 1), repetir: 'diario', categoria: CAT_DIA, quem: 'casal', origem: 'previsto' }];
}

export function seletorModo() {
  const m = modo();
  const g = gastoPorDia();
  const exp = m === 'anotado'
    ? 'Só o que está cadastrado: contas, salários e faturas. Sem o gasto do dia a dia.'
    : g.valor
      ? `Inclui o dia a dia: ${reais(g.valor)} por dia, ${g.fonte === 'real' ? `pela média real dos últimos ${g.dias} dias` : 'pelo valor combinado em Metas (com 2 semanas de gastos anotados, passa a usar a média real)'}.`
      : 'Combine um valor para o dia a dia em Casa › Metas para ver a previsão provável.';
  return `
  <div class="modo-previsao">
    <div class="seg pequeno">
      <button class="${m === 'provavel' ? 'ativo' : ''}" data-modo="provavel">Provável</button>
      <button class="${m === 'anotado' ? 'ativo' : ''}" data-modo="anotado">Só o anotado</button>
    </div>
    <p class="dica">${exp}</p>
  </div>`;
}

// Gasto do dia a dia de verdade: lançamentos avulsos de saída (não conta reserva nem fatura).
const ehDiaADia = m => m.valor < 0 && m.repetir !== 'mensal' && m.repetir !== 'parcelas' && m.repetir !== 'diario'
  && m.categoria !== 'Reserva' && m.categoria !== 'Cartão de crédito';

export function numerosDoMes(ini, hoje = hojeISO()) {
  const fim = fimDoMes(ini);
  const r = resumoMes(comPrevisao(D.lista(), hoje), ini, fim);
  const m = metas();
  const resultado = r.entradas - r.saidas - r.guardado;
  const guardadoPct = r.entradas ? (r.guardado / r.entradas) * 100 : 0;
  const custoPct = r.entradas ? (r.saidas / r.entradas) * 100 : 0;
  // Média por dia só do que já passou (no mês atual) ou do mês inteiro (meses passados).
  let ateReal = fim < hoje ? fim : hoje;
  let dias = ini > hoje ? 0 : diffDias(ini, ateReal) + 1;
  const gastoReal = dias ? -movimentos(D.lista(), ini, ateReal).filter(ehDiaADia).reduce((s, x) => s + x.valor, 0) : 0;
  return { r, resultado, guardadoPct, custoPct, custo: r.saidas, guardado: r.guardado, entradas: r.entradas,
    metaPct: m.guardarPct, diarioMedio: dias ? Math.round(gastoReal / dias) : null, limiteDia: limiteDia(), dias };
}

// Custo de vida mensal: média das saídas previstas dos próximos 3 meses (sem contar o que vai para a reserva).
export function custoDeVida(hoje = hojeISO()) {
  // A meta da reserva usa sempre o custo provável, qualquer que seja o modo escolhido.
  const lista = comPrevisao(D.lista(), hoje, { sempre: true });
  let soma = 0;
  for (let i = 1; i <= 3; i++) {
    const { y, m } = partes(somaMeses(hoje, i, 1));
    const ini = iso(y, m, 1);
    soma += resumoMes(lista, ini, fimDoMes(ini)).saidas;
  }
  return Math.round(soma / 3);
}

const pct = v => `${v.toFixed(1).replace('.', ',')}%`;

export function cartaoNumeros(ini) {
  const n = numerosDoMes(ini);
  const linha = (titulo, valor, cls, detalhe) => `<li><div class="info"><b>${titulo}</b><small>${detalhe}</small></div><span class="valor ${cls}">${valor}</span></li>`;
  const futuro = ini > hojeISO();
  return `
  <section class="cartao">
    <h2>Números do mês</h2>
    <ul class="lista">
      ${n.entradas < 10000 ? `<li><div class="info"><b>Guardado e custo de vida</b><small>Ainda não tem entradas anotadas neste mês para calcular as porcentagens.</small></div></li>` : `${linha('Guardado', pct(n.guardadoPct), n.guardadoPct >= n.metaPct ? 'pos' : 'neg', `${reais(n.guardado)} da renda · meta de ${n.metaPct}%`)}
      ${linha('Custo de vida', reais(n.custo), n.custoPct > 100 ? 'neg' : '', `${pct(n.custoPct)} do que entrou${n.custoPct > 100 ? ' · acima da renda' : ''}`)}`}
      ${n.limiteDia ? linha('Dia a dia', n.diarioMedio == null ? '—' : `${reais(n.diarioMedio)}/dia`, n.diarioMedio != null && n.diarioMedio > n.limiteDia ? 'neg' : 'pos',
        futuro ? `previsto: ${reais(n.limiteDia)}/dia` : `média real · combinado: ${reais(n.limiteDia)}/dia`)
        : `<li><div class="info"><b>Dia a dia</b><small>Combine um valor por mês para o dia a dia em Casa › Metas.</small></div><button class="chip" data-ir="ajustes">Combinar</button></li>`}
    </ul>
  </section>`;
}

export function cartaoAjuste() {
  const m = metas();
  const v = c => (c / 100).toFixed(2).replace('.', ',');
  return `
  <section class="cartao">
    <h2>Metas</h2>
    <form data-metas-form>
      <div class="linha l-valor"><div><label>Gasto do dia a dia por mês (R$)</label><small class="dica">Mercado do dia, lanche, Uber, farmácia. O app espalha pelos dias que faltam.</small></div>
        <div class="campo-valor" style="align-self:end"><input name="diaADia" inputmode="decimal" placeholder="0,00" value="${m.diaADiaMes ? v(m.diaADiaMes) : ''}"></div></div>
      <div class="linha l-2" style="margin-top:8px">
        <div><label>Guardar por mês (% da renda)</label><input name="guardarPct" type="number" min="0" max="90" value="${m.guardarPct}"></div>
        <div><label>Reserva ideal (meses de custo de vida)</label><input name="reservaMeses" type="number" min="1" max="24" value="${m.reservaMeses}"></div>
      </div>
      <button class="btn" style="margin-top:8px">Salvar metas</button>
      ${m.diaADiaMes ? `<p class="dica">Dá cerca de <b>${reais(limiteDia())}</b> por dia.</p>` : ''}
    </form>
  </section>`;
}

export function aoEnviar(f, v, { aposSalvar }) {
  if (f.dataset.metasForm === undefined) return false;
  D.salvarCfg({ metas: { diaADiaMes: paraCentavos(v.diaADia), guardarPct: Math.max(0, Number(v.guardarPct) || 0), reservaMeses: Math.max(1, Number(v.reservaMeses) || 6) } });
  aposSalvar('Metas salvas');
  return true;
}
