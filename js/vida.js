// Aba Vida: o que não é dinheiro. Treino, alimentação (receita da médica e cardápio) e ciclo.
// Cada registro sincroniza entre os dois celulares (D.salvarVida). Novos módulos entram em MODULOS.
import * as D from './dados.js?v=1.9.2';
import { hojeISO, somaDias, somaMeses, diffDias, dataCurta, escapar as e, partes } from './util.js?v=1.9.2';
import { icone } from './icones.js?v=1.9.2';

let sub = '';           // '' (início) | 'treino' | 'alimentacao' | 'ciclo'
let diaCardapio = null; // 0..6
let modoCardapio = 'dia'; // 'dia' | 'semana' | 'editar'
let editandoReceita = false;
let editandoTreino = null;
let timer = null;       // { fim, total } do descanso
let tickTimer = null;

const SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const SEMANA_LONGA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const REFEICOES = [['cafe', 'Café da manhã'], ['colacao', 'Colação'], ['almoco', 'Almoço'], ['lanche', 'Lanche'], ['lanche2', 'Lanche II'], ['jantar', 'Jantar'], ['ceia', 'Ceia']];
const EXTRAS = ['colacao', 'lanche2', 'ceia'];   // só aparecem para quem usa (ex.: dieta da nutricionista)
let mostrarExtras = false;
const diaSemana = iso => new Date(`${iso}T12:00:00Z`).getUTCDay();
const pessoas = () => [['a', D.nomeDe('a')], ['b', D.nomeDe('b')]];
const doTipo = t => D.vidaItens().filter(v => v.tipo === t);

// De quem é a visão de Treino e Comida: 'a' (Lucas), 'b' (Kamila) ou 'casal' (juntos)
const pessoaVida = () => D.get().local.pessoaVida || D.get().local.eu || 'a';
const nomeVisao = q => (q === 'casal' ? 'Juntos' : D.nomeDe(q));
const idDe = (base, q) => (q === 'casal' ? base : `${base}-${q}`);   // o cardápio antigo vira o de "Juntos"
const quemPode = q => (q === 'casal' ? pessoas() : pessoas().filter(([x]) => x === q));
function seletorPessoa() {
  const p = pessoaVida();
  return `<div class="seg-pessoa">${[...pessoas(), ['casal', 'Juntos']].map(([q, n]) => `<button class="${q === p ? 'ativa' : ''}" data-pessoa-vida="${q}">${e(n)}</button>`).join('')}</div>`;
}

export const MODULOS = [
  { id: 'treino', nome: 'Treino', cor: 'laranja', ic: 'raio', desc: 'Planilha de cada um e o que foi feito' },
  { id: 'alimentacao', nome: 'Alimentação', cor: 'verde', ic: 'talheres', desc: 'Cardápio, lista de compras e receita da médica' },
  { id: 'ciclo', nome: 'Ciclo e vida a dois', cor: 'rosa', ic: 'coracao', desc: 'Ciclo da Kamila, fases e intimidade' },
];
const EM_BREVE = ['Sono', 'Água', 'Peso e medidas', 'Humor', 'Metas do casal', 'Livro de receitas'];

// ---------- Ciclo ----------
const pct = (arr, q) => { const a = [...arr].sort((x, y) => x - y); const k = (a.length - 1) * q; return Math.round(a[Math.floor(k)] + (a[Math.ceil(k)] - a[Math.floor(k)]) * (k % 1)); };
export const menstruacoes = () => {
  const porData = new Map();
  for (const v of doTipo('menstruacao')) if (!porData.has(v.data)) porData.set(v.data, v);
  return [...porData.values()].sort((a, b) => (a.data < b.data ? -1 : 1));
};
export const diasMenstruados = () => new Set(menstruacoes().flatMap(m => Array.from({ length: Math.max(1, Number(m.dias) || 5) }, (_, i) => somaDias(m.data, i))));

