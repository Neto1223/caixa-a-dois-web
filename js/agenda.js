// Agenda compartilhada do casal: eventos da família, do Lucas e da Kamila, cada um com a sua cor.
// Visões de dia, semana, mês, ano e lista, inspiradas nos calendários da Samsung e do Google.
// Cada evento é um registro da Vida (tipo 'evento') e sincroniza entre os dois celulares.
import * as D from './dados.js?v=1.32.1';
import { hojeISO, somaDias, partes, iso, diasNoMes, diffDias, escapar as e } from './util.js?v=1.32.1';
import { pascoaDe } from './festivo.js?v=1.32.1';
import { movimentos } from './previsao.js?v=1.32.1';
import * as VI from './vida.js?v=1.32.1';
import * as EM from './emojis.js?v=1.32.1';
import * as NV from './novidades.js?v=1.32.1';
import * as TF from './tarefas.js?v=1.32.1';

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const MES_CURTO = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const SEM = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const SEM_LONGA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
let HORA_PX = 48; // altura de uma hora na semana e no dia (muda com o tamanho escolhido)
// Tamanho do calendário: 'auto' (ajusta à tela, padrão), 'p' pequeno, 'm' médio, 'g' grande
export const TAMANHOS = [['p', 'Pequeno'], ['m', 'Médio'], ['g', 'Grande'], ['auto', 'Na tela']];
const tamanho = () => (typeof D.get === 'function' && D.get()?.local?.agendaTam) || 'm'; // padrão: Médio (como era antes)
let topoMedido = 0; // onde o calendário começa na tela (medido depois de desenhar)
const alturaLivre = () => {
  if (typeof window === 'undefined') return 600;
  const reserva = 78; // botão de adicionar flutuando embaixo
  alturaLivre.base = Math.max(alturaLivre.base || 0, window.innerHeight); // com o teclado aberto a tela encolhe: usa a maior altura vista
  if (Math.abs(window.innerWidth - (alturaLivre.larg || 0)) > 40) { alturaLivre.larg = window.innerWidth; alturaLivre.base = window.innerHeight; }
  return Math.max(280, alturaLivre.base - (topoMedido || 250) - reserva);
};

export const EMOJIS = ['📅', '🎂', '🎉', '❤️', '💍', '🍽️', '☕', '🛒', '🏋️', '⚽', '🏥', '🦷', '💊', '💇', '✈️', '🚗', '🏖️', '🏠', '🧹', '💼', '📚', '🎓', '⛪', '🙏', '🎬', '🎵', '🎮', '🐶', '👶', '🎁', '💰', '📞'];
const LEMBRETES = [[0, 'Na hora'], [10, '10 min antes'], [30, '30 min antes'], [60, '1 hora antes'], [120, '2 horas antes'], [1440, '1 dia antes'], [2880, '2 dias antes'], [10080, '1 semana antes']];
const REPETIR = [['nao', 'Não repete'], ['dia', 'Todo dia'], ['uteis', 'Dias úteis (seg a sex)'], ['semana', 'Toda semana'], ['2semanas', 'A cada 2 semanas'], ['mes', 'Todo mês'], ['ano', 'Todo ano']];
// Categorias (o assunto do evento). A cor continua sendo de quem é o evento.
export const CATEGORIAS = [['igreja', '⛪', 'Igreja'], ['familia', '👨‍👩‍👧', 'Família'], ['casal', '💍', 'Nós dois'], ['amigos', '🥳', 'Amigos'], ['aniversario', '🎂', 'Aniversário'],
  ['viagem', '✈️', 'Viagem'], ['trabalho', '💼', 'Trabalho'], ['estudo', '📚', 'Estudos'], ['saude', '🏥', 'Saúde'], ['beleza', '✂️', 'Beleza e cuidados'], ['esporte', '🏋️', 'Esporte'],
  ['lazer', '🎬', 'Lazer'], ['casa', '🏠', 'Casa e carro'], ['compras', '🛒', 'Compras'], ['financas', '💰', 'Contas'], ['pet', '🐶', 'Pet'], ['outro', '📅', 'Outro']];
const nomeCat = id => CATEGORIAS.find(c => c[0] === id) || null;
// Palavras do título → emoji, categoria e (às vezes) de quem é. A ordem importa: o mais específico primeiro.
const REGRAS = [
  [/barbeir|barba\b|cortar (o )?cabelo/, '✂️', 'beleza', 'a'],
  [/manicure|pedicure|\bunhas?\b/, '💅', 'beleza', 'b'],
  [/sobrancelha|cilios|depila|escova|progressiva|salao|cabeleireir|maquiag|design de/, '💇‍♀️', 'beleza', 'b'],
  [/ginecolog|obstetr|preventivo|papanicolau|mamografia/, '🩺', 'saude', 'b'],
  [/endocrin|tireoide|exame|laborat|coleta|ultrassom|raio.?x|tomografia|ressonancia/, '🧪', 'saude'],
  [/dentista|odonto|aparelho|limpeza dos dentes|canal\b/, '🦷', 'saude'],
  [/psicolog|terapia|psiquiatr/, '🧠', 'saude'],
  [/nutri/, '🥗', 'saude'],
  [/vacina/, '💉', 'saude'],
  [/farmacia|remedio/, '💊', 'saude'],
  [/medic|consulta|clinica|hospital|pronto.?socorro|cirurgia|fisioterap/, '🏥', 'saude'],
  [/bodas|aniversario de casamento|aniversario de namoro|lua de mel|noivado|casamento|mes.?vers|date|encontro a dois|jantar romantic/, '💍', 'casal', 'familia'],
  [/aniver|\bniver|parabens/, '🎂', 'aniversario', 'familia'],
  [/culto|igreja|missa|celula|\bebd\b|retiro|louvor|coral|ensaio|batismo|congresso|consagra|vigilia|jejum|santa ceia|evangeli|servico/, '⛪', 'igreja'],
  [/voo|aeroporto|embarque|passagem|check.?in/, '✈️', 'viagem', 'familia'],
  [/hotel|pousada|hospedag|airbnb|estadia|ferias|viagem|viajar/, '🧳', 'viagem', 'familia'],
  [/praia/, '🏖️', 'lazer', 'familia'],
  [/churras/, '🍖', 'amigos'],
  [/festa|confraterniz|happy hour|amigos|resenha|role\b|reveillon|ano novo/, '🥳', 'amigos'],
  [/reuniao|trabalho|entrevista|plantao|expediente|cliente|\bmeet|apresentacao|treinamento/, '💼', 'trabalho'],
  [/futebol|pelada|jogo\b|\bjogo do|flamengo|corinthians|palmeiras|sao paulo|vasco|santos|gremio|inter\b/, '⚽', 'esporte'],
  [/academia|treino|crossfit|corrida|natacao|pilates|yoga|musculacao|caminhada/, '🏋️', 'esporte'],
  [/aula|prova|faculdade|curso|escola|vestibular|enem|estudar|ingles|matricula|formatura/, '📚', 'estudo'],
  [/mercado|feira|shopping|compras|atacad/, '🛒', 'compras'],
  [/cinema|filme|show|teatro|parque|passeio|museu|zoologico|piquenique/, '🎬', 'lazer'],
  [/almoco|jantar|restaurante|pizza|lanche|cafe da manha/, '🍽️', 'lazer'],
  [/faxina|diarista|limpeza|conserto|encanador|eletricista|mudanca|entrega|instalacao|reforma|pintura/, '🏠', 'casa'],
  [/carro|mecanic|revisao|oficina|detran|licenciamento|vistoria|pneu|lava.?jato/, '🚗', 'casa'],
  [/aluguel|boleto|\bconta\b|pagar|banco|imposto|ipva|iptu|fatura|declaracao/, '💰', 'financas'],
  [/veterin|\bpet\b|banho e tosa|cachorro|gato\b|castracao/, '🐶', 'pet'],
  [/\bmae\b|\bpai\b|\bvo\b|\bvoz?inha|avo\b|sogr|\btias?\b|\btios?\b|primo|prima|irma|familia|sobrinh|afilhad/, '👨‍👩‍👧', 'familia', 'familia'],
  [/ligar|telefonar|ligacao/, '📞', 'outro'],
  [/fotos?\b|ensaio fotografico/, '📸', 'lazer'],
];
const semAcento = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
// O que o app sugere enquanto vocês digitam o título
export function sugerirPeloTitulo(titulo) {
  const t = semAcento(titulo); if (t.trim().length < 3) return null;
  let quem = null;
  if (/\blucas\b/.test(t) && !/kamila|camila/.test(t)) quem = 'a';
  if (/kamila|camila/.test(t) && !/\blucas\b/.test(t)) quem = 'b';
  for (const [re, emoji, categoria, q] of REGRAS) if (re.test(t)) return { emoji, categoria, quem: quem || q || null };
  return quem ? { emoji: null, categoria: null, quem } : null;
}
// Eventos parecidos que vocês já criaram (histórico), para preencher tudo de uma vez
export function historico(titulo, semId) {
  const t = semAcento(titulo).trim(); if (t.length < 2) return [];
  const vistos = new Set(); const out = [];
  for (const ev of eventos().sort((a, b) => (b.atualizadoEm || 0) - (a.atualizadoEm || 0))) {
    if (ev.id === semId) continue;
    const n = semAcento(ev.titulo).trim();
    if (!n || vistos.has(n) || !(n.startsWith(t) || n.split(/\s+/).some(w => w.startsWith(t)) && t.length >= 3)) continue;
    vistos.add(n); out.push(ev); if (out.length >= 4) break;
  }
  return out;
}
const CORES_PADRAO = { familia: '#f08c00', a: '#1c7ed6', b: '#d6336c' };

// ---------- Estado da tela ----------
let vista = null;          // 'dia' | 'semana' | 'mes' | 'ano' | 'lista'
let foco = hojeISO();      // dia selecionado
let editando = null;       // null | 'novo' | id do evento
let novoEm = null;         // { data, ini } ao criar
let entrada = null;         // 'dir' ou 'esq': de que lado o calendário novo entra
let diaNovo = false;         // trocou o dia escolhido no mês: a lista do dia entra suave
let detalhe = null;        // { id, data } do evento aberto
let escolhendoMapa = false;
let apagando = false;
let mostrandoCores = false;

