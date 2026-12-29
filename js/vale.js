// Vale alimentação da Kamila: R$ 70 por dia útil. O cartão está com o pai dela,
// que transfere o mesmo valor por Pix para a conta da Kamila entre o dia 20 e o fim do mês.
// O app mantém um lançamento mensal e recalcula o valor de cada mês pelos dias úteis.
// Contamos a chegada no último dia do mês (o pior caso) e que o crédito paga os dias úteis
// do mês seguinte; as duas coisas mudam em "ajustar".
import * as D from './dados.js?v=1.26.1';
import { iso, partes, diasNoMes, somaDias, somaMeses, hojeISO, reais, paraCentavos } from './util.js?v=1.26.1';
import { icone } from './icones.js?v=1.26.1';

export const ID = 'vale-alimentacao';
const PADRAO = { valorDia: 7000, referencia: 'seguinte', facultativos: false, local: 'sp' };
export const config = () => ({ ...PADRAO, ...(D.get().cfg.vale || {}) });
const lanc = () => { const l = D.get().lancamentos[ID]; return l && !l.apagado ? l : null; };

// Domingo de Páscoa (algoritmo de Meeus), base dos feriados móveis.
function pascoa(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  return iso(y, Math.floor((h + l - 7 * m + 114) / 31), ((h + l - 7 * m + 114) % 31) + 1);
}

// Feriados nacionais (lei federal). Carnaval e Corpus Christi são ponto facultativo:
// só contam como folga se a empresa folgar. Feriados estaduais e municipais não entram.
export function feriados(y, { facultativos = false, local = '' } = {}) {
  const p = pascoa(y);
  const lista = {
    [iso(y, 1, 1)]: 'Ano Novo', [somaDias(p, -2)]: 'Sexta Santa', [iso(y, 4, 21)]: 'Tiradentes',
    [iso(y, 5, 1)]: 'Dia do Trabalho', [iso(y, 9, 7)]: 'Independência', [iso(y, 10, 12)]: 'Aparecida',
    [iso(y, 11, 2)]: 'Finados', [iso(y, 11, 15)]: 'República', [iso(y, 11, 20)]: 'Consciência Negra',
    [iso(y, 12, 25)]: 'Natal',
  };
  // Cidade de São Paulo (Lei municipal 14.485/2007) e estado de SP (9 de julho, Lei estadual 9.497/1997)
  if (local === 'sp') Object.assign(lista, { [iso(y, 1, 25)]: 'aniversário de SP', [iso(y, 7, 9)]: 'Revolução de 32', [somaDias(p, 60)]: 'Corpus Christi' });
  if (facultativos) Object.assign(lista, { [somaDias(p, -48)]: 'Carnaval', [somaDias(p, -47)]: 'Carnaval', [somaDias(p, 60)]: 'Corpus Christi' });
  return lista;
}

export function diasUteis(y, m, opc = {}) {
  const fer = feriados(y, opc);
  let n = 0; const fora = [];
  for (let d = 1; d <= diasNoMes(y, m); d++) {
    const dt = iso(y, m, d), sem = new Date(`${dt}T12:00:00Z`).getUTCDay();
    if (sem === 0 || sem === 6) continue;
    if (fer[dt]) { if (!fora.includes(fer[dt])) fora.push(fer[dt]); continue; }
    n++;
  }
  return { n, fora };
}

// Quanto chega na transferência do mês (y, m)
export function doMes(y, m) {
  const c = config();
  const r = c.referencia === 'seguinte' ? partes(somaMeses(iso(y, m, 1), 1)) : { y, m };
  const { n, fora } = diasUteis(r.y, r.m, { facultativos: c.facultativos, local: c.local });
  return { valor: n * c.valorDia, dias: n, fora, ref: iso(r.y, r.m, 1), data: iso(y, m, diasNoMes(y, m)) };
}

// Recalcula os próximos 12 meses. Não mexe no que vocês confirmaram ou ajustaram à mão.
export function atualizarPrevisao() {
  const l = lanc();
  if (!l) return false;
  const aj = { ...(l.ajustes || {}) };
  let mudou = false;
  let { y, m } = partes(hojeISO());
  for (let i = 0; i < 12; i++) {
    const original = iso(y, m, Math.min(partes(l.data).d, diasNoMes(y, m)));
    if (original >= l.data) {
      const atual = aj[original];
      if (!atual || atual.fonte === 'diasuteis') {
        const x = doMes(y, m);
        if (!atual || atual.valor !== x.valor || atual.data !== x.data) { aj[original] = { valor: x.valor, data: x.data, fonte: 'diasuteis' }; mudou = true; }
      }
    }
    m++; if (m > 12) { m = 1; y++; }
  }
  if (mudou) D.salvarLancamento({ id: ID, ajustes: aj });
  return mudou;
}

const nomeMes = isoData => new Date(`${isoData.slice(0, 7)}-15T12:00:00Z`).toLocaleDateString('pt-BR', { month: 'long', timeZone: 'UTC' });
let ajustando = false;

