// Aba Vida: o que não é dinheiro. Treino, alimentação (receita da médica e cardápio) e ciclo.
// Cada registro sincroniza entre os dois celulares (D.salvarVida). Novos módulos entram em MODULOS.
import * as D from './dados.js?v=1.7.0';
import { hojeISO, somaDias, diffDias, dataCurta, escapar as e, partes } from './util.js?v=1.7.0';
import { icone } from './icones.js?v=1.7.0';

let sub = '';           // '' (início) | 'treino' | 'alimentacao' | 'ciclo'
let diaCardapio = null; // 0..6
let editandoTreino = null;

const SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const SEMANA_LONGA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const REFEICOES = [['cafe', 'Café da manhã'], ['almoco', 'Almoço'], ['lanche', 'Lanche'], ['jantar', 'Jantar']];
const diaSemana = iso => new Date(`${iso}T12:00:00Z`).getUTCDay();
const pessoas = () => [['a', D.nomeDe('a')], ['b', D.nomeDe('b')]];
const doTipo = t => D.vidaItens().filter(v => v.tipo === t);

export const MODULOS = [
  { id: 'treino', nome: 'Treino', cor: 'laranja', ic: 'raio', desc: 'Planilha de cada um e o que foi feito' },
  { id: 'alimentacao', nome: 'Alimentação', cor: 'verde', ic: 'talheres', desc: 'Receita da médica e cardápio da semana' },
  { id: 'ciclo', nome: 'Ciclo e vida a dois', cor: 'rosa', ic: 'coracao', desc: 'Ciclo da Kamila, fases e intimidade' },
];
const EM_BREVE = ['Sono', 'Água', 'Peso e medidas', 'Humor', 'Metas do casal', 'Lista de compras'];

// ---------- Ciclo ----------
export function ciclo(hoje = hojeISO()) {
  const inicios = [...new Set(doTipo('menstruacao').map(v => v.data))].sort();
  if (!inicios.length) return null;
  const durs = inicios.slice(1).map((d, i) => diffDias(inicios[i], d)).filter(n => n >= 20 && n <= 45).slice(-6);
  const media = durs.length ? Math.round(durs.reduce((s, n) => s + n, 0) / durs.length) : 28;
  const ultimo = inicios.filter(d => d <= hoje).pop() || inicios[0];
  const dia = diffDias(ultimo, hoje) + 1;
  const proxima = somaDias(ultimo, media);
  const ovul = media - 14; // dia do ciclo da ovulação provável
  const fase = dia <= 5 ? 'menstrual' : dia < ovul - 1 ? 'folicular' : dia <= ovul + 1 ? 'ovulatoria' : 'lutea';
  return { inicios, media, ultimo, dia, proxima, atraso: Math.max(0, diffDias(proxima, hoje)), fase,
    fertilDe: somaDias(ultimo, ovul - 6), fertilAte: somaDias(ultimo, ovul), estimado: durs.length < 2 };
}

const FASES = {
  menstrual: { nome: 'Menstruação', cor: 'vermelho', comida: 'Alimentos com ferro (feijão, folhas escuras, carne magra) e bastante água.', treino: 'Treino leve: caminhada, alongamento, mobilidade. Respeite o corpo.' },
  folicular: { nome: 'Fase folicular', cor: 'verde', comida: 'Boa fase para proteína e refeições variadas; o apetite costuma estar mais estável.', treino: 'A energia tende a subir: bom momento para treinos mais fortes.' },
  ovulatoria: { nome: 'Ovulação provável', cor: 'amarelo', comida: 'Fibras e alimentos frescos; mantenha a hidratação.', treino: 'Pico de energia para muitas mulheres: treino intenso, se estiver bem.' },
  lutea: { nome: 'Fase lútea', cor: 'roxo', comida: 'Mais fome e vontade de doce são comuns: prefira fibras, castanhas e chocolate amargo.', treino: 'Energia pode cair perto da menstruação: treinos moderados funcionam bem.' },
};