const local = () => D.get().local;
export const vistaAtual = () => vista || local().agendaVista || 'mes';
function setVista(v) { vista = v; D.salvarLocal({ agendaVista: v }); }
export function abrir(v) {
  detalhe = null; escolhendoMapa = false; apagando = false;
  if (v === 'novo') { editando = 'novo'; novoEm = { data: foco }; return; }
  editando = null; if (v) setVista(v);
}
// Usado pelo widget: abre direto um evento
export function abrirEvento(id, data) { editando = null; escolhendoMapa = false; apagando = false; detalhe = { id, data }; foco = data || foco; }
// Próximos eventos para o widget da tela inicial (14 dias, já com a cor de quem é)
export function paraWidget() {
  const h = hojeISO();
  return ocorrencias(h, somaDias(h, 14), { todos: true }).filter(o => !o.virtual || o.virtual === 'feriado').slice(0, 20).map(o => ({
    id: o.id || '', data: o.data, fimData: o.fim, diaTodo: !!o.ev.diaTodo, ini: o.ev.ini || '', fim: o.ev.fim || '',
    titulo: o.ev.titulo || '', emoji: o.ev.emoji || '📅', local: o.ev.local || '', cor: o.cor }));
}
// Widget do mês: para cada dia, as cores de quem tem evento (sem repetir cor)
export function diasParaWidget() {
  const h = hojeISO(); const { y, m } = partes(h);
  const de = iso(y, m, 1), ate = iso(y, m, diasNoMes(y, m));
  const out = {};
  for (const o of ocorrencias(de, ate)) {
    if (o.virtual && o.virtual !== 'feriado') continue;
    for (let d = o.data < de ? de : o.data; d <= (o.fim > ate ? ate : o.fim); d = somaDias(d, 1)) {
      (out[d] ||= []); if (!out[d].includes(o.cor)) out[d].push(o.cor);
    }
  }
  return out;
}
export function abrirDia(d) { editando = null; detalhe = null; escolhendoMapa = false; apagando = false; if (d) foco = d; setVista('mes'); }
export const editandoAgora = () => !!editando;
export const estadoNav = () => `${vistaAtual()}|${editando || ''}|${detalhe ? detalhe.id + '@' + detalhe.data : ''}`;
export function restaurarNav(s) {
  const [v, ed, det] = String(s || '').split('|');
  if (v) vista = v;
  editando = ed || null;
  detalhe = det ? { id: det.split('@')[0], data: det.split('@')[1] } : null;
  escolhendoMapa = false; apagando = false;
}
// Gesto de voltar: fecha primeiro o que estiver aberto
export function voltar() {
  if (escolhendoMapa || apagando) { escolhendoMapa = false; apagando = false; return true; }
  if (detalhe) { detalhe = null; return true; }
  if (editando) { editando = null; return true; }
  if (mostrandoCores) { mostrandoCores = false; return true; }
  return false;
}

// ---------- Dados ----------
const cfgAgenda = () => D.vidaItem('v-agenda-cfg') || {};
export const cores = () => ({ ...CORES_PADRAO, ...(cfgAgenda().cores || {}) });
const filtro = () => ({ familia: true, a: true, b: true, feriados: true, contas: false, ciclo: true, tarefas: true, ...(local().agendaFiltro || {}) });
export const eventos = () => D.vidaItens().filter(v => v.tipo === 'evento');
const nomeQuem = q => q === 'familia' ? 'Família' : D.nomeDe(q);
const corDe = q => cores()[q] || CORES_PADRAO.familia;
const minDe = hhmm => { if (!hhmm) return 0; const [h, m] = hhmm.split(':').map(Number); return h * 60 + (m || 0); };
const dow = d => new Date(`${d}T12:00:00Z`).getUTCDay();
const pad = n => String(n).padStart(2, '0');
const hhmm = min => `${pad(Math.floor(min / 60) % 24)}:${pad(min % 60)}`;

// Todas as vezes que um evento acontece entre de e ate (com repetição)
function datasDoEvento(ev, de, ate) {
  const dur = ev.dataFim && ev.dataFim > ev.data ? diffDias(ev.data, ev.dataFim) : 0;
  const fimRep = ev.repetirAte && ev.repetirAte < ate ? ev.repetirAte : ate;
  const exc = new Set(ev.excecoes || []);
  const out = [];
  const ok = d => d <= fimRep && somaDias(d, dur) >= de && !exc.has(d);
  const r = ev.repetir || 'nao';
  if (r === 'nao') { if (ev.data <= ate && somaDias(ev.data, dur) >= de) out.push(ev.data); return out.map(d => [d, dur]); }
  if (r === 'dia' || r === 'uteis') {
    let d = ev.data < somaDias(de, -dur) ? somaDias(de, -dur) : ev.data;
    for (let i = 0; i < 800 && d <= fimRep; i++, d = somaDias(d, 1)) if (ok(d) && (r === 'dia' || (dow(d) > 0 && dow(d) < 6))) out.push(d);
  } else if (r === 'semana' || r === '2semanas') {
    const passo = r === 'semana' ? 7 : 14;
    let d = ev.data;
    if (d < de) { const pulos = Math.floor(diffDias(d, somaDias(de, -dur)) / passo); d = somaDias(d, Math.max(0, pulos) * passo); }
    for (let i = 0; i < 400 && d <= fimRep; i++, d = somaDias(d, passo)) if (d >= ev.data && ok(d)) out.push(d);
  } else if (r === 'mes' || r === 'ano') {
    const { y, m, d: dia } = partes(ev.data); const ini = partes(de);
    let yy = r === 'ano' ? Math.max(y, ini.y - 1) : y, mm = r === 'ano' ? m : m;
    if (r === 'mes') { const k = Math.max(0, (ini.y - y) * 12 + ini.m - m - 1); yy = y + Math.floor((m - 1 + k) / 12); mm = ((m - 1 + k) % 12) + 1; }
    for (let i = 0; i < 300; i++) {
      if (dia <= diasNoMes(yy, mm)) { const dd = iso(yy, mm, dia); if (dd > fimRep) break; if (dd >= ev.data && ok(dd)) out.push(dd); }
      else if (iso(yy, mm, 1) > fimRep) break;
      if (r === 'ano') yy++; else { mm++; if (mm > 12) { mm = 1; yy++; } }
    }
  }
  return out.map(d => [d, dur]);
}

// Feriados nacionais (e pontos facultativos mais conhecidos)
const cacheFeriados = {};
export function feriados(ano) {
  if (cacheFeriados[ano]) return cacheFeriados[ano];
  const p = pascoaDe(ano);
  const l = [[`${ano}-01-01`, 'Confraternização Universal'], [somaDias(p, -48), 'Carnaval (ponto facultativo)'], [somaDias(p, -47), 'Carnaval (ponto facultativo)'],
    [somaDias(p, -2), 'Sexta-feira Santa'], [p, 'Páscoa'], [`${ano}-04-21`, 'Tiradentes'], [`${ano}-05-01`, 'Dia do Trabalho'], [somaDias(p, 60), 'Corpus Christi (ponto facultativo)'],
    [`${ano}-09-07`, 'Independência do Brasil'], [`${ano}-10-12`, 'Nossa Senhora Aparecida'], [`${ano}-11-02`, 'Finados'], [`${ano}-11-15`, 'Proclamação da República'],
    [`${ano}-11-20`, 'Dia da Consciência Negra'], [`${ano}-12-25`, 'Natal']];
  return (cacheFeriados[ano] = Object.fromEntries(l));
}
const feriadoEm = d => feriados(partes(d).y)[d];

// Lista de "ocorrências" (o que aparece no calendário) entre de e ate, já filtrada
export function ocorrencias(de, ate, { todos = false } = {}) {
  const f = filtro(); const out = [];
  for (const ev of eventos()) {
    if (!todos && !f[ev.quem || 'familia']) continue;
    for (const [d, dur] of datasDoEvento(ev, de, ate)) out.push({ id: ev.id, ev, data: d, fim: somaDias(d, dur), cor: corDe(ev.quem || 'familia') });
  }
  if (todos) return ordenar(out);
  // Camadas do app (só leitura)
  if (f.feriados) for (let y = partes(de).y; y <= partes(ate).y; y++) for (const [d, nome] of Object.entries(feriados(y))) if (d >= de && d <= ate) out.push({ id: `fer-${d}`, virtual: 'feriado', ev: { titulo: nome, emoji: '🇧🇷', diaTodo: true }, data: d, fim: d, cor: '#e03131' });
  if (f.contas) try {
    movimentos(D.lista(), de, ate).filter(m => m.valor < 0 && m.repetir !== 'diario').forEach((m, i) => out.push({ id: `cta-${m.data}-${i}`, virtual: 'conta', ev: { titulo: m.descricao, emoji: '💸', diaTodo: true }, data: m.data, fim: m.data, cor: '#868e96' }));
  } catch { /* sem finanças */ }
  if (f.ciclo) try {
    const c = VI.ciclo(hojeISO());
    const alvo = c ? (c.irregular ? c.faixaDe : c.proxima) : null;
    if (alvo && alvo >= de && alvo <= ate) out.push({ id: `cic-${alvo}`, virtual: 'ciclo', ev: { titulo: `Menstruação prevista (${D.nomeDe('b')})`, emoji: '🌸', diaTodo: true }, data: alvo, fim: alvo, cor: '#f783ac' });
  } catch { /* sem ciclo */ }
  // Tarefas com data aparecem no calendário (tocar abre a tarefa)
  if (f.tarefas) try {
    for (const t of TF.ocorrenciasTarefas(de, ate)) {
      const q = t.quem === 'casal' ? 'familia' : t.quem; if (!f[q]) continue;
      out.push({ id: `tf-${t.id}-${t.data}`, virtual: `tarefa:${t.id}`, ev: { titulo: t.titulo, emoji: t.atrasada ? '⚠️' : '☑️', diaTodo: !t.hora, ini: t.hora || '', fim: '' }, data: t.data, fim: t.data, cor: '#1098ad' });
    }
  } catch { /* sem tarefas */ }
  return ordenar(out);
}
function ordenar(l) {
  return l.sort((x, y) => (x.data < y.data ? -1 : x.data > y.data ? 1 : 0) || (!!y.ev.diaTodo - !!x.ev.diaTodo) || minDe(x.ev.ini) - minDe(y.ev.ini) || (x.virtual ? 1 : 0) - (y.virtual ? 1 : 0));
}
const doDia = (lista, d) => lista.filter(o => o.data <= d && o.fim >= d);