// Ciclo regular: previsão por data. Irregular (variação grande ou ciclos longos, comum na SOP):
// mostra a faixa do histórico e não inventa data exata nem janela fértil.
export function ciclo(hoje = hojeISO()) {
  const ms = menstruacoes().filter(m => m.data <= hoje);
  if (!ms.length) return null;
  const inicios = ms.map(m => m.data);
  const intervalos = inicios.slice(1).map((d, i) => diffDias(inicios[i], d)).filter(n => n >= 15 && n <= 400);
  const recentes = intervalos.slice(-8);
  const ult = ms[ms.length - 1];
  const dia = diffDias(ult.data, hoje) + 1;
  const duracao = Math.max(1, Number(ult.dias) || 5);
  const base = { inicios, intervalos, ultimo: ult.data, dia, duracao, menstruada: dia <= duracao,
    duracaoMedia: Math.round(ms.reduce((t, m) => t + (Number(m.dias) || 5), 0) / ms.length) };
  const media = recentes.length ? Math.round(recentes.reduce((t, n) => t + n, 0) / recentes.length) : 28;
  const irregular = recentes.length >= 3 && (Math.max(...recentes) - Math.min(...recentes) > 9 || pct(recentes, 0.5) > 38);
  if (irregular) {
    const de = pct(recentes, 0.25), ate = pct(recentes, 0.75);
    return { ...base, irregular: true, media, mediana: pct(recentes, 0.5), min: Math.min(...recentes), max: Math.max(...recentes),
      faixaDe: somaDias(ult.data, de), faixaAte: somaDias(ult.data, ate), fase: dia <= duracao ? 'menstrual' : 'irregular' };
  }
  const proxima = somaDias(ult.data, media);
  const ovul = media - 14;
  const fase = dia <= duracao ? 'menstrual' : dia < ovul - 1 ? 'folicular' : dia <= ovul + 1 ? 'ovulatoria' : 'lutea';
  return { ...base, irregular: false, media, proxima, atraso: Math.max(0, diffDias(proxima, hoje)), fase,
    fertilDe: somaDias(ult.data, ovul - 6), fertilAte: somaDias(ult.data, ovul), estimado: recentes.length < 2 };
}

const FASES = {
  menstrual: { nome: 'Menstruação', comida: 'Alimentos com ferro (feijão, folhas escuras, carne magra) e bastante água.', treino: 'Treino leve: caminhada, alongamento, mobilidade. Respeite o corpo.' },
  folicular: { nome: 'Fase folicular', comida: 'Boa fase para proteína e refeições variadas; o apetite costuma estar mais estável.', treino: 'A energia tende a subir: bom momento para treinos mais fortes.' },
  ovulatoria: { nome: 'Ovulação provável', comida: 'Fibras e alimentos frescos; mantenha a hidratação.', treino: 'Pico de energia para muitas mulheres: treino intenso, se estiver bem.' },
  lutea: { nome: 'Fase lútea', comida: 'Mais fome e vontade de doce são comuns: prefira fibras, castanhas e chocolate amargo.', treino: 'Energia pode cair perto da menstruação: treinos moderados funcionam bem.' },
  irregular: { nome: 'Ciclo em andamento', comida: 'Sem fase previsível pelo calendário: o foco é a rotina. Proteína e fibra em todas as refeições e pouco açúcar ajudam a manter a glicose estável.', treino: 'Musculação 2 a 3 vezes por semana e caminhadas melhoram a sensibilidade à insulina, o que ajuda muito na SOP.' },
};

// Condições de saúde da Kamila, para adaptar as dicas
const CONDICOES = {
  sop: { nome: 'Ovário policístico (SOP)', dica: 'Ciclos longos e irregulares são esperados na SOP. Registrar cada menstruação e os sintomas ajuda a médica a acompanhar.' },
  ri: { nome: 'Resistência à insulina', dica: 'Prefira carboidratos integrais junto de proteína e fibra, evite doce e bebida açucarada sozinhos e mexa o corpo depois das refeições (uma caminhada de 10 minutos já ajuda).' },
  hashimoto: { nome: 'Hashimoto', dica: 'Se usar levotiroxina, tome em jejum, com água, de 30 a 60 minutos antes do café da manhã, e longe de café, cálcio, ferro e soja, que atrapalham a absorção. Cansaço e frio fora do comum valem uma conversa com a médica.' },
};
const condicoes = () => D.vidaItem('v-saude')?.condicoes || [];

// Como ela está no dia
const MARCAS = {
  'Humor': ['Bem', 'Feliz', 'Calma', 'Irritada', 'Triste', 'Ansiosa', 'Sem energia'],
  'Sintomas': ['Cólica', 'Dor de cabeça', 'Inchaço', 'Acne', 'Seios sensíveis', 'Vontade de doce', 'Queda de cabelo', 'Cansaço', 'Escape'],
  'Libido': ['Libido alta', 'Libido baixa'],
};
const diaReg = data => D.vidaItem(`v-dia-${data}`);

// ---------- telas ----------
export const subAtual = () => sub;
export function irSub(x) { sub = x; editandoTreino = null; }

export function tela() {
  if (sub === 'sessao' && sessaoAtual()) return telaSessao();
  if (sub === 'treino' || sub === 'sessao') return telaTreino();
  if (sub === 'alimentacao') return telaAlimentacao();
  if (sub === 'ciclo') return telaCiclo();
  return telaInicio();
}

function voltar(titulo) {
  return `<div class="topo"><div><h1>${titulo}</h1></div></div>`;
}

