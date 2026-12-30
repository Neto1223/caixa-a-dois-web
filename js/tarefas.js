// Aba Tarefas: tarefas do casal, sincronizadas entre os celulares.
// Ideias tiradas de apps de tarefas de código aberto:
//  Donetick (tarefas da casa a dois): rodízio de quem faz, repetir pela data ou pela conclusão,
//    subtarefas que voltam a zero quando a tarefa repete, placar de quem fez.
//  Planify e Todoist (via Planify): escrever a tarefa numa frase só ("amanhã 18h #casa").
//  Super Productivity: matriz de Eisenhower (urgente x importante) e a visão de "Hoje".
//  Vikunja: listas por etiqueta e prioridades.
//  Tasks.org: lembrete no horário e tarefas recorrentes simples.
import * as D from './dados.js?v=1.35.0';
import { hojeISO, somaDias, somaMeses, diffDias, dataCurta, escapar as e, partes, iso, diasNoMes } from './util.js?v=1.35.0';
import * as NV from './novidades.js?v=1.35.0';

const tarefas = () => D.vidaItens().filter(v => v.tipo === 'tarefa');
const eu = () => D.get().local.eu || 'a';
const NOMES_DIA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const CURTO_DIA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const PRIO = { 1: ['Urgente', '#e03131'], 2: ['Alta', '#f08c00'], 3: ['Média', '#1c7ed6'], 4: ['Baixa', '#adb5bd'] };
const diaSem = d => new Date(`${d}T12:00:00`).getDay();
const sem = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// ---------- Estado da tela ----------
let vista = 'casa';          // casa | hoje | proximas | matriz | feitas
let comodoAberto = '';       // cômodo aberto na visão Casa
let criando = '';            // título da sugestão sendo configurada, ou '__nova'
let escrevendo = false;      // mostra a barra de escrever rápido
let editando = null;         // id da tarefa aberta no formulário, ou 'nova'
let filtroQuem = '';         // '' | a | b | casal (exato)
let filtroTag = '';
export const editandoAgora = () => !!editando;
export function abrir(v) { if (v === 'nova') { editando = 'nova'; return; } if (v) vista = v; editando = null; }
export function abrirTarefa(id) { editando = id; rascunho = null; }
// A aba de Tarefas mostra os eventos de hoje da Agenda (quem fornece é o app, para não criar dependência circular)
let agendaDoDia = () => [];
export const definirAgenda = f => { agendaDoDia = f; };
export function voltar() { if (editando) { editando = null; return true; } return false; }

