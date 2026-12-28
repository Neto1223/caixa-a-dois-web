// Reserva: dinheiro guardado que não entra no saldo do dia a dia.
// O valor é uma base (num dia) mais os lançamentos da categoria "Reserva" depois desse dia:
// guardar = sai da conta e entra na reserva; tirar = volta para a conta.
import * as D from './dados.js';
import { movimentos } from './previsao.js';
import { hojeISO, somaDias, reais, paraCentavos, fimDoMes, somaMeses } from './util.js';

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
    <button class="btn pequeno escuro" data-ir="ajustes">Informar a reserva</button>
  </section>`;
  const fim = fimDoMes(somaMeses(hojeISO(), 1));
  const futuro = saldoReserva(fim);
  return `
  <section class="cartao reserva">
    <div class="cabeca-lista"><h2>Reserva</h2><strong class="valor-reserva">${reais(agora)}</strong></div>
    ${futuro !== agora ? `<p class="dica" style="margin:-6px 0 8px">Com o que já está previsto, chega a <b>${reais(futuro)}</b> no fim do mês que vem.</p>` : ''}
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
  if (D.get().cfg.reserva == null) definirReservaHoje(0);
  garantirCategoria();
  const guardar = qual === 'guardar';
  D.salvarLancamento({ tipo: guardar ? 'saida' : 'entrada', descricao: guardar ? 'Guardado na reserva' : 'Tirado da reserva', valor, data: hojeISO(), repetir: 'once', categoria: CATEGORIA, quem: 'casal' });
  formAberto = '';
  aposSalvar(guardar ? `${reais(valor)} guardado na reserva` : `${reais(valor)} tirado da reserva`);
  return true;
}
