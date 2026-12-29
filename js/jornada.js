// Em que fase da vida financeira o casal está, calculado com os próprios números.
import * as D from './dados.js?v=1.23.0';
import * as M from './metas.js?v=1.23.0';
import * as R from './reserva.js?v=1.23.0';
import { indicadores } from './previsao.js?v=1.23.0';
import { hojeISO, somaMeses, partes, iso, reais } from './util.js?v=1.23.0';

const FASES = [
  { id: 'vermelho', nome: 'Sair do vermelho', icone: '🚨' },
  { id: 'sobrar', nome: 'Fazer sobrar', icone: '🌱' },
  { id: 'reserva', nome: 'Montar a reserva', icone: '🛟' },
  { id: 'patrimonio', nome: 'Construir patrimônio', icone: '🏡' },
];

export function faseAtual(h = hojeISO()) {
  const st = D.get();
  const k = indicadores(st.cfg, M.comPrevisao(D.lista(), h, { sempre: true }), h);
  if (k.diasNegativos > 0 || k.saldoHoje < 0) {
    return { fase: 'vermelho', passo: `A previsão mostra ${k.diasNegativos} ${k.diasNegativos === 1 ? 'dia' : 'dias'} no vermelho até o fim do mês que vem${k.primeiroNegativo ? `, a partir de ${new Date(`${k.primeiroNegativo}T12:00:00Z`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', timeZone: 'UTC' })}` : ''}. O primeiro passo é ajustar datas ou cortar gastos para isso sumir.` };
  }
  const meta = M.metas();
  let ent = 0, guard = 0;
  for (let i = 1; i <= 3; i++) {
    const { y, m } = partes(somaMeses(h, i, 1));
    const n = M.numerosDoMes(iso(y, m, 1), h);
    ent += n.entradas; guard += n.guardado;
  }
  const pct = ent ? (guard / ent) * 100 : 0;
  if (ent && pct < meta.guardarPct) {
    return { fase: 'sobrar', passo: `Nos próximos 3 meses, a previsão é guardar em média ${pct.toFixed(0)}% da renda. A meta é ${meta.guardarPct}%: faltam cerca de ${reais(Math.round((ent * meta.guardarPct / 100 - guard) / 3))} por mês.` };
  }
  const agora = R.saldoReserva() ?? 0;
  const custo = M.custoDeVida(h);
  if (custo && agora < custo * meta.reservaMeses) {
    return { fase: 'reserva', passo: `A reserva cobre ${(agora / custo).toFixed(1).replace('.', ',')} de ${meta.reservaMeses} meses de custo de vida. Faltam ${reais(custo * meta.reservaMeses - agora)}.` };
  }
  return { fase: 'patrimonio', passo: 'Reserva completa! Agora o que sobra pode ir para objetivos maiores e investimentos de longo prazo.' };
}

export function cartaoJornada() {
  if (!D.get().local.configurado) return '';
  const { fase, passo } = faseAtual();
  const i = FASES.findIndex(f => f.id === fase);
  return `
  <section class="cartao jornada">
    <h2>A jornada de vocês</h2>
    <ol class="fases">${FASES.map((f, j) => `<li class="${j < i ? 'feita' : j === i ? 'atual' : ''}"><span>${j < i ? '✓' : f.icone}</span>${f.nome}</li>`).join('')}</ol>
    <p class="sub" style="margin:10px 0 0"><b>Agora:</b> ${passo}</p>
  </section>`;
}