// ---------- Textos ----------
const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
const dataLonga = d => { const { m, d: dia } = partes(d); return `${SEM_LONGA[dow(d)]}, ${dia} de ${MESES[m - 1].toLowerCase()}`; };
function quandoTexto(ev, d) {
  const fim = ev.dataFim && ev.dataFim > ev.data ? somaDias(d, diffDias(ev.data, ev.dataFim)) : d;
  if (ev.diaTodo) return fim > d ? `${dataLonga(d)} até ${dataLonga(fim)} · dia inteiro` : `${dataLonga(d)} · dia inteiro`;
  return fim > d ? `${dataLonga(d)}, ${ev.ini} até ${dataLonga(fim)}, ${ev.fim}` : `${dataLonga(d)} · ${ev.ini}${ev.fim ? ` às ${ev.fim}` : ''}`;
}
const horaTexto = o => o.ev.diaTodo ? 'Dia inteiro' : `${o.ev.ini}${o.ev.fim ? ` – ${o.ev.fim}` : ''}`;
function faltam(d) {
  const n = diffDias(hojeISO(), d);
  return n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n > 1 && n <= 60 ? `em ${n} dias` : '';
}
const repeticaoTexto = ev => ({ dia: 'Repete todo dia', uteis: 'Repete de segunda a sexta', semana: `Repete toda ${SEM_LONGA[dow(ev.data)]}`, '2semanas': `Repete a cada 2 semanas (${SEM_LONGA[dow(ev.data)]})`, mes: `Repete todo dia ${partes(ev.data).d}`, ano: `Repete todo ano em ${partes(ev.data).d} de ${MES_CURTO[partes(ev.data).m - 1]}` }[ev.repetir] || '');

// ---------- Telas ----------
export function tela() {
  NV.marcar('agenda');
  if (editando) return formEvento();
  const v = vistaAtual();
  const corpo = { dia: vistaDia, semana: vistaSemana, mes: vistaMes, ano: vistaAno, lista: vistaLista }[v] || vistaMes;
  // Eventos a conferir (inclusive os que já passaram, que não aparecem na lista de próximos)
  HORA_PX = { p: 32, m: 48, g: 64 }[tamanho()] || 44;
  const pend = eventos().filter(x => x.confirmar).sort((x, y) => (x.data < y.data ? -1 : 1));
  const aviso = pend.length ? `<details class="ag-pend"><summary>❓ <b>${pend.length} ${pend.length === 1 ? 'evento' : 'eventos'} para confirmar</b><small>Vieram do print da Samsung. Toque para ver quais são.</small></summary>
    ${pend.map(ev => cartaoEv({ id: ev.id, ev, data: ev.data, fim: ev.dataFim || ev.data, cor: corDe(ev.quem || 'familia') }, { comData: true })).join('')}
    <button class="btn pequeno" data-ag-confirmar-todos>✅ Está tudo certo, confirmar todos</button></details>` : '';
  const ent = entrada; entrada = null;
  const dn = diaNovo; diaNovo = false;
  return `${topo(v, ent)}${aviso}${filtros()}${mostrandoCores ? painelCores() : ''}<div class="ag-swipe ${ent ? 'vem-' + ent : ''} ${dn ? 'dia-novo' : ''}" data-ag-swipe>${corpo()}</div>${detalhe ? folhaDetalhe() : ''}
  <button class="ag-fab" data-ag-novo="${foco}" aria-label="Novo evento">＋</button>`;
}

function titulo(v) {
  const { y, m } = partes(foco);
  if (v === 'ano') return String(y);
  if (v === 'dia') return `${partes(foco).d} de ${MESES[m - 1].toLowerCase()}`;
  if (v === 'semana') {
    const ini = somaDias(foco, -dow(foco)), fim = somaDias(ini, 6); const a = partes(ini), b = partes(fim);
    return a.m === b.m ? `${MESES[a.m - 1]} ${a.y}` : `${MES_CURTO[a.m - 1]} – ${MES_CURTO[b.m - 1]} ${b.y}`;
  }
  if (v === 'lista') return 'Próximos eventos';
  return `${MESES[m - 1].toLowerCase()}${y !== partes(hojeISO()).y ? ` ${y}` : ''}`;
}
function topo(v, ent) {
  const seg = [['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês'], ['ano', 'Ano'], ['lista', 'Lista']];
  return `<div class="ag-topo">
    ${v !== 'lista' ? '<button class="ag-seta" data-ag-nav="-1" aria-label="Anterior">‹</button>' : ''}
    <h1 class="ag-tit ${ent ? 'vem-' + ent : ''}">${titulo(v)}</h1>
    ${v !== 'lista' ? '<button class="ag-seta" data-ag-nav="1" aria-label="Próximo">›</button>' : ''}
    <button class="chip ag-hoje" data-ag-hoje>Hoje</button>
  </div>
  <div class="seg ag-vistas">${seg.map(([k, t]) => `<button class="${v === k ? 'ativo' : ''}" data-ag-vista="${k}">${t}</button>`).join('')}</div>`;
}
function filtros() {
  const f = filtro(); const c = cores();
  const chip = (k, txt, cor) => `<button class="ag-filtro ${f[k] ? 'on' : ''}" data-ag-filtro="${k}" style="--c:${cor}"><i></i>${txt}</button>`;
  return `<div class="ag-filtros">${chip('familia', 'Família', c.familia)}${chip('a', e(D.nomeDe('a')), c.a)}${chip('b', e(D.nomeDe('b')), c.b)}${chip('feriados', 'Feriados', '#e03131')}${chip('contas', 'Contas', '#868e96')}${chip('ciclo', 'Ciclo', '#f783ac')}${chip('tarefas', '☑️ Tarefas', '#1098ad')}<button class="ag-filtro cores" data-ag-cores aria-label="Tamanho, cores e importar">⚙️${NV.bolinha('agenda-tamanho')}</button></div>`;
}
function painelCores() {
  const c = cores();
  return `<div class="cartao ag-ajustes">
    <form class="ag-cores" id="formAgCores"><b>🎨 Cor de cada um</b>
    ${[['familia', 'Família'], ['a', D.nomeDe('a')], ['b', D.nomeDe('b')]].map(([k, t]) => `<label><input type="color" name="${k}" value="${c[k]}"> ${e(t)}</label>`).join('')}
    <button class="btn pequeno">Salvar cores</button></form>
    <div class="ag-tam"><b>🔍 Tamanho do calendário</b>
      <div class="seg ag-vistas">${TAMANHOS.map(([k, t]) => `<button type="button" class="${tamanho() === k ? 'ativo' : ''}" data-ag-tam="${k}">${t}</button>`).join('')}</div>
      <p class="dica">"Na tela" mostra o mês, a semana, o dia e o ano inteiros sem precisar rolar.</p></div>
    <div class="ag-import"><b>📱 Widget na tela inicial</b>
      <p class="dica">No celular (app versão 2.0 ou mais nova): segure o dedo num espaço vazio da tela inicial, toque em Widgets e procure Plano a Dois. São três: Agenda do casal, Calendário do mês e Saldo da conta. Todos cabem em 2x2 e também na pilha de widgets da Samsung.</p>
      <p class="rot-w">Cor dos widgets</p>
      <div class="seg ag-vistas">${[['claro', 'Claro'], ['preto', 'Preto'], ['vidro', 'Transparente']].map(([k, t]) => `<button type="button" class="${(local().widgetTema || 'claro') === k ? 'ativo' : ''}" data-ag-wtema="${k}">${t}</button>`).join('')}</div></div>
    <div class="ag-import"><b>📥 Trazer eventos de outro calendário</b>
      <p class="dica">Escolha um arquivo .ics exportado do Google Agenda ou da Samsung. Eventos repetidos não entram duas vezes.</p>
      <div class="linha l-2"><div><label for="agIcsQuem">Os eventos são de</label><select id="agIcsQuem">${[['familia', 'Família'], ['a', D.nomeDe('a')], ['b', D.nomeDe('b')]].map(([k, t]) => `<option value="${k}">${e(t)}</option>`).join('')}</select></div>
      <div><label class="btn pequeno escuro" style="margin-top:22px">Escolher arquivo<input type="file" accept=".ics,text/calendar" data-ag-ics hidden></label></div></div>
    </div></div>`;
}