// ---------- telas ----------
export function tela() {
  if (sub === 'treino') return telaTreino();
  if (sub === 'alimentacao') return telaAlimentacao();
  if (sub === 'ciclo') return telaCiclo();
  return telaInicio();
}

function voltar(titulo) {
  return `<div class="topo"><div><button class="voltar" data-vida="">‹ Vida</button><h1>${titulo}</h1></div></div>`;
}

function telaInicio() {
  const h = hojeISO(); const c = ciclo(); const ds = diaSemana(h);
  const treinosHoje = (D.vidaItem('v-treinos')?.itens || []).filter(t => t.dias?.includes(ds));
  const card = D.vidaItem('v-cardapio')?.dias?.[ds] || {};
  const temCard = REFEICOES.some(([k]) => card[k]);
  return `
  <div class="ola"><p>Para além do dinheiro</p><h1>Vida a dois 🌱</h1></div>

  <section class="cartao hoje-vida">
    <h2>${icone('calendario', 'tit')} Hoje, ${SEMANA_LONGA[ds]}</h2>
    <ul class="lista">
      <li data-vida="treino"><span class="bola c-laranja">${icone('raio')}</span><div class="info"><b>Treino</b><small>${treinosHoje.length ? treinosHoje.map(t => e(t.nome)).join(', ') : 'Nada planejado para hoje'}</small></div></li>
      <li data-vida="alimentacao"><span class="bola c-verde">${icone('talheres')}</span><div class="info"><b>Cardápio</b><small>${temCard ? e([card.almoco && `Almoço: ${card.almoco}`, card.jantar && `Jantar: ${card.jantar}`].filter(Boolean).join(' · ') || 'ver o dia') : 'Ainda sem cardápio para hoje'}</small></div></li>
      <li data-vida="ciclo"><span class="bola c-rosa">${icone('coracao')}</span><div class="info"><b>Ciclo</b><small>${c ? `${FASES[c.fase].nome} · dia ${c.dia} · ${FASES[c.fase].treino.split(':')[0]}` : 'Registre o início da última menstruação'}</small></div></li>
    </ul>
  </section>

  <div class="modulos">
    ${MODULOS.map(m => `<button class="modulo" data-vida="${m.id}"><span class="bola c-${m.cor}">${icone(m.ic)}</span><b>${m.nome}</b><small>${m.desc}</small></button>`).join('')}
  </div>

  <section class="cartao">
    <h2>${icone('brilho', 'tit')} Em breve</h2>
    <p class="sub" style="margin:-4px 0 10px">Espaço aberto para o que vocês quiserem acompanhar. É só pedir.</p>
    <div class="btns" style="margin:0">${EM_BREVE.map(x => `<span class="chip">${x}</span>`).join('')}</div>
  </section>`;
}

