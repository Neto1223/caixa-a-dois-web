import { bolinhaTipo } from './icones.js?v=1.19.0';
// Tabela de saldos do mês, dia a dia: o que entrou, o que saiu e como fica o saldo em cada dia.
// No celular mostra uma coluna por vez (escolhida nos chips); no computador mostra todas.
import * as D from './dados.js?v=1.19.0';
import * as M from './metas.js?v=1.19.0';
import { movimentos, saldoEm } from './previsao.js?v=1.19.0';
import { hojeISO, somaDias, somaMeses, fimDoMes, partes, iso, reais, escapar as e } from './util.js?v=1.19.0';

export const COLUNAS = [
  { id: 'entradas', nome: 'Entradas', curto: 'Entrou' },
  { id: 'contas', nome: 'Contas', curto: 'Contas' },
  { id: 'diaadia', nome: 'Dia a dia', curto: 'Dia a dia' },
  { id: 'reserva', nome: 'Reserva', curto: 'Reserva' },
  { id: 'cartao', nome: 'Cartão', curto: 'Cartão' },
];

let mes = null;        // primeiro dia do mês mostrado
let coluna = 'diaadia';
let aberto = '';       // dia com os detalhes abertos

const inicioDoMes = d => { const { y, m } = partes(d); return iso(y, m, 1); };

function classifica(m) {
  if (m.categoria === 'Reserva') return 'reserva';
  if (m.valor > 0) return 'entradas';
  if (m.repetir === 'diario' || m.repetir === 'once' || !m.repetir) return 'diaadia';
  return 'contas';
}

export function dadosDoMes(ini, hoje = hojeISO()) {
  const fim = fimDoMes(ini);
  const cfg = D.get().cfg;
  const lista = M.comPrevisao(D.lista(), hoje);
  const movs = movimentos(lista, ini, fim);
  const cartao = movimentos(lista, ini, fim, { cartao: true });
  let saldo = saldoEm(cfg, lista, somaDias(ini, -1));
  const dias = [];
  for (let d = ini; d <= fim; d = somaDias(d, 1)) {
    const doDia = movs.filter(m => m.data === d);
    const linha = { data: d, entradas: 0, contas: 0, diaadia: 0, reserva: 0, cartao: 0, movs: doDia, compras: cartao.filter(m => m.data === d) };
    for (const m of doDia) {
      const c = classifica(m);
      linha[c] += c === 'entradas' ? m.valor : -m.valor;
      saldo += m.valor;
    }
    for (const m of linha.compras) linha.cartao += -m.valor;
    linha.saldo = cfg.saldoBaseData && d < cfg.saldoBaseData ? null : saldo; // antes de começar a usar o app, não sabemos
    dias.push(linha);
  }
  const total = Object.fromEntries(COLUNAS.map(c => [c.id, dias.reduce((s, x) => s + x[c.id], 0)]));
  return { dias, total, fim };
}

// Cor do saldo: verde quando folgado, amarelo quando está perto do zero, vermelho quando negativo.
function corSaldo(saldo, max, min) {
  if (saldo < 0) {
    const a = 0.25 + 0.5 * Math.min(1, saldo / (min || -1));
    return `background:rgba(229,72,77,${a.toFixed(2)})`;
  }
  const folga = Math.max(50000, max * 0.12);
  if (saldo < folga) return `background:rgba(230,170,40,${(0.22 + 0.25 * (1 - saldo / folga)).toFixed(2)})`;
  const a = 0.14 + 0.4 * Math.min(1, saldo / (max || 1));
  return `background:rgba(143,182,31,${a.toFixed(2)})`;
}

const valorCel = v => (v ? reais(v) : '<span class="zero">—</span>');

export function telaTabela() {
  const h = hojeISO();
  if (!mes) mes = inicioDoMes(h);
  const { dias, total } = dadosDoMes(mes, h);
  const conhecidos = dias.filter(x => x.saldo !== null).map(x => x.saldo);
  const max = Math.max(...conhecidos, 0);
  const min = Math.min(...conhecidos, 0);
  const nomeMes = new Date(`${mes}T12:00:00Z`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const cel = (c, v) => `<td class="c ${c === coluna ? 'sel' : ''} n">${valorCel(v)}</td>`;
  return `
  <div class="mes-nav">
    <button data-tmes="-1" aria-label="Mês anterior">‹</button>
    <h2>${nomeMes.charAt(0).toUpperCase() + nomeMes.slice(1)}</h2>
    <button data-tmes="1" aria-label="Próximo mês">›</button>
  </div>
  <div class="cols-tabela">${COLUNAS.map(c => `<button class="chip ${c.id === coluna ? 'feito' : ''}" data-coluna="${c.id}">${bolinhaTipo(c.id, true)}${c.nome}</button>`).join('')}
    ${mes !== inicioDoMes(h) ? '<button class="chip" data-tmes="hoje">Hoje</button>' : ''}</div>
  <section class="cartao tabela-cartao">
    <table class="tab-saldos">
      <thead><tr><th class="dia">Dia</th>${COLUNAS.map(c => `<th class="c ${c.id === coluna ? 'sel' : ''} n">${c.curto}</th>`).join('')}<th class="n">Saldo</th></tr></thead>
      <tbody>
      ${dias.map(x => {
        const { d } = partes(x.data);
        const passado = x.data < h, ehHoje = x.data === h;
        const tem = x.movs.length || x.compras.length;
        return `
        <tr class="${ehHoje ? 'hoje' : ''} ${passado ? 'passado' : ''} ${tem ? 'tem' : ''}" data-tdia="${x.data}">
          <td class="dia">${d}${passado ? '<i>✓</i>' : ''}</td>
          ${COLUNAS.map(c => cel(c.id, x[c.id])).join('')}
          ${x.saldo === null ? '<td class="n saldo"><span class="zero">—</span></td>' : `<td class="n saldo" style="${corSaldo(x.saldo, max, min)}">${reais(x.saldo)}</td>`}
        </tr>
        ${aberto === x.data && tem ? `<tr class="detalhe"><td colspan="${COLUNAS.length + 2}"><ul>${[...x.movs, ...x.compras].map(m => `
          <li><span>${e(m.descricao)}${m.meio === 'credito' && m.valor < 0 ? ' <small>(crédito)</small>' : ''}${m.id === '__diaadia__' ? ' <small>(previsto)</small>' : ''}</span><b class="${m.valor > 0 ? 'pos' : ''}">${reais(m.valor, { sinal: true })}</b></li>`).join('')}</ul></td></tr>` : ''}`;
      }).join('')}
      </tbody>
      <tfoot><tr><td class="dia">Total</td>${COLUNAS.map(c => cel(c.id, total[c.id])).join('')}<td class="n">${reais(dias[dias.length - 1].saldo)}</td></tr></tfoot>
    </table>
  </section>
  <p class="dica">Toque num dia para ver o que entra e sai. Verde é folga, amarelo é perto do zero e vermelho é saldo negativo. ✓ marca os dias que já passaram.</p>`;
}

export function aoClicar(t, { render }) {
  const ds = t.dataset;
  if (ds.tmes) { mes = ds.tmes === 'hoje' ? inicioDoMes(hojeISO()) : somaMeses(mes, Number(ds.tmes), 1); aberto = ''; render(); return true; }
  if (ds.coluna) { coluna = ds.coluna; render(); return true; }
  if (ds.tdia) { aberto = aberto === ds.tdia ? '' : ds.tdia; render(); return true; }
  return false;
}
