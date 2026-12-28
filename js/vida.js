// Aba Vida: o que não é dinheiro. Treino, alimentação (receita da médica e cardápio) e ciclo.
// Cada registro sincroniza entre os dois celulares (D.salvarVida). Novos módulos entram em MODULOS.
import * as D from './dados.js?v=1.8.1';
import { hojeISO, somaDias, diffDias, dataCurta, escapar as e, partes } from './util.js?v=1.8.1';
import { icone } from './icones.js?v=1.8.1';

let sub = '';           // '' (início) | 'treino' | 'alimentacao' | 'ciclo'
let diaCardapio = null; // 0..6
let editandoTreino = null;
let timer = null;       // { fim, total } do descanso
let tickTimer = null;

const SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const SEMANA_LONGA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const REFEICOES = [['cafe', 'Café da manhã'], ['almoco', 'Almoço'], ['lanche', 'Lanche'], ['jantar', 'Jantar']];
const diaSemana = iso => new Date(`${iso}T12:00:00Z`).getUTCDay();
const pessoas = () => [['a', D.nomeDe('a')], ['b', D.nomeDe('b')]];
const doTipo = t => D.vidaItens().filter(v => v.tipo === t);

export const MODULOS = [
  { id: 'treino', nome: 'Treino', cor: 'laranja', ic: 'raio', desc: 'Planilha de cada um e o que foi feito' },
  { id: 'alimentacao', nome: 'Alimentação', cor: 'verde', ic: 'talheres', desc: 'Cardápio, lista de compras e receita da médica' },
  { id: 'ciclo', nome: 'Ciclo e vida a dois', cor: 'rosa', ic: 'coracao', desc: 'Ciclo da Kamila, fases e intimidade' },
];
const EM_BREVE = ['Sono', 'Água', 'Peso e medidas', 'Humor', 'Metas do casal', 'Livro de receitas'];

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
  if (sub === 'sessao' && sessaoAtual()) return telaSessao();
  if (sub === 'treino' || sub === 'sessao') return telaTreino();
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