// ---------- Importar .ics (Google Agenda, Samsung, Outlook) ----------
function lerICS(txt) {
  const linhas = txt.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/);
  const evs = []; let cur = null;
  const val = l => l.slice(l.indexOf(':') + 1).replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1').trim();
  const quando = l => {
    const v = val(l); const soData = /VALUE=DATE[;:]/.test(l) || /^\d{8}$/.test(v);
    const m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2}))?/); if (!m) return null;
    if (soData || !m[4]) return { data: `${m[1]}-${m[2]}-${m[3]}`, diaTodo: true };
    if (v.endsWith('Z')) { const dt = new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5])); return { data: hojeISO(dt), hora: `${pad(dt.getHours())}:${pad(dt.getMinutes())}` }; }
    return { data: `${m[1]}-${m[2]}-${m[3]}`, hora: `${m[4]}:${m[5]}` };
  };
  for (const l of linhas) {
    if (l === 'BEGIN:VEVENT') { cur = { exdate: [] }; continue; }
    if (l === 'END:VEVENT') { if (cur?.ini) evs.push(cur); cur = null; continue; }
    if (!cur) continue;
    const k = l.split(/[;:]/)[0];
    if (k === 'SUMMARY') cur.titulo = val(l);
    else if (k === 'DTSTART') cur.ini = quando(l);
    else if (k === 'DTEND') cur.fim = quando(l);
    else if (k === 'LOCATION') cur.local = val(l);
    else if (k === 'DESCRIPTION') cur.notas = val(l).slice(0, 500);
    else if (k === 'UID') cur.uid = val(l);
    else if (k === 'RRULE') cur.rrule = val(l);
    else if (k === 'EXDATE') val(l).split(',').forEach(x => { const q = quando(`X:${x}`); if (q) cur.exdate.push(q.data); });
    else if (k === 'STATUS' && /CANCELLED/i.test(val(l))) cur.cancelado = true;
  }
  return evs.filter(x => !x.cancelado);
}
function doICS(x, quem) {
  const diaTodo = !!x.ini.diaTodo;
  let dataFim = x.fim?.data || '';
  if (diaTodo && dataFim) dataFim = somaDias(dataFim, -1); // no .ics o fim do dia inteiro é o dia seguinte
  if (dataFim <= x.ini.data) dataFim = '';
  let repetir = 'nao', repetirAte = '';
  if (x.rrule) {
    const r = Object.fromEntries(x.rrule.split(';').map(p => p.split('=')));
    const n = Number(r.INTERVAL || 1);
    repetir = r.FREQ === 'DAILY' ? 'dia' : r.FREQ === 'WEEKLY' ? (n === 2 ? '2semanas' : r.BYDAY === 'MO,TU,WE,TH,FR' ? 'uteis' : 'semana') : r.FREQ === 'MONTHLY' ? 'mes' : r.FREQ === 'YEARLY' ? 'ano' : 'nao';
    if (r.UNTIL) repetirAte = `${r.UNTIL.slice(0, 4)}-${r.UNTIL.slice(4, 6)}-${r.UNTIL.slice(6, 8)}`;
  }
  const s = sugerirPeloTitulo(x.titulo || '') || {};
  return { tipo: 'evento', titulo: x.titulo || 'Sem título', emoji: s.emoji || '📅', categoria: s.categoria || '', quem: s.quem && s.quem !== 'familia' ? s.quem : quem,
    diaTodo, data: x.ini.data, dataFim, ini: diaTodo ? '' : x.ini.hora, fim: diaTodo ? '' : (x.fim?.hora || ''), local: x.local || '', endereco: x.local || '', lembretes: [],
    repetir, repetirAte, excecoes: x.exdate, notas: x.notas || '', icsUid: x.uid || '', criadoPor: local().eu || 'a', criadoEm: Date.now() };
}
export async function importarArquivo(arq, quem) {
  const lista = lerICS(await arq.text());
  const jaTem = new Set(eventos().map(ev => ev.icsUid).filter(Boolean));
  let n = 0;
  for (const x of lista) { if (x.uid && jaTem.has(x.uid)) continue; D.salvarVida(doICS(x, quem)); n++; }
  return { lidos: lista.length, novos: n };
}
export const _lerICS = lerICS; export const _doICS = doICS;

// Cartão de um evento nas listas
function cartaoEv(o, { comData = false } = {}) {
  const ev = o.ev; const fx = faltam(o.data);
  const alvo = o.virtual ? `data-ag-virtual="${o.virtual}"` : `data-ag-ver="${o.id}" data-ag-data="${o.data}"`;
  return `<button class="ag-ev ${o.virtual ? 'virtual' : ''}" ${alvo} style="--c:${o.cor}">
    <span class="em">${e(ev.emoji || '📅')}</span>
    <span class="tx"><b>${ev.confirmar ? '<i class="ag-conf">confirmar</i> ' : ''}${e(ev.titulo || 'Sem título')}</b><small>${comData ? `${dataLonga(o.data)} · ` : ''}${horaTexto(o)}${ev.local ? ` · 📍 ${e(ev.local)}` : ''}${nomeCat(ev.categoria) && !o.virtual ? ` · ${nomeCat(ev.categoria)[2]}` : ''}</small></span>
    ${!o.virtual ? `<span class="quem">${e(nomeQuem(ev.quem || 'familia'))}${comData && fx ? `<br><em>${fx}</em>` : ''}</span>` : ''}
  </button>`;
}

// --- Mês (eventos de vários dias viram uma faixa contínua, como na Samsung) ---
function vistaMes() {
  const { y, m } = partes(foco); const h = hojeISO();
  const ini = somaDias(iso(y, m, 1), -dow(iso(y, m, 1)));
  const semanas = Math.ceil((dow(iso(y, m, 1)) + diasNoMes(y, m)) / 7);
  const occ = ocorrencias(ini, somaDias(ini, semanas * 7 - 1));
  const tam = tamanho();
  const alturaSem = tam === 'p' ? 62 : tam === 'm' ? 108 : tam === 'g' ? 134 : Math.max(56, Math.floor(alturaLivre() / semanas) - 1);
  const MAX = Math.max(1, Math.floor((alturaSem - 26 - 14 - 2) / 18)); // linhas de eventos que cabem por semana
  let linhas = '';
  for (let w = 0; w < semanas; w++) {
    const d0 = somaDias(ini, w * 7), d6 = somaDias(d0, 6);
    const daSemana = occ.filter(o => o.data <= d6 && o.fim >= d0);
    const longos = daSemana.filter(o => o.fim > o.data).sort((a, b) => (a.data < b.data ? -1 : 1) || diffDias(b.data, b.fim) - diffDias(a.data, a.fim));
    const ocupado = Array.from({ length: 7 }, () => []); // ocupado[col][linha]
    const faixas = [];
    for (const o of longos) {
      const c1 = Math.max(0, diffDias(d0, o.data)), c2 = Math.min(6, diffDias(d0, o.fim));
      let ln = 0; while (ln < MAX && [...Array(c2 - c1 + 1)].some((_, k) => ocupado[c1 + k][ln])) ln++;
      if (ln >= MAX) continue;
      for (let k = c1; k <= c2; k++) ocupado[k][ln] = true;
      faixas.push(`<button class="ag-faixa ${o.data < d0 ? 'cont-esq' : ''} ${o.fim > d6 ? 'cont-dir' : ''}" style="--c:${o.cor};grid-column:${c1 + 1}/${c2 + 2};grid-row:${ln + 2}" ${o.virtual ? `data-ag-virtual="${o.virtual}"` : `data-ag-ver="${o.id}" data-ag-data="${o.data}"`}>${e(o.ev.emoji || '')} ${e(o.ev.titulo || '')}</button>`);
    }
    let cels = '', chips = '';
    for (let c = 0; c < 7; c++) {
      const d = somaDias(d0, c); const fer = feriadoEm(d);
      cels += `<button class="ag-cel ${partes(d).m !== m ? 'fora' : ''} ${d === h ? 'hoje' : ''} ${d === foco ? 'sel' : ''}" style="grid-column:${c + 1}" data-ag-dia="${d}" aria-label="${dataLonga(d)}"></button>
        <span class="ag-num ${d === h ? 'hoje' : ''} ${fer || c === 0 ? 'vermelho' : ''} ${partes(d).m !== m ? 'fora' : ''}" style="grid-column:${c + 1}">${partes(d).d}</span>`;
      const curtos = daSemana.filter(o => o.fim === o.data && o.data === d);
      let ln = 0;
      for (const o of curtos) {
        while (ln < MAX && ocupado[c][ln]) ln++;
        if (ln >= MAX) { chips += `<i class="ag-mais" style="grid-column:${c + 1};grid-row:${MAX + 2}">+${curtos.length - curtos.indexOf(o)}</i>`; break; }
        ocupado[c][ln] = true;
        chips += `<i class="ag-chip ${o.ev.diaTodo ? 'cheio' : ''}" style="--c:${o.cor};grid-column:${c + 1};grid-row:${ln + 2}">${e(o.ev.titulo || '')}</i>`;
        ln++;
      }
    }
    linhas += `<div class="ag-linha" style="grid-template-rows:26px repeat(${MAX}, 16px) 14px;height:${alturaSem}px;min-height:0">${cels}${faixas.join('')}${chips}</div>`;
  }
  const doFoco = doDia(occ, foco);
  return `<div class="ag-mes">
    <div class="ag-sem">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((s, i) => `<span class="${i === 0 ? 'vermelho' : ''}">${s}</span>`).join('')}</div>
    ${linhas}
  </div>
  <section class="ag-dia-lista">
    <h3>${cap(dataLonga(foco))}${feriadoEm(foco) ? ` · <span class="vermelho">${e(feriadoEm(foco))}</span>` : ''} ${faltam(foco) && foco !== h ? `<small>${faltam(foco)}</small>` : ''}</h3>
    ${doFoco.map(o => cartaoEv(o)).join('')}
    <button class="ag-adic" data-ag-novo="${foco}"><span>Adicionar em ${partes(foco).d} de ${MES_CURTO[partes(foco).m - 1]}.</span><b>＋</b></button>
  </section>`;
}