function telaInicio() {
  const h = hojeISO(); const c = ciclo(); const ds = diaSemana(h);
  const eu = D.get().local.eu || 'a';
  const treinosHoje = (D.vidaItem('v-treinos')?.itens || []).filter(t => t.dias?.includes(ds));
  const meu = D.vidaItem(idDe('v-cardapio', eu))?.dias?.[ds] || {};
  const card = REFEICOES.some(([k]) => meu[k]) ? meu : D.vidaItem('v-cardapio')?.dias?.[ds] || {};
  const temCard = REFEICOES.some(([k]) => card[k]);
  const compras = doTipo('compra').filter(x => !x.feito).length;
  return `
  <div class="ola"><p>Para além do dinheiro</p><h1>Vida a dois 🌱</h1></div>

  <section class="cartao hoje-vida">
    <h2>${icone('calendario', 'tit')} Hoje, ${SEMANA_LONGA[ds]}</h2>
    <ul class="lista">
      <li data-vida="treino"><span class="bola c-laranja">${icone('raio')}</span><div class="info"><b>Treino</b><small>${treinosHoje.length ? treinosHoje.map(t => `${e(t.nome)} (${e(nomeVisao(t.quem || 'casal'))})`).join(', ') : 'Nada planejado para hoje'}</small></div></li>
      <li data-vida="alimentacao"><span class="bola c-verde">${icone('talheres')}</span><div class="info"><b>Cardápio</b><small>${temCard ? e([card.almoco && `Almoço: ${curto(card.almoco)}`, card.jantar && `Jantar: ${curto(card.jantar)}`].filter(Boolean).join(' · ') || 'ver o dia') : 'Ainda sem cardápio para hoje'}</small></div></li>
      ${compras ? `<li data-vida="alimentacao"><span class="bola c-azul">${icone('carrinho')}</span><div class="info"><b>Lista de compras</b><small>${compras} ${compras === 1 ? 'item' : 'itens'} para comprar</small></div></li>` : ''}
      <li data-vida="ciclo"><span class="bola c-rosa">${icone('coracao')}</span><div class="info"><b>Ciclo</b><small>${c ? `${FASES[c.fase].nome} · dia ${c.dia}${c.irregular ? ` · próxima entre ${dataCurta(c.faixaDe)} e ${dataCurta(c.faixaAte)}` : ` · próxima ${dataCurta(c.proxima)}`}` : 'Registre o início da última menstruação'}</small></div></li>
    </ul>
  </section>

  ${c ? `<section class="cartao">
    <h2>${icone('brilho', 'tit')} Dica do dia</h2>
    <p style="margin-bottom:0">${FASES[c.fase].comida}</p>
  </section>` : ''}
  <p class="dica" style="margin:0 2px 14px">Use a barra de baixo para abrir Treino, Comida e Ciclo. Quer acompanhar outra coisa, como sono, água ou peso? É só pedir.</p>`;
}