// ---------- Treino ----------
function telaTreino() {
  const h = hojeISO(); const ds = diaSemana(h);
  const itens = D.vidaItem('v-treinos')?.itens || [];
  const feitos = doTipo('treino-feito');
  const ultimos7 = Array.from({ length: 7 }, (_, i) => somaDias(h, i - 6));
  const ed = editandoTreino === 'novo' ? {} : itens.find(t => t.id === editandoTreino);
  return `
  ${voltar('Treino')}
  <section class="cartao">
    <h2>Últimos 7 dias</h2>
    <table class="semana-treino"><tr><td></td>${ultimos7.map(d => `<th>${SEMANA[diaSemana(d)][0]}<small>${partes(d).d}</small></th>`).join('')}<td></td></tr>
      ${pessoas().map(([q, nome]) => { const n = ultimos7.filter(d => feitos.some(f => f.quem === q && f.data === d)).length; return `<tr><td class="quem">${e(nome)}</td>${ultimos7.map(d => `<td>${feitos.some(f => f.quem === q && f.data === d) ? '<i class="ok">●</i>' : '<i>○</i>'}</td>`).join('')}<td class="n">${n}x</td></tr>`; }).join('')}
    </table>
  </section>

  ${itens.map(t => {
    const hoje = t.dias?.includes(ds);
    const quem = t.quem === 'casal' ? pessoas() : pessoas().filter(([q]) => q === t.quem);
    return `<section class="cartao treino ${hoje ? 'de-hoje' : ''}">
      <div class="cabeca-lista"><h2>${e(t.nome)}</h2><button class="chip" data-treino-editar="${e(t.id)}">editar</button></div>
      <p class="sub" style="margin:-6px 0 8px">${(t.dias || []).map(d => SEMANA[d]).join(', ') || 'sem dia fixo'} · ${t.quem === 'casal' ? 'os dois' : e(D.nomeDe(t.quem))}${hoje ? ' · <b>é hoje!</b>' : ''}</p>
      ${t.exercicios ? `<ul class="exercicios">${t.exercicios.split('\n').filter(Boolean).map(x => `<li>${e(x)}</li>`).join('')}</ul>` : ''}
      <div class="btns" style="margin:10px 0 0">${quem.map(([q, nome]) => { const feito = feitos.find(f => f.quem === q && f.data === h && f.treino === t.id); return feito
        ? `<button class="chip feito" data-treino-desfazer="${e(feito.id)}">✓ ${e(nome)} treinou</button>`
        : `<button class="chip" data-treino-feito="${e(t.id)}" data-quem="${q}">${e(nome)} treinou hoje</button>`; }).join('')}</div>
    </section>`;
  }).join('')}

  ${ed ? formTreino(ed) : `<button class="btn largo" data-treino-editar="novo">+ Novo treino</button>`}
  <p class="dica" style="margin:12px 2px">Escreva um exercício por linha, por exemplo “Agachamento 3x12”. Se tiverem uma planilha de academia, me mandem que eu cadastro.</p>`;
}

function formTreino(t) {
  return `<section class="cartao"><h2>${t.id ? 'Editar treino' : 'Novo treino'}</h2>
    <form data-vida-form="treino" autocomplete="off">
      <input type="hidden" name="id" value="${e(t.id || '')}">
      <div class="linha l-2">
        <div><label>Nome</label><input name="nome" value="${e(t.nome || '')}" placeholder="Ex.: Pernas" required></div>
        <div><label>De quem</label><select name="quem">${[['casal', 'Os dois'], ...pessoas()].map(([q, n]) => `<option value="${q}" ${(t.quem || 'casal') === q ? 'selected' : ''}>${e(n)}</option>`).join('')}</select></div>
      </div>
      <label>Dias</label>
      <div class="dias-semana">${SEMANA.map((d, i) => `<label><input type="checkbox" name="dia" value="${i}" ${t.dias?.includes(i) ? 'checked' : ''}><span>${d}</span></label>`).join('')}</div>
      <div class="linha" style="margin-top:10px"><div><label>Exercícios (um por linha)</label><textarea name="exercicios" placeholder="Agachamento 3x12&#10;Leg press 3x10&#10;Prancha 3x30s">${e(t.exercicios || '')}</textarea></div></div>
      <div class="btns" style="margin:0"><button class="btn">Salvar</button>${t.id ? `<button type="button" class="btn perigo" data-treino-apagar="${e(t.id)}">Apagar</button>` : ''}<button type="button" class="btn contorno" data-treino-editar="">Cancelar</button></div>
    </form></section>`;
}