// ---------- Treino com cargas ----------
// "Agachamento 3x12" → { nome, series: 3, reps: '12' }. Repetições podem ser texto ("30s").
export function lerExercicio(linha) {
  const m = linha.trim().match(/^(.*?)\s+(\d+)\s*[x×]\s*([\w,.]+)\s*(.*)$/i);
  if (!m) return { nome: linha.trim(), series: 3, reps: '' };
  return { nome: m[1].trim(), series: Math.min(10, Number(m[2])), reps: m[3], obs: m[4].trim() };
}
const chave = n => n.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
const sessoes = quem => doTipo('sessao').filter(x => !quem || x.quem === quem).sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : (b.atualizadoEm || 0) - (a.atualizadoEm || 0)));
const num = t => { const n = parseFloat(String(t ?? '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
const kgTxt = n => `${String(Math.round(n * 10) / 10).replace('.', ',')} kg`;

// Última vez que a pessoa fez esse exercício
export function ultimaVez(quem, nome) {
  for (const se of sessoes(quem)) {
    const ex = (se.exercicios || []).find(x => chave(x.nome) === chave(nome));
    if (ex && ex.series?.some(z => z.feito)) return { data: se.data, series: ex.series.filter(z => z.feito) };
  }
  return null;
}

// Progressão simples: se bateu as repetições em todas as séries com a mesma carga, sugere +2,5 kg
export function sugestao(quem, ex) {
  const u = ultimaVez(quem, ex.nome);
  const alvo = parseInt(ex.reps, 10);
  if (!u || !alvo) return null;
  const kg = Math.max(...u.series.map(z => num(z.kg)));
  if (!kg) return null;
  const bateu = u.series.length >= ex.series && u.series.every(z => num(z.reps) >= alvo);
  return bateu ? { kg: kg + 2.5, motivo: `fez ${u.series.length}×${alvo} com ${kgTxt(kg)}` } : null;
}

// Evolução: maior carga de cada sessão, por exercício
export function evolucao(quem) {
  const mapa = {};
  for (const se of [...sessoes(quem)].reverse()) for (const ex of se.exercicios || []) {
    const feitos = (ex.series || []).filter(z => z.feito && num(z.kg));
    if (!feitos.length) continue;
    const k = chave(ex.nome);
    (mapa[k] ||= { nome: ex.nome, pontos: [] }).pontos.push({ data: se.data, kg: Math.max(...feitos.map(z => num(z.kg))) });
  }
  return Object.values(mapa).sort((a, b) => b.pontos.length - a.pontos.length);
}

const sessaoAtual = () => D.get().local.sessaoTreino || null;
const guardarSessao = se => D.salvarLocal({ sessaoTreino: se });

function comecarSessao(treinoId, quem) {
  const t = (D.vidaItem('v-treinos')?.itens || []).find(x => x.id === treinoId);
  if (!t) return;
  const exercicios = (t.exercicios || '').split('\n').filter(x => x.trim()).map(lerExercicio).map(ex => {
    const u = ultimaVez(quem, ex.nome); const sg = sugestao(quem, ex);
    return { nome: ex.nome, alvo: ex.reps, obs: ex.obs || '',
      series: Array.from({ length: ex.series }, (_, i) => ({ kg: sg ? String(sg.kg).replace('.', ',') : (u?.series[i] || u?.series[u.series.length - 1])?.kg || '', reps: (u?.series[i]?.reps) || String(parseInt(ex.reps, 10) || ''), feito: false })),
      sugestao: sg?.motivo || '' };
  });
  guardarSessao({ treino: t.id, nomeTreino: t.nome, quem, inicio: Date.now(), descanso: 90, exercicios });
  sub = 'sessao';
}

function telaSessao() {
  const se = sessaoAtual();
  const feitas = se.exercicios.reduce((n, ex) => n + ex.series.filter(z => z.feito).length, 0);
  const total = se.exercicios.reduce((n, ex) => n + ex.series.length, 0);
  return `
  <div class="topo"><div><button class="voltar" data-sessao="sair">‹ Treino</button><h1>${e(se.nomeTreino)}</h1><p class="sub">${e(D.nomeDe(se.quem))} · ${feitas} de ${total} séries</p></div></div>
  <div class="barra" style="margin:-6px 0 14px"><i style="width:${total ? Math.round(feitas / total * 100) : 0}%"></i></div>
  ${timer ? `<div class="descanso" id="descanso"><span>Descanso</span><b id="descansoTempo">${fmtTempo(Math.max(0, Math.ceil((timer.fim - Date.now()) / 1000)))}</b>
    <button class="chip" data-descanso="-15">−15s</button><button class="chip" data-descanso="15">+15s</button><button class="chip" data-descanso="0">pular</button></div>` : ''}
  ${se.exercicios.map((ex, i) => {
    const u = ultimaVez(se.quem, ex.nome);
    return `<section class="cartao exercicio">
      <div class="cabeca-lista"><h2>${e(ex.nome)}</h2><span class="sub">${ex.series.length}×${e(ex.alvo || '—')}</span></div>
      <p class="sub" style="margin:-6px 0 8px">${u ? `Última vez (${dataCurta(u.data)}): ${u.series.map(z => `${e(z.kg || '0')}×${e(z.reps || '?')}`).join(' · ')}` : 'Primeira vez: anote a carga que usar.'}${ex.sugestao ? `<br><b class="sobe">↑ Sugestão: ${e(ex.series[0].kg)} kg</b> (na última, ${e(ex.sugestao)})` : ''}</p>
      <table class="series"><tr><th>Série</th><th>Carga (kg)</th><th>Reps</th><th></th></tr>
      ${ex.series.map((z, j) => `<tr class="${z.feito ? 'ok' : ''}"><td>${j + 1}</td>
        <td><input inputmode="decimal" value="${e(z.kg)}" data-s="${i}|${j}|kg" placeholder="0"></td>
        <td><input inputmode="numeric" value="${e(z.reps)}" data-s="${i}|${j}|reps" placeholder="0"></td>
        <td><button class="check-serie ${z.feito ? 'feito' : ''}" data-serie="${i}|${j}" aria-label="Série feita">✓</button></td></tr>`).join('')}
      </table>
      <div class="btns" style="margin:8px 0 0"><button class="chip" data-serie-mais="${i}">+ série</button></div>
    </section>`;
  }).join('')}
  <div class="linha l-2">
    <div><label>Descanso entre séries</label><select data-descanso-padrao>${[45, 60, 90, 120, 180].map(n => `<option value="${n}" ${se.descanso === n ? 'selected' : ''}>${fmtTempo(n)}</option>`).join('')}</select></div>
    <div style="align-self:end"><button class="btn largo" data-sessao="terminar">Terminar treino</button></div>
  </div>
  <button class="btn perigo largo" data-sessao="descartar" style="margin-bottom:14px">Descartar este treino</button>`;
}

const fmtTempo = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

function iniciarDescanso(seg, aviso) {
  timer = { fim: Date.now() + seg * 1000 };
  clearInterval(tickTimer);
  tickTimer = setInterval(() => {
    if (!timer) return clearInterval(tickTimer);
    const resta = Math.ceil((timer.fim - Date.now()) / 1000);
    const el = document.getElementById('descansoTempo');
    if (el) el.textContent = fmtTempo(Math.max(0, resta));
    if (resta <= 0) {
      timer = null; clearInterval(tickTimer);
      document.getElementById('descanso')?.remove();
      navigator.vibrate?.([300, 120, 300]);
      aviso('Descanso acabou: próxima série 💪');
    }
  }, 500);
}

function terminarSessao(aviso) {
  const se = sessaoAtual();
  const exercicios = se.exercicios.map(ex => ({ nome: ex.nome, alvo: ex.alvo, series: ex.series.map(z => ({ kg: z.kg, reps: z.reps, feito: z.feito })) }));
  if (!exercicios.some(ex => ex.series.some(z => z.feito))) { aviso('Marque pelo menos uma série feita'); return false; }
  D.salvarVida({ tipo: 'sessao', data: hojeISO(), quem: se.quem, treino: se.treino, nomeTreino: se.nomeTreino, minutos: Math.round((Date.now() - se.inicio) / 60000), exercicios });
  guardarSessao(null); timer = null; sub = 'treino';
  return true;
}

// Volume (carga × repetições) somado da sessão
const volume = se => (se.exercicios || []).reduce((t, ex) => t + ex.series.filter(z => z.feito).reduce((s, z) => s + num(z.kg) * num(z.reps), 0), 0);

// ---------- Treino ----------
function telaTreino() {
  const h = hojeISO(); const ds = diaSemana(h);
  const itens = D.vidaItem('v-treinos')?.itens || [];
  const feitos = [...doTipo('treino-feito'), ...doTipo('sessao')];
  const aberta = sessaoAtual();
  const ultimos7 = Array.from({ length: 7 }, (_, i) => somaDias(h, i - 6));
  const ed = editandoTreino === 'novo' ? {} : itens.find(t => t.id === editandoTreino);
  return `
  ${voltar('Treino')}
  ${aberta ? `<button class="aviso-sessao" data-sessao="voltar">▶ Treino em andamento: <b>${e(aberta.nomeTreino)}</b> (${e(D.nomeDe(aberta.quem))}). Toque para continuar.</button>` : ''}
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
      ${t.exercicios ? `<ul class="exercicios">${t.exercicios.split('\n').filter(x => x.trim()).map(lerExercicio).map(ex => {
        const us = quem.map(([q, n]) => { const u = ultimaVez(q, ex.nome); return u ? `${e(n)}: ${kgTxt(Math.max(...u.series.map(z => num(z.kg))))}` : ''; }).filter(Boolean).join(' · ');
        return `<li><b>${e(ex.nome)}</b> ${ex.series}×${e(ex.reps || '—')}${us ? `<small>${us}</small>` : ''}</li>`; }).join('')}</ul>` : ''}
      <div class="btns" style="margin:10px 0 0">${quem.map(([q, nome]) => { const feito = feitos.find(f => f.quem === q && f.data === h && f.treino === t.id); return feito
        ? `<button class="chip feito" ${feito.tipo === 'treino-feito' ? `data-treino-desfazer="${e(feito.id)}"` : ''}>✓ ${e(nome)} treinou</button>`
        : `<button class="btn pequeno" data-treino-comecar="${e(t.id)}" data-quem="${q}">▶ ${e(nome)}: começar</button>`; }).join('')}</div>
    </section>`;
  }).join('')}

  ${ed ? formTreino(ed) : `<button class="btn largo" data-treino-editar="novo" style="margin-bottom:14px">+ Novo treino</button>`}
  ${blocoEvolucao()}
  ${blocoHistorico()}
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

function blocoEvolucao() {
  const linhas = pessoas().map(([q, nome]) => ({ q, nome, ev: evolucao(q).filter(x => x.pontos.length) })).filter(x => x.ev.length);
  if (!linhas.length) return '';
  return `<section class="cartao"><h2>${icone('alvo', 'tit')} Evolução das cargas</h2>
    ${linhas.map(({ nome, ev }) => `<p class="quem-ev">${e(nome)}</p>${ev.slice(0, 8).map(x => {
      const pts = x.pontos.slice(-8); const max = Math.max(...pts.map(p => p.kg)); const dif = pts[pts.length - 1].kg - pts[0].kg;
      return `<div class="ev"><div class="ev-cab"><b>${e(x.nome)}</b><span>${kgTxt(pts[pts.length - 1].kg)}${pts.length > 1 && dif ? ` <em class="${dif > 0 ? 'sobe' : ''}">${dif > 0 ? '+' : ''}${kgTxt(dif)}</em>` : ''}</span></div>
        <div class="ev-barras">${pts.map(p => `<i style="height:${Math.max(12, Math.round(p.kg / max * 100))}%" title="${dataCurta(p.data)}: ${kgTxt(p.kg)}"></i>`).join('')}</div></div>`;
    }).join('')}`).join('')}
  </section>`;
}

function blocoHistorico() {
  const ss = sessoes().slice(0, 8);
  if (!ss.length) return '';
  return `<section class="cartao"><h2>${icone('calendario', 'tit')} Últimos treinos</h2><ul class="lista">
    ${ss.map(se => `<li><div class="info"><b>${e(se.nomeTreino || 'Treino')} · ${e(D.nomeDe(se.quem))}</b><small>${dataCurta(se.data)} · ${se.minutos || 0} min · volume ${Math.round(volume(se)).toLocaleString('pt-BR')} kg</small></div><button class="chip" data-vida-apagar="${e(se.id)}">✕</button></li>`).join('')}
  </ul></section>`;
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
  ${blocoCompras()}
  <section class="cartao">
    <h2>${icone('recibo', 'tit')} Receita da médica</h2>
    <p class="sub" style="margin:-4px 0 8px">Guardem aqui as orientações. Se me mandarem uma foto da receita, eu adapto e monto o cardápio da semana com base nela.</p>
    <form data-vida-form="receita"><textarea name="texto" style="min-height:140px" placeholder="Ex.: 5 refeições por dia, evitar açúcar, 2 L de água...">${e(receita)}</textarea>
    <button class="btn largo" style="margin-top:8px">Salvar receita</button></form>
  </section>`;
}

// ---------- Lista de compras ----------
// Cada item é um registro próprio, para os dois poderem marcar ao mesmo tempo no mercado.
const compras = () => doTipo('compra').sort((a, b) => (a.feito - b.feito) || (a.criado || 0) - (b.criado || 0));

// Tira os ingredientes do cardápio da semana: "Frango, arroz integral e salada" → frango, arroz integral, salada
export function ingredientesDoCardapio(dias) {
  const vistos = new Map();
  for (const d of Object.values(dias || {})) for (const [k] of REFEICOES) {
    for (const parte of String(d?.[k] || '').split(/,|;|\+|\be\b|\bcom\b|\//i)) {
      const nome = parte.replace(/\(.*?\)/g, '').replace(/^\s*\d+[\w,.]*\s*(g|kg|ml|l|un|unidades?|fatias?|colheres?)?\s+(de\s+)?/i, '').trim();
      if (nome.length < 3) continue;
      const k2 = chave(nome);
      if (!vistos.has(k2)) vistos.set(k2, nome.charAt(0).toUpperCase() + nome.slice(1));
    }
  }
  return [...vistos.values()];
}

function blocoCompras() {
  const itens = compras();
  const faltam = itens.filter(i => !i.feito).length;
  return `<section class="cartao">
    <div class="cabeca-lista"><h2>${icone('carrinho', 'tit')} Lista de compras</h2><span class="sub">${faltam ? `${faltam} para comprar` : itens.length ? 'tudo comprado' : ''}</span></div>
    <form data-vida-form="compra" class="linha l-valor" autocomplete="off" style="align-items:end">
      <div><input name="nome" placeholder="Adicionar item" required></div>
      <div><button class="btn largo">Adicionar</button></div>
    </form>
    ${itens.length ? `<ul class="compras">${itens.map(i => `<li class="${i.feito ? 'feito' : ''}">
      <button class="check-serie ${i.feito ? 'feito' : ''}" data-compra="${e(i.id)}">✓</button><span>${e(i.nome)}</span>
      <button class="chip" data-vida-apagar="${e(i.id)}" aria-label="Tirar da lista">✕</button></li>`).join('')}</ul>` : '<p class="vazio">Lista vazia.</p>'}
    <div class="btns" style="margin:10px 0 0">
      <button class="chip" data-compras="cardapio">+ do cardápio da semana</button>
      ${itens.some(i => i.feito) ? '<button class="chip" data-compras="limpar">limpar comprados</button>' : ''}
    </div>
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
  if (ds.treinoComecar) {
    if (sessaoAtual() && !confirm('Já tem um treino em andamento. Descartar e começar outro?')) { sub = 'sessao'; render(); return true; }
    comecarSessao(ds.treinoComecar, ds.quem); render(); window.scrollTo(0, 0); return true;
  }
  if (ds.sessao) {
    if (ds.sessao === 'sair') sub = 'treino';
    if (ds.sessao === 'voltar') sub = 'sessao';
    if (ds.sessao === 'terminar' && terminarSessao(aviso)) aviso('Treino salvo! 💪');
    if (ds.sessao === 'descartar' && confirm('Descartar este treino? O que foi anotado nele se perde.')) { guardarSessao(null); timer = null; sub = 'treino'; }
    render(); window.scrollTo(0, 0); return true;
  }
  if (ds.serie) {
    const [i, j] = ds.serie.split('|').map(Number); const se = sessaoAtual();
    const z = se.exercicios[i].series[j]; z.feito = !z.feito; guardarSessao(se);
    if (z.feito) iniciarDescanso(se.descanso || 90, aviso);
    render(); return true;
  }
  if (ds.serieMais) {
    const se = sessaoAtual(); const ex = se.exercicios[Number(ds.serieMais)]; const ult = ex.series[ex.series.length - 1] || {};
    ex.series.push({ kg: ult.kg || '', reps: ult.reps || '', feito: false }); guardarSessao(se); render(); return true;
  }
  if (ds.descanso !== undefined) {
    const n = Number(ds.descanso);
    if (!n) { timer = null; clearInterval(tickTimer); } else if (timer) timer.fim += n * 1000;
    render(); return true;
  }
  if (ds.treinoEditar !== undefined) { editandoTreino = ds.treinoEditar || null; render(); return true; }
  if (ds.treinoFeito) { D.salvarVida({ tipo: 'treino-feito', data: hojeISO(), quem: ds.quem, treino: ds.treinoFeito }); aviso('Treino registrado 💪'); render(); return true; }
  if (ds.treinoDesfazer) { D.removerVida(ds.treinoDesfazer); render(); return true; }
  if (ds.treinoApagar) {
    const doc = D.vidaItem('v-treinos') || { itens: [] };
    D.salvarVida({ id: 'v-treinos', itens: doc.itens.filter(x => x.id !== ds.treinoApagar) });
    editandoTreino = null; render(); return true;
  }
  if (ds.compra) { const i = D.vidaItem(ds.compra); if (i) D.salvarVida({ id: i.id, feito: !i.feito }); render(); return true; }
  if (ds.compras === 'limpar') { compras().filter(i => i.feito).forEach(i => D.removerVida(i.id)); render(); return true; }
  if (ds.compras === 'cardapio') {
    const tem = new Set(compras().map(i => chave(i.nome)));
    const novos = ingredientesDoCardapio(D.vidaItem('v-cardapio')?.dias).filter(n => !tem.has(chave(n)));
    novos.forEach((nome, k) => D.salvarVida({ tipo: 'compra', nome, feito: false, criado: Date.now() + k }));
    aviso(novos.length ? `${novos.length} ${novos.length === 1 ? 'item entrou' : 'itens entraram'} na lista` : 'Nada novo no cardápio para a lista');
    render(); return true;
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
export const SELETOR = '[data-compra],[data-compras],[data-treino-comecar],[data-sessao],[data-serie],[data-serie-mais],[data-descanso],[data-vida],[data-treino-editar],[data-treino-feito],[data-treino-desfazer],[data-treino-apagar],[data-cardapio-dia],[data-vida-apagar],[data-vida-apagar-data]';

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
  } else if (qual === 'compra') {
    for (const nome of v.nome.split(',').map(x => x.trim()).filter(Boolean).map(x => x.charAt(0).toUpperCase() + x.slice(1))) D.salvarVida({ tipo: 'compra', nome, feito: false, criado: Date.now() });
    aposSalvar('Na lista');
    setTimeout(() => document.querySelector('form[data-vida-form=compra] input')?.focus(), 50);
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

// Campos de carga e repetições do treino em andamento (evento change)
export function aoMudar(alvo) {
  const se = sessaoAtual();
  if (!se) return false;
  if (alvo.dataset.s) {
    const [i, j, campo] = alvo.dataset.s.split('|');
    se.exercicios[Number(i)].series[Number(j)][campo] = alvo.value.trim();
    guardarSessao(se); return true;
  }
  if (alvo.hasAttribute('data-descanso-padrao')) { se.descanso = Number(alvo.value); guardarSessao(se); return true; }
  return false;
}