// ---------- Treino com cargas ----------
// "Agachamento 3x12" → { nome, series: 3, reps: '12' }. Repetições podem ser texto ("30s").
export function lerExercicio(linha) {
  const m = linha.trim().match(/^(.*?)\s+(\d+)\s*[x×]\s*([\w,.]+)\s*(.*)$/i);
  if (!m) return { nome: linha.trim(), series: 3, reps: '' };
  return { nome: m[1].trim(), series: Math.min(10, Number(m[2])), reps: m[3], obs: m[4].trim() };
}
const curto = t => { const x = String(t).replace(/\([^)]*\)/g, '').split(/;/).map(z => z.trim()).filter(Boolean); const r = x.slice(1, 3).join(', ') || x[0] || ''; return r.charAt(0).toUpperCase() + r.slice(1); };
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
  const pv = pessoaVida();
  const itens = (D.vidaItem('v-treinos')?.itens || []).filter(t => (t.quem || 'casal') === pv);
  const todos = D.vidaItem('v-treinos')?.itens || [];
  const feitos = [...doTipo('treino-feito'), ...doTipo('sessao')];
  const aberta = sessaoAtual();
  const ultimos7 = Array.from({ length: 7 }, (_, i) => somaDias(h, i - 6));
  const ed = editandoTreino === 'novo' ? { quem: pv } : todos.find(t => t.id === editandoTreino);
  return `
  ${voltar('Treino')}
  ${seletorPessoa()}
  ${aberta ? `<button class="aviso-sessao" data-sessao="voltar">▶ Treino em andamento: <b>${e(aberta.nomeTreino)}</b> (${e(D.nomeDe(aberta.quem))}). Toque para continuar.</button>` : ''}
  <section class="cartao">
    <h2>Últimos 7 dias</h2>
    <table class="semana-treino"><tr><td></td>${ultimos7.map(d => `<th>${SEMANA[diaSemana(d)][0]}<small>${partes(d).d}</small></th>`).join('')}<td></td></tr>
      ${quemPode(pv).map(([q, nome]) => { const n = ultimos7.filter(d => feitos.some(f => f.quem === q && f.data === d)).length; return `<tr><td class="quem">${e(nome)}</td>${ultimos7.map(d => `<td>${feitos.some(f => f.quem === q && f.data === d) ? '<i class="ok">●</i>' : '<i>○</i>'}</td>`).join('')}<td class="n">${n}x</td></tr>`; }).join('')}
    </table>
  </section>

  ${itens.length ? '' : `<p class="vazio" style="margin:4px 0 14px">Nenhum treino ${pv === 'casal' ? 'dos dois juntos' : `de ${e(nomeVisao(pv))}`} ainda.</p>`}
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

  ${ed ? formTreino(ed) : `<button class="btn largo" data-treino-editar="novo" style="margin-bottom:14px">+ Novo treino ${pv === 'casal' ? 'dos dois' : `de ${e(nomeVisao(pv))}`}</button>`}
  ${blocoEvolucao(pv)}
  ${blocoHistorico(pv)}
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

function blocoEvolucao(pv) {
  const linhas = quemPode(pv).map(([q, nome]) => ({ q, nome, ev: evolucao(q).filter(x => x.pontos.length) })).filter(x => x.ev.length);
  if (!linhas.length) return '';
  return `<section class="cartao"><h2>${icone('alvo', 'tit')} Evolução das cargas</h2>
    ${linhas.map(({ nome, ev }) => `<p class="quem-ev">${e(nome)}</p>${ev.slice(0, 8).map(x => {
      const pts = x.pontos.slice(-8); const max = Math.max(...pts.map(p => p.kg)); const dif = pts[pts.length - 1].kg - pts[0].kg;
      return `<div class="ev"><div class="ev-cab"><b>${e(x.nome)}</b><span>${kgTxt(pts[pts.length - 1].kg)}${pts.length > 1 && dif ? ` <em class="${dif > 0 ? 'sobe' : ''}">${dif > 0 ? '+' : ''}${kgTxt(dif)}</em>` : ''}</span></div>
        <div class="ev-barras">${pts.map(p => `<i style="height:${Math.max(12, Math.round(p.kg / max * 100))}%" title="${dataCurta(p.data)}: ${kgTxt(p.kg)}"></i>`).join('')}</div></div>`;
    }).join('')}`).join('')}
  </section>`;
}

function blocoHistorico(pv) {
  const ss = sessoes(pv === 'casal' ? null : pv).slice(0, 8);
  if (!ss.length) return '';
  return `<section class="cartao"><h2>${icone('calendario', 'tit')} Últimos treinos</h2><ul class="lista">
    ${ss.map(se => `<li><div class="info"><b>${e(se.nomeTreino || 'Treino')} · ${e(D.nomeDe(se.quem))}</b><small>${dataCurta(se.data)} · ${se.minutos || 0} min · volume ${Math.round(volume(se)).toLocaleString('pt-BR')} kg</small></div><button class="chip" data-vida-apagar="${e(se.id)}">✕</button></li>`).join('')}
  </ul></section>`;
}

// ---------- Alimentação ----------
function itensRefeicao(t) {
  return String(t).split(';').map(x => x.trim()).filter(Boolean).map(x => {
    const q = (x.match(/\(([^)]*)\)/) || [])[1];
    const t2 = x.replace(/\s*\([^)]*\)/g, '');
    return `<span class="item-ref">${e(t2.charAt(0).toUpperCase() + t2.slice(1))}${q ? ` <small>${e(q)}</small>` : ''}</span>`;
  }).join('');
}
function semanaCardapio(dias, hojeDs) {
  const ordem = [1, 2, 3, 4, 5, 6, 0];
  return `<div class="semana-card">${ordem.map(i => { const d = dias[i] || {}; return `<button class="dia-sem ${i === hojeDs ? 'hoje' : ''}" data-cardapio-dia="${i}">
    <b>${SEMANA_LONGA[i]}${i === hojeDs ? ' · hoje' : ''}</b>
    ${d.almoco || d.jantar ? `${d.almoco ? `<span><em>Almoço</em> ${e(curto(d.almoco))}</span>` : ''}${d.jantar ? `<span><em>Jantar</em> ${e(curto(d.jantar))}</span>` : ''}` : '<span class="sub">sem cardápio</span>'}
  </button>`; }).join('')}</div>`;
}

function telaAlimentacao() {
  const h = hojeISO(); const hojeDs = diaSemana(h);
  if (diaCardapio === null) diaCardapio = hojeDs;
  const pv = pessoaVida();
  const receita = D.vidaItem(idDe('v-receita', pv))?.texto || '';
  const dias = D.vidaItem(idDe('v-cardapio', pv))?.dias || {};
  const d = dias[diaCardapio] || {};
  return `
  ${voltar('Alimentação')}
  ${seletorPessoa()}
  <section class="cartao">
    <div class="cabeca-lista"><h2>${icone('calendario', 'tit')} Cardápio ${pv === 'casal' ? 'dos dois' : `de ${e(nomeVisao(pv))}`}</h2>
      ${modoCardapio === 'editar' ? '' : `<button class="chip" data-modo-cardapio="${modoCardapio === 'semana' ? 'dia' : 'semana'}">${modoCardapio === 'semana' ? 'ver por dia' : 'ver a semana'}</button>`}</div>
    ${modoCardapio === 'semana' ? semanaCardapio(dias, hojeDs) : `
    <div class="dias-cardapio">${SEMANA.map((n, i) => `<button class="${i === diaCardapio ? 'ativa' : ''} ${i === hojeDs ? 'hoje' : ''}" data-cardapio-dia="${i}">${n}${i === hojeDs ? '<small>hoje</small>' : ''}</button>`).join('')}</div>
    ${modoCardapio === 'editar' ? `
    <form data-vida-form="cardapio" autocomplete="off">
      ${REFEICOES.filter(([k]) => !EXTRAS.includes(k) || mostrarExtras || Object.values(dias).some(x => x?.[k])).map(([k, n]) => `<div class="linha"><div><label>${n}</label><textarea name="${k}" rows="2" placeholder="Separe os itens com ponto e vírgula">${e(d[k] || '')}</textarea></div></div>`).join('')}
      ${!mostrarExtras && !Object.values(dias).some(x => EXTRAS.some(k => x?.[k])) ? '<button type="button" class="chip" data-extras="1" style="margin-bottom:10px">+ colação, lanche II e ceia</button>' : ''}
      <div class="btns" style="margin:0"><button class="btn">Salvar ${SEMANA_LONGA[diaCardapio]}</button><button type="button" class="btn contorno" data-modo-cardapio="dia">Cancelar</button></div>
    </form>` : `
    ${REFEICOES.some(([k]) => d[k]) ? `<ul class="refeicoes">${REFEICOES.filter(([k]) => d[k]).map(([k, n]) => `<li><b>${n}</b><div>${itensRefeicao(d[k])}</div></li>`).join('')}</ul>` : `<p class="vazio">Nada no cardápio de ${SEMANA_LONGA[diaCardapio]}.</p>`}
    <button class="btn contorno largo" data-modo-cardapio="editar" style="margin-top:10px">Editar ${SEMANA_LONGA[diaCardapio]}</button>`}`}
  </section>
  ${blocoCompras()}
  <section class="cartao">
    <h2>${icone('recibo', 'tit')} Orientação da nutricionista</h2>
    ${receita ? '' : '<p class="sub" style="margin:-4px 0 8px">Guardem aqui as orientações. Se me mandarem uma foto, eu monto o cardápio com base nela.</p>'}
    ${editandoReceita || !receita ? `<form data-vida-form="receita"><textarea name="texto" style="min-height:220px" placeholder="Ex.: 5 refeições por dia, evitar açúcar, 2 L de água...">${e(receita)}</textarea>
    <button class="btn largo" style="margin-top:8px">Salvar</button></form>` : `<div class="texto-receita">${e(receita)}</div><button class="btn contorno largo" data-editar-receita="1" style="margin-top:10px">Editar</button>`}
  </section>`;
}

// ---------- Lista de compras ----------
// Cada item é um registro próprio, para os dois poderem marcar ao mesmo tempo no mercado.
const compras = () => doTipo('compra').sort((a, b) => (a.feito - b.feito) || (a.criado || 0) - (b.criado || 0));

// Tira os ingredientes do cardápio da semana: "Frango, arroz integral e salada" → frango, arroz integral, salada
// Modo de preparo e palavras que não são item de mercado
const PREPARO = /\s+(no vapor|grelhad[oa]s?|assad[oa]s?|abafadinh[oa]s?|refogad[oa]s?|ralad[oa]s?|cozid[oa]s?|crua?s?|saut[ée]e?|desfiad[oa]|picadinh[oa]|à bolonhesa|com casca|caturra|lima|lisa|crespa|americana|roxa|magr[oa])(?=\s|$)/gi;
const NAO_E_ITEM = new Set(['calcio', 'casca', 'agua', 'hortalicas', 'legumes', 'vitamina de fruta', 'cheiro verde', 'panache de legumes', 'sopa de carne', 'tabule', 'quibe', 'panqueca integral', 'bife', 'peixe', 'carne moida', 'peito de frango', 'macarrao integral', 'cafe']);
const TROCA = { 'limonada suica': 'Limão', 'suco de maracuja': 'Maracujá', 'suco de acerola': 'Polpa de acerola', 'suco de caju': 'Caju', 'leite desnatado': 'Leite desnatado com cálcio', 'iogurte desnatado': 'Iogurte desnatado com cálcio', 'biscoitos': 'Biscoitos integrais', 'bife': 'Carne magra (bife)', 'peixe': 'Peixe (filé)', 'peito de frango': 'Peito de frango', 'carne moida': 'Carne moída magra', 'macarrao integral': 'Macarrão integral', 'ervilhas': 'Ervilha', 'legumes': 'Legumes variados', 'quibe': 'Carne moída magra', 'panqueca integral': 'Farinha integral', 'cafe': 'Café', 'tabule': 'Trigo para quibe' };
export function ingredientesDoCardapio(dias) {
  const vistos = new Map();
  for (const d of Object.values(dias || {})) for (const [k] of REFEICOES) {
    const texto = String(d?.[k] || '').replace(/\([^)]*\)/g, '');
    for (const parte of texto.split(/,|;|\+|\be\b|\bcom\b|\//i)) {
      let nome = parte.replace(/^\s*[\d½¼¾]+[\w,.]*\s*(g|kg|ml|l|un|unidades?|fatias?|colheres?)?\s+(de\s+)?/i, '').replace(/^\s*[½¼¾]\s*/, '').replace(PREPARO, '').trim();
      if (nome.length < 3) continue;
      let k2 = chave(nome);
      if (TROCA[k2]) { nome = TROCA[k2]; } else if (NAO_E_ITEM.has(k2)) continue;
      k2 = chave(nome);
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
let verAno = false;
let diaMarcas = null;

function calendario(meses) {
  const menst = diasMenstruados();
  const intimo = new Set(doTipo('intimo').map(v => v.data));
  const h = hojeISO();
  const c = ciclo();
  const faixa = c?.irregular ? [c.faixaDe, c.faixaAte] : c ? [c.proxima, somaDias(c.proxima, c.duracaoMedia - 1)] : null;
  return `<div class="cal-meses">${meses.map(ini => {
    const { y, m } = partes(ini); const n = new Date(Date.UTC(y, m, 0)).getUTCDate(); const pula = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
    const nome = `${['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][m - 1]} ${y}`;
    return `<div class="cal"><b>${nome}</b><div class="cal-g">${'<i></i>'.repeat(pula)}${Array.from({ length: n }, (_, k) => {
      const d = `${ini.slice(0, 8)}${String(k + 1).padStart(2, '0')}`;
      const cls = [menst.has(d) ? 'm' : '', faixa && d >= faixa[0] && d <= faixa[1] && d > h ? 'p' : '', d === h ? 'h' : '', diaReg(d)?.marcas?.length ? 's' : ''].filter(Boolean).join(' ');
      return `<i class="${cls}" data-cal-dia="${d}">${k + 1}${intimo.has(d) ? '<u>♥</u>' : ''}</i>`;
    }).join('')}</div></div>`;
  }).join('')}</div>`;
}

function telaCiclo() {
  const h = hojeISO(); const c = ciclo();
  const intimos = doTipo('intimo').sort((a, b) => (a.data < b.data ? 1 : -1));
  const doMes = intimos.filter(v => v.data.slice(0, 7) === h.slice(0, 7));
  const f = c && FASES[c.fase];
  const conds = condicoes();
  const ini = h.slice(0, 8) + '01';
  const meses = verAno ? Array.from({ length: 12 }, (_, i) => somaMeses(ini, i - 10)) : [somaMeses(ini, -1), ini, somaMeses(ini, 1)];
  const dm = diaMarcas || h; const marcas = diaReg(dm)?.marcas || [];
  return `
  ${voltar('Ciclo e vida a dois')}
  ${c ? `
  <section class="heroi ciclo-heroi">
    <small>${f.nome}</small>
    <strong>Dia ${c.dia}</strong>
    <div class="heroi-linha">
      ${c.irregular ? `
      <div><span>Próxima, pelo histórico</span><b>${dataCurta(c.faixaDe)} a ${dataCurta(c.faixaAte)}</b></div>
      <div><span>Intervalos recentes</span><b>${c.min} a ${c.max} dias</b></div>` : `
      <div><span>Próxima menstruação</span><b>${c.atraso ? `atraso de ${c.atraso} ${c.atraso === 1 ? 'dia' : 'dias'}` : dataCurta(c.proxima)}</b></div>
      <div><span>Janela fértil provável</span><b>${dataCurta(c.fertilDe)} a ${dataCurta(c.fertilAte)}</b></div>`}
    </div>
    <div class="selo-heroi">${c.irregular ? `Ciclo irregular · últimos ${Math.min(8, c.intervalos.length)} ciclos: mediana de ${c.mediana} dias` : `Ciclo médio de ${c.media} dias${c.estimado ? ' (estimado, faltam registros)' : ''}`}</div>
  </section>
  ${c.irregular ? `<p class="dica" style="margin:-4px 2px 12px">Com ciclos tão variados, o calendário não consegue prever a ovulação nem a janela fértil, então o app não mostra datas que poderiam enganar.</p>` : ''}
  <section class="cartao">
    <h2>${icone('brilho', 'tit')} Agora</h2>
    <p><b>Alimentação:</b> ${f.comida}</p>
    <p style="margin-bottom:0"><b>Treino:</b> ${f.treino}</p>
  </section>` : ''}

  <section class="cartao">
    <div class="cabeca-lista"><h2>${icone('calendario', 'tit')} Calendário</h2><button class="chip" data-cal-ano="1">${verAno ? 'ver 3 meses' : 'ver o ano'}</button></div>
    ${calendario(meses)}
    <p class="legenda"><span class="lg m"></span>menstruação <span class="lg p"></span>pode vir <u>♥</u> intimidade <span class="lg s"></span>sintomas</p>
  </section>

  <section class="cartao">
    <h2>${icone('coracao', 'tit')} Como ${e(D.nomeDe('b'))} está ${dm === h ? 'hoje' : `em ${dataCurta(dm)}`}</h2>
    ${Object.entries(MARCAS).map(([grupo, itens]) => `<p class="grupo-marcas">${grupo}</p><div class="btns" style="margin:0 0 6px">${itens.map(x => `<button class="chip ${marcas.includes(x) ? 'feito' : ''}" data-marca="${e(x)}">${x}</button>`).join('')}</div>`).join('')}
    <p class="dica">Toque num dia do calendário para anotar outro dia.</p>
  </section>

  <section class="cartao">
    <h2>${icone('calendario', 'tit')} Menstruação</h2>
    <form data-vida-form="menstruacao" autocomplete="off">
      <div class="linha l-2">
        <div><label>Começou em</label><input type="date" name="data" value="${h}" max="${h}"></div>
        <div><label>Durou (dias)</label><input name="dias" inputmode="numeric" value="5"></div>
      </div>
      <button class="btn largo">Registrar</button>
    </form>
    ${c ? `<p class="sub" style="margin-top:10px">Últimas: ${menstruacoes().slice(-5).reverse().map(m => `<button class="chip" data-vida-apagar-data="menstruacao|${m.data}">${dataCurta(m.data)} · ${m.dias || 5}d ✕</button>`).join(' ')}</p>` : '<p class="sub">Registre pelo menos o último início.</p>'}
  </section>

  ${c && c.intervalos.length >= 3 ? blocoAnalise(c) : ''}

  <section class="cartao">
    <div class="cabeca-lista"><h2>${icone('coracao', 'tit')} Intimidade</h2><span class="sub">${doMes.length} neste mês</span></div>
    <form data-vida-form="intimo" class="linha l-valor" style="align-items:end">
      <div><label>Dia</label><input type="date" name="data" value="${h}" max="${h}"></div>
      <div><button class="btn largo">Registrar</button></div>
    </form>
    <label class="check"><input type="checkbox" id="intProtegido"> Com proteção</label>
    ${intimos.length ? `<ul class="lista">${intimos.slice(0, 6).map(v => `<li><div class="info"><b>${dataCurta(v.data)}</b><small>${v.protegido ? 'com proteção' : v.protegido === false ? 'sem proteção' : '—'}</small></div><button class="chip" data-vida-apagar="${e(v.id)}">✕</button></li>`).join('')}</ul>` : ''}
  </section>

  <section class="cartao">
    <h2>${icone('alvo', 'tit')} Saúde da ${e(D.nomeDe('b'))}</h2>
    <form data-vida-form="saude">
      ${Object.entries(CONDICOES).map(([k, x]) => `<label class="check"><input type="checkbox" name="cond" value="${k}" ${conds.includes(k) ? 'checked' : ''}> ${x.nome}</label>`).join('')}
      <button class="btn pequeno escuro" style="margin-top:10px">Salvar</button>
    </form>
    ${conds.length ? `<ul class="dicas-saude">${conds.map(k => `<li><b>${CONDICOES[k].nome}:</b> ${CONDICOES[k].dica}</li>`).join('')}</ul>` : ''}
  </section>
  <p class="dica" style="margin:0 2px 14px">As previsões são estimativas pelo histórico e não servem como método para evitar ou planejar gravidez. As dicas são gerais e não substituem a médica e o endocrinologista.</p>`;
}

function blocoAnalise(c) {
  const anos = {};
  for (const d of c.inicios) anos[d.slice(0, 4)] = (anos[d.slice(0, 4)] || 0) + 1;
  const longos = c.intervalos.filter(n => n > 38).length;
  const max = Math.max(...c.intervalos);
  return `<section class="cartao">
    <h2>${icone('alvo', 'tit')} O que o histórico mostra</h2>
    <div class="kpis" style="margin-bottom:10px">
      <div class="kpi"><small>Mediana</small><strong>${pct(c.intervalos, 0.5)} dias</strong></div>
      <div class="kpi"><small>Variação</small><strong>${Math.min(...c.intervalos)} a ${max}</strong></div>
      <div class="kpi"><small>Duração</small><strong>${c.duracaoMedia} dias</strong></div>
    </div>
    <div class="ev-barras grande">${c.intervalos.slice(-18).map((n, i, a) => `<i class="${n > 38 ? 'longo' : ''}" style="height:${Math.max(8, Math.round(n / max * 100))}%" title="${n} dias"></i>`).join('')}</div>
    <p class="sub" style="margin-top:6px">Cada barra é um ciclo, do mais antigo ao mais recente. Mais escuras: acima de 38 dias.</p>
    <p style="margin-bottom:0"><b>${longos} de ${c.intervalos.length} ciclos</b> passaram de 38 dias, e vieram ${Object.entries(anos).map(([a, n]) => `${n} em ${a}`).join(', ')}. Isso combina com o padrão da SOP. Vale levar este resumo na próxima consulta.</p>
  </section>`;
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
  if (ds.calAno) { verAno = !verAno; render(); return true; }
  if (ds.calDia) { diaMarcas = ds.calDia > hojeISO() ? hojeISO() : ds.calDia; render(); document.querySelector('.grupo-marcas')?.scrollIntoView({ block: 'center' }); return true; }
  if (ds.marca) {
    const data = diaMarcas || hojeISO(); const atual = diaReg(data)?.marcas || [];
    D.salvarVida({ id: `v-dia-${data}`, tipo: 'dia', data, quem: 'b', marcas: atual.includes(ds.marca) ? atual.filter(x => x !== ds.marca) : [...atual, ds.marca] });
    render(); return true;
  }
  if (ds.compra) { const i = D.vidaItem(ds.compra); if (i) D.salvarVida({ id: i.id, feito: !i.feito }); render(); return true; }
  if (ds.compras === 'limpar') { compras().filter(i => i.feito).forEach(i => D.removerVida(i.id)); render(); return true; }
  if (ds.compras === 'cardapio') {
    const tem = new Set(compras().map(i => chave(i.nome)));
    const novos = ingredientesDoCardapio(D.vidaItem(idDe('v-cardapio', pessoaVida()))?.dias).filter(n => !tem.has(chave(n)));
    novos.forEach((nome, k) => D.salvarVida({ tipo: 'compra', nome, feito: false, criado: Date.now() + k }));
    aviso(novos.length ? `${novos.length} ${novos.length === 1 ? 'item entrou' : 'itens entraram'} na lista` : 'Nada novo no cardápio para a lista');
    render(); return true;
  }
  if (ds.extras) { mostrarExtras = true; render(); return true; }
  if (ds.pessoaVida) { D.salvarLocal({ pessoaVida: ds.pessoaVida }); editandoTreino = null; modoCardapio = 'dia'; editandoReceita = false; render(); return true; }
  if (ds.modoCardapio) { modoCardapio = ds.modoCardapio; render(); return true; }
  if (ds.editarReceita) { editandoReceita = true; render(); return true; }
  if (ds.cardapioDia) { diaCardapio = Number(ds.cardapioDia); if (modoCardapio === 'semana') modoCardapio = 'dia'; render(); return true; }
  if (ds.vidaApagar) { D.removerVida(ds.vidaApagar); render(); return true; }
  if (ds.vidaApagarData) {
    const [tipo, data] = ds.vidaApagarData.split('|');
    doTipo(tipo).filter(v => v.data === data).forEach(v => D.removerVida(v.id));
    render(); return true;
  }
  return false;
}
export const SELETOR = '[data-modo-cardapio],[data-editar-receita],[data-extras],[data-pessoa-vida],[data-cal-ano],[data-cal-dia],[data-marca],[data-compra],[data-compras],[data-treino-comecar],[data-sessao],[data-serie],[data-serie-mais],[data-descanso],[data-vida],[data-treino-editar],[data-treino-feito],[data-treino-desfazer],[data-treino-apagar],[data-cardapio-dia],[data-vida-apagar],[data-vida-apagar-data]';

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
    const idc = idDe('v-cardapio', pessoaVida());
    const doc = D.vidaItem(idc) || { dias: {} };
    D.salvarVida({ id: idc, dias: { ...doc.dias, [diaCardapio]: Object.fromEntries(REFEICOES.map(([k]) => [k, (v[k] ?? doc.dias?.[diaCardapio]?.[k] ?? '').trim()])) } });
    modoCardapio = 'dia'; aposSalvar(`Cardápio de ${SEMANA_LONGA[diaCardapio]} salvo`);
  } else if (qual === 'compra') {
    for (const nome of v.nome.split(',').map(x => x.trim()).filter(Boolean).map(x => x.charAt(0).toUpperCase() + x.slice(1))) D.salvarVida({ tipo: 'compra', nome, feito: false, criado: Date.now() });
    aposSalvar('Na lista');
    setTimeout(() => document.querySelector('form[data-vida-form=compra] input')?.focus(), 50);
  } else if (qual === 'receita') {
    D.salvarVida({ id: idDe('v-receita', pessoaVida()), texto: v.texto });
    editandoReceita = false; aposSalvar('Orientação salva');
  } else if (qual === 'menstruacao') {
    const dias = Math.min(15, Math.max(1, parseInt(v.dias, 10) || 5));
    const existe = doTipo('menstruacao').find(x => x.data === v.data);
    D.salvarVida({ ...(existe ? { id: existe.id } : {}), tipo: 'menstruacao', data: v.data, dias, quem: 'b' });
    aposSalvar('Início registrado');
  } else if (qual === 'saude') {
    D.salvarVida({ id: 'v-saude', condicoes: [...f.querySelectorAll('input[name=cond]:checked')].map(i => i.value) });
    aposSalvar('Saúde salva');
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