// --- Semana e dia (linha do tempo) ---
function colunasDoTempo(dias, occ, largo) {
  const h = hojeISO(); const agora = new Date(); const minAgora = agora.getHours() * 60 + agora.getMinutes();
  const horas = Array.from({ length: 24 }, (_, i) => `<div class="ag-hora" style="top:${i * HORA_PX}px"><span>${pad(i)}:00</span></div>`).join('');
  const cols = dias.map(d => {
    const lista = doDia(occ, d).filter(o => !o.ev.diaTodo && !o.virtual).map(o => {
      // evento de vários dias: no meio do período ocupa o dia todo
      const ini = o.data === d ? minDe(o.ev.ini) : 0;
      const fim = o.fim === d ? Math.max(ini + 30, minDe(o.ev.fim || hhmm(minDe(o.ev.ini) + 60))) : 24 * 60;
      return { o, ini, fim };
    }).sort((x, y) => x.ini - y.ini);
    // faixas para eventos que se sobrepõem
    const faixas = [];
    for (const b of lista) { let k = faixas.findIndex(f => f <= b.ini); if (k < 0) { k = faixas.length; faixas.push(0); } faixas[k] = b.fim; b.k = k; }
    const n = Math.max(1, faixas.length);
    const blocos = lista.map(b => `<button class="ag-bloco" data-ag-ver="${b.o.id}" data-ag-data="${b.o.data}" style="--c:${b.o.cor};top:${b.ini / 60 * HORA_PX}px;height:${Math.max(20, (b.fim - b.ini) / 60 * HORA_PX - 2)}px;left:${b.k / n * 100}%;width:${100 / n}%">
      <b>${e(b.o.ev.emoji || '')} ${e(b.o.ev.titulo || '')}</b>${largo ? `<small>${horaTexto(b.o)}${b.o.ev.local ? ` · ${e(b.o.ev.local)}` : ''}</small>` : ''}</button>`).join('');
    const linha = d === h ? `<i class="ag-agora" style="top:${minAgora / 60 * HORA_PX}px"></i>` : '';
    return `<div class="ag-col ${d === h ? 'hoje' : ''}" data-ag-col="${d}">${blocos}${linha}</div>`;
  }).join('');
  return `<div class="ag-tempo" data-ag-rolar style="${tamanho() === 'auto' ? `max-height:none;height:${alturaLivre()}px` : ''}"><div class="ag-horas" style="height:${24 * HORA_PX}px">${horas}</div><div class="ag-cols" style="height:${24 * HORA_PX}px;--n:${dias.length}">${cols}</div></div>`;
}
function linhaDiaTodo(dias, occ) {
  const d0 = dias[0], dN = dias[dias.length - 1];
  const lista = occ.filter(o => (o.ev.diaTodo || o.virtual) && o.data <= dN && o.fim >= d0)
    .sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : diffDias(b.data, b.fim) - diffDias(a.data, a.fim)));
  if (!lista.length) return '';
  // Eventos de vários dias viram uma faixa só, atravessando os dias
  const chips = lista.map(o => {
    const c1 = Math.max(0, diffDias(d0, o.data)), c2 = Math.min(dias.length - 1, diffDias(d0, o.fim));
    const alvo = o.virtual ? `data-ag-virtual="${o.virtual}"` : `data-ag-ver="${o.id}" data-ag-data="${o.data}"`;
    return `<button class="ag-dt ${c2 > c1 ? 'longo' : ''}" style="--c:${o.cor};grid-column:${c1 + 2}/${c2 + 3}" ${alvo} title="${e(o.ev.titulo || '')}">${o.ev.emoji ? `<span class="em">${e(o.ev.emoji)}</span>` : ''}<span class="tx">${e(o.ev.titulo || '')}</span></button>`;
  }).join('');
  return `<div class="ag-diatodo ag-dt-grade" style="--n:${dias.length}"><span class="rot" style="grid-row:1;grid-column:1">dia<br>todo</span>${chips}</div>`;
}
function vistaSemana() {
  const ini = somaDias(foco, -dow(foco)); const dias = Array.from({ length: 7 }, (_, i) => somaDias(ini, i));
  const occ = ocorrencias(ini, dias[6]); const h = hojeISO();
  return `<div class="ag-semana">
    <div class="ag-cab" style="--n:7"><span></span>${dias.map(d => `<button class="${d === h ? 'hoje' : ''} ${d === foco ? 'sel' : ''} ${feriadoEm(d) || dow(d) === 0 ? 'vermelho' : ''}" data-ag-abrir-dia="${d}"><small>${SEM[dow(d)]}</small><b>${partes(d).d}</b></button>`).join('')}</div>
    ${linhaDiaTodo(dias, occ)}
    ${colunasDoTempo(dias, occ, false)}
  </div>`;
}
function vistaDia() {
  const occ = ocorrencias(foco, foco);
  return `<div class="ag-diav">
    <div class="ag-cab-dia ${feriadoEm(foco) ? 'vermelho' : ''}">${cap(dataLonga(foco))}${feriadoEm(foco) ? ` · ${e(feriadoEm(foco))}` : ''}</div>
    ${linhaDiaTodo([foco], occ)}
    ${colunasDoTempo([foco], occ, true)}
  </div>`;
}

// --- Ano ---
function vistaAno() {
  const y = partes(foco).y; const h = hojeISO();
  const occ = ocorrencias(`${y}-01-01`, `${y}-12-31`);
  const porDia = {}; for (const o of occ) for (let d = o.data; d <= o.fim; d = somaDias(d, 1)) (porDia[d] ||= []).push(o);
  const meses = MESES.map((nome, i) => {
    const m = i + 1; const p = iso(y, m, 1); let dias = '<i></i>'.repeat(dow(p));
    for (let d = 1; d <= diasNoMes(y, m); d++) {
      const dd = iso(y, m, d); const l = porDia[dd] || []; const pessoal = l.find(o => !o.virtual);
      dias += `<i class="${dd === h ? 'hoje' : ''} ${feriadoEm(dd) ? 'vermelho' : ''} ${pessoal ? 'tem' : ''}" ${pessoal ? `style="--c:${pessoal.cor}"` : ''}>${d}</i>`;
    }
    return `<button class="ag-mini ${partes(h).y === y && partes(h).m === m ? 'atual' : ''}" data-ag-mes="${p}"><b>${nome}</b><div class="ag-mini-g">${SEM.map(s => `<u>${s[0]}</u>`).join('')}${dias}</div></button>`;
  }).join('');
  const total = occ.filter(o => !o.virtual).length;
  return `<p class="dica ag-ano-info">${total ? `${total} ${total === 1 ? 'evento' : 'eventos'} em ${y}. ` : ''}Toque num mês para abrir.</p><div class="ag-ano tam-${tamanho()}" style="${tamanho() === 'auto' ? `--alt:${Math.floor((alturaLivre() - 24) / 4)}px` : ''}">${meses}</div>`;
}

// --- Lista ---
function vistaLista() {
  const h = hojeISO(); const occ = ocorrencias(h, somaDias(h, 120)).filter(o => !o.virtual || o.virtual === 'feriado' || o.virtual.startsWith('tarefa:'));
  if (!occ.length) return `<div class="cartao ag-vazio"><span>🗓️</span><b>Nenhum evento nos próximos meses</b><p class="dica">Toque no ＋ para criar o primeiro.</p></div>`;
  const grupos = {}; for (const o of occ) (grupos[o.data < h ? h : o.data] ||= []).push(o);
  return Object.entries(grupos).slice(0, 60).map(([d, l]) => `<section class="ag-grupo"><h3>${d === h ? 'Hoje' : d === somaDias(h, 1) ? 'Amanhã' : cap(dataLonga(d))}${d !== h && d !== somaDias(h, 1) ? ` <small>${faltam(d)}</small>` : ` <small>${dataLonga(d)}</small>`}</h3>${l.map(o => cartaoEv(o)).join('')}</section>`).join('');
}

// --- Detalhe do evento ---
function linksMapa(endereco) {
  const q = encodeURIComponent(endereco);
  return {
    google: `https://www.google.com/maps/search/?api=1&query=${q}`,
    waze: `https://waze.com/ul?q=${q}&navigate=yes`,
    geo: `geo:0,0?q=${q}`,
  };
}
function linkGoogleAgenda(ev, d) {
  const fim = ev.dataFim && ev.dataFim > ev.data ? somaDias(d, diffDias(ev.data, ev.dataFim)) : d;
  const z = x => x.replace(/-/g, '');
  const datas = ev.diaTodo ? `${z(d)}/${z(somaDias(fim, 1))}` : `${z(d)}T${ev.ini.replace(':', '')}00/${z(fim)}T${(ev.fim || hhmm(minDe(ev.ini) + 60)).replace(':', '')}00`;
  const p = new URLSearchParams({ action: 'TEMPLATE', text: `${ev.emoji || ''} ${ev.titulo || ''}`.trim(), dates: datas, location: [ev.local, ev.endereco].filter(Boolean).join(', '), details: ev.notas || '' });
  return `https://calendar.google.com/calendar/render?${p}`;
}
function textoCompartilhar(ev, d) {
  return [`${ev.emoji || '📅'} ${ev.titulo || ''}`, `🗓️ ${quandoTexto(ev, d)}`, ev.local || ev.endereco ? `📍 ${[ev.local, ev.endereco].filter(Boolean).join(', ')}` : '', ev.endereco ? linksMapa(ev.endereco).google : '', ev.notas ? `📝 ${ev.notas}` : ''].filter(Boolean).join('\n');
}
function folhaDetalhe() {
  const ev = D.vidaItem(detalhe.id);
  if (!ev) { detalhe = null; return ''; }
  const d = detalhe.data; const cor = corDe(ev.quem || 'familia'); const fx = faltam(d);
  const lemb = (ev.lembretes || []).map(n => LEMBRETES.find(l => l[0] === n)?.[1]).filter(Boolean);
  const mapa = ev.endereco ? linksMapa(ev.endereco) : null;
  return `<div class="ag-veu" data-ag-fechar></div>
  <div class="ag-folha" role="dialog" aria-label="${e(ev.titulo || 'Evento')}" style="--c:${cor}">
    <div class="ag-folha-topo"><span class="em">${e(ev.emoji || '📅')}</span><button class="ag-x" data-ag-fechar aria-label="Fechar">✕</button></div>
    <h2>${e(ev.titulo || 'Sem título')}</h2>
    <p class="ag-quem"><i></i>${e(nomeQuem(ev.quem || 'familia'))}${nomeCat(ev.categoria) ? ` · ${nomeCat(ev.categoria)[1]} ${nomeCat(ev.categoria)[2]}` : ''}${fx ? ` · <b>${fx}</b>` : ''}</p>
    ${ev.confirmar ? `<div class="ag-conf-box">❓ Este evento veio do print do calendário da Samsung e o nome estava cortado. Confira o título, o horário e de quem é.<div class="btns"><button class="btn pequeno" data-ag-confirmar="${ev.id}">✅ Está certo</button><button class="btn pequeno contorno" data-ag-editar>✏️ Corrigir</button></div></div>` : ''}
    <ul class="ag-info">
      <li><span>🕒</span><div>${quandoTexto(ev, d)}${ev.repetir && ev.repetir !== 'nao' ? `<small>🔁 ${repeticaoTexto(ev)}${ev.repetirAte ? ` até ${partes(ev.repetirAte).d} de ${MES_CURTO[partes(ev.repetirAte).m - 1]}` : ''}</small>` : ''}</div></li>
      ${ev.local || ev.endereco ? `<li><span>📍</span><div>${ev.local ? `<b>${e(ev.local)}</b>` : ''}${ev.endereco ? `<button class="ag-end" data-ag-mapa>${NV.bolinha('agenda-mapa')}${e(ev.endereco)}<em>Abrir no Google Maps ou Waze ›</em></button>` : ''}</div></li>` : ''}
      ${lemb.length ? `<li><span>🔔</span><div>${lemb.join(', ')}<small>O aviso chega no celular de ${ev.quem === 'familia' || !ev.quem ? 'vocês dois' : e(D.nomeDe(ev.quem))}</small></div></li>` : ''}
      ${ev.notas ? `<li><span>📝</span><div class="ag-notas">${e(ev.notas)}</div></li>` : ''}
      ${ev.criadoPor ? `<li class="ag-autor"><span>✍️</span><div><small>Criado por ${e(D.nomeDe(ev.criadoPor))}</small></div></li>` : ''}
    </ul>
    ${escolhendoMapa && mapa ? `<div class="ag-mapas"><b>Abrir com</b>
      <a class="ag-app" href="${mapa.google}" target="_blank" rel="noopener"><span>🗺️</span>Google Maps</a>
      <a class="ag-app" href="${mapa.waze}" target="_blank" rel="noopener"><span>🚙</span>Waze</a>
      <a class="ag-app" href="${mapa.geo}"><span>📱</span>Outro app do celular</a>
      <button class="ag-app" data-ag-copiar="${e(ev.endereco)}"><span>📋</span>Copiar endereço</button></div>` : ''}
    ${apagando ? `<div class="ag-mapas"><b>Apagar ${ev.repetir && ev.repetir !== 'nao' ? 'qual?' : 'este evento?'}</b>
      ${ev.repetir && ev.repetir !== 'nao' ? `<button class="ag-app" data-ag-apagar="este"><span>1️⃣</span>Só o de ${partes(d).d} de ${MES_CURTO[partes(d).m - 1]}</button><button class="ag-app" data-ag-apagar="seguintes"><span>⏭️</span>Este e os próximos</button>` : ''}
      <button class="ag-app perigo" data-ag-apagar="todos"><span>🗑️</span>${ev.repetir && ev.repetir !== 'nao' ? 'Todos' : 'Sim, apagar'}</button></div>` : ''}
    <div class="ag-acoes">
      <button class="btn" data-ag-editar>✏️ Editar</button>
      <button class="btn contorno" data-ag-criar-tarefa>✅ Criar tarefa</button>
      <button class="btn contorno" data-ag-duplicar>📄 Duplicar</button>
      <button class="btn contorno" data-ag-compartilhar>📤 Enviar</button>
      <a class="btn contorno" href="${linkGoogleAgenda(ev, d)}" target="_blank" rel="noopener">📆 Google Agenda</a>
      <button class="btn perigo contorno" data-ag-apagar-perguntar>🗑️ Apagar</button>
    </div>
  </div>`;
}