// ---------- Alimentação ----------
function telaAlimentacao() {
  const h = hojeISO(); const hojeDs = diaSemana(h);
  if (diaCardapio === null) diaCardapio = hojeDs;
  const receita = D.vidaItem('v-receita')?.texto || '';
  const dias = D.vidaItem('v-cardapio')?.dias || {};
  const d = dias[diaCardapio] || {};
  return `
  ${voltar('Alimentação')}
  <section class="cartao">
    <h2>${icone('calendario', 'tit')} Cardápio da semana</h2>
    <div class="cols-tabela">${SEMANA.map((n, i) => `<button class="chip ${i === diaCardapio ? 'feito' : ''}" data-cardapio-dia="${i}">${n}${i === hojeDs ? ' •' : ''}</button>`).join('')}</div>
    <form data-vida-form="cardapio" autocomplete="off">
      ${REFEICOES.map(([k, n]) => `<div class="linha"><div><label>${n}</label><input name="${k}" value="${e(d[k] || '')}" placeholder="—"></div></div>`).join('')}
      <button class="btn largo">Salvar ${SEMANA_LONGA[diaCardapio]}</button>
    </form>
  </section>
  <section class="cartao">
    <h2>${icone('recibo', 'tit')} Receita da médica</h2>
    <p class="sub" style="margin:-4px 0 8px">Guardem aqui as orientações. Se me mandarem uma foto da receita, eu adapto e monto o cardápio da semana com base nela.</p>
    <form data-vida-form="receita"><textarea name="texto" style="min-height:140px" placeholder="Ex.: 5 refeições por dia, evitar açúcar, 2 L de água...">${e(receita)}</textarea>
    <button class="btn largo" style="margin-top:8px">Salvar receita</button></form>
  </section>`;
}

// ---------- Ciclo ----------
function telaCiclo() {
  const h = hojeISO(); const c = ciclo();
  const intimos = doTipo('intimo').sort((a, b) => (a.data < b.data ? 1 : -1));
  const doMes = intimos.filter(v => v.data.slice(0, 7) === h.slice(0, 7));
  const f = c && FASES[c.fase];
  return `
  ${voltar('Ciclo e vida a dois')}
  ${c ? `
  <section class="heroi ciclo-heroi">
    <small>${f.nome}</small>
    <strong>Dia ${c.dia}</strong>
    <div class="heroi-linha">
      <div><span>Próxima menstruação</span><b>${c.atraso ? `atraso de ${c.atraso} ${c.atraso === 1 ? 'dia' : 'dias'}` : dataCurta(c.proxima)}</b></div>
      <div><span>Janela fértil provável</span><b>${dataCurta(c.fertilDe)} a ${dataCurta(c.fertilAte)}</b></div>
    </div>
    <div class="selo-heroi">Ciclo médio de ${c.media} dias${c.estimado ? ' (estimado, faltam registros)' : ''}</div>
  </section>
  <section class="cartao">
    <h2>${icone('brilho', 'tit')} Nesta fase</h2>
    <p><b>Alimentação:</b> ${f.comida}</p>
    <p style="margin-bottom:0"><b>Treino:</b> ${f.treino}</p>
  </section>` : ''}
  <section class="cartao">
    <h2>${icone('calendario', 'tit')} Menstruação</h2>
    <form data-vida-form="menstruacao" class="linha l-valor" style="align-items:end">
      <div><label>Começou em</label><input type="date" name="data" value="${h}" max="${h}"></div>
      <div><button class="btn largo">Registrar</button></div>
    </form>
    ${c ? `<p class="sub">Últimos inícios: ${c.inicios.slice(-4).reverse().map(d => `<button class="chip" data-vida-apagar-data="menstruacao|${d}">${dataCurta(d)} ✕</button>`).join(' ')}</p>` : '<p class="sub">Registre pelo menos o último início. Com dois ou mais, a previsão usa a média real.</p>'}
  </section>
  <section class="cartao">
    <div class="cabeca-lista"><h2>${icone('coracao', 'tit')} Intimidade</h2><span class="sub">${doMes.length} neste mês</span></div>
    <form data-vida-form="intimo" class="linha l-valor" style="align-items:end">
      <div><label>Dia</label><input type="date" name="data" value="${h}" max="${h}"></div>
      <div><button class="btn largo">Registrar</button></div>
    </form>
    <label class="check"><input type="checkbox" form="" id="intProtegido"> Com proteção</label>
    ${intimos.length ? `<ul class="lista">${intimos.slice(0, 6).map(v => `<li><div class="info"><b>${dataCurta(v.data)}</b><small>${[v.protegido ? 'com proteção' : '', c && v.data >= c.fertilDe && v.data <= c.fertilAte ? 'na janela fértil provável' : ''].filter(Boolean).join(' · ') || '—'}</small></div><button class="chip" data-vida-apagar="${e(v.id)}">✕</button></li>`).join('')}</ul>` : ''}
  </section>
  <p class="dica" style="margin:0 2px 14px">As datas são estimativas pela média dos ciclos. Não servem como método para evitar ou planejar gravidez: para isso, conversem com a médica.</p>`;
}