// ---------- Frase → tarefa (estilo Planify/Todoist, em português) ----------
// "lavar o carro sábado 10h #casa !2 @lucas toda semana revezando"
export function lerFrase(txt, hoje = hojeISO()) {
  let t = ` ${txt} `; const r = { data: '', hora: '', etiquetas: [], p: 4, quem: '', rep: null, rodizio: false, esperando: '', sub: [], auto: [] };
  const tira = re => { const m = t.match(re); if (m) t = t.replace(m[0], ' '); return m; };
  let m;
  while ((m = tira(/\s#([\p{L}\d_-]+)/u))) r.etiquetas.push(m[1].toLowerCase());
  // Prioridade escrita por extenso: "prioridade alta", "urgente", "sem pressa"...
  const PRI = [[/\s,?\s*(?:com |de )?(?:prioridade|prio)\s*(?:é\s*|:\s*)?(urgente|m[aá]xima|alt[ií]ssima)(?=[\s,.!]|$)/i, 1], [/\s,?\s*(?:é\s*)?(?:muito urgente|urgente|urgência|pra ontem)(?=[\s,.!]|$)/i, 1],
    [/\s,?\s*(?:com |de )?(?:prioridade|prio)\s*(?:é\s*|:\s*)?alta(?=[\s,.!]|$)/i, 2], [/\s,?\s*(?:alta prioridade|importante|é importante)(?=[\s,.!]|$)/i, 2],
    [/\s,?\s*(?:com |de )?(?:prioridade|prio)\s*(?:é\s*|:\s*)?(?:m[eé]dia|normal)(?=[\s,.!]|$)/i, 3], [/\s,?\s*m[eé]dia prioridade(?=[\s,.!]|$)/i, 3],
    [/\s,?\s*(?:com |de )?(?:prioridade|prio)\s*(?:é\s*|:\s*)?baixa(?=[\s,.!]|$)/i, 4], [/\s,?\s*(?:baixa prioridade|sem pressa|quando der|sem urg[eê]ncia)(?=[\s,.!]|$)/i, 4]];
  for (const [re, n] of PRI) if (tira(re)) { r.p = n; r.auto.push('prioridade'); break; }
  if ((m = tira(/\s!([1-4])\b/))) r.p = Number(m[1]);
  else if (tira(/\s(urgente|!urgente)\b/i)) r.p = 1;
  else if (tira(/\s!(alta|importante)\b/i)) r.p = 2;
  // Quem faz, pelo texto: nome no começo ("Lucas limpar..."), "pro Lucas fazer", "eu", "a gente"
  const quemDe = n => { n = sem(n); const a = sem(D.nomeDe('a') || 'lucas'), b = sem(D.nomeDe('b') || 'kamila');
    if (n === a || n === 'lucas' || n === 'luquinhas') return 'a';
    if (n === b || /^(kamila|camila|camilo|kami|kamy|mila)$/.test(n)) return 'b';
    if (/^(eu|mim)$/.test(n)) return eu();
    if (/^(nos|nós|a gente|nos dois|nós dois|os dois|juntos|casal|ambos|todos)$/.test(n)) return 'casal';
    return ''; };
  const NOME = '(lucas|luquinhas|kamila|camila|camilo|kami|kamy|mila|' + sem(D.nomeDe('a') || 'lucas') + '|' + sem(D.nomeDe('b') || 'kamila') + ')';
  {
    const ini = sem(t).match(new RegExp('^\\s(' + NOME + '(?:\\s+e\\s+' + NOME + ')?|eu|a gente|nos dois|nos)(?=[\\s,:-])(?:\\s*[,:-]\\s*|\\s+(?:tem que|tenho que|temos que|precisa|preciso|precisamos|precisam|vai|vou|vamos|deve|devo|devemos|pode|podemos)\\s+|\\s+)'));
    if (ini && ini[0].trim()) {
      const quem = / e /.test(ini[1]) ? 'casal' : quemDe(ini[1]);
      if (quem) { r.quem = quem; r.auto.push('quem'); t = ' ' + t.slice(ini[0].length); }
    }
    const fim = sem(t).match(new RegExp('\\s(?:pr[oa]|para o|para a|para)\\s+' + NOME + '\\s+(?:fazer|resolver|ver|cuidar)(?=[\\s,.]|$)'));
    if (!r.quem && fim) { r.quem = quemDe(fim[1]); r.auto.push('quem'); t = t.slice(0, fim.index) + ' ' + t.slice(fim.index + fim[0].length); }
  }
  // "quando o desumidificador chegar", "depois que pagar" → fica como condição, sem data
  if ((m = t.match(/\s,?\s*((?:quando|assim que|depois que|depois de|logo que)\s+[^,.!]+?)(?=\s*[,.!]|\s*$)/i)) && !/\b(hoje|amanh|dia \d|\d{1,2}h)\b/i.test(m[1])) {
    r.esperando = m[1].trim().replace(/^./, c => c.toUpperCase()); t = t.replace(m[0], ' ');
  }
  if ((m = tira(/\s@([\p{L}]+)/u))) {
    const n = sem(m[1]);
    r.quem = n === sem(D.nomeDe('a')) || n === 'eu' && eu() === 'a' ? 'a' : n === sem(D.nomeDe('b')) || n === 'eu' && eu() === 'b' ? 'b' : /^(nos|casal|dois|ambos|todos)$/.test(n) ? 'casal' : '';
  }
  if (tira(/\s(revezando|rodizio|rodízio|alternando)\b/i)) r.rodizio = true;
  // repetição
  if ((m = tira(/\sa cada (\d+) (dias?|semanas?|mes(?:es)?|meses)\b/i))) { const n = Number(m[1]); r.rep = /dia/.test(m[2]) ? { tipo: 'cada', n } : /semana/.test(m[2]) ? { tipo: 'cada', n: n * 7 } : { tipo: 'mes', n }; }
  else if ((m = tira(/\stod[oa]s? (?:as |os )?((?:(?:segunda|terça|terca|quarta|quinta|sexta|sábado|sabado|domingo)s?(?:-feira)?(?:,\s*|\s+e\s+)?)+)/i))) {
    const dias = [...m[1].matchAll(/segunda|terça|terca|quarta|quinta|sexta|sábado|sabado|domingo/gi)].map(x => ({ segunda: 1, terça: 2, terca: 2, quarta: 3, quinta: 4, sexta: 5, sábado: 6, sabado: 6, domingo: 0 })[sem(x[0]).replace('terca', 'terca')] ?? ({ segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6, domingo: 0 })[sem(x[0])]);
    r.rep = { tipo: 'semana', dias: [...new Set(dias)].sort() };
  }
  else if ((m = tira(/\stodo dia (\d{1,2})\b/i))) r.rep = { tipo: 'mes', n: 1, dia: Number(m[1]) };
  else if (tira(/\s(todo dia|todos os dias|diariamente)\b/i)) r.rep = { tipo: 'cada', n: 1 };
  else if (tira(/\s(toda semana|semanalmente)\b/i)) r.rep = { tipo: 'cada', n: 7 };
  else if (tira(/\s(todo m[eê]s|mensalmente)\b/i)) r.rep = { tipo: 'mes', n: 1 };
  else if (tira(/\s(todo ano|anualmente)\b/i)) r.rep = { tipo: 'mes', n: 12 };
  // hora
  if ((m = tira(/\s(?:às|as|a partir das)?\s*(\d{1,2})(?::(\d{2})|h(\d{2})?)\b/i))) { const h = Number(m[1]), mi = Number(m[2] || m[3] || 0); if (h < 24 && mi < 60) r.hora = `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`; }
  // data
  if (tira(/\sdepois de amanh[ãa](?=\s)/i)) r.data = somaDias(hoje, 2);
  else if (tira(/\samanh[ãa](?=\s)/i)) r.data = somaDias(hoje, 1);
  else if (tira(/\shoje\b/i)) r.data = hoje;
  else if (tira(/\s(semana que vem|pr[oó]xima semana)\b/i)) r.data = somaDias(hoje, 7);
  else if ((m = tira(/\s(?:dia )?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/))) { const { y } = partes(hoje); let yy = m[3] ? Number(m[3].length === 2 ? `20${m[3]}` : m[3]) : y; let d = iso(yy, Number(m[2]), Number(m[1])); if (!m[3] && d < hoje) d = iso(yy + 1, Number(m[2]), Number(m[1])); r.data = d; }
  else if ((m = tira(/\sdia (\d{1,2})\b/i))) { const { y, m: mm } = partes(hoje); let d = iso(y, mm, Math.min(Number(m[1]), diasNoMes(y, mm))); if (d < hoje) d = somaMeses(d, 1); r.data = d; }
  else if ((m = tira(/\s(?:na |no |nesta |neste |pr[oó]xim[oa] )?(segunda|terça|terca|quarta|quinta|sexta|sábado|sabado|domingo)(?:-feira)?\b/i))) {
    const alvo = ({ segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6, domingo: 0 })[sem(m[1])]; let d = somaDias(hoje, 1); while (diaSem(d) !== alvo) d = somaDias(d, 1); r.data = d;
  }
  if (r.rep && !r.data) r.data = r.rep.tipo === 'semana' || r.rep.dia ? proxima({ rep: r.rep }, somaDias(hoje, -1)) : hoje;
  if (r.hora && !r.data) r.data = hoje;
  let tit = t.replace(/\s+/g, ' ').replace(/\s+([,.])/g, '$1').replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, '').trim();
  // Várias ações na mesma frase viram passos: "limpar o armário, limpar o guarda-roupa"
  const pedacos = tit.split(/\s*,\s*|\s+e depois\s+|\s+e também\s+/).map(x => x.trim()).filter(Boolean);
  const verbo = x => /^(\p{L}+(ar|er|ir|or)|pôr|por)\b/iu.test(sem(x));
  if (pedacos.length >= 2 && pedacos.every(verbo)) r.sub = pedacos.map(x => ({ t: x.replace(/^./, c => c.toUpperCase()), f: false }));
  r.titulo = tit.replace(/^./, c => c.toUpperCase());
  if (r.sub.length) r.titulo = r.sub.map((x, i) => i ? x.t.replace(/^./, c => c.toLowerCase()) : x.t).join(', ').replace(/, ([^,]+)$/, ' e $1');
  if (!r.etiquetas.length) {
    const n = sem(r.titulo + ' ' + r.esperando);
    const TAGS = [['carro', /\b(carro|jack|gasolina|oficina|pneu|revisao|seguro)\b/], ['casa', /\b(limp|lav|arrum|faxin|varr|passar roupa|roupa|louca|banheiro|cozinha|quarto|armario|guarda.roupa|geladeira|lixo|plantas?|regar|desumidificador|aspirador|cama|lencol|toalha|consert|trocar (a )?lampada|tomada)/],
      ['mercado', /\b(mercado|feira|acougue|padaria|hortifruti)\b/], ['compras', /\b(comprar|compra|encomendar|pedir)\b/], ['contas', /\b(pagar|boleto|fatura|conta de|imposto|ipva|aluguel|condominio|transferir|pix)\b/],
      ['saúde', /\b(medic|consulta|exame|remedio|dentista|nutri|endocrino|vacina|farmacia|academia|treino)/],
      ['trabalho', /\b(trabalho|cliente|reuniao|contador|mei|nota fiscal|e-?mail|planilha)\b/], ['pet', /\b(cachorro|gato|pet|racao|veterinario|banho e tosa)\b/]];
    for (const [tag, re] of TAGS) if (re.test(n)) { r.etiquetas.push(tag); r.auto.push('etiqueta'); break; }
  }
  return r;
}

// Próxima data de uma tarefa que repete. aPartir: a data base; incluir: se a própria data base vale.
export function proxima(tf, aPartir, incluir = false) {
  const rep = tf.rep; if (!rep) return '';
  let d = incluir ? somaDias(aPartir, 1) : aPartir;
  if (rep.tipo === 'cada') return incluir ? somaDias(aPartir, 1) : somaDias(aPartir, rep.n || 1);
  if (rep.tipo === 'semana') { const dias = rep.dias?.length ? rep.dias : [diaSem(aPartir)]; d = somaDias(aPartir, 1); for (let i = 0; i < 14 && !dias.includes(diaSem(d)); i++) d = somaDias(d, 1); return d; }
  if (rep.tipo === 'mes') {
    if (rep.dia) { const { y, m } = partes(aPartir); let c = iso(y, m, Math.min(rep.dia, diasNoMes(y, m))); if (c <= aPartir) { const p = partes(somaMeses(iso(y, m, 1), rep.n || 1)); c = iso(p.y, p.m, Math.min(rep.dia, diasNoMes(p.y, p.m))); } return c; }
    return somaMeses(aPartir, rep.n || 1);
  }
  return '';
}
// Horários padrão de quando a tarefa aparece ao longo do dia (pensado nas refeições)
export function horariosDe(rep) {
  if (rep?.horarios?.length) return rep.horarios;
  return { 2: ['13:00', '20:30'], 3: ['09:00', '13:30', '20:30'], 4: ['09:00', '13:30', '17:00', '20:30'], 5: ['08:00', '11:00', '13:30', '17:00', '20:30'] }[rep?.vezes] || [];
}
export function textoRep(rep) {
  if (!rep) return '';
  if (rep.vezes > 1) return `${rep.vezes}x por dia`;
  if (rep.tipo === 'cada') return rep.n === 1 ? 'todo dia' : rep.n === 7 ? 'toda semana' : rep.n % 7 === 0 ? `a cada ${rep.n / 7} semanas` : `a cada ${rep.n} dias`;
  if (rep.tipo === 'semana') return rep.dias?.length === 7 ? 'todo dia' : `toda ${rep.dias.map(d => CURTO_DIA[d]).join(', ')}`;
  if (rep.tipo === 'mes') return rep.dia ? `todo dia ${rep.dia}${rep.n > 1 ? ` (a cada ${rep.n} meses)` : ''}` : rep.n === 12 ? 'todo ano' : rep.n === 1 ? 'todo mês' : `a cada ${rep.n} meses`;
  return '';
}

// ---------- Ações ----------
export function criar(dados) {
  return D.salvarVida({ tipo: 'tarefa', titulo: '', notas: '', quem: 'casal', p: 4, data: '', hora: '', etiquetas: [], sub: [], rep: null, base: 'data', rodizio: false, lembrar: true, feito: false, historico: [], criado: Date.now(), criadoPor: eu(), ...dados });
}
// Concluir: se repete, agenda a próxima (pela data ou pela conclusão), zera as subtarefas e passa a vez no rodízio.
export function concluir(id) {
  const tf = D.vidaItem(id); if (!tf) return null;
  const h = hojeISO(); const hist = [...(tf.historico || []), { em: Date.now(), por: eu(), data: tf.data || h }].slice(-60);
  if (tf.feito) { D.salvarVida({ id, feito: false, feitoEm: null, historico: (tf.historico || []).slice(0, -1) }); return 'desfeita'; }
  // Várias vezes ao dia (ex.: louça a cada refeição): passa a vez para o outro e continua hoje; depois da última, vai para amanhã
  if (tf.rep?.vezes > 1 && (!tf.data || tf.data <= h)) {
    const feitas = (tf.vezesData === h ? tf.vezesFeitas || 0 : 0) + 1;
    const quem = tf.rodizio && tf.quem !== 'casal' ? (tf.quem === 'a' ? 'b' : 'a') : tf.quem;
    const hs = horariosDe(tf.rep);
    const sub = (tf.sub || []).map(x => ({ ...x, f: false }));
    if (feitas < tf.rep.vezes) {
      D.salvarVida({ id, data: h, hora: hs[feitas] || '', vezesData: h, vezesFeitas: feitas, quem, sub, historico: hist, ultimaVez: Date.now() });
      return { repete: true, nova: h, quem, feitas, vezes: tf.rep.vezes };
    }
    D.salvarVida({ id, data: somaDias(h, 1), hora: hs[0] || '', vezesData: h, vezesFeitas: feitas, quem, sub, historico: hist, ultimaVez: Date.now() });
    return { repete: true, nova: somaDias(h, 1), quem, feitas, vezes: tf.rep.vezes, fimDoDia: true };
  }
  if (tf.rep) {
    const base = tf.base === 'feito' || !tf.data ? h : tf.data;
    let nova = proxima(tf, base); while (tf.base !== 'feito' && nova < h && tf.rep) nova = proxima(tf, nova); // pula as atrasadas
    const quem = tf.rodizio && tf.quem !== 'casal' ? (tf.quem === 'a' ? 'b' : 'a') : tf.quem;
    D.salvarVida({ id, data: nova, sub: (tf.sub || []).map(s => ({ ...s, f: false })), historico: hist, quem, ultimaVez: Date.now() });
    return { repete: true, nova, quem };
  }
  D.salvarVida({ id, feito: true, feitoEm: Date.now(), feitoPor: eu(), historico: hist });
  return { repete: false };
}

// ---------- Listas ----------
const doFiltro = l => l.filter(t => (!filtroQuem || (t.quem || 'casal') === filtroQuem) && (!filtroTag || (t.etiquetas || []).includes(filtroTag)));
const pendentes = () => doFiltro(tarefas().filter(t => !t.feito));
const ordenar = l => l.sort((a, b) => (a.data || '9999') < (b.data || '9999') ? -1 : (a.data || '9999') > (b.data || '9999') ? 1 : (a.p || 4) - (b.p || 4) || (a.hora || '99') < (b.hora || '99') ? -1 : 1);
export const paraHoje = (q = '') => tarefas().filter(t => !t.feito && t.data && t.data <= hojeISO() && (!q || t.quem === q || t.quem === 'casal'));
export const contagemHoje = () => paraHoje(eu()).length;

function placar() {
  const ini = somaDias(hojeISO(), -((diaSem(hojeISO()) + 6) % 7)); // segunda
  const conta = { a: 0, b: 0 };
  for (const t of tarefas()) for (const h of t.historico || []) if (new Date(h.em).toISOString().slice(0, 10) >= ini && conta[h.por] !== undefined) conta[h.por]++;
  return conta;
}


// ---------- Casa: cômodos e tarefas sugeridas ----------
// freq: dia | semana | quinzena | mes | tri | semestre | ano | uma
export const COMODOS = [
  ['cozinha', '🍳', 'Cozinha', [['Lavar a louça', 'vezes'], ['Limpar pia e bancada', 'dia'], ['Tirar o lixo', 'dia'], ['Limpar o fogão', 'semana'], ['Limpar o micro-ondas', 'semana'], ['Passar pano no chão', 'semana'], ['Lavar panos de prato', 'semana'], ['Conferir validade dos alimentos', 'semana'], ['Limpar a geladeira por dentro', 'mes'], ['Limpar o forno', 'mes'], ['Limpar armários por dentro', 'tri']]],
  ['sala', '🛋️', 'Sala', [['Organizar almofadas e mantas', 'dia'], ['Varrer ou aspirar', 'semana'], ['Tirar pó dos móveis', 'semana'], ['Passar pano no chão', 'semana'], ['Limpar TV e eletrônicos', 'mes'], ['Aspirar o sofá', 'mes'], ['Limpar janelas e vidros', 'mes'], ['Lavar cortinas', 'semestre']]],
  ['quarto', '🛏️', 'Quarto do casal', [['Arrumar a cama', 'dia'], ['Trocar roupa de cama', 'semana'], ['Guardar roupas limpas', 'semana'], ['Tirar pó', 'semana'], ['Varrer ou aspirar', 'semana'], ['Organizar guarda-roupa', 'mes'], ['Virar o colchão', 'tri'], ['Lavar travesseiros', 'semestre']]],
  ['quarto2', '🛏️', 'Quarto 2', [['Arrumar a cama', 'semana'], ['Tirar pó', 'semana'], ['Varrer ou aspirar', 'semana'], ['Trocar roupa de cama', 'quinzena'], ['Organizar armário', 'mes']]],
  ['banheiro', '🚿', 'Banheiro', [['Tirar o lixo', 'semana'], ['Limpar vaso sanitário', 'semana'], ['Limpar pia e espelho', 'semana'], ['Lavar o box', 'semana'], ['Trocar toalhas', 'semana'], ['Repor papel higiênico', 'semana'], ['Lavar tapete', 'quinzena'], ['Limpar ralos', 'mes']]],
  ['escritorio', '💻', 'Escritório', [['Organizar a mesa', 'semana'], ['Tirar pó', 'semana'], ['Esvaziar lixeira', 'semana'], ['Limpar teclado e tela', 'mes'], ['Organizar papéis e contas', 'mes']]],
  ['lavanderia', '🧺', 'Área de serviço', [['Lavar roupa', 'semana'], ['Recolher e dobrar roupa', 'semana'], ['Passar roupa', 'semana'], ['Limpar a máquina de lavar', 'mes'], ['Organizar produtos de limpeza', 'mes']]],
  ['geral', '🏠', 'Casa toda', [['Regar plantas', 'semana'], ['Esvaziar o desumidificador', 'semana'], ['Limpar ventiladores e ar', 'tri'], ['Trocar filtro de água', 'semestre'], ['Faxina geral', 'mes'], ['Dedetização', 'ano']]],
];
export const FREQS = [['vezes', 'Várias vezes ao dia'], ['dia', 'Todo dia'], ['cada2', 'A cada 2 dias'], ['semana', 'Toda semana'], ['quinzena', 'A cada 15 dias'], ['mes', 'Todo mês'], ['tri', 'A cada 3 meses'], ['semestre', 'A cada 6 meses'], ['ano', 'Todo ano'], ['uma', 'Só uma vez']];
const cfgCasa = () => D.vidaItem('v-tf-casa') || {};
export function comodos() {
  const extra = (cfgCasa().comodos || []).map(c => [c.id, c.emoji || '📦', c.nome, []]);
  const ocultos = new Set(cfgCasa().ocultos || []);
  return [...COMODOS.filter(c => !ocultos.has(c[0])), ...extra];
}
const comodo = id => comodos().find(c => c[0] === id) || COMODOS.find(c => c[0] === id) || null;
function repDe(freq, dia, vezes) {
  if (freq === 'vezes') return { tipo: 'cada', n: 1, vezes: Math.min(6, Math.max(2, Number(vezes) || 3)) };
  return { dia: { tipo: 'cada', n: 1 }, cada2: { tipo: 'cada', n: 2 }, semana: { tipo: 'semana', dias: [dia ?? diaSem(hojeISO())] }, quinzena: { tipo: 'cada', n: 14 }, mes: { tipo: 'mes', n: 1 }, tri: { tipo: 'mes', n: 3 }, semestre: { tipo: 'mes', n: 6 }, ano: { tipo: 'mes', n: 12 } }[freq] || null;
}
function freqDe(rep) {
  if (!rep) return 'uma';
  if (rep.vezes > 1) return 'vezes';
  if (rep.tipo === 'cada') return rep.n === 1 ? 'dia' : rep.n === 2 ? 'cada2' : rep.n === 14 ? 'quinzena' : rep.n === 7 ? 'semana' : 'outra';
  if (rep.tipo === 'semana') return 'semana';
  if (rep.tipo === 'mes') return { 1: 'mes', 3: 'tri', 6: 'semestre', 12: 'ano' }[rep.n] || 'outra';
  return 'outra';
}
// Situação de uma tarefa: em dia, hoje ou atrasada (e quando foi feita a última vez)
function situacao(t) {
  const h = hojeISO(); const ult = (t.historico || []).slice(-1)[0];
  const feitaHoje = ult && new Date(ult.em).toISOString().slice(0, 10) === h;
  if (t.feito) return ['feita', '✅ Feita'];
  if (feitaHoje && t.data > h && t.rep?.vezes > 1) return ['emdia', `✅ As ${t.rep.vezes} de hoje feitas`];
  if (feitaHoje && !(t.rep?.vezes > 1)) return ['emdia', `✅ Feita hoje${ult.por ? ` por ${D.nomeDe(ult.por)}` : ''}`];
  if (!t.data) return ['pend', '⏳ Pendente'];
  if (t.data <= h && t.rep?.vezes > 1) { const f = t.vezesData === h ? t.vezesFeitas || 0 : 0; return ['hoje', `📌 Hoje: ${f} de ${t.rep.vezes} feitas`]; }
  if (t.data < h) return ['atras', `⚠️ Atrasada desde ${dataCurta(t.data)}`];
  if (t.data === h) return ['hoje', '📌 Para hoje'];
  return ['emdia', `🗓️ Próxima: ${diffDias(h, t.data) === 1 ? 'amanhã' : diffDias(h, t.data) < 7 ? NOMES_DIA[diaSem(t.data)] : dataCurta(t.data)}`];
}
const tarefasDo = id => doFiltro(tarefas().filter(t => (t.comodo || '') === id && !(t.feito && !t.rep && t.feitoEm && Date.now() - t.feitoEm > 3 * 864e5)));

function vistaCasa() {
  if (comodoAberto) return telaComodo(comodoAberto);
  const cards = comodos().map(([id, em, nome]) => {
    const l = tarefasDo(id); const atr = l.filter(t => situacao(t)[0] === 'atras').length; const hj = l.filter(t => situacao(t)[0] === 'hoje').length;
    const ok = l.filter(t => situacao(t)[0] === 'emdia' || situacao(t)[0] === 'feita').length;
    return `<button class="tf-comodo ${atr ? 'atras' : ''}" data-tf-comodo="${e(id)}"><span class="em">${em}</span><b>${e(nome)}</b>
      <small>${l.length ? `${l.length} ${l.length === 1 ? 'tarefa' : 'tarefas'}` : 'Toque para escolher tarefas'}</small>
      ${l.length ? `<span class="tf-sit">${atr ? `<i class="r">${atr} atrasada${atr > 1 ? 's' : ''}</i>` : ''}${hj ? `<i class="h">${hj} hoje</i>` : ''}${!atr && !hj ? '<i class="v">em dia</i>' : ''}</span><span class="tf-barra"><i style="width:${Math.round(ok / l.length * 100)}%"></i></span>` : ''}</button>`;
  }).join('');
  const semComodo = doFiltro(tarefas().filter(t => !t.comodo && !t.feito));
  return `<div class="tf-comodos">${cards}<button class="tf-comodo novo" data-tf-novo-comodo><span class="em">➕</span><b>Novo cômodo</b><small>Varanda, garagem, closet...</small></button></div>
    ${bloco('📋 Outras tarefas (fora dos cômodos)', ordenar(semComodo))}`;
}
function formCriar(id, titulo) {
  const h = hojeISO(); const novo = titulo === '__nova'; const sug = (comodo(id)?.[3] || []).find(x => x[0] === titulo);
  const fq = sug?.[1] || 'semana';
  return `<form class="tf-criar" data-tf-criar="${e(id)}" autocomplete="off">
    ${novo ? `<input name="titulo" placeholder="Qual é a tarefa?" required class="tf-titulo">` : `<input type="hidden" name="titulo" value="${e(titulo)}">`}
    <label>Quem faz</label>
    <div class="tf-esc">${['b', 'a', 'casal'].map(q => `<label><input type="radio" name="quem" value="${q}" ${q === (fq === 'vezes' ? eu() : 'casal') ? 'checked' : ''}><span><i style="background:${corQuem(q)}"></i>${e(nomeQuem(q))}</span></label>`).join('')}</div>
    <label class="tf-sw" style="margin-top:6px"><input type="checkbox" name="rodizio" ${fq === 'vezes' ? 'checked' : ''}><span>🔄 Revezar: cada vez que for feita, passa para o outro</span></label>
    <label>Com que frequência</label>
    <div class="tf-esc tf-freq">${FREQS.map(([k, n]) => `<label><input type="radio" name="freq" value="${k}" ${k === fq ? 'checked' : ''} data-tf-freq><span>${n}</span></label>`).join('')}</div>
    <div class="tf-vezes" ${fq === 'vezes' ? '' : 'hidden'}><label>Quantas vezes por dia</label><div class="tf-esc">${[2, 3, 4, 5].map(n => `<label><input type="radio" name="vezes" value="${n}" ${n === 3 ? 'checked' : ''}><span>${n}x</span></label>`).join('')}</div>
      <p class="dica" style="margin:6px 0 0">Com o revezar ligado: cada vez que alguém marca como feita, passa para o outro no mesmo dia. Depois da última do dia, vai para amanhã com quem seria a próxima vez.</p></div>
    <div class="tf-dia-sem" ${fq === 'semana' ? '' : 'hidden'}><label>Em qual dia da semana</label><div class="tf-dias">${CURTO_DIA.map((n, i) => `<label><input type="radio" name="diaSem" value="${i}" ${i === 6 ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div></div>
    <div class="linha l-2" style="margin-top:8px"><div><label>Começar em</label><input type="date" name="data" value="${h}"></div><div><label>Hora (opcional)</label><input type="time" name="hora"></div></div>
    <label class="tf-sw"><input type="checkbox" name="jaFeita"><span>✅ Já fiz hoje (marca como feita e agenda a próxima)</span></label>
    <div class="btns" style="margin-top:10px"><button class="btn">Criar tarefa</button><button type="button" class="btn contorno" data-tf-criar-cancelar>Cancelar</button></div>
  </form>`;
}
function telaComodo(id) {
  const c = comodo(id); if (!c) { comodoAberto = ''; return vistaCasa(); }
  const [, em, nome, sugs] = c; const minhas = ordenar(tarefasDo(id)); const todas = tarefas().filter(t => t.comodo === id);
  const ja = new Set(todas.map(t => sem(t.titulo)));
  const livres = sugs.filter(([tt]) => !ja.has(sem(tt)));
  const item = t => { const [k, txt] = situacao(t); return `<li class="tf-item ${k === 'feita' ? 'feito' : ''}" style="--p:${corQuem(t.quem || 'casal')}">
    <button class="tf-check" data-tf-feito="${e(t.id)}" aria-label="Marcar como feita"><span>✓</span></button>
    <button class="tf-corpo" data-tf-abrir="${e(t.id)}"><b>${e(t.titulo)}</b>
      <span class="tf-meta"><span class="tf-quem"><i style="background:${corQuem(t.quem || 'casal')}"></i>${t.rodizio && t.quem !== 'casal' ? `Vez de ${e(nomeQuem(t.quem))}` : e(nomeQuem(t.quem || 'casal'))}${t.rodizio ? ' · reveza' : ''}</span><span>🔁 ${t.rep ? e(textoRep(t.rep)) : 'uma vez'}</span><span class="tf-s-${k}">${txt}${t.hora ? ` · ${t.hora}` : ''}</span></span></button></li>`; };
  return `<div class="tf-com-topo"><button class="voltar" data-tf-comodo="">‹ Cômodos</button><h2>${em} ${e(nome)}</h2>${c[3].length || !COMODOS.find(x => x[0] === id) ? `<button class="chip" data-tf-tirar-comodo="${e(id)}" aria-label="Esconder cômodo">✕</button>` : ''}</div>
    <section class="cartao tf-grupo"><h3>Tarefas deste cômodo <small>${minhas.length}</small></h3>
      ${minhas.length ? `<ul class="tf-lista">${minhas.map(item).join('')}</ul>` : `<p class="vazio">${filtroQuem ? 'Nenhuma tarefa desta pessoa aqui.' : 'Nenhuma ainda. Escolha nas sugestões abaixo ou crie a sua.'}</p>`}
    </section>
    <section class="cartao tf-grupo"><h3>➕ Adicionar tarefa</h3>
      <ul class="tf-sugs">${livres.map(([tt, fq]) => `<li>${criando === tt ? `<div class="tf-sug-aberta"><b>${e(tt)}</b>${formCriar(id, tt)}</div>` : `<button data-tf-sug="${e(tt)}"><span>${e(tt)}</span><small>${e(FREQS.find(f => f[0] === fq)[1].toLowerCase())}</small><b>＋</b></button>`}</li>`).join('')}
        <li>${criando === '__nova' ? `<div class="tf-sug-aberta"><b>Nova tarefa em ${e(nome)}</b>${formCriar(id, '__nova')}</div>` : `<button class="tf-sug-nova" data-tf-sug="__nova"><span>✏️ Criar outra tarefa</span><b>＋</b></button>`}</li></ul>
    </section>`;
}

const PISTAS = [['cozinha', /louca|fogao|geladeira|micro|forno|pia da cozinha|cozinha|panela|armario da cozinha/], ['banheiro', /banheiro|vaso|box|privada|toalha|ralo|chuveiro/], ['quarto', /cama|lencol|guarda.roupa|colchao|travesseiro|quarto/], ['sala', /sala|sofa|tv\b|televis|almofada|cortina/], ['escritorio', /escritorio|mesa de trabalho|computador|teclado|impressora/], ['lavanderia', /roupa|maquina de lavar|varal|passar|tanque/], ['geral', /planta|regar|desumidificador|ventilador|filtro|faxina|dedetiz/]];
export function adivinharComodo(titulo) { const n = sem(titulo); const ids = new Set(comodos().map(c => c[0])); return PISTAS.find(([id, re]) => ids.has(id) && re.test(n))?.[0] || ''; }
// ---------- Chat geral do casal (fica no fim da aba) ----------
// Cada mensagem é um registro próprio: assim, se os dois escreverem ao mesmo tempo, nenhuma se perde.
export const mensagens = () => D.vidaItens().filter(v => v.tipo === 'tf-msg').sort((a, b) => a.em - b.em);
let verTodas = false;
export function novasDoOutro(desde) { const q = eu(); return mensagens().filter(m => m.por !== q && m.em > desde).reverse(); }
function horaMsg(em) {
  const d = new Date(em); const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const dd = diffDias(iso, hojeISO()); const hh = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return dd === 0 ? hh : dd === 1 ? `ontem ${hh}` : `${dataCurta(iso)} ${hh}`;
}
function chat() {
  const todas = mensagens(); const q = eu(); const visto = D.get().local.chatVistoEm || 0;
  const novas = todas.filter(m => m.por !== q && m.em > visto).length;
  const lista = verTodas ? todas : todas.slice(-30);
  if (novas) setTimeout(() => D.salvarLocal({ chatVistoEm: Date.now() }), 1500);
  return `<section class="cartao tf-chat" id="tf-chat"><h3>💬 Conversa de vocês ${novas ? `<b class="tf-num">${novas} ${novas === 1 ? 'nova' : 'novas'}</b>` : ''}</h3>
    ${todas.length > lista.length ? `<button class="chip" data-tf-chat-mais>Ver mensagens antigas (${todas.length - lista.length})</button>` : ''}
    <ul class="tf-msgs">${lista.length ? lista.map(m => `<li class="${m.por === q ? 'minha' : 'dele'} ${m.por !== q && m.em > visto ? 'nova' : ''}" style="--c:${corQuem(m.por)}">
      <div class="bal"><small>${e(D.nomeDe(m.por))} · ${horaMsg(m.em)}</small><p>${e(m.txt)}</p></div>
      ${m.por === q ? `<button class="tf-msg-x" data-tf-msg-apagar="${e(m.id)}" aria-label="Apagar mensagem">✕</button>` : ''}</li>`).join('') : '<li class="vazio">Deixe um recado, combine uma faxina, avise o que falta. Os dois veem aqui.</li>'}</ul>
    <form data-tf-msg class="tf-msg-form" autocomplete="off"><input name="txt" type="text" maxlength="2000" placeholder="Escreva um recado..." enterkeyhint="send" autocomplete="off" data-tf-msg-campo><button class="btn" aria-label="Enviar">➤</button></form>
  </section>`;
}
// ---------- Tela ----------
const corQuem = q => q === 'a' ? '#1c7ed6' : q === 'b' ? '#e0457b' : '#f59f00';
const nomeQuem = q => q === 'casal' ? 'Os dois' : D.nomeDe(q);
function quando(t) {
  if (!t.data) return '';
  const h = hojeISO(); const dd = diffDias(h, t.data);
  const txt = dd === 0 ? 'Hoje' : dd === 1 ? 'Amanhã' : dd === -1 ? 'Ontem' : dd < 0 ? `${dataCurta(t.data)}` : dd < 7 ? NOMES_DIA[diaSem(t.data)].replace(/^./, c => c.toUpperCase()) : dataCurta(t.data);
  return `<span class="tf-quando ${dd < 0 ? 'atras' : dd === 0 ? 'hoje' : ''}">📅 ${txt}${t.hora ? ` ${t.hora}` : ''}</span>`;
}
function linha(t) {
  const subs = t.sub || []; const feitas = subs.filter(s => s.f).length;
  return `<li class="tf-item ${t.feito ? 'feito' : ''}" style="--p:${PRIO[t.p || 4][1]}">
    <button class="tf-check" data-tf-feito="${e(t.id)}" aria-label="${t.feito ? 'Desmarcar' : 'Concluir'}"><span>✓</span></button>
    <button class="tf-corpo" data-tf-abrir="${e(t.id)}">
      <b>${e(t.titulo)}</b>
      <span class="tf-meta">${t.comodo && comodo(t.comodo) ? `<span>${comodo(t.comodo)[1]} ${e(comodo(t.comodo)[2])}</span>` : ''}${quando(t)}${t.rep ? `<span>🔁 ${e(textoRep(t.rep))}</span>` : ''}${t.esperando ? `<span class="tf-esp">⏳ ${e(t.esperando.toLowerCase())}</span>` : ''}<span class="tf-quem"><i style="background:${corQuem(t.quem)}"></i>${e(nomeQuem(t.quem))}${t.rodizio ? ' · rodízio' : ''}</span>${subs.length ? `<span>☑ ${feitas}/${subs.length}</span>` : ''}${(t.etiquetas || []).map(x => `<span class="tf-tag">#${e(x)}</span>`).join('')}${t.notas ? '<span>📝</span>' : ''}</span>
    </button></li>`;
}
const bloco = (titulo, l, extra = '') => l.length ? `<section class="cartao tf-grupo"><h3>${titulo} <small>${l.length}</small>${extra}</h3><ul class="tf-lista">${l.map(linha).join('')}</ul></section>` : '';

function vistaHoje() {
  const h = hojeISO(); const l = pendentes();
  const vz = t => t.rep?.vezes > 1; const atras = ordenar(l.filter(t => t.data && t.data < h && !vz(t))); const hoje = ordenar(l.filter(t => t.data === h || (vz(t) && t.data && t.data < h)));
  const semData = l.filter(t => !t.data).sort((a, b) => (a.p || 4) - (b.p || 4)).slice(0, 5);
  const pl = placar();
  const vazio = !atras.length && !hoje.length;
  return `${vazio ? `<section class="cartao tf-vazio"><span>🎉</span><b>Nada para hoje</b><small>Escreva uma tarefa acima, do jeito que você falaria: "pagar a luz dia 10 !1".</small></section>` : ''}
    ${bloco('⚠️ Atrasadas', atras)}${bloco('☀️ Hoje', hoje)}${bloco('📥 Sem data', semData, l.filter(t => !t.data).length > 5 ? '<button class="chip" data-tf-vista="listas">ver todas</button>' : '')}
    <section class="cartao tf-placar"><h3>🏆 Placar da semana</h3><div>${['a', 'b'].map(q => `<div><i style="background:${corQuem(q)}"></i><span>${e(D.nomeDe(q))}</span><b>${pl[q]}</b></div>`).join('')}</div><small>Tarefas concluídas desde segunda.</small></section>`;
}
function vistaProximas() {
  const h = hojeISO(); const l = ordenar(pendentes().filter(t => t.data && t.data >= h));
  const porDia = {}; for (const t of l) (porDia[t.data] ||= []).push(t);
  const dias = Object.keys(porDia).sort();
  if (!dias.length) return '<section class="cartao"><p class="vazio">Nenhuma tarefa com data marcada.</p></section>';
  return dias.slice(0, 21).map(d => { const dd = diffDias(h, d); return bloco(`${dd === 0 ? 'Hoje' : dd === 1 ? 'Amanhã' : NOMES_DIA[diaSem(d)].replace(/^./, c => c.toUpperCase())} <span class="tf-dia">${dataCurta(d)}</span>`, porDia[d]); }).join('');
}
function vistaListas() {
  const l = pendentes(); const tags = [...new Set(tarefas().filter(t => !t.feito).flatMap(t => t.etiquetas || []))].sort();
  const grupos = tags.filter(x => !filtroTag || x === filtroTag).map(x => bloco(`#${e(x)}`, ordenar(l.filter(t => (t.etiquetas || []).includes(x)))));
  const sem = filtroTag ? '' : bloco('Sem etiqueta', ordenar(l.filter(t => !(t.etiquetas || []).length)));
  return grupos.join('') + sem || '<section class="cartao"><p class="vazio">Nenhuma tarefa pendente.</p></section>';
}
// Matriz de Eisenhower: urgente = atrasada, hoje ou amanhã; importante = prioridade urgente ou alta
function vistaMatriz() {
  const lim = somaDias(hojeISO(), 1); const l = pendentes();
  const urg = t => t.data && t.data <= lim; const imp = t => (t.p || 4) <= 2;
  const q = [['🔥 Fazer agora', 'urgente e importante', l.filter(t => urg(t) && imp(t))], ['📆 Agendar', 'importante, sem pressa', l.filter(t => !urg(t) && imp(t))], ['🤝 Delegar ou resolver rápido', 'urgente, pouco importante', l.filter(t => urg(t) && !imp(t))], ['🧺 Depois', 'nem urgente nem importante', l.filter(t => !urg(t) && !imp(t))]];
  return `<div class="tf-matriz">${q.map(([t, s, it], i) => `<section class="tf-q q${i}"><h3>${t}</h3><small>${s}</small><ul>${ordenar(it).slice(0, 8).map(x => `<li><button data-tf-abrir="${e(x.id)}"><i style="background:${PRIO[x.p || 4][1]}"></i>${e(x.titulo)}</button></li>`).join('') || '<li class="vazio">—</li>'}</ul>${it.length > 8 ? `<small>+${it.length - 8}</small>` : ''}</section>`).join('')}</div>
  <p class="dica" style="margin:8px 2px">Urgente é o que vence até amanhã. Importante é prioridade Urgente ou Alta (!1 ou !2).</p>`;
}
function vistaFeitas() {
  const reg = [];
  for (const t of doFiltro(tarefas())) for (const h of t.historico || []) reg.push({ t, h });
  reg.sort((a, b) => b.h.em - a.h.em);
  if (!reg.length) return '<section class="cartao"><p class="vazio">Nada concluído ainda.</p></section>';
  return `<section class="cartao"><ul class="tf-feitas">${reg.slice(0, 40).map(({ t, h }) => `<li><span>✅</span><div><b>${e(t.titulo)}</b><small>${e(D.nomeDe(h.por))} · ${new Date(h.em).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })} ${new Date(h.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</small></div>${t.feito && t.historico?.[t.historico.length - 1] === h ? `<button class="chip" data-tf-feito="${e(t.id)}">desfazer</button>` : ''}</li>`).join('')}</ul></section>`;
}

function formulario(t) {
  const nova = !t.id; const rep = t.rep || null;
  const tipoRep = !rep ? '' : rep.vezes > 1 ? 'vezes' : rep.tipo === 'semana' ? 'semana' : rep.tipo === 'mes' ? (rep.dia ? 'mesdia' : 'mes') : rep.n === 1 ? 'dia' : 'cada';
  return `<div class="topo"><button class="voltar" data-tf-fechar>‹ Voltar</button><h1>${nova ? 'Nova tarefa' : 'Tarefa'}</h1></div>
  <form data-tf-form="${e(t.id || 'nova')}" class="tf-form" autocomplete="off" novalidate>
    <section class="cartao"><input name="titulo" value="${e(t.titulo || '')}" placeholder="O que precisa ser feito?" required class="tf-titulo">
      <textarea name="notas" placeholder="Notas (opcional)" rows="2">${e(t.notas || '')}</textarea></section>
    <section class="cartao"><h3>🏠 Cômodo</h3><select name="comodo"><option value="">Fora dos cômodos</option>${comodos().map(([id, em, n]) => `<option value="${e(id)}" ${t.comodo === id ? 'selected' : ''}>${em} ${e(n)}</option>`).join('')}</select></section>
    <section class="cartao"><h3>👥 Quem faz</h3>
      <div class="tf-esc">${['a', 'b', 'casal'].map(q => `<label><input type="radio" name="quem" value="${q}" ${(t.quem || 'casal') === q ? 'checked' : ''}><span><i style="background:${corQuem(q)}"></i>${e(nomeQuem(q))}</span></label>`).join('')}</div>
      <label class="tf-sw"><input type="checkbox" name="rodizio" ${t.rodizio ? 'checked' : ''}><span>🔄 Rodízio: a cada vez que for feita, passa para o outro</span></label></section>
    <section class="cartao"><h3>📅 Quando</h3>
      <div class="linha l-2"><div><label>Data</label><input type="date" name="data" value="${t.data || ''}"></div><div><label>Hora</label><input type="time" name="hora" value="${t.hora || ''}"></div></div>
      <label>Repetir</label>
      <select name="tipoRep" data-tf-rep>${[['', 'Não repete'], ['vezes', 'Várias vezes ao dia'], ['dia', 'Todo dia'], ['semana', 'Em dias da semana'], ['cada', 'A cada X dias'], ['mes', 'Todo mês (mesma data)'], ['mesdia', 'Todo mês num dia fixo']].map(([v, n]) => `<option value="${v}" ${v === tipoRep ? 'selected' : ''}>${n}</option>`).join('')}</select>
      <div class="tf-rep-op" data-tf-op="semana" ${tipoRep === 'semana' ? '' : 'hidden'}><div class="tf-dias">${CURTO_DIA.map((n, i) => `<label><input type="checkbox" name="dia${i}" ${rep?.dias?.includes(i) ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div></div>
      <div class="tf-rep-op" data-tf-op="vezes" ${tipoRep === 'vezes' ? '' : 'hidden'}><label>Quantas vezes por dia</label><input type="number" name="vezesN" min="2" max="6" value="${rep?.vezes || 3}" inputmode="numeric"><p class="dica" style="margin:4px 0 0">Com o rodízio ligado, passa para o outro a cada vez, no mesmo dia.</p></div>
      <div class="tf-rep-op" data-tf-op="cada" ${tipoRep === 'cada' ? '' : 'hidden'}><label>A cada quantos dias</label><input type="number" name="cadaN" min="2" max="365" value="${rep?.tipo === 'cada' && rep.n >= 2 ? rep.n : 3}" inputmode="numeric"></div>
      <div class="tf-rep-op" data-tf-op="mesdia" ${tipoRep === 'mesdia' ? '' : 'hidden'}><label>Dia do mês</label><input type="number" name="mesDia" min="1" max="31" value="${rep?.dia || 10}" inputmode="numeric"></div>
      <div class="tf-rep-op" data-tf-op="base" ${tipoRep ? '' : 'hidden'}><label>A próxima conta a partir</label><select name="base"><option value="data" ${t.base !== 'feito' ? 'selected' : ''}>da data marcada (ritmo fixo)</option><option value="feito" ${t.base === 'feito' ? 'selected' : ''}>do dia em que foi feita</option></select></div>
      <label>Esperando acontecer (opcional)</label><input name="esperando" value="${e(t.esperando || '')}" placeholder="Ex.: quando o desumidificador chegar">
      <label class="tf-sw"><input type="checkbox" name="lembrar" ${t.lembrar !== false ? 'checked' : ''}><span>🔔 Avisar no celular de quem faz</span></label></section>
    <section class="cartao"><h3>🚩 Prioridade</h3>
      <div class="tf-esc tf-prio">${[1, 2, 3, 4].map(p => `<label><input type="radio" name="p" value="${p}" ${(t.p || 4) === p ? 'checked' : ''}><span><i style="background:${PRIO[p][1]}"></i>${PRIO[p][0]}</span></label>`).join('')}</div>
      <label>Etiquetas</label><input name="etiquetas" value="${e((t.etiquetas || []).join(' '))}" placeholder="casa mercado trabalho (separe por espaço)"></section>
    <section class="cartao"><h3>☑️ Subtarefas</h3>
      <ul class="tf-subs">${(t.sub || []).map((s, i) => `<li><label><input type="checkbox" name="sf${i}" ${s.f ? 'checked' : ''}><input name="st${i}" value="${e(s.t)}"></label><button type="button" class="chip" data-tf-sub-tira="${i}">✕</button></li>`).join('')}</ul>
      <div class="tf-sub-nova"><input name="subNova" placeholder="+ adicionar passo"><button type="button" class="chip" data-tf-sub-mais>Adicionar</button></div>
      ${t.rep ? '<p class="dica" style="margin:6px 0 0">Quando a tarefa repete, os passos voltam a ficar desmarcados.</p>' : ''}</section>
    ${t.eventoId && D.vidaItem(t.eventoId) ? `<p class="dica" style="margin:4px 2px">📅 Criada a partir do evento <b>${e(D.vidaItem(t.eventoId).titulo || '')}</b> da agenda.</p>` : ''}
    <div class="tf-salvar"><button class="btn largo">${nova ? 'Criar tarefa' : 'Salvar'}</button></div>
    ${nova ? '' : `<div class="btns" style="justify-content:center;margin:6px 0 90px"><button type="button" class="btn contorno" data-tf-evento="${e(t.id)}">📅 Virar evento</button><button type="button" class="btn contorno" data-tf-duplicar="${e(t.id)}">Duplicar</button><button type="button" class="btn perigo" data-tf-apagar="${e(t.id)}">Apagar</button></div>`}
  </form>`;
}

export function tela() {
  if (editando) { const t = editando === 'nova' ? (rascunho || {}) : D.vidaItem(editando); if (t) return formulario(t); editando = null; }
  const VISTAS = [['casa', '🏠 Casa'], ['hoje', 'Hoje'], ['proximas', 'Próximas'], ['matriz', 'Matriz'], ['feitas', 'Feitas']];
  const corpo = { casa: vistaCasa, hoje: vistaHoje, proximas: vistaProximas, listas: vistaCasa, matriz: vistaMatriz, feitas: vistaFeitas }[vista] || vistaCasa;
  const contaQ = q => tarefas().filter(t => !t.feito && (t.quem || 'casal') === q).length;
  return `<div class="topo tf-topo"><div><h1>Tarefas ${NV.bolinha('tarefas')}</h1></div><button class="chip ${escrevendo ? 'ativo' : ''}" data-tf-escrever>✍️ Escrever</button></div>
  ${escrevendo ? `<form data-tf-rapida class="cartao tf-rapida" autocomplete="off">
    <div class="tf-rapida-l"><input name="frase" placeholder='Ex.: ${e(D.nomeDe('b'))} lavar roupa sábado 10h urgente' data-tf-frase><button class="btn" aria-label="Adicionar">＋</button></div>
    <div class="tf-previa" data-tf-previa></div>
    <p class="dica" style="margin:6px 2px 0">Escreva do seu jeito: nome de quem faz, quando, se repete e a prioridade. O app entende e organiza.</p>
  </form>` : ''}
  <div class="tf-pessoas">${[['', 'Todos', '#868e96', tarefas().filter(t => !t.feito).length], ['b', D.nomeDe('b'), corQuem('b'), contaQ('b')], ['a', D.nomeDe('a'), corQuem('a'), contaQ('a')], ['casal', 'Os dois', corQuem('casal'), contaQ('casal')]].map(([q, n, c, k]) => `<button class="${filtroQuem === q ? 'ativo' : ''}" data-tf-quem="${q}" style="--c:${c}"><i></i><span>${e(n)}</span><b>${k}</b></button>`).join('')}</div>
  <div class="sub-abas tf-vistas">${VISTAS.map(([k, n]) => `<button class="${k === vista ? 'ativa' : ''}" data-tf-vista="${k}">${n}${k === 'hoje' && paraHoje().length ? ` <b class="tf-num">${paraHoje().length}</b>` : ''}</button>`).join('')}</div>
  ${corpo()}
  ${chat()}`;
}
let rascunho = null;

// ---------- Eventos ----------
export const SELETOR = '[data-tf-chat-mais],[data-tf-msg-apagar],[data-tf-comodo],[data-tf-sug],[data-tf-criar-cancelar],[data-tf-novo-comodo],[data-tf-tirar-comodo],[data-tf-escrever],[data-tf-evento],[data-tf-feito],[data-tf-abrir],[data-tf-fechar],[data-tf-vista],[data-tf-quem],[data-tf-tag],[data-tf-sub-mais],[data-tf-sub-tira],[data-tf-apagar],[data-tf-duplicar]';
export function aoClicar(b, { render, aviso, irEvento }) {
  const ds = b.dataset;
  if (ds.tfChatMais !== undefined) { verTodas = true; render(); return true; }
  if (ds.tfMsgApagar) { if (confirm('Apagar esta mensagem?')) { D.removerVida(ds.tfMsgApagar); render(); } return true; }
  if (ds.tfComodo !== undefined) { comodoAberto = ds.tfComodo; criando = ''; vista = 'casa'; render(); window.scrollTo(0, 0); return true; }
  if (ds.tfSug !== undefined) { criando = ds.tfSug; render(); setTimeout(() => { const f = document.querySelector('.tf-sug-aberta'); f?.scrollIntoView({ block: 'center', behavior: 'smooth' }); if (ds.tfSug === '__nova') f?.querySelector('[name=titulo]')?.focus(); }, 40); return true; }
  if (ds.tfCriarCancelar !== undefined) { criando = ''; render(); return true; }
  if (ds.tfEscrever !== undefined) { escrevendo = !escrevendo; render(); if (escrevendo) setTimeout(() => document.querySelector('[data-tf-frase]')?.focus(), 40); return true; }
  if (ds.tfNovoComodo !== undefined) {
    const nome = (prompt('Nome do novo cômodo (ex.: Varanda, Garagem, Closet)') || '').trim(); if (!nome) return true;
    const EM = { varanda: '🌿', garagem: '🚗', closet: '👗', jardim: '🌳', quintal: '🌳', lavabo: '🚽', 'sala de jantar': '🍽️', despensa: '🥫', piscina: '🏊', churrasqueira: '🔥', bebe: '🧸', crianca: '🧸', academia: '🏋️', escada: '🪜' };
    const em = Object.entries(EM).find(([k]) => sem(nome).includes(k))?.[1] || '📦';
    const id = `c-${Date.now().toString(36)}`; const cfg = cfgCasa();
    D.salvarVida({ id: 'v-tf-casa', tipo: 'tf-casa', comodos: [...(cfg.comodos || []), { id, nome, emoji: em }] });
    comodoAberto = id; criando = '__nova'; aviso(`${em} ${nome} criado`); render(); return true;
  }
  if (ds.tfTirarComodo) {
    const id = ds.tfTirarComodo; const n = tarefas().filter(t => t.comodo === id).length;
    if (!confirm(`Esconder este cômodo?${n ? ` As ${n} tarefas dele continuam em "Outras tarefas".` : ''}`)) return true;
    const cfg = cfgCasa();
    if (COMODOS.find(c => c[0] === id)) D.salvarVida({ id: 'v-tf-casa', tipo: 'tf-casa', ocultos: [...new Set([...(cfg.ocultos || []), id])] });
    else D.salvarVida({ id: 'v-tf-casa', tipo: 'tf-casa', comodos: (cfg.comodos || []).filter(c => c.id !== id) });
    tarefas().filter(t => t.comodo === id).forEach(t => D.salvarVida({ id: t.id, comodo: '' }));
    comodoAberto = ''; render(); return true;
  }
  if (ds.tfEvento) {
    if (!confirm('Transformar esta tarefa num evento da agenda? Ela sai da lista de tarefas.')) return true;
    const ev = virarEvento(ds.tfEvento); editando = null; rascunho = null;
    if (ev) { aviso('Agora é um evento da agenda 📅'); irEvento?.(ev.id, ev.data); } return true;
  }
  if (ds.tfFeito) {
    const r = concluir(ds.tfFeito);
    if (r?.vezes && !r.fimDoDia) aviso(`Feito ✅ ${r.feitas} de ${r.vezes} hoje.${r.quem && r.quem !== 'casal' ? ` Agora é a vez de ${D.nomeDe(r.quem)}` : ''}`);
    else if (r?.vezes) aviso(`Feito ✅ Última de hoje!${r.quem && r.quem !== 'casal' ? ` Amanhã começa com ${D.nomeDe(r.quem)}` : ''}`);
    else if (r?.repete) aviso(`Feito ✅ Próxima: ${dataCurta(r.nova)}${r.quem && r.quem !== 'casal' ? `, com ${D.nomeDe(r.quem)}` : ''}`);
    else if (r === 'desfeita') aviso('Tarefa voltou para a lista');
    else aviso('Tarefa concluída ✅');
    const li = b.closest('.tf-item'); if (li && r !== 'desfeita') { li.classList.add('saindo'); setTimeout(render, 280); } else render();
    return true;
  }
  if (ds.tfAbrir) { editando = ds.tfAbrir; render(); window.scrollTo(0, 0); return true; }
  if (ds.tfFechar !== undefined) { editando = null; rascunho = null; render(); return true; }
  if (ds.tfVista) { vista = ds.tfVista; if (vista === 'casa') comodoAberto = ''; NV.marcar('tarefas'); render(); return true; }
  if (ds.tfQuem !== undefined) { filtroQuem = filtroQuem === ds.tfQuem ? '' : ds.tfQuem; render(); return true; }
  if (ds.tfTag !== undefined) { filtroTag = filtroTag === ds.tfTag ? '' : ds.tfTag; render(); return true; }
  if (ds.tfSubMais !== undefined || ds.tfSubTira !== undefined) {
    const f = b.closest('form'); const t = lerForm(f); if (ds.tfSubTira !== undefined) t.sub.splice(Number(ds.tfSubTira), 1);
    else { const v = f.subNova.value.trim(); if (!v) return true; t.sub.push({ t: v, f: false }); }
    rascunho = t; if (editando !== 'nova') { D.salvarVida({ id: editando, sub: t.sub }); }
    render(); setTimeout(() => document.querySelector('[name=subNova]')?.focus(), 30); return true;
  }
  if (ds.tfApagar) { if (confirm('Apagar esta tarefa?')) { D.removerVida(ds.tfApagar); editando = null; aviso('Tarefa apagada'); render(); } return true; }
  if (ds.tfDuplicar) { const t = D.vidaItem(ds.tfDuplicar); const n = criar({ ...t, id: undefined, titulo: `${t.titulo} (cópia)`, feito: false, historico: [], criado: Date.now() }); editando = n.id; aviso('Cópia criada'); render(); return true; }
  return false;
}
function lerForm(f) {
  const v = Object.fromEntries(new FormData(f));
  const tipo = v.tipoRep; let rep = null;
  if (tipo === 'vezes') rep = { tipo: 'cada', n: 1, vezes: Math.min(6, Math.max(2, Number(v.vezesN) || 3)) };
  else if (tipo === 'dia') rep = { tipo: 'cada', n: 1 };
  else if (tipo === 'cada') rep = { tipo: 'cada', n: Math.max(2, Number(v.cadaN) || 2) };
  else if (tipo === 'semana') { const dias = [0, 1, 2, 3, 4, 5, 6].filter(i => v[`dia${i}`]); rep = { tipo: 'semana', dias: dias.length ? dias : [diaSem(v.data || hojeISO())] }; }
  else if (tipo === 'mes') rep = { tipo: 'mes', n: 1 };
  else if (tipo === 'mesdia') rep = { tipo: 'mes', n: 1, dia: Math.min(31, Math.max(1, Number(v.mesDia) || 1)) };
  const sub = []; for (let i = 0; i < 50; i++) if (v[`st${i}`] !== undefined) { if (v[`st${i}`].trim()) sub.push({ t: v[`st${i}`].trim(), f: !!v[`sf${i}`] }); }
  return { titulo: (v.titulo || '').trim(), comodo: v.comodo || '', notas: (v.notas || '').trim(), esperando: (v.esperando || '').trim(), quem: v.quem || 'casal', rodizio: !!v.rodizio, data: v.data || (rep ? (rep.tipo === 'semana' || rep.dia ? proxima({ rep }, somaDias(hojeISO(), -1)) : hojeISO()) : ''), hora: v.hora || '', rep, base: v.base || 'data', lembrar: !!v.lembrar, p: Number(v.p) || 4, etiquetas: String(v.etiquetas || '').split(/[\s,#]+/).map(x => x.trim().toLowerCase()).filter(Boolean), sub };
}
export function aoEnviar(f, v, { aposSalvar, render, aviso }) {
  if (f.dataset.tfMsg !== undefined) {
    const txt = (v.txt || '').trim(); if (!txt) return true;
    D.salvarVida({ tipo: 'tf-msg', txt: txt.slice(0, 2000), por: eu(), em: Date.now() });
    D.salvarLocal({ chatVistoEm: Date.now() });
    aposSalvar();
    setTimeout(() => { const c = document.querySelector('[data-tf-msg-campo]'); c?.focus(); document.querySelector('.tf-msgs li:last-child')?.scrollIntoView({ block: 'nearest' }); }, 60);
    return true;
  }
  if (f.dataset.tfCriar !== undefined) {
    const titulo = (v.titulo || '').trim(); if (!titulo) { aviso('Escreva qual é a tarefa'); return true; }
    const rep = repDe(v.freq, Number(v.diaSem), v.vezes);
    const ini = v.data || hojeISO();
    let data = ini;
    if (rep?.tipo === 'semana') { data = ini; let k = 0; while (diaSem(data) !== rep.dias[0] && k++ < 7) data = somaDias(data, 1); }
    const t = criar({ titulo, comodo: f.dataset.tfCriar, quem: v.quem || 'casal', rodizio: !!v.rodizio, rep, data, hora: v.hora || (rep?.vezes ? horariosDe(rep)[0] : ''), etiquetas: ['casa'] });
    if (v.jaFeita) concluir(t.id);
    criando = ''; NV.marcar('tarefas');
    aposSalvar(`Tarefa criada para ${nomeQuem(v.quem || 'casal')} ✅`); return true;
  }
  if (f.dataset.tfRapida !== undefined) {
    const txt = (v.frase || '').trim(); if (!txt) return true;
    const r = lerFrase(txt); if (!r.titulo) { aviso('Escreva o que precisa ser feito'); return true; }
    const { auto, ...dados } = r; dados.comodo = comodoAberto || adivinharComodo(r.titulo); criar({ ...dados, quem: r.quem || (r.rodizio ? eu() : 'casal') });
    NV.marcar('tarefas'); aposSalvar(`Tarefa criada${r.data ? ` para ${diffDias(hojeISO(), r.data) === 0 ? 'hoje' : dataCurta(r.data)}` : ''} ✅`);
    setTimeout(() => document.querySelector('[data-tf-frase]')?.focus(), 60); return true;
  }
  if (f.dataset.tfForm) {
    const t = lerForm(f); if (!t.titulo) return true;
    if (f.dataset.tfForm === 'nova') criar(t); else D.salvarVida({ id: f.dataset.tfForm, ...t });
    editando = null; rascunho = null; aposSalvar(f.dataset.tfForm === 'nova' ? 'Tarefa criada ✅' : 'Tarefa salva'); return true;
  }
  return false;
}
export function aoMudar(el) {
  if (el.dataset?.tfFreq !== undefined) { const f = el.closest('form'); f.querySelector('.tf-dia-sem').hidden = el.value !== 'semana'; f.querySelector('.tf-vezes').hidden = el.value !== 'vezes'; return true; }
  if (el.dataset?.tfRep !== undefined) {
    const f = el.closest('form'); const v = el.value;
    f.querySelectorAll('[data-tf-op]').forEach(d => { d.hidden = !(d.dataset.tfOp === v || (d.dataset.tfOp === 'base' && v)); });
    return true;
  }
  return false;
}
// Prévia ao vivo do que a frase vai virar
export function aoDigitar(el) {
  if (el.dataset?.tfFrase === undefined) return false;
  const box = document.querySelector('[data-tf-previa]'); if (!box) return true;
  const txt = el.value.trim(); if (!txt) { box.innerHTML = ''; return true; }
  const r = lerFrase(txt); const c = [];
  if (r.data) c.push(`📅 ${diffDias(hojeISO(), r.data) === 0 ? 'hoje' : diffDias(hojeISO(), r.data) === 1 ? 'amanhã' : dataCurta(r.data)}${r.hora ? ` ${r.hora}` : ''}`);
  if (r.rep) c.push(`🔁 ${textoRep(r.rep)}`);
  if (r.quem) c.push(`👤 ${nomeQuem(r.quem)}`);
  if (r.rodizio) c.push('🔄 rodízio');
  if (r.p < 4 || r.auto.includes('prioridade')) c.push(`🚩 ${PRIO[r.p][0]}`);
  if (r.esperando) c.push(`⏳ ${r.esperando.toLowerCase()}`);
  if (r.sub.length) c.push(`☑ ${r.sub.length} passos`);
  r.etiquetas.forEach(x => c.push(`#${x}`));
  box.innerHTML = c.length ? `<span class="tf-prev-tit">${e(r.titulo || '…')}</span>${c.map(x => `<span>${e(x)}</span>`).join('')}` : '';
  return true;
}

// ---------- Agenda: todas as datas das tarefas pendentes entre de e ate ----------
export function ocorrenciasTarefas(de, ate) {
  const h = hojeISO(); const out = [];
  for (const t of tarefas()) {
    if (t.feito || !t.data) continue;
    let d = t.data; let k = 0;
    while (d && d <= ate && k < 400) { if (d >= de) out.push({ id: t.id, titulo: t.titulo, data: d, hora: t.hora, quem: t.quem || 'casal', atrasada: d < h }); if (!t.rep) break; d = proxima(t, d); k++; }
  }
  return out;
}
// Tarefa vira evento da agenda (e sai da lista de tarefas)
export function virarEvento(id) {
  const t = D.vidaItem(id); if (!t) return null;
  const ini = t.hora || ''; const [hh, mm] = ini ? ini.split(':').map(Number) : [0, 0];
  const fim = ini ? `${String(Math.min(23, hh + 1)).padStart(2, '0')}:${String(mm).padStart(2, '0')}` : '';
  const REP = { 1: 'dia', 7: 'semana', 14: '2semanas' };
  const repetir = !t.rep ? 'nao' : t.rep.tipo === 'cada' && REP[t.rep.n] ? REP[t.rep.n] : t.rep.tipo === 'mes' && t.rep.n === 1 && !t.rep.dia ? 'mes' : t.rep.tipo === 'mes' && t.rep.n === 12 ? 'ano' : 'nao';
  const ev = D.salvarVida({ tipo: 'evento', titulo: t.titulo, emoji: '✅', quem: t.quem === 'casal' ? 'familia' : t.quem, diaTodo: !ini, data: t.data || hojeISO(), dataFim: '', ini, fim, categoria: '', confirmar: false, local: '', endereco: '', lembretes: ini ? [30] : [], repetir, repetirAte: '', notas: [t.notas, t.esperando && `Esperando: ${t.esperando.toLowerCase()}`, ...(t.sub || []).map(s => `${s.f ? '☑' : '☐'} ${s.t}`)].filter(Boolean).join('\n'), criadoPor: eu(), criadoEm: Date.now() });
  D.removerVida(id);
  return ev;
}

// ---------- Lembretes (usado por lembretes.js) ----------
export function paraLembretes(q, dias = 7) {
  const h = hojeISO(); const lim = somaDias(h, dias); const out = [];
  for (const t of tarefas()) {
    if (t.feito || !t.data || t.lembrar === false) continue;
    if (!(t.quem === q || t.quem === 'casal')) continue;
    if (t.rep?.vezes > 1) { if (t.data >= h && t.data <= lim) out.push({ id: t.id, titulo: t.titulo, data: t.data, hora: t.hora || horariosDe(t.rep)[0] }); continue; }
    let d = t.data; let k = 0;
    while (d && d <= lim && k < 10) { if (d >= h) out.push({ id: t.id, titulo: t.titulo, data: d, hora: t.hora }); if (!t.rep) break; d = proxima(t, d); k++; }
  }
  return out;
}