// --- Formulário ---
function formEvento() {
  const ev = editando === 'novo' ? null : D.vidaItem(editando);
  const base = ev || {};
  const agora = new Date(); const prox = Math.min(23, agora.getHours() + 1);
  const ini = base.ini || novoEm?.ini || `${pad(prox)}:00`;
  const v = {
    titulo: base.titulo || '', emoji: base.emoji || '📅', categoria: base.categoria || '', quem: base.quem || (local().agendaQuem || 'familia'), diaTodo: !!base.diaTodo,
    data: base.data || novoEm?.data || foco, dataFim: base.dataFim || '', ini, fim: base.fim || hhmm(Math.min(minDe(ini) + 60, 23 * 60 + 59)),
    local: base.local || '', endereco: base.endereco || '', lembretes: base.lembretes || (ev ? [] : [30]), repetir: base.repetir || 'nao', repetirAte: base.repetirAte || '', notas: base.notas || '',
  };
  const c = cores();
  const sugestoesLocais = [...new Set(eventos().map(x => x.local).filter(Boolean))].slice(0, 30);
  return `<div class="ag-form-topo"><button class="chip" data-ag-cancelar>‹ Voltar</button><h1>${ev ? 'Editar evento' : 'Novo evento'}</h1></div>
  <form id="formEvento" class="ag-form" data-id="${ev ? ev.id : ''}" ${ev ? 'data-emoji-manual="1" data-quem-manual="1" data-cat-manual="1"' : ''} autocomplete="off">
    <section class="ag-sec">
      <div class="ag-titulo-linha">
        <button type="button" class="ag-emoji-btn" data-ag-emoji-abrir aria-label="Escolher emoji"><span id="agEmojiVer">${e(v.emoji)}</span></button>
        <input name="titulo" placeholder="Nome do evento" value="${e(v.titulo)}" required maxlength="80" aria-label="Título">
        <input type="hidden" name="emoji" value="${e(v.emoji)}">
      </div>
      <div class="ag-emojis-caixa" hidden>
        <input type="search" class="ag-emoji-busca" placeholder="🔍 Buscar emoji: bolo, avião, igreja…" aria-label="Buscar emoji" data-ag-emoji-busca autocomplete="off" enterkeyhint="search">
        <div class="ag-emojis">${EM.buscar('').map(x => `<button type="button" data-ag-emoji="${x}">${x}</button>`).join('')}</div>
        <p class="dica ag-emoji-vazio" hidden>Nada com essa palavra. Também dá para abrir o teclado de emojis do celular e tocar no que quiser aqui na busca.</p>
      </div>
      <div class="ag-sug" id="agSug"></div>
    </section>

    <section class="ag-sec">
      <h3 class="ag-sec-tit">👥 De quem é</h3>
      <div class="ag-quem-esc">${[['familia', 'Família'], ['a', D.nomeDe('a')], ['b', D.nomeDe('b')]].map(([k, t]) => `<label style="--c:${c[k]}"><input type="radio" name="quem" value="${k}" ${v.quem === k ? 'checked' : ''}><span><i></i>${e(t)}</span></label>`).join('')}</div>
      <label class="ag-campo" for="agCat"><span>Categoria</span><select id="agCat" name="categoria"><option value="">Escolher…</option>${CATEGORIAS.map(([k, em, t]) => `<option value="${k}" ${v.categoria === k ? 'selected' : ''}>${em} ${t}</option>`).join('')}</select></label>
    </section>

    <section class="ag-sec">
      <h3 class="ag-sec-tit">🕒 Quando</h3>
      <label class="ag-interruptor"><span>Dia inteiro</span><input type="checkbox" name="diaTodo" ${v.diaTodo ? 'checked' : ''}><i></i></label>
      <div class="ag-quando"><span class="ag-q-rot">Começa</span><input type="date" name="data" value="${v.data}" required aria-label="Data de início"><input class="so-hora" type="time" name="ini" value="${v.ini}" aria-label="Hora de início"></div>
      <div class="ag-quando"><span class="ag-q-rot">Termina</span><input type="date" name="dataFim" value="${v.dataFim}" aria-label="Data do fim (se for mais de um dia)"><input class="so-hora" type="time" name="fim" value="${v.fim}" aria-label="Hora do fim"></div>
      <p class="dica ag-dica-fim">A data do fim só precisa quando o evento dura mais de um dia.</p>
      <div class="ag-quando ag-rep"><span class="ag-q-rot">Repetir</span><select name="repetir" aria-label="Repetir">${REPETIR.map(([k, t]) => `<option value="${k}" ${v.repetir === k ? 'selected' : ''}>${t}</option>`).join('')}</select><input class="ag-ate" type="date" name="repetirAte" value="${v.repetirAte}" aria-label="Repetir até (opcional)" title="Até quando (opcional)"></div>
    </section>

    <section class="ag-sec">
      <h3 class="ag-sec-tit">📍 Onde</h3>
      <label class="ag-campo"><span>Local</span><input name="local" placeholder="Ex.: Casa da mãe, Clínica, Igreja" value="${e(v.local)}" list="agLocais"></label><datalist id="agLocais">${sugestoesLocais.map(x => `<option value="${e(x)}">`).join('')}</datalist>
      <label class="ag-campo"><span>Endereço <small>abre no Google Maps ou Waze</small></span><input name="endereco" placeholder="Rua, número, bairro, cidade" value="${e(v.endereco)}"></label>
    </section>

    <section class="ag-sec">
      <h3 class="ag-sec-tit">🔔 Lembrar</h3>
      <div class="ag-lembs">${LEMBRETES.map(([n, t]) => `<label><input type="checkbox" name="lemb" value="${n}" ${v.lembretes.includes(n) ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>
      <p class="dica ag-dica-diatodo">Em eventos de dia inteiro, o aviso chega às 9h.</p>
    </section>

    <section class="ag-sec">
      <h3 class="ag-sec-tit">📝 Notas</h3>
      <textarea name="notas" rows="3" placeholder="O que levar, quem vai, telefone…" aria-label="Notas">${e(v.notas)}</textarea>
    </section>

    <div class="ag-salvar"><button class="btn">${ev ? 'Salvar alterações' : 'Criar evento'}</button></div>
  </form>`;
}

// ---------- Ações ----------
export const SELETOR = '[data-ag-criar-tarefa],[data-ag-nav],[data-ag-hoje],[data-ag-vista],[data-ag-dia],[data-ag-abrir-dia],[data-ag-mes],[data-ag-ver],[data-ag-virtual],[data-ag-fechar],[data-ag-novo],[data-ag-editar],[data-ag-duplicar],[data-ag-apagar],[data-ag-apagar-perguntar],[data-ag-mapa],[data-ag-copiar],[data-ag-compartilhar],[data-ag-cancelar],[data-ag-filtro],[data-ag-cores],[data-ag-emoji],[data-ag-emoji-abrir],[data-ag-col],[data-ag-usar],[data-ag-confirmar],[data-ag-confirmar-todos],[data-ag-tam],[data-ag-wtema]';

function mover(n) {
  const v = vistaAtual(); const { y, m, d } = partes(foco);
  if (v === 'dia') foco = somaDias(foco, n);
  else if (v === 'semana') foco = somaDias(foco, 7 * n);
  else if (v === 'ano') foco = iso(y + n, m, Math.min(d, diasNoMes(y + n, m)));
  else { let mm = m + n, yy = y; while (mm > 12) { mm -= 12; yy++; } while (mm < 1) { mm += 12; yy--; } foco = iso(yy, mm, Math.min(d, diasNoMes(yy, mm))); }
}

export function aoClicar(t, { render, aviso, irVirtual }) {
  const ds = t.dataset;
  if (ds.agNav !== undefined) { entrada = Number(ds.agNav) > 0 ? 'dir' : 'esq'; mover(Number(ds.agNav)); render(); return true; }
  if (ds.agHoje !== undefined) { if (foco !== hojeISO()) entrada = foco > hojeISO() ? 'esq' : 'dir'; foco = hojeISO(); render(); requestAnimationFrame(rolarParaAgora); return true; }
  if (ds.agVista) { setVista(ds.agVista); render(); requestAnimationFrame(rolarParaAgora); return true; }
  if (ds.agDia) { if (foco === ds.agDia) { editando = 'novo'; novoEm = { data: foco }; window.scrollTo(0, 0); } if (foco !== ds.agDia && partes(foco).m === partes(ds.agDia).m) diaNovo = true; else if (foco !== ds.agDia && vistaAtual() === 'mes') entrada = ds.agDia > foco ? 'dir' : 'esq'; foco = ds.agDia; render(); return true; } // tocar de novo no dia já escolhido cria um evento nele
  if (ds.agAbrirDia) { foco = ds.agAbrirDia; setVista('dia'); render(); requestAnimationFrame(rolarParaAgora); return true; }
  if (ds.agMes) { foco = ds.agMes; setVista('mes'); render(); return true; }
  if (ds.agVer) { detalhe = { id: ds.agVer, data: ds.agData }; escolhendoMapa = false; apagando = false; render(); return true; }
  if (ds.agVirtual?.startsWith('tarefa:')) { irVirtual?.(ds.agVirtual); return true; }
  if (ds.agVirtual) { if (ds.agVirtual === 'conta') irVirtual?.('diario'); else if (ds.agVirtual === 'ciclo') irVirtual?.('ciclo'); else aviso('Feriado nacional 🇧🇷'); return true; }
  if (ds.agFechar !== undefined) { detalhe = null; render(); return true; }
  if (ds.agCol) return false;
  if (ds.agNovo) { editando = 'novo'; novoEm = { data: ds.agNovo }; detalhe = null; window.scrollTo(0, 0); render(); return true; }
  if (ds.agCancelar !== undefined) { editando = null; render(); return true; }
  if (ds.agEditar !== undefined) { editando = detalhe.id; detalhe = null; window.scrollTo(0, 0); render(); return true; }
  if (ds.agCriarTarefa !== undefined) {
    const ev = D.vidaItem(detalhe.id); const d = detalhe.data;
    const t = TF.criar({ titulo: ev.titulo || 'Tarefa', data: d, hora: ev.diaTodo ? '' : (ev.ini || ''), quem: !ev.quem || ev.quem === 'familia' ? 'casal' : ev.quem, notas: ev.notas || '', eventoId: ev.id, criadoPor: local().eu || 'a' });
    detalhe = null; aviso('Tarefa criada a partir do evento ✅ Ajuste o que precisar.'); irVirtual?.(`tarefa:${t.id}`); return true;
  }
  if (ds.agDuplicar !== undefined) {
    const ev = D.vidaItem(detalhe.id); const { id, atualizadoEm, criadoEm, excecoes, ...resto } = ev;
    const novo = D.salvarVida({ ...resto, titulo: `${ev.titulo} (cópia)`, criadoPor: local().eu || 'a', criadoEm: Date.now() });
    editando = novo.id; detalhe = null; render(); aviso('Cópia criada. Ajuste a data.'); return true;
  }
  if (ds.agApagarPerguntar !== undefined) { apagando = !apagando; escolhendoMapa = false; render(); return true; }
  if (ds.agApagar) {
    const ev = D.vidaItem(detalhe.id); const d = detalhe.data;
    if (ds.agApagar === 'este') D.salvarVida({ id: ev.id, excecoes: [...(ev.excecoes || []), d] });
    else if (ds.agApagar === 'seguintes' && d > ev.data) D.salvarVida({ id: ev.id, repetirAte: somaDias(d, -1) });
    else D.removerVida(ev.id);
    detalhe = null; apagando = false; render(); aviso('Evento apagado'); return true;
  }
  if (ds.agMapa !== undefined) { NV.marcar('agenda-mapa'); escolhendoMapa = !escolhendoMapa; apagando = false; render(); return true; }
  if (ds.agCopiar) { navigator.clipboard?.writeText(ds.agCopiar).then(() => aviso('Endereço copiado'), () => aviso('Não deu para copiar')); return true; }
  if (ds.agCompartilhar !== undefined) {
    const ev = D.vidaItem(detalhe.id); const txt = textoCompartilhar(ev, detalhe.data);
    if (navigator.share) navigator.share({ title: ev.titulo, text: txt }).catch(() => {});
    else window.open(`https://wa.me/?text=${encodeURIComponent(txt)}`, '_blank');
    return true;
  }
  if (ds.agFiltro) { const f = filtro(); f[ds.agFiltro] = !f[ds.agFiltro]; D.salvarLocal({ agendaFiltro: f }); render(); return true; }
  if (ds.agCores !== undefined) { mostrandoCores = !mostrandoCores; render(); return true; }
  if (ds.agUsar) { usarHistorico(t.closest('form'), ds.agUsar); return true; }
  if (ds.agWtema) { D.salvarLocal({ widgetTema: ds.agWtema }); render(); aviso('Cor dos widgets trocada ✨'); return true; }
  if (ds.agTam) { D.salvarLocal({ agendaTam: ds.agTam }); NV.marcar('agenda-tamanho'); render(); return true; }
  if (ds.agConfirmarTodos !== undefined) { eventos().filter(x => x.confirmar).forEach(x => D.salvarVida({ id: x.id, confirmar: false })); render(); aviso('Tudo confirmado ✅'); return true; }
  if (ds.agConfirmar) { D.salvarVida({ id: ds.agConfirmar, confirmar: false }); render(); aviso('Confirmado ✅'); return true; }
  if (ds.agEmojiAbrir !== undefined) { t.closest('form').dataset.emojiManual = '1'; const g = t.closest('form').querySelector('.ag-emojis-caixa'); g.hidden = !g.hidden; if (!g.hidden) setTimeout(() => g.querySelector('input').focus(), 50); return true; }
  if (ds.agEmoji) { const f = t.closest('form'); f.dataset.emojiManual = '1'; escolherEmoji(f, ds.agEmoji); return true; }
  return false;
}
function filtrarEmojis(cx, termo) {
  const lista = EM.buscar(termo);
  cx.querySelector('.ag-emojis').innerHTML = lista.map(x => `<button type="button" data-ag-emoji="${x}">${x}</button>`).join('');
  cx.querySelector('.ag-emoji-vazio').hidden = lista.length > 0;
}
function escolherEmoji(f, x) {
  f.emoji.value = x; f.querySelector('#agEmojiVer').textContent = x;
  const cx = f.querySelector('.ag-emojis-caixa'); if (cx) { cx.hidden = true; const b = cx.querySelector('input'); b.value = ''; filtrarEmojis(cx, ''); } f.dataset.mexido = '1';
}
export function aoDigitar(alvo) {
  if (alvo.matches?.('[data-ag-emoji-busca]')) {
    const v = alvo.value.trim();
    // Colou ou digitou um emoji do teclado: usa ele direto
    if (EM.ehEmoji(v) && [...v].length <= 4 && !/[a-z]/i.test(v)) { escolherEmoji(alvo.closest('form'), v); alvo.closest('form').dataset.emojiManual = '1'; return true; }
    filtrarEmojis(alvo.closest('.ag-emojis-caixa'), v); return true;
  }
  if (alvo.name === 'titulo' && alvo.form?.id === 'formEvento') { sugerirNoForm(alvo.form); return true; }
  return false;
}
// Mexeu na mão: a sugestão automática não troca mais aquele campo
export function aoMudar(alvo, { aposSalvar, aviso } = {}) {
  if (alvo.matches?.('[data-ag-ics]') && alvo.files?.[0]) {
    const quem = document.getElementById('agIcsQuem')?.value || 'familia';
    importarArquivo(alvo.files[0], quem).then(r => { mostrandoCores = false; aposSalvar?.(r.novos ? `📥 ${r.novos} ${r.novos === 1 ? 'evento importado' : 'eventos importados'}` : 'Nenhum evento novo no arquivo'); }).catch(() => aviso?.('Não consegui ler esse arquivo'));
    return true;
  }
  if (alvo.matches?.('[data-ag-emoji-busca]')) return true;
  const f = alvo.form; if (!f || f.id !== 'formEvento') return false;
  if (alvo.name === 'quem') f.dataset.quemManual = '1';
  if (alvo.name === 'categoria') f.dataset.catManual = '1';
  return false;
}
function sugerirNoForm(f) {
  const box = f.querySelector('#agSug'); const titulo = f.titulo.value;
  const s = sugerirPeloTitulo(titulo); const feitos = [];
  if (!s?.emoji && !f.dataset.emojiManual) { f.emoji.value = '📅'; f.querySelector('#agEmojiVer').textContent = '📅'; }
  if (s?.emoji && !f.dataset.emojiManual) { f.emoji.value = s.emoji; f.querySelector('#agEmojiVer').textContent = s.emoji; feitos.push(s.emoji); }
  if (s?.categoria && !f.dataset.catManual) { f.categoria.value = s.categoria; feitos.push(nomeCat(s.categoria)[2]); }
  if (s?.quem && !f.dataset.quemManual) { const r = f.querySelector(`input[name=quem][value="${s.quem}"]`); if (r) { r.checked = true; feitos.push(nomeQuem(s.quem)); } }
  const hist = historico(titulo, f.dataset.id);
  box.innerHTML = (feitos.length ? `<p class="ag-sug-auto">✨ Sugeri: <b>${feitos.map(e).join(' · ')}</b>. Dá para trocar abaixo.</p>` : '')
    + (hist.length ? `<p class="ag-sug-tit">Já usado antes</p>${hist.map(ev => `<button type="button" class="ag-sug-ev" data-ag-usar="${ev.id}" style="--c:${corDe(ev.quem || 'familia')}"><span>${e(ev.emoji || '📅')}</span><b>${e(ev.titulo)}</b><small>${[ev.diaTodo ? 'dia inteiro' : ev.ini, ev.local].filter(Boolean).map(e).join(' · ')}</small></button>`).join('')}` : '');
}
function usarHistorico(f, id) {
  const ev = D.vidaItem(id); if (!ev) return;
  f.titulo.value = ev.titulo; escolherEmoji(f, ev.emoji || '📅');
  if (ev.categoria) f.categoria.value = ev.categoria;
  const r = f.querySelector(`input[name=quem][value="${ev.quem || 'familia'}"]`); if (r) r.checked = true;
  f.diaTodo.checked = !!ev.diaTodo;
  if (ev.ini) { f.ini.value = ev.ini; f.fim.value = ev.fim || hhmm(minDe(ev.ini) + 60); }
  f.local.value = ev.local || ''; f.endereco.value = ev.endereco || '';
  f.querySelectorAll('input[name=lemb]').forEach(x => { x.checked = (ev.lembretes || []).includes(Number(x.value)); });
  f.dataset.emojiManual = f.dataset.quemManual = f.dataset.catManual = '1'; f.dataset.mexido = '1';
  f.querySelector('#agSug').innerHTML = '<p class="ag-sug-auto">✅ Preenchi igual ao anterior. Só conferir a data.</p>';
}