// ---------- eventos ----------
export function aoClicar(t, { render, aviso }) {
  const ds = t.dataset;
  if (ds.vida !== undefined) { sub = ds.vida; editandoTreino = null; render(); window.scrollTo(0, 0); return true; }
  if (ds.treinoEditar !== undefined) { editandoTreino = ds.treinoEditar || null; render(); return true; }
  if (ds.treinoFeito) { D.salvarVida({ tipo: 'treino-feito', data: hojeISO(), quem: ds.quem, treino: ds.treinoFeito }); aviso('Treino registrado 💪'); render(); return true; }
  if (ds.treinoDesfazer) { D.removerVida(ds.treinoDesfazer); render(); return true; }
  if (ds.treinoApagar) {
    const doc = D.vidaItem('v-treinos') || { itens: [] };
    D.salvarVida({ id: 'v-treinos', itens: doc.itens.filter(x => x.id !== ds.treinoApagar) });
    editandoTreino = null; render(); return true;
  }
  if (ds.cardapioDia) { diaCardapio = Number(ds.cardapioDia); render(); return true; }
  if (ds.vidaApagar) { D.removerVida(ds.vidaApagar); render(); return true; }
  if (ds.vidaApagarData) {
    const [tipo, data] = ds.vidaApagarData.split('|');
    doTipo(tipo).filter(v => v.data === data).forEach(v => D.removerVida(v.id));
    render(); return true;
  }
  return false;
}
export const SELETOR = '[data-vida],[data-treino-editar],[data-treino-feito],[data-treino-desfazer],[data-treino-apagar],[data-cardapio-dia],[data-vida-apagar],[data-vida-apagar-data]';

export function aoEnviar(f, v, { aposSalvar }) {
  const qual = f.dataset.vidaForm;
  if (!qual) return false;
  if (qual === 'treino') {
    const doc = D.vidaItem('v-treinos') || { itens: [] };
    const item = { id: v.id || `t${Date.now().toString(36)}`, nome: v.nome.trim(), quem: v.quem, exercicios: (v.exercicios || '').trim(),
      dias: [...f.querySelectorAll('input[name=dia]:checked')].map(i => Number(i.value)) };
    const itens = doc.itens.some(x => x.id === item.id) ? doc.itens.map(x => (x.id === item.id ? item : x)) : [...doc.itens, item];
    D.salvarVida({ id: 'v-treinos', itens });
    editandoTreino = null; aposSalvar('Treino salvo');
  } else if (qual === 'cardapio') {
    const doc = D.vidaItem('v-cardapio') || { dias: {} };
    D.salvarVida({ id: 'v-cardapio', dias: { ...doc.dias, [diaCardapio]: Object.fromEntries(REFEICOES.map(([k]) => [k, (v[k] || '').trim()])) } });
    aposSalvar(`Cardápio de ${SEMANA_LONGA[diaCardapio]} salvo`);
  } else if (qual === 'receita') {
    D.salvarVida({ id: 'v-receita', texto: v.texto });
    aposSalvar('Receita salva');
  } else if (qual === 'menstruacao') {
    if (!doTipo('menstruacao').some(x => x.data === v.data)) D.salvarVida({ tipo: 'menstruacao', data: v.data, quem: 'b' });
    aposSalvar('Início registrado');
  } else if (qual === 'intimo') {
    D.salvarVida({ tipo: 'intimo', data: v.data, protegido: !!document.getElementById('intProtegido')?.checked });
    aposSalvar('Registrado ❤️');
  }
  return true;
}