export function cartaoVale() {
  const l = lanc();
  if (!l) return '';
  const c = config();
  const { y, m } = partes(hojeISO());
  const meses = Array.from({ length: 5 }, (_, i) => { const p = partes(somaMeses(iso(y, m, 1), i)); return { ...doMes(p.y, p.m), y: p.y, m: p.m }; })
    .filter(x => x.data >= l.data);
  const conf = Object.entries(l.ajustes || {}).filter(([, a]) => a.fonte === 'confirmado').map(([k]) => k.slice(0, 7));
  return `
  <section class="cartao vale">
    <div class="cabeca-lista"><h2><span class="bola peq c-amarelo">${icone('carrinho')}</span> Vale alimentação</h2></div>
    <p class="sub" style="margin:-4px 0 10px">${reais(c.valorDia)} por dia útil. Chega por Pix na conta da ${D.nomeDe(l.quem || 'b')} entre o dia 20 e o fim do mês. Quando chegar um valor parecido, o app pergunta se é ele.</p>
    <ul class="vale-meses">${meses.map(x => `<li>
      <span>${nomeMes(x.data)}</span>
      <small>${x.dias} dias úteis de ${nomeMes(x.ref)}${x.fora.length ? ` · sem ${x.fora.join(', ')}` : ''}</small>
      <b>${conf.includes(x.data.slice(0, 7)) ? '✓ ' : ''}${reais(x.valor)}</b></li>`).join('')}</ul>
    <div class="btns" style="margin:10px 0 0"><button class="chip" data-vale="ajustar">${ajustando ? 'fechar' : 'ajustar'}</button></div>
    ${ajustando ? `
    <form data-vale-form="1" autocomplete="off" style="margin-top:10px">
      <div class="linha l-2">
        <div><label>Valor por dia útil (R$)</label><input name="valorDia" inputmode="decimal" value="${(c.valorDia / 100).toFixed(2).replace('.', ',')}"></div>
        <div><label>A transferência paga os dias de</label><select name="referencia">
          <option value="seguinte" ${c.referencia === 'seguinte' ? 'selected' : ''}>mês seguinte</option>
          <option value="mesmo" ${c.referencia === 'mesmo' ? 'selected' : ''}>mesmo mês</option></select></div>
      </div>
      <div class="linha"><div><label>Feriados da cidade da empresa</label><select name="local">
          <option value="sp" ${c.local === 'sp' ? 'selected' : ''}>São Paulo (capital)</option>
          <option value="" ${c.local !== 'sp' ? 'selected' : ''}>só os nacionais</option></select></div></div>
      <div class="linha"><div><label>Folga no Carnaval e Corpus Christi?</label><select name="facultativos">
          <option value="" ${!c.facultativos ? 'selected' : ''}>não, trabalha</option>
          <option value="1" ${c.facultativos ? 'selected' : ''}>sim, folga</option></select></div></div>
      <button class="btn largo">Salvar</button>
    </form>` : ''}
  </section>`;
}

export function aoClicar(t, { render }) {
  if (!t.dataset.vale) return false;
  ajustando = !ajustando; render(); return true;
}

export function aoEnviar(f, v, { aposSalvar }) {
  if (!f.dataset.valeForm) return false;
  D.salvarCfg({ vale: { ...config(), valorDia: paraCentavos(v.valorDia) || config().valorDia, referencia: v.referencia, facultativos: !!v.facultativos, local: v.local } });
  atualizarPrevisao();
  ajustando = false;
  aposSalvar('Vale alimentação recalculado');
  return true;
}

// ---------- "É esse?" para o que chega pelo banco ----------
// Procura um movimento previsto (não confirmado) do mesmo tipo, valor até 20% diferente
// e data até 12 dias antes ou 20 dias depois do que chegou.
export function sugestaoPara(item, ocorrenciasPrevistas) {
  let melhor = null;
  for (const o of ocorrenciasPrevistas) {
    if ((o.valor > 0) !== (item.tipo === 'entrada')) continue;
    const aj = (D.get().lancamentos[o.id]?.ajustes || {})[o.dataOriginal];
    if (aj?.fonte === 'confirmado') continue;
    const prev = Math.abs(o.valor);
    const dif = Math.abs(prev - item.valor) / Math.max(prev, 1);
    if (dif > 0.2) continue;
    const dias = (new Date(`${o.data}T12:00:00Z`) - new Date(`${item.data}T12:00:00Z`)) / 864e5;
    if (dias < -12 || dias > 20) continue;
    const nota = dif + Math.abs(dias) / 100;
    if (!melhor || nota < melhor.nota) melhor = { ...o, nota };
  }
  return melhor;
}

// Texto curto para o quadradinho da Casa: quanto cai no próximo mês
export function resumoCasa() {
  const l = lanc();
  if (!l) return 'Não cadastrado';
  const { y, m } = partes(hojeISO());
  const x = doMes(y, m);
  return x && x.valor ? `${reais(x.valor)} em ${nomeMes(x.data).toLowerCase()}` : 'Quanto cai por mês';
}