export function aoEnviar(f, v, { aposSalvar }) {
  if (f.id === 'formAgCores') {
    D.salvarVida({ id: 'v-agenda-cfg', tipo: 'agenda-cfg', cores: { familia: v.familia, a: v.a, b: v.b } });
    mostrandoCores = false; aposSalvar('Cores salvas 🎨'); return true;
  }
  if (f.id !== 'formEvento') return false;
  const diaTodo = !!v.diaTodo;
  const lembretes = [...f.querySelectorAll('input[name=lemb]:checked')].map(x => Number(x.value));
  let dataFim = v.dataFim && v.dataFim > v.data ? v.dataFim : '';
  let fim = v.fim;
  if (!diaTodo && !dataFim && fim && fim <= v.ini) fim = hhmm(Math.min(minDe(v.ini) + 60, 23 * 60 + 59));
  const dados = {
    tipo: 'evento', titulo: v.titulo.trim(), emoji: (v.emoji || '📅').trim(), quem: v.quem || 'familia', diaTodo,
    data: v.data, dataFim, ini: diaTodo ? '' : v.ini, fim: diaTodo ? '' : fim,
    categoria: v.categoria || '', confirmar: false,
    local: v.local.trim(), endereco: v.endereco.trim(), lembretes, repetir: v.repetir, repetirAte: v.repetir !== 'nao' ? v.repetirAte : '', notas: v.notas.trim(),
  };
  const id = f.dataset.id;
  if (id) D.salvarVida({ id, ...dados });
  else D.salvarVida({ ...dados, criadoPor: local().eu || 'a', criadoEm: Date.now() });
  D.salvarLocal({ agendaQuem: dados.quem });
  foco = dados.data; editando = null; novoEm = null;
  aposSalvar(id ? 'Evento atualizado' : `${dados.emoji} Evento criado`);
  return true;
}

