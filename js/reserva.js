// Reserva: dinheiro guardado que não entra no saldo do dia a dia.
// O valor é uma base (num dia) mais os lançamentos da categoria "Reserva" depois desse dia:
// guardar = sai da conta e entra na reserva; tirar = volta para a conta.
import * as D from './dados.js?v=1.34.1';
import { movimentos } from './previsao.js?v=1.34.1';
import { hojeISO, somaDias, reais, paraCentavos, fimDoMes, somaMeses, partes, iso } from './util.js?v=1.34.1';
import { metas, custoDeVida } from './metas.js?v=1.34.1';

export const CATEGORIA = 'Reserva';
const ehReserva = l => l.categoria === CATEGORIA;
let formAberto = ''; // 'guardar' | 'tirar' | ''

export function saldoReserva(ate = hojeISO()) {
  const r = D.get().cfg.reserva;
  if (!r) return null;
  const movs = movimentos(D.lista().filter(ehReserva), somaDias(r.data, 1), ate);
  return r.base - movs.reduce((s, m) => s + m.valor, 0);
}

export function definirReservaHoje(centavos) {
  const h = hojeISO();
  const movsHoje = movimentos(D.lista().filter(ehReserva), h, h).reduce((s, m) => s + m.valor, 0);
  garantirCategoria();
  D.salvarCfg({ reserva: { base: centavos + movsHoje, data: somaDias(h, -1) } });
}

function garantirCategoria() {
  const cats = D.get().cfg.categorias || [];
  if (!cats.some(c => c.nome === CATEGORIA)) D.salvarCfg({ categorias: [...cats, { nome: CATEGORIA, orcamento: 0 }] });
}