// Depois de desenhar: rola a linha do tempo até perto de agora (ou do primeiro evento)
export function rolarParaAgora() {
  const cal = document.querySelector('.ag-mes, .ag-tempo, .ag-ano');
  if (cal && window.scrollY < 5) {
    const t = Math.round(cal.getBoundingClientRect().top + window.scrollY);
    if (Math.abs(t - topoMedido) > 6) { topoMedido = t; if (tamanho() === 'auto' && !rolarParaAgora.refez) { rolarParaAgora.refez = true; document.dispatchEvent(new Event('agenda:mudou')); setTimeout(() => { rolarParaAgora.refez = false; }, 300); return; } }
  }
  const el = document.querySelector('[data-ag-rolar]'); if (!el || el.dataset.rolado) return;
  const h = new Date().getHours(); const alvo = Math.max(0, (foco === hojeISO() ? h - 1 : 7) * HORA_PX);
  el.scrollTop = alvo; el.dataset.rolado = '1';
}

// Girou o celular ou mudou a largura da janela: refaz o ajuste. Teclado abrindo (só a altura muda) não redesenha nada.
if (typeof window !== 'undefined') {
  let tr, larg = window.innerWidth;
  window.addEventListener('resize', () => {
    if (Math.abs(window.innerWidth - larg) < 40) return;
    larg = window.innerWidth;
    const foco = document.activeElement; if (foco && /INPUT|TEXTAREA|SELECT/.test(foco.tagName)) return;
    clearTimeout(tr); tr = setTimeout(() => { topoMedido = 0; document.dispatchEvent(new Event('agenda:mudou')); }, 250);
  });
}

// Arrastar para os lados troca de mês, semana, dia ou ano. O calendário e o título acompanham o dedo.
let sx = null, sy = 0, eixo = null, alvoSw = null, titSw = null;
if (typeof document !== 'undefined') {
  const solta = (el, t) => { if (el) { el.style.transition = t; el.style.transform = ''; el.style.opacity = ''; } };
  document.addEventListener('touchstart', ev => {
    const ok = ev.target.closest?.('[data-ag-swipe]') && !ev.target.closest('[data-ag-rolar] .ag-cols') && vistaAtual() !== 'lista' && ev.touches.length === 1;
    sx = ok ? ev.touches[0].clientX : null; sy = ev.touches[0].clientY; eixo = null;
    alvoSw = ok ? document.querySelector('[data-ag-swipe]') : null; titSw = ok ? document.querySelector('.ag-tit') : null;
  }, { passive: true });
  document.addEventListener('touchmove', ev => {
    if (sx === null || !alvoSw) return;
    const dx = ev.touches[0].clientX - sx, dy = ev.touches[0].clientY - sy;
    if (!eixo && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) eixo = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'x' : 'y';
    if (eixo !== 'x') return;
    const w = alvoSw.offsetWidth || 360;
    alvoSw.style.transition = 'none'; alvoSw.style.transform = `translateX(${dx}px)`; alvoSw.style.opacity = String(1 - Math.min(.5, Math.abs(dx) / w));
    if (titSw) { titSw.style.transition = 'none'; titSw.style.transform = `translateX(${dx * 0.35}px)`; titSw.style.opacity = String(1 - Math.min(.8, Math.abs(dx) / (w * .6))); }
  }, { passive: true });
  const fim = ev => {
    if (sx === null) return;
    const dx = (ev.changedTouches?.[0]?.clientX ?? sx) - sx; sx = null;
    const el = alvoSw, tit = titSw; alvoSw = titSw = null;
    if (eixo !== 'x' || !el) return;
    const w = el.offsetWidth || 360;
    if (Math.abs(dx) < Math.min(90, w * .22)) { solta(el, 'transform .45s var(--mola), opacity .3s'); solta(tit, 'transform .45s var(--mola), opacity .3s'); return; }
    const dir = dx < 0 ? 1 : -1;
    el.style.transition = 'transform .18s ease-in, opacity .18s'; el.style.transform = `translateX(${-dir * w}px)`; el.style.opacity = '0';
    if (tit) { tit.style.transition = 'transform .18s ease-in, opacity .18s'; tit.style.transform = `translateX(${-dir * 40}px)`; tit.style.opacity = '0'; }
    setTimeout(() => { entrada = dir > 0 ? 'dir' : 'esq'; mover(dir); document.dispatchEvent(new Event('agenda:mudou')); }, 170);
  };
  document.addEventListener('touchend', fim, { passive: true });
  document.addEventListener('touchcancel', fim, { passive: true });
}

// ---------- Para os lembretes e para a tela Hoje ----------
// Avisos dos próximos dias: cada celular avisa os eventos da família e os do próprio dono
export function avisosDoCelular(eu, de, ate) {
  const out = [];
  for (const o of ocorrencias(de, ate, { todos: true })) {
    const ev = o.ev; const quem = ev.quem || 'familia';
    if (quem !== 'familia' && quem !== eu) continue;
    for (const n of ev.lembretes || []) {
      const base = ev.diaTodo ? (n >= 1440 ? '09:00' : '09:00') : ev.ini;
      const [h, m] = (base || '09:00').split(':').map(Number);
      const at = new Date(`${o.data}T${pad(h)}:${pad(m)}:00`); at.setMinutes(at.getMinutes() - (ev.diaTodo && n < 1440 ? 0 : n));
      const quando = n === 0 ? (ev.diaTodo ? 'Hoje' : `Agora, ${ev.ini}`) : n < 1440 ? `Daqui a ${n < 60 ? `${n} min` : `${n / 60} h`} · ${ev.ini}` : n === 1440 ? `Amanhã${ev.diaTodo ? '' : `, ${ev.ini}`}` : `Em ${n / 1440} dias, ${dataLonga(o.data)}`;
      out.push({ at, title: `${ev.emoji || '📅'} ${ev.titulo}`, body: [quando, ev.local].filter(Boolean).join(' · ') });
    }
  }
  return out;
}
// Eventos novos que o outro criou (para avisar no celular)
export function novosDoOutro(eu, desde) {
  return eventos().filter(ev => ev.criadoPor && ev.criadoPor !== eu && (ev.criadoEm || 0) > desde).sort((a, b) => b.criadoEm - a.criadoEm);
}
// Cartão "Hoje na agenda" para a tela inicial da Vida
export function cartaoHoje() {
  const h = hojeISO(); const occ = ocorrencias(h, somaDias(h, 1), { todos: true });
  if (!occ.length) return '';
  const dia = d => occ.filter(o => o.data <= d && o.fim >= d);
  // Amanhã não repete o que já aparece hoje (ex.: férias de vários dias)
  const bloco = (d, rot, menos = []) => { const l = dia(d).filter(o => !menos.some(x => x.id && x.id === o.id && x.data === o.data)); return l.length ? `<p class="rot">${rot}</p>${l.slice(0, 4).map(o => cartaoEv(o)).join('')}` : ''; };
  return `<section class="cartao ag-hoje-cartao"><h2>📅 Agenda ${NV.bolinha('agenda')}</h2>${bloco(h, 'Hoje')}${bloco(somaDias(h, 1), 'Amanhã', dia(h))}<button class="chip" data-ir-agenda>Abrir agenda ›</button></section>`;
}
export const _datasDoEvento = datasDoEvento; // para os testes