export function cartaoReserva() {
  const agora = saldoReserva();
  if (agora === null) return `
  <section class="cartao reserva">
    <div class="cabeca-lista"><h2>Reserva</h2></div>
    <p class="sub" style="margin:-4px 0 10px">Guarde aqui quanto vocês têm separado. Fica fora do saldo do dia a dia.</p>
    <button class="btn pequeno escuro" data-sec-casa="reserva">Informar a reserva</button>
  </section>`;
  const fim = fimDoMes(somaMeses(hojeISO(), 1));
  const futuro = saldoReserva(fim);
  const custo = custoDeVida();
  const meta = metas().reservaMeses;
  const alvo = custo * meta;
  const cobre = custo ? agora / custo : 0;
  const cobreTxt = cobre >= 1 ? `${cobre.toFixed(1).replace('.', ',')} ${cobre < 2 ? 'mês' : 'meses'}` : `${Math.max(0, Math.round(cobre * 30))} ${Math.round(cobre * 30) === 1 ? 'dia' : 'dias'}`;
  const pctMeta = alvo ? Math.min(100, Math.round((agora / alvo) * 100)) : 0;
  const temGuardarMensal = D.lista().some(l => l.categoria === CATEGORIA && l.tipo === 'saida' && l.repetir === 'mensal');
  let quando = '';
  if (alvo && agora < alvo && temGuardarMensal) {
    for (let i = 1; i <= 120; i++) {
      const d = fimDoMes(somaMeses(hojeISO(), i, 1));
      if (saldoReserva(d) >= alvo) { quando = new Date(`${d}T12:00:00Z`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' }); break; }
    }
  }
  return `
  <section class="cartao reserva">
    <div class="cabeca-lista"><h2>Reserva</h2><strong class="valor-reserva">${reais(agora)}</strong></div>
    ${custo ? `<p class="sub" style="margin:-6px 0 6px">Cobre <b>${cobreTxt}</b> do custo de vida de vocês (${reais(custo)} por mês).</p>
    <div class="barra"><i style="width:${pctMeta}%"></i></div>
    <p class="dica" style="margin:4px 0 8px">${agora >= alvo ? `Meta de ${meta} meses alcançada!` : `${pctMeta}% da meta de ${meta} meses (${reais(alvo)}). Faltam ${reais(alvo - agora)}.`}
      ${quando ? ` No ritmo previsto, vocês chegam lá em <b>${quando}</b>.` : ''}
      ${futuro !== agora ? ` Fim do mês que vem: <b>${reais(futuro)}</b>.` : ''}</p>` : ''}
    ${!temGuardarMensal && agora < alvo ? `<form data-reserva-form="mensal" class="linha l-valor" style="margin:4px 0 10px">
      <div><label>Guardar todo mês (R$)</label><input name="valor" inputmode="decimal" placeholder="0,00" required></div>
      <div class="linha l-2" style="margin:0;align-self:end"><div><label>Dia</label><input name="dia" type="number" min="1" max="31" value="6" required></div><div style="align-self:end"><button class="btn largo">Salvar</button></div></div>
    </form>` : ''}
    <div class="btns" style="margin:0">
      <button class="btn pequeno ${formAberto === 'guardar' ? '' : 'contorno'}" data-reserva="guardar">+ Guardar</button>
      <button class="btn pequeno ${formAberto === 'tirar' ? '' : 'contorno'}" data-reserva="tirar">− Tirar</button>
    </div>
    ${formAberto ? `
    <form data-reserva-form="${formAberto}" class="linha l-valor" style="margin-top:10px">
      <div class="campo-valor"><label>${formAberto === 'guardar' ? 'Quanto vai guardar' : 'Quanto vai tirar'} (R$)</label><input name="valor" inputmode="decimal" placeholder="0,00" required autofocus></div>
      <div style="align-self:end"><button class="btn largo">${formAberto === 'guardar' ? 'Guardar' : 'Tirar'}</button></div>
    </form>
    <p class="dica">${formAberto === 'guardar' ? 'Sai do saldo da conta e entra na reserva.' : 'Sai da reserva e volta para o saldo da conta.'}</p>` : ''}
  </section>`;
}

export function cartaoAjuste() {
  const agora = saldoReserva();
  return `
  <section class="cartao">
    <h2>Reserva</h2>
    <p class="sub" style="margin:-4px 0 10px">${agora === null ? 'Quanto vocês têm guardado (caixinha, poupança). Não entra no saldo do dia a dia.' : `Pelo app, a reserva está em <b>${reais(agora)}</b>. Se não bater com o banco, corrija aqui.`}</p>
    <form data-reserva-form="corrigir" class="linha l-valor">
      <div class="campo-valor"><label>Reserva hoje (R$)</label><input name="valor" inputmode="decimal" placeholder="${agora === null ? '0,00' : (agora / 100).toFixed(2).replace('.', ',')}" required></div>
      <div style="align-self:end"><button class="btn largo">Salvar</button></div>
    </form>
  </section>`;
}

export function aoClicar(t, { render }) {
  if (!t.dataset.reserva) return false;
  formAberto = formAberto === t.dataset.reserva ? '' : t.dataset.reserva;
  render();
  return true;
}

export function aoEnviar(f, v, { aposSalvar, aviso }) {
  const qual = f.dataset.reservaForm;
  if (!qual) return false;
  const valor = paraCentavos(v.valor);
  if (qual === 'corrigir') { definirReservaHoje(valor); aposSalvar('Reserva salva'); return true; }
  if (!valor) { aviso('Coloque um valor'); return true; }
  if (qual === 'mensal') {
    if (D.get().cfg.reserva == null) definirReservaHoje(0);
    garantirCategoria();
    const h = hojeISO(); const { y, m, d } = partes(h); const dia = Math.min(28, Math.max(1, Number(v.dia) || 6));
    const data = dia > d ? iso(y, m, dia) : somaMeses(iso(y, m, 1), 1, dia);
    D.salvarLancamento({ tipo: 'saida', descricao: 'Guardar na reserva', valor, data, repetir: 'mensal', categoria: CATEGORIA, quem: 'casal' });
    aposSalvar(`Combinado: ${reais(valor)} na reserva todo dia ${dia}`);
    return true;
  }
  if (D.get().cfg.reserva == null) definirReservaHoje(0);
  garantirCategoria();
  const guardar = qual === 'guardar';
  D.salvarLancamento({ tipo: guardar ? 'saida' : 'entrada', descricao: guardar ? 'Guardado na reserva' : 'Tirado da reserva', valor, data: hojeISO(), repetir: 'once', categoria: CATEGORIA, quem: 'casal' });
  formAberto = '';
  aposSalvar(guardar ? `${reais(valor)} guardado na reserva` : `${reais(valor)} tirado da reserva`);
  return true;
}
