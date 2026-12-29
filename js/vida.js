// Aba Vida: o que não é dinheiro. Treino, alimentação (receita da médica e cardápio) e ciclo.
// Cada registro sincroniza entre os dois celulares (D.salvarVida). Novos módulos entram em MODULOS.
import * as D from './dados.js?v=1.31.0';
import { hojeISO, somaDias, somaMeses, diffDias, dataCurta, escapar as e, partes } from './util.js?v=1.31.0';
import { icone } from './icones.js?v=1.31.0';
import * as EX from './exercicios.js?v=1.31.0';
import * as PL from './planos.js?v=1.31.0';
import * as NV from './novidades.js?v=1.31.0';
import * as RPG from './rpg.js?v=1.31.0';
import * as CA from './cardapios.js?v=1.31.0';
import * as FE from './festivo.js?v=1.31.0';
import * as AG from './agenda.js?v=1.31.0';
import * as KC from './calorias.js?v=1.31.0';
import * as PR from './precos.js?v=1.31.0';

let sub = '';           // '' (início) | 'treino' | 'alimentacao' | 'ciclo'
let modoCardapio = 'ver'; // 'ver' | 'editar' | 'novo'
let editandoReceita = false;
let editandoTreino = null;
let timer = null;       // { fim, total } do descanso
let tickTimer = null;

const SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const SEMANA_LONGA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export const REFEICOES = [['cafe', 'Café da manhã'], ['colacao', 'Colação'], ['almoco', 'Almoço'], ['lanche', 'Lanche'], ['lanche2', 'Lanche II'], ['jantar', 'Jantar'], ['ceia', 'Ceia']];
const EXTRAS = ['colacao', 'lanche2', 'ceia'];   // só aparecem para quem usa (ex.: dieta da nutricionista)
let mostrarExtras = false;
const REF_EM = { cafe: '☕', colacao: '🍎', almoco: '🍽️', lanche: '🍐', lanche2: '🥪', jantar: '🌙', ceia: '🥛' };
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
// Como ela está no dia (mesmas opções do app que ela usava, cada grupo num cartão)
const MARCAS = [
  { g: 'Sexo e libido', em: '💗', cor: 'rosa', itens: ['Não fiz sexo', 'Sexo com proteção', 'Sexo sem proteção', 'Sexo oral', 'Sexo anal', 'Masturbação', 'Toque sensual', 'Brinquedos sexuais', 'Orgasmo', 'Libido alta', 'Libido neutra', 'Libido baixa'] },
  { g: 'Humor', em: '😊', cor: 'amarelo', itens: ['Calma', 'Feliz', 'Energética', 'Alegre', 'Mudanças de humor', 'Irritada', 'Triste', 'Ansiosa', 'Desanimada', 'Culpada', 'Pensamentos obsessivos', 'Pouca energia', 'Apática', 'Confusa', 'Muito autocrítica'] },
  { g: 'Sintomas', em: '🩹', cor: 'vermelho', itens: ['Está tudo bem', 'Cólicas', 'Seios sensíveis', 'Dor de cabeça', 'Acne', 'Dor nas costas', 'Fadiga', 'Desejos', 'Insônia', 'Dor abdominal', 'Coceira vaginal', 'Ressecamento vaginal', 'Queda de cabelo'] },
  { g: 'Secreção vaginal', em: '💧', cor: 'roxo', itens: ['Sem secreção', 'Pastosa', 'Aquosa', 'Viscosa', 'Clara de ovo', 'Sangramento de escape', 'Corrimento incomum', 'Branca grumosa', 'Cinza'] },
  { g: 'Digestão e fezes', em: '🌀', cor: 'laranja', itens: ['Náusea', 'Inchaço', 'Prisão de ventre', 'Diarreia'] },
  { g: 'Testes de gravidez', em: '🧪', cor: 'cinza', itens: ['Gravidez: não fiz teste', 'Gravidez: positivo', 'Gravidez: negativo', 'Gravidez: linha fraca'] },
  { g: 'Testes de ovulação', em: '🥚', cor: 'azul', itens: ['Ovulação: não fiz teste', 'Ovulação: positivo', 'Ovulação: negativo', 'Ovulação: meu método'] },
  { g: 'Atividade física', em: '🏃‍♀️', cor: 'verde', itens: ['Não me exercitei', 'Ioga', 'Academia', 'Aeróbica e dança', 'Natação', 'Esportes de equipe', 'Corrida', 'Ciclismo', 'Caminhada'] },
  { g: 'Remédios', em: '💊', cor: 'azul', itens: ['Tomei a levotiroxina', 'Tomei pontualmente', 'Tomei a pílula de ontem', 'Outro remédio'] },
  { g: 'Outros', em: '✨', cor: 'amarelo', itens: ['Viagem', 'Estresse', 'Meditação', 'Registros em diário', 'Exercícios de Kegel', 'Exercícios de respiração', 'Doença ou ferimento', 'Álcool'] },
];
const diaReg = data => D.vidaItem(`v-dia-${data}`);

// ---------- telas ----------
export const subAtual = () => sub;
export const internaAtual = () => sub === 'treino' ? subTreino : sub === 'alimentacao' ? subComida : sub === 'ciclo' ? subCiclo : '';
// Usado pelos lembretes (notificações)
export function adicionarAgua(q, ml, data = hojeISO()) {
  const r = corpoDe(q, data);
  D.salvarVida({ ...r, id: `v-corpo-${q}-${data}`, tipo: 'corpo', quem: q, data, agua: Math.max(0, (r.agua || 0) + ml) });
}
export const aguaDoDia = (q, data = hojeISO()) => corpoDe(q, data).agua || 0;
// Pela notificação: "já foram N garrafas" (nunca diminui o que já estava anotado)
export function definirGarrafas(q, n, data = hojeISO()) {
  const r = corpoDe(q, data); const ml = n * metaAgua(q).garrafa;
  D.salvarVida({ ...r, id: `v-corpo-${q}-${data}`, tipo: 'corpo', quem: q, data, agua: Math.max(r.agua || 0, ml) });
}
// Meta de água de cada um (sincroniza entre os celulares). Padrão: 3 L em garrafas de 1 L.
export function metaAgua(q) {
  const m = D.vidaItem(`v-agua-meta-${q}`) || {};
  const litros = Number(m.litros) || 3, garrafa = Number(m.garrafa) || 1000;
  return { litros, garrafa, ml: Math.round(litros * 1000), garrafas: Math.max(1, Math.ceil(litros * 1000 / garrafa)) };
}
const fmtL = ml => `${(ml / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} L`;
const nomeGarrafa = ml => ml >= 1000 ? fmtL(ml) : `${ml} ml`;
export const treinosDoDia = (q, data) => (D.vidaItem('v-treinos')?.itens || []).filter(t => t.dias?.includes(diaSemana(data)) && ((t.quem || 'casal') === q || (t.quem || 'casal') === 'casal'));
export const cardapioConfirmado = (q, seg) => !!D.vidaItem(idDe('v-cardapios', q))?.confirmadas?.[seg];
export const comprasPendentes = () => doTipo('compra').filter(x => !x.feito).length;
export function irPara(subtela, interna) { sub = subtela; if (subtela === 'treino' && interna) subTreino = interna; if (subtela === 'alimentacao' && interna) subComida = interna; if (subtela === 'ciclo' && interna) subCiclo = interna; }
export const resumoRefeicao = t => { const r = String(t || '').replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').split(';').map(z => z.trim()).filter(Boolean).join(' · '); return r.length > 110 ? `${r.slice(0, 107).replace(/\s\S*$/, '')}…` : r; };
export function irSub(x) { sub = x; editandoTreino = null; }

export function tela() {
  if (sub === 'treino') NV.marcar(NOVO_SUB[`treino|${subTreino}`]);
  if (sub === 'alimentacao') NV.marcar(NOVO_SUB[`comida|${subComida}`]);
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
  const card = cardapioDaSemana(eu, segundaDe(h))?.ref || cardapioDaSemana('casal', segundaDe(h))?.ref || {};
  const temCard = REFEICOES.some(([k]) => card[k]);
  const compras = doTipo('compra').filter(x => !x.feito).length;
  return `
  ${FE.faixa(FE.temaEfetivo())}
  <div class="ola"><p>Para além do dinheiro</p><h1>Vida a dois ${({ natal: '🎄', advento: '🕯️', anonovo: '🎆', pascoa: '✝️', namorados: '💘', junina: '🌽', neon: '🌆', magia: '🏰' })[FE.temaEfetivo()] || '🌱'}</h1></div>
  ${FE.temaEfetivo() === 'advento' ? FE.cartaoCalendario() : ''}
  ${AG.cartaoHoje()}

  <section class="cartao hoje-vida">
    <h2>${icone('calendario', 'tit')} Hoje, ${SEMANA_LONGA[ds]}</h2>
    <ul class="lista">
      <li data-vida="treino"><span class="bola c-laranja">${icone('raio')}</span><div class="info"><b>Treino</b><small>${treinosHoje.length ? treinosHoje.map(t => `${e(t.nome)} (${e(nomeVisao(t.quem || 'casal'))})`).join(', ') : 'Nada planejado para hoje'}</small></div></li>
      <li data-vida="alimentacao"><span class="bola c-verde">${icone('talheres')}</span><div class="info"><b>Cardápio${temCard && eu !== 'casal' && KC.kcalDia(card, eu).total ? ` <em class="kcal-mini">≈ ${KC.kcalDia(card, eu).total.toLocaleString('pt-BR')} kcal</em>` : ''}</b><small>${temCard ? e([card.almoco && `Almoço: ${curto(card.almoco)}`, card.jantar && `Jantar: ${curto(card.jantar)}`].filter(Boolean).join(' · ') || 'ver o dia') : 'Ainda sem cardápio para hoje'}</small></div></li>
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
      <div class="cabeca-lista ex-cab" data-ex-abrir="s|${i}">${EX.animacao(EX.acharExercicio(ex.nome), 'mini')}<h2>${e(ex.nome)}</h2><span class="sub">${ex.series.length}×${e(ex.alvo || '—')} ${exAberto === `s|${i}` ? '▴' : '▾'}</span></div>
      ${exAberto === `s|${i}` ? EX.detalhe(EX.acharExercicio(ex.nome), ex.nome) : ''}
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
  ${subAbas('treino', [['planilha', 'Treinos'], ['sugestoes', 'Sugestões'], ['corpo', 'Corpo'], ['evolucao', 'Evolução'], ['historico', 'Histórico']], subTreino)}
  ${subTreino === 'sugestoes' ? blocoSugestoes(pv) : subTreino === 'corpo' ? blocoCorpo(pv) : subTreino === 'evolucao' ? blocoRPG(pv) + (blocoEvolucao(pv) || '<section class="cartao"><p class="vazio">O gráfico das cargas aparece depois do primeiro treino com pesos anotados.</p></section>') : subTreino === 'historico' ? (blocoHistorico(pv) || '<section class="cartao"><p class="vazio">Nenhum treino feito ainda.</p></section>') : `
  ${aberta ? `<button class="aviso-sessao" data-sessao="voltar">▶ Treino em andamento: <b>${e(aberta.nomeTreino)}</b> (${e(D.nomeDe(aberta.quem))}). Toque para continuar.</button>` : ''}
  <section class="cartao">
    <h2>Últimos 7 dias</h2>
    <table class="semana-treino"><tr><td></td>${ultimos7.map(d => `<th>${SEMANA[diaSemana(d)][0]}<small>${partes(d).d}</small></th>`).join('')}<td></td></tr>
      ${quemPode(pv).map(([q, nome]) => { const n = ultimos7.filter(d => feitos.some(f => f.quem === q && f.data === d)).length; return `<tr><td class="quem">${e(nome)}</td>${ultimos7.map(d => `<td>${feitos.some(f => f.quem === q && f.data === d) ? '<i class="ok">●</i>' : '<i>○</i>'}</td>`).join('')}<td class="n">${n}x</td></tr>`; }).join('')}
    </table>
  </section>

  ${itens.length ? '' : `<p class="vazio" style="margin:4px 0 14px">Nenhum treino ${pv === 'casal' ? 'dos dois juntos' : `de ${e(nomeVisao(pv))}`} ainda.</p>`}
  ${itens.map(t => {
    if (editandoTreino === t.id) return formTreino(t);
    const hoje = t.dias?.includes(ds);
    const quem = t.quem === 'casal' ? pessoas() : pessoas().filter(([q]) => q === t.quem);
    return `<section class="cartao treino ${hoje ? 'de-hoje' : ''}">
      <div class="cabeca-lista"><h2>${e(t.nome)}</h2><button class="chip" data-treino-editar="${e(t.id)}">editar</button></div>
      <p class="sub" style="margin:-6px 0 8px">${(t.dias || []).map(d => SEMANA[d]).join(', ') || 'sem dia fixo'} · ${t.quem === 'casal' ? 'os dois' : e(D.nomeDe(t.quem))}${hoje ? ' · <b>é hoje!</b>' : ''}</p>
      ${t.exercicios ? `<ul class="exercicios">${t.exercicios.split('\n').filter(x => x.trim()).map(lerExercicio).map((ex, ix) => {
        const us = quem.map(([q, n]) => { const u = ultimaVez(q, ex.nome); return u ? `${e(n)}: ${kgTxt(Math.max(...u.series.map(z => num(z.kg))))}` : ''; }).filter(Boolean).join(' · ');
        const cat = EX.acharExercicio(ex.nome); const ab = exAberto === `${t.id}|${ix}`;
        return `<li class="ex-li ${ab ? 'aberto' : ''}" data-ex-abrir="${e(t.id)}|${ix}">${EX.animacao(cat, 'mini')}<div class="ex-txt"><b>${e(ex.nome)}</b> <span class="sub">${ex.series}×${e(ex.reps || '—')}</span>${us ? `<small>${us}</small>` : ''}</div><span class="ex-seta">${ab ? '▴' : '▾'}</span></li>${ab ? `<li class="ex-det">${EX.detalhe(cat, ex.nome)}</li>` : ''}`; }).join('')}</ul>` : ''}
      <div class="btns" style="margin:10px 0 0">${quem.map(([q, nome]) => { const feito = feitos.find(f => f.quem === q && f.data === h && f.treino === t.id); return feito
        ? `<button class="chip feito" ${feito.tipo === 'treino-feito' ? `data-treino-desfazer="${e(feito.id)}"` : ''}>✓ ${e(nome)} treinou</button>`
        : `<button class="btn pequeno" data-treino-comecar="${e(t.id)}" data-quem="${q}">▶ ${e(nome)}: começar</button>`; }).join('')}</div>
    </section>`;
  }).join('')}

  ${editandoTreino === 'novo' ? formTreino(ed) : `<button class="btn largo" data-treino-editar="novo" style="margin-bottom:14px">+ Novo treino ${pv === 'casal' ? 'dos dois' : `de ${e(nomeVisao(pv))}`}</button>`}
  <p class="dica" style="margin:12px 2px">Quer uma planilha pronta (AB, ABC, ABCD)? Veja em <b>Sugestões</b>. Depois de usar, dá para editar tudo aqui.</p>`}`;
}

let exAberto = null;
let diaCorpo = null;

// ---------- Sugestões de planilha ----------
const perfilDe = q => ({ ...PL.PADRAO[q], ...(D.vidaItem(`v-perfil-${q}`)?.respostas || {}) });
function blocoSugestoes(pv) {
  const r = perfilDe(pv); const respondido = !!D.vidaItem(`v-perfil-${pv}`);
  const plano = PL.gerarPlano(r, pv);
  return `
  <section class="cartao">
    <h2>🧭 Perguntas para adaptar ${pv === 'casal' ? 'o treino de vocês' : `o treino de ${e(nomeVisao(pv))}`}</h2>
    <p class="sub" style="margin:-4px 0 10px">${respondido ? 'Mude qualquer resposta e a planilha abaixo se ajusta na hora.' : 'Já deixei respostas iniciais pelo que sei de vocês. Confiram e mudem o que não bater.'}</p>
    ${PL.PERGUNTAS.filter(q => pv !== 'casal' || q.k !== 'dias' || true).map(q => `<p class="grupo-marcas">${q.t}</p><div class="marcas" style="margin-bottom:8px">${q.op.map(([v, n]) => {
      const on = q.multi ? (r[q.k] || []).includes(v) : String(r[q.k]) === v;
      return `<button class="marca ${on ? 'ativa' : ''}" style="--cor:var(--c-verde)" data-resp="${q.k}|${v}">${on ? '✓ ' : ''}${n}</button>`; }).join('')}</div>`).join('')}
  </section>
  <div class="sem-cartao"><h2>📋 Planilha sugerida</h2></div>
  ${plano.map(t => `<section class="cartao treino">
    <div class="cabeca-lista"><h2>${e(t.nome)}</h2><span class="sub">${t.dias.map(d => SEMANA[d]).join(', ')}</span></div>
    <p class="sub" style="margin:-6px 0 8px">${e(t.porque)}</p>
    <ul class="exercicios">${t.exercicios.split('\n').map(lerExercicio).map(ex => `<li class="ex-li">${EX.animacao(EX.acharExercicio(ex.nome), 'mini')}<div class="ex-txt"><b>${e(ex.nome)}</b> <span class="sub">${ex.series}×${e(ex.reps)}</span></div></li>`).join('')}</ul>
  </section>`).join('')}
  <button class="btn largo" data-usar-plano="1" style="margin-bottom:14px">Usar esta planilha ${pv === 'casal' ? 'para os dois' : `para ${e(nomeVisao(pv))}`}</button>
  <section class="cartao">
    <h2>💡 Dicas para dar certo</h2>
    <ul class="dicas-saude">${PL.dicas(r, pv, condicoes()).map(x => `<li>${e(x)}</li>`).join('')}</ul>
  </section>
  <section class="cartao">
    <h2>📚 De onde vêm as sugestões</h2>
    <ul class="dicas-saude">
      <li><b>OMS (2020):</b> adultos devem somar de 150 a 300 minutos de atividade moderada por semana e fazer fortalecimento muscular em 2 dias ou mais.</li>
      <li><b>Colégio Americano de Medicina do Esporte (ACSM):</b> quem está começando rende bem com 1 a 3 séries de 8 a 12 repetições, 2 a 3 vezes por semana, subindo a carga aos poucos.</li>
      <li><b>Diretriz internacional de SOP (2023):</b> aeróbico e força em 2 dias não seguidos, e cerca de 250 minutos por semana para ajudar no peso.</li>
    </ul>
    <p class="dica" style="margin-bottom:0">São planilhas gerais montadas a partir desses princípios, não uma prescrição feita para vocês. O ideal é mostrar para um educador físico na academia e, no caso da ${e(D.nomeDe('b'))}, ter a liberação da médica.</p>
  </section>`;
}

// ---------- Corpo: água, peso, temperatura e notas ----------
const corpoDe = (q, d) => {
  const c = D.vidaItem(`v-corpo-${q}-${d}`);
  if (c) return c;
  const v = q === 'b' ? diaReg(d) : null;   // anotações antigas, feitas na aba Ciclo
  return v ? { agua: v.agua, peso: v.peso, temp: v.temp, nota: v.nota } : {};
};
const MEDIDAS = [['cintura', 'Cintura'], ['abdomen', 'Abdômen'], ['quadril', 'Quadril'], ['peito', 'Peito'], ['braco', 'Braço'], ['coxa', 'Coxa'], ['panturrilha', 'Panturrilha']];
function blocoMedidas(pv, r) {
  const hist = doTipo('corpo').filter(x => x.quem === pv && x.medidas && Object.values(x.medidas).some(Boolean)).sort((a, b) => (a.data < b.data ? -1 : 1));
  const fmt = n => `${Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} cm`;
  const linhas = MEDIDAS.map(([k, n]) => { const vs = hist.filter(x => x.medidas[k]).map(x => ({ data: x.data, v: Number(x.medidas[k]) })); return { k, n, vs }; }).filter(l => l.vs.length);
  return `<section class="cartao grupo-card">
    <div class="grupo-cab"><span class="bola c-roxo">📐</span><h2>Medidas</h2></div>
    <p class="sub" style="margin:-4px 0 10px">Com fita métrica, no mesmo horário, a cada 2 a 4 semanas. A cintura mostra a perda de gordura mesmo quando a balança não mexe.</p>
    <form data-vida-form="medidas" autocomplete="off">
      <div class="linha l-3">${MEDIDAS.map(([k, n]) => `<div><label>${n} (cm)</label><input name="${k}" inputmode="decimal" value="${e(r.medidas?.[k] ?? '')}" placeholder="—"></div>`).join('')}</div>
      <button class="btn largo">Salvar medidas</button>
    </form>
    ${linhas.length ? `<table class="tab-medidas"><tr><th></th><th>Início</th><th>Agora</th><th>Mudou</th></tr>${linhas.map(({ n, vs }) => { const d = vs[vs.length - 1].v - vs[0].v; return `<tr><td>${n}</td><td>${fmt(vs[0].v)}<small>${dataCurta(vs[0].data)}</small></td><td><b>${fmt(vs[vs.length - 1].v)}</b><small>${dataCurta(vs[vs.length - 1].data)}</small></td><td class="${d < 0 ? 'pos' : d > 0 ? 'neg' : ''}">${vs.length > 1 ? `${d > 0 ? '+' : ''}${d.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}` : '—'}</td></tr>`; }).join('')}</table>
    ${pv === 'b' && linhas.find(l => l.k === 'cintura') && linhas.find(l => l.k === 'quadril') ? (() => { const c = linhas.find(l => l.k === 'cintura').vs.at(-1).v, q = linhas.find(l => l.k === 'quadril').vs.at(-1).v; return `<p class="dica" style="margin:8px 0 0">Relação cintura/quadril: <b>${(c / q).toFixed(2).replace('.', ',')}</b> (a OMS usa 0,85 como referência para mulheres).</p>`; })() : ''}` : ''}
  </section>`;
}
function blocoCorpo(pv) {
  if (pv === 'casal') return `<section class="cartao"><p class="vazio" style="margin-bottom:10px">Água, peso e notas são de cada um.</p><div class="btns" style="justify-content:center;margin:0">${pessoas().map(([q, n]) => `<button class="btn contorno" data-pessoa-vida="${q}">${e(n)}</button>`).join('')}</div></section>`;
  const h = hojeISO(); const d = diaCorpo || h; const r = corpoDe(pv, d);
  const pesos = doTipo('corpo').filter(x => x.quem === pv && x.peso).map(x => ({ data: x.data, peso: x.peso }));
  if (pv === 'b') for (const v of doTipo('dia')) if (v.peso && !pesos.some(p => p.data === v.data)) pesos.push({ data: v.data, peso: v.peso });
  pesos.sort((a, b) => (a.data < b.data ? -1 : 1));
  const max = Math.max(...pesos.map(p => p.peso)), min = Math.min(...pesos.map(p => p.peso));
  return `
  <div class="data-nav"><button data-corpo-nav="-1">‹</button><div><b>${d === h ? 'Hoje' : dataCurta(d)}</b><small>${e(nomeVisao(pv))}</small></div><button data-corpo-nav="1" ${d >= h ? 'disabled' : ''}>›</button></div>
  <section class="cartao grupo-card">
    <div class="grupo-cab"><span class="bola c-azul">💧</span><h2>Água</h2></div>
    ${blocoGarrafas(pv, r.agua || 0)}
  </section>
  <section class="cartao grupo-card">
    <div class="grupo-cab"><span class="bola c-cinza">📏</span><h2>Peso${pv === 'b' ? ', temperatura' : ''} e notas</h2></div>
    <form data-vida-form="corpo" autocomplete="off">
      <div class="linha ${pv === 'b' ? 'l-2' : ''}">
        <div><label>Peso (kg)</label><input name="peso" inputmode="decimal" value="${e(r.peso ?? '')}" placeholder="—"></div>
        ${pv === 'b' ? `<div><label>Temperatura basal (°C)</label><input name="temp" inputmode="decimal" value="${e(r.temp ?? '')}" placeholder="—"></div>` : ''}
      </div>
      <div class="linha"><div><label>Notas</label><textarea name="nota" rows="2" placeholder="Como foi o dia, o treino, o sono...">${e(r.nota || '')}</textarea></div></div>
      <button class="btn largo">Salvar</button>
    </form>
  </section>
  ${blocoMedidas(pv, r)}
  <section class="cartao grupo-card">
    <div class="grupo-cab"><span class="bola c-verde">📉</span><h2>Evolução do peso</h2></div>
    ${pesos.length ? `
    <div class="kpis" style="margin-bottom:10px">
      <div class="kpi"><small>Atual</small><strong>${pesos[pesos.length - 1].peso.toLocaleString('pt-BR')} kg</strong></div>
      <div class="kpi"><small>Início</small><strong>${pesos[0].peso.toLocaleString('pt-BR')} kg</strong></div>
      <div class="kpi"><small>Diferença</small><strong>${(pesos[pesos.length - 1].peso - pesos[0].peso).toLocaleString('pt-BR', { maximumFractionDigits: 1, signDisplay: 'exceptZero' })} kg</strong></div>
    </div>
    ${pesos.length > 1 ? `<div class="ev-barras grande">${pesos.slice(-16).map(p => `<i style="height:${max === min ? 60 : Math.round(25 + (p.peso - min) / (max - min) * 75)}%" title="${dataCurta(p.data)}: ${p.peso} kg"></i>`).join('')}</div>` : ''}
    <ul class="lista">${pesos.slice(-5).reverse().map(p => `<li><div class="info"><b>${p.peso.toLocaleString('pt-BR')} kg</b><small>${dataCurta(p.data)} de ${p.data.slice(0, 4)}</small></div></li>`).join('')}</ul>` : '<p class="vazio">Anote o peso acima para ver a evolução. Uma vez por semana, no mesmo horário, já basta.</p>'}
  </section>`;
}

const linhaEx = (ex = { nome: '', series: 3, reps: '12' }) => `<div class="ex-row">
  <input class="ex-nome" list="lista-ex" value="${e(ex.nome)}" placeholder="Exercício">
  <input class="ex-num" inputmode="numeric" value="${e(ex.series)}" aria-label="Séries"><span>×</span>
  <input class="ex-num" value="${e(ex.reps)}" aria-label="Repetições">
  <button type="button" class="ex-bt" data-ex-row="cima" aria-label="Subir">↑</button><button type="button" class="ex-bt" data-ex-row="tirar" aria-label="Tirar">✕</button>
</div>`;
function formTreino(t) {
  const exs = (t.exercicios || '').split('\n').filter(x => x.trim()).map(lerExercicio);
  const grupos = [...new Set(EX.CATALOGO.map(c => c.grupo))];
  return `<section class="cartao editor-treino" id="editorTreino"><h2>${t.id ? `Editar ${e(t.nome)}` : 'Novo treino'}</h2>
    <form data-vida-form="treino" autocomplete="off">
      <input type="hidden" name="id" value="${e(t.id || '')}">
      <div class="linha l-2">
        <div><label>Nome</label><input name="nome" value="${e(t.nome || '')}" placeholder="Ex.: Treino A: peito" required></div>
        <div><label>De quem</label><select name="quem">${[['casal', 'Os dois'], ...pessoas()].map(([q, n]) => `<option value="${q}" ${(t.quem || 'casal') === q ? 'selected' : ''}>${e(n)}</option>`).join('')}</select></div>
      </div>
      <label>Dias da semana</label>
      <div class="dias-semana">${SEMANA.map((d, i) => `<label><input type="checkbox" name="dia" value="${i}" ${t.dias?.includes(i) ? 'checked' : ''}><span>${d}</span></label>`).join('')}</div>
      <label style="margin-top:12px">Exercícios <small class="sub">(nome, séries × repetições)</small></label>
      <div class="ex-rows">${(exs.length ? exs : [undefined]).map(x => linhaEx(x)).join('')}</div>
      <datalist id="lista-ex">${EX.CATALOGO.map(c => `<option value="${e(c.nome)}">`).join('')}</datalist>
      <div class="btns" style="margin:8px 0 6px"><button type="button" class="btn pequeno contorno" data-ex-row="mais">+ exercício</button>
        <select class="ex-grupo" data-ex-grupo><option value="">+ do catálogo por grupo…</option>${grupos.map(g => `<optgroup label="${e(g)}">${EX.CATALOGO.filter(c => c.grupo === g).map(c => `<option value="${e(c.nome)}">${e(c.nome)}</option>`).join('')}</optgroup>`).join('')}</select></div>
      <div class="btns" style="margin:10px 0 0"><button class="btn">Salvar</button>${t.id ? `<button type="button" class="btn perigo" data-treino-apagar="${e(t.id)}">Apagar</button>` : ''}<button type="button" class="btn contorno" data-treino-editar="">Cancelar</button></div>
    </form></section>`;
}

const AVATAR = { a: '🛡️', b: '⚔️' };
function blocoRPG(pv) {
  const eu = D.get().local.eu || 'a'; const outro = eu === 'a' ? 'b' : 'a';
  const fichas = pessoas().map(([q]) => RPG.ficha(q));
  const foco = RPG.ficha(pv === 'casal' ? eu : pv);
  const des = RPG.desafioDa(segundaDe(hojeISO()));
  const recebida = RPG.forcasRecebidas(eu)[0];
  return `
  ${recebida && recebida.data >= somaDias(hojeISO(), -2) ? `<div class="forca-recebida">💌 <span><b>${e(D.nomeDe(recebida.de))}</b> mandou: “${e(recebida.msg)}”</span></div>` : ''}
  <div class="rpg-herois">${fichas.map(f => `<section class="cartao rpg-h ${f.q === (pv === 'casal' ? eu : pv) ? 'foco' : ''}">
    <div class="rpg-h-av">${AVATAR[f.q]}<b class="rpg-h-nv">${f.nivel}</b></div>
    <strong>${e(D.nomeDe(f.q))}</strong><small>${f.titulo} · nível ${f.nivel}</small>
    <div class="xp-barra"><i style="width:${Math.round(f.noNivel / f.custo * 100)}%"></i></div>
    <small class="xp-txt">${f.noNivel} / ${f.custo} XP</small>
    <div class="rpg-h-stats"><span title="Semanas seguidas batendo a meta">🔥 ${f.seq} ${f.seq === 1 ? 'semana' : 'semanas'}</span><span title="Treinos nesta semana">🏋️ ${f.semana}/${f.meta}</span></div>
  </section>`).join('')}</div>
  <button class="btn largo forca-btn" data-forca="1">💪 Mandar força para ${e(D.nomeDe(outro))}</button>
  <section class="cartao desafio ${des.feito ? 'ok' : ''}">
    <div class="cabeca-lista"><h2>⚔️ Desafio da semana</h2><span class="chip">+${RPG.XP.desafio} XP cada</span></div>
    <b class="des-t">${e(des.t)}</b><p class="sub" style="margin:2px 0 10px">${e(des.desc)} Só vale quando os dois cumprem.</p>
    ${pessoas().map(([q, n]) => `<div class="des-linha"><span>${e(n)}</span><div class="xp-barra"><i style="width:${Math.round(des.prog[q] / des.meta * 100)}%"></i></div><b>${des.prog[q]}/${des.meta}</b></div>`).join('')}
    ${des.feito ? '<p class="des-feito">🎉 Desafio cumprido! Os dois ganharam o bônus.</p>' : `<p class="dica" style="margin:8px 0 0">Termina no domingo, ${dataCurta(somaDias(des.seg, 6))}.</p>`}
  </section>
  <section class="cartao">
    <div class="cabeca-lista"><h2>🏆 Conquistas de ${e(D.nomeDe(foco.q))}</h2><span class="sub">${foco.conquistas.filter(c => c.ok).length}/${foco.conquistas.length}</span></div>
    <div class="conquistas">${foco.conquistas.map(c => `<div class="conq ${c.ok ? 'ok' : ''}" title="${e(c.d)}"><span>${c.ok ? c.em : '🔒'}</span><b>${e(c.t)}</b><small>${e(c.d)}</small></div>`).join('')}</div>
  </section>
  <section class="cartao">
    <h2>✨ Como ganhar XP</h2>
    <ul class="xp-regras"><li>Treino feito <b>+${RPG.XP.treino}</b></li><li>Todas as séries marcadas <b>+${RPG.XP.completo}</b></li><li>Recorde de carga <b>+${RPG.XP.recorde}</b></li><li>Dia batendo a meta de água <b>+${RPG.XP.agua}</b></li><li>Peso ou medidas na semana <b>+${RPG.XP.medida}</b></li><li>Desafio em dupla <b>+${RPG.XP.desafio}</b></li><li>Mandar força <b>+${RPG.XP.forca}</b> por dia</li></ul>
    ${foco.log.length ? `<p class="grupo-marcas" style="margin-top:12px">Últimos pontos de ${e(D.nomeDe(foco.q))}</p><ul class="lista">${foco.log.slice(0, 6).map(l => `<li><div class="info"><b>${e(l.motivo)}</b><small>${dataCurta(l.data)}</small></div><span class="xp-mais">+${l.n}</span></li>`).join('')}</ul>` : ''}
  </section>`;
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
// Total de calorias do dia, com a divisão por refeição numa barrinha
function cartaoKcal(pv, ref) {
  const d = KC.kcalDia(ref, pv); if (!d.total) return '';
  const partes = REFEICOES.filter(([k]) => d.porRef[k]?.kcal).map(([k, n]) => [k, n, d.porRef[k].kcal]);
  const soma = partes.reduce((s, x) => s + x[2], 0) || 1;
  const cores = ['#f59f00', '#82c91e', '#22b8cf', '#4c6ef5', '#be4bdb', '#f06595', '#ff922b'];
  return `<section class="cartao kcal-dia">
    <div class="kcal-topo"><div><small>Calorias do dia</small><b>≈ ${d.total.toLocaleString('pt-BR')} kcal</b></div><span class="kcal-quem">${e(nomeVisao(pv))}</span></div>
    <div class="kcal-barra">${partes.map(([k, , v], i) => `<i style="width:${(v / soma * 100).toFixed(1)}%;background:${cores[i % cores.length]}" title="${k}"></i>`).join('')}</div>
    <ul class="kcal-leg">${partes.map(([, n, v], i) => `<li><span style="background:${cores[i % cores.length]}"></span>${n} <b>${v.toLocaleString('pt-BR')}</b></li>`).join('')}</ul>
    <p class="dica" style="margin:8px 0 0">Estimativa pela Tabela TACO e medidas caseiras médias (colher, concha, pegador). Salada e temperos entram com pouco; óleo de preparo não entra. Para o número exato, vale confirmar com a nutricionista.</p>
  </section>`;
}
function itensRefeicao(t) {
  return String(t).split(';').map(x => x.trim()).filter(Boolean).map(x => {
    const q = (x.match(/\(([^)]*)\)/) || [])[1];
    const t2 = x.replace(/\s*\([^)]*\)/g, '');
    return `<span class="item-ref">${e(t2.charAt(0).toUpperCase() + t2.slice(1))}${q ? ` <small>${e(q)}</small>` : ''}</span>`;
  }).join('');
}
// ---------- Cardápio por semana ----------
// Cada cardápio vale para a semana inteira (segunda a domingo) e continua valendo
// nas semanas seguintes até que um novo cardápio comece.
export const segundaDe = d => somaDias(d, -((diaSemana(d) + 6) % 7));
const semanasDe = q => D.vidaItem(idDe('v-cardapios', q))?.semanas || {};
export function cardapioDaSemana(q, seg) {
  const ini = Object.keys(semanasDe(q)).filter(k => k <= seg).sort().pop();
  return ini ? { inicio: ini, ref: semanasDe(q)[ini] } : null;
}
let semanaVista = null;
const faixaSemana = seg => `${dataCurta(seg)} a ${dataCurta(somaDias(seg, 6))}`;

let faixaPreco = null;
const baseLucas = () => D.get().local.baseLucas || 'kamila';
const horariosDe = pv => ({ ...(CA.HORARIOS_PADRAO[pv] || CA.HORARIOS_PADRAO.a), ...(pv === (D.get().local.eu || 'a') ? D.get().local.lembretes?.horarios || {} : {}) });
const qtdRef = pv => Number((D.get().local.refeicoesDia || {})[pv]) || CA.REFEICOES_PADRAO[pv] || 7;
function sugestaoDe(pv, seg, faixaForcada) {
  const atual = cardapioDaSemana(pv, seg); const proprio = atual && atual.inicio === seg;
  const anterior = proprio ? atual.ref : cardapioDaSemana(pv, somaDias(seg, -7))?.ref || {};
  const daKamila = pv === 'a' && baseLucas() === 'kamila' ? cardapioDaSemana('b', seg)?.ref : null;
  const base = daKamila ? CA.derivarDaKamila(daKamila) : CA.sugerir(pv, seg, { exemplos: D.vidaItem(idDe('v-cardapio', pv))?.dias || {}, anterior, extra: deslocSug });
  return CA.porRefeicoes(CA.naFaixa(base, faixaForcada || faixaPreco || D.get().local.faixaPreco || 'med'), qtdRef(pv));
}
function blocoSugestaoCardapio(pv, seg, atual, ideias) {
  if (pv === 'casal' || (pv === 'b' && !Object.keys(ideias).length)) return '';
  const faixa = faixaPreco || D.get().local.faixaPreco || 'med';
  const proprio = atual && atual.inicio === seg;      // esta semana já tem cardápio escolhido
  const sug = sugestaoDe(pv, seg);
  if (!sug) return '';
  const hojeSeg = segundaDe(hojeISO());
  return `<section class="cartao sugerir-card ${proprio ? '' : 'destaque'}">
    <h2>✨ ${proprio ? 'Outra opção para esta semana' : seg === hojeSeg ? 'Sugestão para esta semana' : 'Sugestão para esta semana'}</h2>
    ${pv === 'a' && cardapioDaSemana('b', seg) ? `<div class="modo-previsao" style="margin:0 0 8px"><div class="seg faixas"><button class="${baseLucas() === 'kamila' ? 'ativo' : ''}" data-base-lucas="kamila">🤝 Igual ao da ${e(D.nomeDe('b'))}</button><button class="${baseLucas() !== 'kamila' ? 'ativo' : ''}" data-base-lucas="proprio">Cardápio próprio</button></div></div>` : ''}
    <p class="sub" style="margin:-4px 0 10px">${pv === 'a' && baseLucas() === 'kamila' && cardapioDaSemana('b', seg) ? `Mesmos alimentos do cardápio da ${e(D.nomeDe('b'))} nesta semana${cardapioConfirmado('b', seg) ? ' (o que ela confirmou)' : ''}, em porções para ganhar massa: carne de 120 a 180 g, o dobro de arroz, feijão, pão e leite, e ovos a mais. Assim a compra é praticamente a mesma e as marmitas saem da mesma panela.` : pv === 'b' ? 'Montei com as refeições que a nutricionista passou, nas mesmas porções, sem repetir a semana anterior. As trocas de preço seguem a lista de trocas dela (carne por carne, fruta por fruta).' : 'Para ganhar massa, sem repetir a semana anterior. Orientação geral, não de nutricionista.'}</p>
    <div class="modo-previsao" style="margin:0 0 8px"><div class="seg faixas">${CA.FAIXAS.map(([k, n]) => `<button class="${k === faixa ? 'ativo' : ''}" data-faixa="${k}">${n}</button>`).join('')}</div></div>
    <div class="modo-previsao" style="margin:0 0 8px"><div class="seg faixas">${[4, 5, 6, 7].map(n => `<button class="${n === qtdRef(pv) ? 'ativo' : ''}" data-qtd-ref="${n}">${n} refeições</button>`).join('')}</div></div>
    ${pv === 'b' && qtdRef(pv) < 7 ? '<p class="dica" style="margin:0 0 8px">A nutricionista orientou 7 refeições, comendo a cada 2h30. Com menos, eu junto refeições vizinhas sem tirar nada, mas vale confirmar com ela antes.</p>' : `<p class="dica" style="margin:0 0 8px">${qtdRef(pv) < 7 ? 'Juntei refeições vizinhas: a comida do dia é a mesma, só em menos vezes.' : ''}</p>`}
    ${(() => { const fx = faixaPreco || D.get().local.faixaPreco || 'med'; if (fx === 'med') return '<p class="trocas-faixa">É o cardápio como foi montado, sem trocas.</p>'; const base = sugestaoDe(pv, seg, 'med'); const t = CA.trocasDaFaixa(base, fx); return t.length ? `<p class="trocas-faixa">🔁 ${t.length} ${t.length === 1 ? 'troca' : 'trocas'}: ${t.map(([de, para]) => `${e(de)} → <b>${e(para)}</b>`).join(', ')}</p>` : '<p class="trocas-faixa">Nenhuma troca nesta faixa para este cardápio.</p>'; })()}
    <p class="custo">Gasto estimado por semana: <b>${CA.ESTIMATIVA[pv][faixa]}</b> <small>(conta aproximada, preços mudam muito de mercado para mercado)</small></p>
    <ul class="refeicoes previa">${REFEICOES.filter(([k]) => sug[k]).map(([k, n]) => `<li class="ref-${k}"><b><span>${REF_EM[k]}</span>${n}<em class="hora">${horariosDe(pv)[k] || ''}</em></b><div>${itensRefeicao(sug[k])}</div></li>`).join('')}</ul>
    <div class="btns" style="margin:10px 0 0"><button class="btn" data-sugerir-cardapio="${seg}">Usar este cardápio</button>${pv === 'a' && baseLucas() === 'kamila' && cardapioDaSemana('b', seg) ? '' : '<button class="btn contorno" data-sugerir-outra="1">Ver outra opção</button>'}</div>
  </section>`;
}
let deslocSug = 0;
function blocoCardapio(pv) {
  const hojeSeg = segundaDe(hojeISO());
  if (!semanaVista) semanaVista = hojeSeg;
  const seg = semanaVista; const proxSeg = somaDias(seg, 7);
  const atual = cardapioDaSemana(pv, seg);
  const ref = atual?.ref || {};
  const temProx = !!semanasDe(pv)[proxSeg];
  const rotulo = seg === hojeSeg ? 'Esta semana' : seg === somaDias(hojeSeg, 7) ? 'Próxima semana' : seg === somaDias(hojeSeg, -7) ? 'Semana passada' : 'Semana';
  const editar = modoCardapio === 'editar' || modoCardapio === 'novo';
  const extras = mostrarExtras || EXTRAS.some(k => ref[k]);
  const ideias = D.vidaItem(idDe('v-cardapio', pv))?.dias || {};
  return `
  <div class="data-nav"><button data-semana-nav="-7">‹</button><div><b>${rotulo}</b><small>${faixaSemana(seg)}</small></div><button data-semana-nav="7">›</button></div>
  ${editar ? `<section class="cartao">
    <h2>${modoCardapio === 'novo' ? `Novo cardápio a partir de ${dataCurta(proxSeg)}` : `Editar o cardápio${atual && atual.inicio !== seg ? ` (vale desde ${dataCurta(atual.inicio)})` : ''}`}</h2>
    <p class="sub" style="margin:-4px 0 10px">${modoCardapio === 'novo' && atual ? 'Começa como cópia do atual, para você só ajustar. ' : ''}O mesmo cardápio vale para todos os dias da semana. Separe os itens com ponto e vírgula e a quantidade entre parênteses, por exemplo: Arroz (2 colheres); feijão (½ concha).</p>
    <form data-vida-form="cardapio" autocomplete="off">
      ${REFEICOES.filter(([k]) => !EXTRAS.includes(k) || extras).map(([k, n]) => `<div class="linha"><div><label>${REF_EM[k]} ${n}</label><textarea name="${k}" rows="2" placeholder="—">${e(ref[k] || '')}</textarea></div></div>`).join('')}
      ${extras ? '' : '<button type="button" class="chip" data-extras="1" style="margin-bottom:10px">+ colação, lanche II e ceia</button>'}
      <div class="btns" style="margin:0"><button class="btn">Salvar</button><button type="button" class="btn contorno" data-modo-cardapio="ver">Cancelar</button>
      ${modoCardapio === 'editar' && atual ? `<button type="button" class="btn perigo" data-apagar-cardapio="${atual.inicio}">Apagar</button>` : ''}</div>
    </form>
  </section>` : `
  ${!(atual && atual.inicio === seg) ? blocoSugestaoCardapio(pv, seg, atual, ideias) : ''}
  ${atual ? `
  ${atual.inicio !== seg ? `<p class="dica" style="margin:-4px 2px 10px">${pv !== 'casal' && blocoSugestaoCardapio(pv, seg, atual, ideias) ? 'Abaixo, o cardápio que vocês usaram' : 'Mesmo cardápio'} desde a semana de ${dataCurta(atual.inicio)}.</p>` : ''}
  ${pv !== 'casal' ? cartaoKcal(pv, ref) : ''}
  <ul class="refeicoes">${REFEICOES.filter(([k]) => ref[k]).map(([k, n]) => { const kc = pv !== 'casal' ? KC.kcalRefeicao(ref[k], pv).kcal : null; return `<li class="ref-${k}"><b><span>${REF_EM[k]}</span>${n}${pv !== 'casal' ? `<em class="hora">${horariosDe(pv)[k] || ''}</em>` : ''}${kc ? `<em class="kcal">≈ ${kc.toLocaleString('pt-BR')} kcal</em>` : ''}</b><div>${itensRefeicao(ref[k])}</div></li>`; }).join('')}</ul>` : '<section class="cartao"><p class="vazio">Nenhum cardápio para esta semana ainda.</p></section>'}
  ${atual ? (cardapioConfirmado(pv, seg) ? `<div class="confirmado">✅ Cardápio confirmado. A lista de compras desta semana já foi montada. <button class="chip" data-sub-aba="comida|compras">ver lista</button></div>` : `<section class="cartao confirmar-card">
    <b>🛒 Vão seguir este cardápio ${seg === hojeSeg ? 'esta semana' : 'nesta semana'}?</b>
    <p class="sub">Confirmando, eu monto a lista de compras com tudo o que ele precisa${pv === 'b' && baseLucas() === 'kamila' ? `, já com o que falta para o cardápio do ${e(D.nomeDe('a'))}` : ''}. O que já estiver na lista não repete.</p>
    <button class="btn largo" data-confirmar-cardapio="${seg}">Confirmar e montar a lista</button>
  </section>`) : ''}
  <div class="btns" style="margin:12px 0 14px">
    ${atual ? '<button class="btn contorno" data-modo-cardapio="editar">Editar este cardápio</button>' : ''}
    ${temProx ? '<button class="btn" data-semana-nav="7">Ver o da próxima semana</button>' : `<button class="btn" data-modo-cardapio="novo">+ ${atual ? 'Novo cardápio para a próxima semana' : 'Criar cardápio'}</button>`}
  </div>
  ${atual && atual.inicio === seg ? blocoSugestaoCardapio(pv, seg, atual, ideias) : ''}
  ${Object.keys(ideias).length ? `<section class="cartao">
    <h2>💡 Ideias da nutricionista</h2>
    <p class="sub" style="margin:-4px 0 8px">O exemplo que ela passou dia a dia. Toque em um para usar como cardápio desta semana.</p>
    <div class="semana-card">${[1, 2, 3, 4, 5, 6, 0].filter(i => ideias[i]).map(i => `<button class="dia-sem" data-usar-ideia="${i}"><b>Exemplo de ${SEMANA_LONGA[i]}</b><span><em>Almoço</em> ${e(curto(ideias[i].almoco || ''))}</span><span><em>Jantar</em> ${e(curto(ideias[i].jantar || ''))}</span></button>`).join('')}</div>
  </section>` : ''}`}`;
}

function blocoMarmitas() {
  const hojeSeg = segundaDe(hojeISO());
  if (!semanaVista) semanaVista = hojeSeg;
  const seg = semanaVista;
  const kb = cardapioDaSemana('b', seg)?.ref;
  const salvoA = cardapioDaSemana('a', seg);
  const la = salvoA?.ref || (kb ? CA.derivarDaKamila(kb) : null);
  const nav = `<div class="data-nav"><button data-semana-nav="-7">‹</button><div><b>Marmitas da semana</b><small>${faixaSemana(seg)}</small></div><button data-semana-nav="7">›</button></div>`;
  if (!kb && !la) return nav + '<section class="cartao"><p class="vazio">Escolham o cardápio da semana em Cardápio e as marmitas aparecem aqui.</p></section>';
  const m = CA.marmitas({ b: kb, a: la });
  const pesoTxt = g => (g >= 1000 ? `${(g / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} kg` : `${Math.round(g / 10) * 10} g`);
  const nomeRef = { almoco: 'Almoço', jantar: 'Jantar' };
  const cru = t => /arroz/i.test(t.nome) ? ` · cru: uns ${pesoTxt(t.g / 2.5)}` : /feij|lentilh|grão|ervilh/i.test(t.nome) ? ` · cru: uns ${pesoTxt(t.g / 2.3)}` : /frango|bife|carne|peixe|fil|salm|til|sardinha|peito/i.test(t.nome) ? ` · cru: uns ${pesoTxt(t.g * 1.3)}` : '';
  const qtdMarm = Object.values(m.porPessoa).reduce((s, l) => s + l.length * 7, 0);
  return `${nav}
  <section class="cartao marmita-resumo">
    <h2>🍱 ${qtdMarm} marmitas na semana</h2>
    <p class="sub" style="margin:-4px 0 0">${[['b', kb], ['a', la]].filter(([, r]) => r).map(([q]) => `${e(D.nomeDe(q))}: ${m.porPessoa[q]?.length * 7 || 0}`).join(' · ')}. ${!salvoA && la ? `O do ${e(D.nomeDe('a'))} é a sugestão baseada no cardápio da ${e(D.nomeDe('b'))}.` : ''}</p>
  </section>
  ${[['b', kb], ['a', la]].filter(([, r]) => r).map(([q]) => `<section class="cartao grupo-card">
    <div class="grupo-cab"><span class="bola ${q === 'b' ? 'c-rosa' : 'c-azul'}">${q === 'b' ? '🌸' : '💪'}</span><h2>Marmita de ${e(D.nomeDe(q))}</h2></div>
    ${m.porPessoa[q].map(x => `<div class="marmita"><b>${nomeRef[x.refeicao]} <small>× 7</small></b><div>${x.vai.map(i => `<span class="item-ref">${e(i.nome.charAt(0).toUpperCase() + i.nome.slice(1))}${i.qtd ? ` <small>${e(i.qtd)}</small>` : ''}</span>`).join('')}</div>${x.salada.length ? `<p class="dica" style="margin:4px 0 0">🥗 Salada à parte, em pote separado: ${e(x.salada.map(i => i.nome).join('; '))}</p>` : ''}</div>`).join('')}
  </section>`).join('')}
  <section class="cartao">
    <h2>🍳 Quanto cozinhar para a semana</h2>
    <p class="sub" style="margin:-4px 0 10px">Soma das marmitas dos dois, já pronto. O peso cru é aproximado, para ajudar na compra.</p>
    <ul class="lista">${m.totais.map(t => `<li><div class="info"><b>${e(t.nome)}</b><small>${t.semPeso && !t.g ? '14 porções na semana' : `${pesoTxt(t.g)} pronto${cru(t)}`}${t.quem.size === 2 ? ' · dos dois' : ` · só ${e(D.nomeDe([...t.quem][0]))}`}</small></div></li>`).join('')}</ul>
  </section>
  <section class="cartao">
    <h2>📅 Preparo de domingo</h2>
    <ul class="dicas-saude">
      <li><b>Domingo:</b> cozinhe tudo e monte as ${qtdMarm} marmitas de uma vez.</li>
      <li><b>Geladeira:</b> as de segunda, terça e quarta (comida pronta dura até 3 dias).</li>
      <li><b>Congelador:</b> as de quinta a domingo. Lá elas duram uns 3 meses.</li>
      <li><b>Quarta à noite:</b> passe as marmitas de quinta e sexta para a geladeira, para descongelarem devagar. Na quinta à noite, as de sábado e domingo. Eu aviso no celular.</li>
      <li>Esfrie rápido antes de guardar (no máximo 2 horas fora da geladeira) e nunca descongele na pia.</li>
      <li>Arroz, feijão, carnes e legumes cozidos congelam bem. Salada crua, fruta e ovo cozido, não: esses ficam para montar no dia.</li>
    </ul>
  </section>`;
}
function telaAlimentacao() {
  const pv = pessoaVida();
  const receita = D.vidaItem(idDe('v-receita', pv))?.texto || '';
  return `
  ${voltar('Comida')}
  ${seletorPessoa()}
  ${subAbas('comida', [['cardapio', 'Cardápio'], ['marmitas', 'Marmitas'], ['compras', 'Compras'], ['orientacao', 'Orientação']], subComida)}
  ${subComida === 'marmitas' ? blocoMarmitas() : subComida === 'compras' ? blocoCompras() : subComida === 'orientacao' ? blocoOrientacao(receita) : blocoCardapio(pv)}`;
}

const CORES_CARD = ['verde', 'laranja', 'azul', 'roxo', 'amarelo', 'rosa'];
function cardsReceita(t) {
  return `<div class="cards-receita">${String(t).split(/\n\s*\n/).map(b => b.split('\n').map(x => x.trim()).filter(Boolean)).filter(l => l.length).map((l, i) => {
    const [tit, ...resto] = l;
    return `<section class="card-rec c-${CORES_CARD[i % CORES_CARD.length]}"><b>${e(tit.charAt(0) + tit.slice(1).toLowerCase())}</b>${resto.length ? `<ul>${resto.map(x => `<li>${e(x.replace(/^[•\-]\s*/, ''))}</li>`).join('')}</ul>` : ''}</section>`;
  }).join('')}</div>`;
}
function guiaMassa() {
  const pesos = doTipo('corpo').filter(x => x.quem === 'a' && x.peso).sort((a, b) => (a.data < b.data ? -1 : 1));
  const m = CA.metasMassa(pesos.at(-1)?.peso || 72);
  return `<section class="cartao">
    <h2>💪 Guia para ganhar massa</h2>
    <p class="sub" style="margin:-4px 0 10px">Com ${String(m.peso).replace('.', ',')} kg${pesos.length ? '' : ' e 1,73 m'}. Os números mudam sozinhos quando o peso for anotado em Treino › Corpo.</p>
    <div class="cards-receita">
      <section class="card-rec c-verde"><b>Proteína</b><ul><li>De ${m.protMin} a ${m.protMax} g por dia (1,6 a 2,2 g por kg)</li><li>Divida em 4 a 6 refeições, com 25 a 40 g em cada</li><li>150 g de frango ou carne têm uns 45 g; 3 ovos, uns 18 g; 1 copo de leite, uns 8 g</li></ul></section>
      <section class="card-rec c-laranja"><b>Calorias</b><ul><li>Coma de 300 a 500 kcal acima do que gasta</li><li>Ganho bom: de ${String(m.ganhoSemMin).replace('.', ',')} a ${String(m.ganhoSemMax).replace('.', ',')} kg por semana</li><li>Se o peso não subir em 2 semanas, aumente 1 porção de carboidrato no almoço e no jantar</li></ul></section>
      <section class="card-rec c-azul"><b>Em volta do treino</b><ul><li>Antes: carboidrato e um pouco de proteína (o lanche do cardápio)</li><li>Depois: proteína e carboidrato em até 2 horas</li><li>Dormir de 7 a 9 horas também faz o músculo crescer</li></ul></section>
      <section class="card-rec c-roxo"><b>Suplemento</b><ul><li>A creatina (3 a 5 g por dia) é o suplemento com mais estudos para força e massa</li><li>Whey é só praticidade: comida resolve</li><li>Antes de começar qualquer suplemento, vale falar com um médico ou nutricionista</li></ul></section>
    </div>
    <p class="dica" style="margin:8px 0 0">Fontes: posicionamentos da Sociedade Internacional de Nutrição Esportiva (ISSN) sobre proteína (2017) e creatina (2017). É uma orientação geral: o ideal é um nutricionista calcular as calorias certas para a sua rotina.</p>
  </section>`;
}
function blocoOrientacao(receita) {
  if (pessoaVida() === 'a' && !receita && !editandoReceita) return guiaMassa() + `<button class="btn contorno largo" data-editar-receita="1">Guardar uma orientação de nutricionista</button>`;
  return `  <section class="${receita && !editandoReceita ? 'sem-cartao' : 'cartao'}">
    <h2>${icone('recibo', 'tit')} Orientação ${pessoaVida() === 'casal' ? '' : `de ${e(nomeVisao(pessoaVida()))}`}</h2>
    ${receita ? '' : '<p class="sub" style="margin:-4px 0 8px">Guardem aqui as orientações. Se me mandarem uma foto, eu monto o cardápio com base nela.</p>'}
    ${editandoReceita || !receita ? `<form data-vida-form="receita"><textarea name="texto" style="min-height:220px" placeholder="Ex.: 5 refeições por dia, evitar açúcar, 2 L de água...">${e(receita)}</textarea>
    <button class="btn largo" style="margin-top:8px">Salvar</button></form>` : `${cardsReceita(receita)}<button class="btn contorno largo" data-editar-receita="1" style="margin-top:4px">Editar orientação</button>`}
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

// ---------- Quantidade para a semana ----------
// Soma a porção prescrita de cada alimento × 7 dias, dos dois, e traduz para quantidade de mercado.
// É estimativa: medidas caseiras (colher, concha, pegador) viram gramas por tabela aproximada.
const nomeLimpo = parte => {
  let nome = parte.replace(/^\s*[\d½¼¾]+[\w,.]*\s*(g|kg|ml|l|un|unidades?|fatias?|colheres?)?\s+(de\s+)?/i, '').replace(/^\s*[½¼¾]\s*/, '').replace(PREPARO, '').trim();
  if (nome.length < 3) return null;
  let k2 = chave(nome);
  if (TROCA[k2]) nome = TROCA[k2]; else if (NAO_E_ITEM.has(k2)) return null;
  return nome.charAt(0).toUpperCase() + nome.slice(1);
};
// Chave para juntar nomes parecidos: sem acento, sem "mexidos" e sem palavras repetidas ("de acém de acém")
const chaveQ = n => chave(n).replace(/\s+(mexid|cozid|frit)[oa]s?\b/g, '').replace(/\b(\w+ \w+) \1\b/g, '$1').trim();
const FRUTA_UN = /^(maca|banana|pera|laranja|kiwi|tangerina|mexerica|ameixa|goiaba|caqui|limao)/;
export function quantidadesDaSemana(menus) {
  const tot = new Map();
  const soma = (nome, campo, v) => { const k = chaveQ(nome); const t = tot.get(k) || { nome, g: 0, ml: 0, un: 0, fatias: 0, potes: 0, porcoes: 0 }; t[campo] += v; tot.set(k, t); };
  for (const [q, ref] of Object.entries(menus)) {
    if (!ref) continue;
    for (const [k] of REFEICOES) {
      for (const it of CA.itens(ref[k] || '')) {
        // cada pedaço do item tem a própria quantidade: "pão (2 fatias) com ovos (2)"
        const bolonhesa = /bolonhesa/i.test(it.raw);
        const pedacos = it.raw.split(/,(?![^(]*\))|\+|\s+e\s+(?![^(]*\))|\s+com\s+(?![^(]*\))|\/(?![^(]*\))/i); const qtdItem = (it.qtd || '').toLowerCase().trim();
        let qtdBolonhesa = '';
        pedacos.forEach((pd, idx) => {
          const m = pd.match(/\(([^)]*)\)/); const qn = (m ? m[1] : idx === 0 && !/\(/.test(pedacos[0]) ? qtdItem : '').toLowerCase().trim();
          const nome = nomeLimpo(pd.replace(/\([^)]*\)/g, '')); if (!nome) return;
          const n = chaveQ(nome);
          if (bolonhesa && qn) qtdBolonhesa = qn;
          const qq = qn || (bolonhesa ? qtdBolonhesa : '');
          const v = (() => { const mm = qq.match(/^\s*(\d+(?:[.,]\d+)?)?\s*(e\s*)?(½)?/); return ((mm && mm[1] ? Number(mm[1].replace(',', '.')) : 0) + (mm && mm[3] ? 0.5 : 0)) || (qq ? 1 : 0); })();
          if (!qq) { soma(nome, FRUTA_UN.test(n) ? 'un' : 'porcoes', 7); return; }
          if (bolonhesa && /pegador/.test(qq)) { soma(nome, 'g', (/carne|frango/.test(n) ? 50 : 90) * v * 7); return; }
          const gm = qq.match(/(\d+)\s*g\b/); if (gm) { soma(nome, 'g', Number(gm[1]) * 7); return; }
          if (/copo/.test(qq)) { soma(nome, 'ml', 200 * v * 7); return; }
          if (/pote/.test(qq)) { soma(nome, 'potes', v * 7); return; }
          if (/fatia/.test(qq)) { soma(nome, 'fatias', v * 7); return; }
          if (/fil[eé]/.test(qq)) { soma(nome, 'g', (q === 'b' ? 100 : 150) * v * 7); return; }
          if (/^\s*[\d½]+(\s*e\s*½)?\s*$/.test(qq) || /unidade/.test(qq)) { soma(nome, 'un', v * 7); return; }
          if (/arroz/.test(n)) { soma(nome, 'g', (/servir/.test(qq) ? 50 : 25) * v * 7); return; }
          if (/feij|lentilh|grao|ervilh/.test(n)) { soma(nome, 'g', (/concha/.test(qq) ? 140 : 25) * v * 7); return; }
          if (/macarr/.test(n)) { soma(nome, 'g', (/pegador/.test(qq) ? 110 : 25) * v * 7); return; }
          if (/colher/.test(qq)) { soma(nome, 'g', 25 * v * 7); return; }
          soma(nome, 'porcoes', 7);
        });
      }
    }
  }
  return tot;
}
const kgCompra = g => g >= 1000 ? `${(Math.round(g / 100) / 10).toLocaleString('pt-BR')} kg` : `${Math.max(50, Math.round(g / 50) * 50)} g`;
export function textoQuantidade(t) {
  if (!t) return '';
  const n = chave(t.nome); const p = [];
  if (t.g) {
    const cru = /arroz/.test(n) ? t.g / 2.5 : /feij|lentilh|grao|ervilh/.test(n) ? t.g / 2.3 : /macarr/.test(n) ? t.g / 2.2 : /frango|sobrecoxa|carne|bife|peixe|file|tilapia|salmao/.test(n) ? t.g * 1.3 : t.g;
    p.push(cru !== t.g ? `uns ${kgCompra(cru)} cru` : `uns ${kgCompra(t.g)}`);
  }
  if (t.ml) { const l = t.ml / 1000; p.push(`${l.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} L${/leite/.test(n) ? `, ${Math.ceil(l)} caixas de 1 L` : ''}`); }
  if (t.potes) p.push(`${t.potes} potes`);
  if (t.fatias) p.push(/pao/.test(n) ? `${t.fatias} fatias, ${Math.ceil(t.fatias / 20)} ${Math.ceil(t.fatias / 20) === 1 ? 'pacote' : 'pacotes'}` : /mamao|melao|abacaxi|melancia/.test(n) ? `${t.fatias} fatias, ${Math.ceil(t.fatias / 8)} ${Math.ceil(t.fatias / 8) === 1 ? 'unidade' : 'unidades'}` : `${t.fatias} fatias`);
  if (t.un) p.push(/ovo/.test(n) ? `${t.un} ovos, ${Math.ceil(t.un / 12)} ${Math.ceil(t.un / 12) === 1 ? 'dúzia' : 'dúzias'}` : `${t.un} ${t.un === 1 ? 'unidade' : 'unidades'}`);
  if (t.porcoes && !p.length) p.push(`para ${t.porcoes} refeições`);
  return p.join(' + ');
}
// A semana da lista: a do cardápio confirmado mais recente, ou a atual
function qtdCompras() {
  const segs = doTipo('compra').map(i => i.semana).filter(Boolean).sort();
  const seg = segs.pop() || segundaDe(hojeISO());
  const kb = cardapioDaSemana('b', seg)?.ref; const la = cardapioDaSemana('a', seg)?.ref || (kb ? CA.derivarDaKamila(kb) : null);
  return { seg, mapa: quantidadesDaSemana({ b: kb, a: la }) };
}
// Quanto deve custar o item, pelos preços da última nota
function custoDoItem(i, mapa) {
  if (grupoDe(i) === 'marmita' && !i.qtd) { const c = PR.custoSemana(i.nome, mapa.get(chaveQ(i.nome))); if (c != null) return c; }
  const p = PR.precoDe(i.nome); if (!p) return null;
  const n = Number(String(i.qtd || '').match(/^\s*(\d+)/)?.[1]) || 1;
  return p[2] === 'kg' ? null : p[1] * n;
}
const qtdDoItem = (i, mapa) => i.qtd || (grupoDe(i) === 'marmita' ? textoQuantidade(mapa.get(chaveQ(i.nome))) : '');

// Seções da lista: as fixas e as que vocês criarem (sincronizam entre os celulares)
const GRUPOS_FIXOS = [['marmita', '🍱', 'Marmitas'], ['mercearia', '🥫', 'Mercearia'], ['limpeza', '🧽', 'Limpeza'], ['higiene', '🧴', 'Higiene'], ['casa', '🍴', 'Casa e utensílios'], ['outros', '📦', 'Outros']];
const gruposCompras = () => [...GRUPOS_FIXOS, ...((D.vidaItem('v-compras-grupos') || {}).lista || [])];
const grupoDe = i => (gruposCompras().some(g => g[0] === i.grupo) ? i.grupo : 'marmita');
let editandoCompras = false;
export function textoCompras(soFaltam = true) {
  const filtro = D.get().local.filtroCompras || '';
  const itens = compras().filter(i => (!soFaltam || !i.feito) && (!filtro || grupoDe(i) === filtro)); const { mapa } = qtdCompras();
  return gruposCompras().map(([k, em, nome]) => { const l = itens.filter(i => grupoDe(i) === k); return l.length ? `${em} ${nome}\n${l.map(i => { const q = qtdDoItem(i, mapa); return `${i.feito ? '☑' : '☐'} ${i.nome}${q ? ` (${q})` : ''}`; }).join('\n')}` : ''; }).filter(Boolean).join('\n\n');
}
function blocoCompras() {
  const itens = compras();
  const grupos = gruposCompras(); const loc = D.get().local;
  const cat = grupos.some(g => g[0] === loc.grupoCompra) ? loc.grupoCompra : 'mercearia';
  const filtro = grupos.some(g => g[0] === loc.filtroCompras) ? loc.filtroCompras : '';
  const { seg, mapa } = qtdCompras();
  const conta = k => itens.filter(i => grupoDe(i) === k && !i.feito).length;
  const vis = itens.filter(i => !filtro || grupoDe(i) === filtro);
  const faltam = vis.filter(i => !i.feito).length;
  const opcoes = sel => grupos.map(([g, gem, gn]) => `<option value="${g}" ${g === sel ? 'selected' : ''}>${gem} ${e(gn)}</option>`).join('');
  const secoes = grupos.filter(([k]) => !filtro || k === filtro).map(([k, em, nome]) => {
    const l = vis.filter(i => grupoDe(i) === k); if (!l.length) return '';
    return `<div class="compras-sec">${filtro ? '' : `<h3>${em} ${e(nome)} <small>${conta(k) || 'tudo comprado'}</small></h3>`}
      <ul class="compras">${l.map(i => editandoCompras ? `<li class="editando">
        <input class="compra-nome" data-compra-nome="${e(i.id)}" value="${e(i.nome)}" aria-label="Nome do item">
        <input class="compra-qtd" data-compra-qtd="${e(i.id)}" value="${e(i.qtd || '')}" placeholder="${e(qtdDoItem({ ...i, qtd: '' }, mapa) || 'quantidade')}" aria-label="Quantidade">
        <select data-compra-grupo="${e(i.id)}" aria-label="Categoria">${opcoes(k)}</select>
        <button class="chip" data-vida-apagar="${e(i.id)}" aria-label="Tirar da lista">✕</button></li>` : `<li class="${i.feito ? 'feito' : ''}">
        <button class="check-serie ${i.feito ? 'feito' : ''}" data-compra="${e(i.id)}">✓</button><span>${e(i.nome)}${qtdDoItem(i, mapa) ? `<small class="compra-q">${e(qtdDoItem(i, mapa))}</small>` : ''}</span>${custoDoItem(i, mapa) != null ? `<em class="compra-preco">≈ ${PR.reaisCurto(custoDoItem(i, mapa))}</em>` : ''}
        <button class="chip" data-vida-apagar="${e(i.id)}" aria-label="Tirar da lista">✕</button></li>`).join('')}</ul></div>`;
  }).join('');
  const nomeFiltro = filtro ? grupos.find(g => g[0] === filtro) : null;
  return `<section class="cartao compras-cartao">
    <div class="cabeca-lista"><h2>${icone('carrinho', 'tit')} Lista de compras</h2><span class="sub">${faltam ? `${faltam} para comprar` : vis.length ? 'tudo comprado' : ''}</span></div>
    <form data-vida-form="compra" class="compra-form" autocomplete="off">
      <input name="nome" placeholder="O que precisa comprar?" required>
      <input type="hidden" name="grupo" value="${cat}">
      <p class="compra-rot">Categoria</p>
      <div class="compra-cats">${grupos.map(([g, gem, gn]) => `<button type="button" class="chip ${g === cat ? 'ativo' : ''}" data-compra-cat="${g}">${gem} ${e(gn)}</button>`).join('')}<button type="button" class="chip mais-cat" data-compras="secao">+ nova</button></div>
      <button class="btn largo">Adicionar</button>
    </form>
  </section>
  <div class="compras-filtro" role="tablist" aria-label="Filtrar lista">
    <button class="chip ${!filtro ? 'ativo' : ''}" data-compra-filtro="">Tudo <b>${itens.filter(i => !i.feito).length}</b></button>
    ${grupos.filter(([g]) => itens.some(i => grupoDe(i) === g) || g === filtro).map(([g, gem, gn]) => `<button class="chip ${g === filtro ? 'ativo' : ''}" data-compra-filtro="${g}">${gem} ${e(gn)} <b>${conta(g)}</b></button>`).join('')}
  </div>
  <section class="cartao">
    ${nomeFiltro ? `<div class="cabeca-lista"><h2>${nomeFiltro[1]} ${e(nomeFiltro[2])}</h2><button class="chip" data-compra-filtro="">ver tudo</button></div>` : ''}
    ${vis.length ? secoes : `<p class="vazio">${filtro ? 'Nada nesta categoria.' : 'Lista vazia. Escreva um item acima para começar.'}</p>`}
    ${(() => { const pend = vis.filter(i => !i.feito); const cs = pend.map(i => custoDoItem(i, mapa)); const tot = cs.reduce((a, c) => a + (c || 0), 0); const sem = cs.filter(c => c == null).length;
      return tot ? `<div class="compras-total"><span>Estimativa ${filtro ? 'desta categoria' : 'da compra'}</span><b>≈ ${PR.reaisCurto(tot)}</b><small>Pelos preços da nota de ${dataCurta(PR.REFERENCIA.data)}${sem ? `. ${sem} ${sem === 1 ? 'item ainda não tem' : 'itens ainda não têm'} preço de referência` : ''}.</small></div>` : ''; })()}
    ${vis.some(i => grupoDe(i) === 'marmita') ? `<p class="dica" style="margin:10px 0 0">Quantidades das marmitas: o que o cardápio dos dois pede de ${faixaSemana(seg)}.</p>` : ''}
    ${itens.length ? `<div class="btns compras-acoes">
      <button class="chip" data-compras="copiar">📋 Copiar${filtro ? ' esta categoria' : ' lista'}</button>
      <button class="chip ${editandoCompras ? 'ativo' : ''}" data-compras="editar">${editandoCompras ? '✓ Pronto' : '✏️ Editar'}</button>
      ${itens.some(i => i.feito) ? '<button class="chip" data-compras="limpar">🧹 Tirar comprados</button>' : ''}
    </div>` : ''}
    <div class="btns" style="margin:8px 0 0"><button class="chip" data-compras="cardapio">🍱 Puxar itens do cardápio</button></div>
  </section>`;
}

// ---------- Ciclo ----------
let verAno = false;
let subCiclo = 'resumo', subTreino = 'planilha', subComida = 'cardapio';
const NOVO_SUB = { 'treino|evolucao': 'treino-rpg', 'treino|sugestoes': 'treino-sugestoes', 'treino|corpo': 'treino-medidas', 'treino|planilha': 'treino-imagens', 'comida|cardapio': 'comida-faixas', 'comida|marmitas': 'comida-marmitas' };
const subAbas = (nome, itens, atual) => `<div class="sub-abas">${itens.map(([k, n]) => `<button class="${k === atual ? 'ativa' : ''}" data-sub-aba="${nome}|${k}">${n}${k === atual ? '' : NV.bolinha(NOVO_SUB[`${nome}|${k}`] || [])}</button>`).join('')}</div>`;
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
  const abas = subAbas('ciclo', [['resumo', 'Resumo'], ['dia', 'Como estou'], ['calendario', 'Calendário'], ['historico', 'Histórico'], ['saude', 'Saúde']], subCiclo);
  const corpo = { resumo: cicloResumo, dia: cicloDia, calendario: cicloCalendario, historico: cicloHistorico, saude: cicloSaude }[subCiclo] || cicloResumo;
  return `${voltar('Ciclo')}${abas}${corpo(c, h)}
  <p class="dica" style="margin:0 2px 14px">As previsões são estimativas pelo histórico e não servem como método para evitar ou planejar gravidez. As dicas são gerais e não substituem a médica.</p>`;
}

function cicloResumo(c, h) {
  if (!c) return `<section class="cartao"><p class="vazio">Registre o início da última menstruação em Histórico.</p></section>`;
  const f = FASES[c.fase]; const r = corpoDe('b', h);
  const marc = marcasDoDia(h);
  return `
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
    <div class="selo-heroi">${c.irregular ? `Ciclo irregular · mediana de ${c.mediana} dias` : `Ciclo médio de ${c.media} dias`}</div>
  </section>
  ${c.irregular ? `<p class="dica" style="margin:-4px 2px 12px">Com ciclos tão variados, o calendário não consegue prever a ovulação nem a janela fértil, então o app não mostra datas que poderiam enganar.</p>` : ''}
  <div class="cards-2">
    <section class="mini-card c-verde"><span class="mini-em">🥗</span><b>Alimentação</b><p>${f.comida}</p></section>
    <section class="mini-card c-laranja"><span class="mini-em">🏋️‍♀️</span><b>Treino</b><p>${f.treino}</p></section>
  </div>
  <section class="cartao">
    <div class="cabeca-lista"><h2>📝 Hoje</h2><button class="chip" data-sub-aba="ciclo|dia">anotar</button></div>
    ${marc.length ? `<div class="btns" style="margin:0">${marc.map(x => `<span class="chip feito">${e(x)}</span>`).join('')}</div>` : '<p class="sub" style="margin:0">Nada anotado hoje.</p>'}
    ${aguaBarra(r.agua || 0, 'b')}
  </section>`;
}

const marcasDoDia = d => diaReg(d)?.marcas || [];
const aguaBarra = (ml, q = 'b') => { const mt = metaAgua(q); return `<div class="agua-linha"><span>💧 Água</span><div class="agua-barra"><i style="width:${Math.min(100, Math.round(ml / mt.ml * 100))}%"></i></div><b>${fmtL(ml)} / ${fmtL(mt.ml)}</b></div>`; };
// Garrafas: toque na garrafa que você já terminou (a 2ª = 2 garrafas). Nada de contar copo a copo.
function blocoGarrafas(q, ml) {
  const mt = metaAgua(q); const feitas = Math.round(ml / mt.garrafa * 10) / 10; const n = Math.max(mt.garrafas, Math.ceil(feitas));
  const bateu = ml >= mt.ml;
  return `<p class="sub" style="margin:-4px 0 10px">Meta: <b>${fmtL(mt.ml)}</b> por dia, ${mt.garrafas} ${mt.garrafas === 1 ? 'garrafa' : 'garrafas'} de ${nomeGarrafa(mt.garrafa)}. Toque nas garrafas que já terminou.</p>
    <div class="garrafas">${Array.from({ length: n + 1 }, (_, i) => i + 1).map(k => `<button class="garrafa ${k <= feitas ? 'cheia' : ''} ${k > mt.garrafas ? 'extra' : ''}" data-garrafa="${k}" aria-label="${k} ${k === 1 ? 'garrafa' : 'garrafas'}"><span>${k <= feitas ? '💧' : ''}</span><small>${k > mt.garrafas ? '+1' : k}</small></button>`).join('')}</div>
    ${aguaBarra(ml, q)}
    ${bateu ? '<p class="dica" style="margin:8px 0 0">🎉 Meta de água batida hoje!</p>' : ''}
    <details class="agua-meta"><summary class="sub">Mudar a meta ou o tamanho da garrafa</summary>
      <div class="linha l-2" style="margin-top:8px">
        <div><label>Meta por dia</label><select data-agua-meta="litros">${[1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].map(v => `<option value="${v}" ${v === mt.litros ? 'selected' : ''}>${fmtL(v * 1000)}</option>`).join('')}</select></div>
        <div><label>Tamanho da garrafa</label><select data-agua-meta="garrafa">${[500, 750, 1000, 1500, 2000].map(v => `<option value="${v}" ${v === mt.garrafa ? 'selected' : ''}>${nomeGarrafa(v)}</option>`).join('')}</select></div>
      </div>
    </details>`;
}

function cicloDia(c, h) {
  const dm = diaMarcas || h; const r = diaReg(dm) || {}; const marcas = r.marcas || [];
  return `
  <div class="data-nav"><button data-dia-nav="-1">‹</button><div><b>${dm === h ? 'Hoje' : dataCurta(dm)}</b>${c && dm >= c.ultimo ? `<small>${diffDias(c.ultimo, dm) + 1}º dia do ciclo</small>` : ''}</div><button data-dia-nav="1" ${dm >= h ? 'disabled' : ''}>›</button></div>
  ${MARCAS.map(m => { const n = m.itens.filter(x => marcas.includes(x)).length; return `<section class="cartao grupo-card">
    <div class="grupo-cab"><span class="bola c-${m.cor}">${m.em}</span><h2>${m.g}</h2>${n ? `<span class="conta">${n}</span>` : ''}</div>
    <div class="marcas">${m.itens.map(x => `<button class="marca ${marcas.includes(x) ? 'ativa' : ''}" style="--cor:var(--c-${m.cor})" data-marca="${e(x)}">${marcas.includes(x) ? '✓ ' : ''}${x}</button>`).join('')}</div>
  </section>`; }).join('')}
  <p class="dica" style="margin:0 2px 14px">Água, peso, temperatura e notas ficam agora em Treino › Corpo.</p>`;
}

function cicloCalendario(c, h) {
  const ini = h.slice(0, 8) + '01';
  const meses = verAno ? Array.from({ length: 12 }, (_, i) => somaMeses(ini, i - 10)) : [somaMeses(ini, -1), ini, somaMeses(ini, 1)];
  return `<section class="cartao">
    <div class="cabeca-lista"><h2>📅 ${verAno ? 'Último ano' : 'Três meses'}</h2><button class="chip" data-cal-ano="1">${verAno ? 'ver 3 meses' : 'ver o ano'}</button></div>
    ${calendario(meses)}
    <p class="legenda"><span class="lg m"></span>menstruação <span class="lg p"></span>pode vir <u>♥</u> intimidade <span class="lg s"></span>anotações</p>
    <p class="dica" style="margin-top:6px">Toque num dia para ver ou anotar como ela estava.</p>
  </section>`;
}

function cicloHistorico(c, h) {
  const intimos = doTipo('intimo').sort((a, b) => (a.data < b.data ? 1 : -1));
  const doMes = intimos.filter(v => v.data.slice(0, 7) === h.slice(0, 7)).length;
  return `
  <section class="cartao">
    <h2>🩸 Registrar menstruação</h2>
    <form data-vida-form="menstruacao" autocomplete="off">
      <div class="linha l-2">
        <div><label>Começou em</label><input type="date" name="data" value="${h}" max="${h}"></div>
        <div><label>Durou (dias)</label><input name="dias" inputmode="numeric" value="5"></div>
      </div>
      <button class="btn largo">Registrar</button>
    </form>
  </section>
  ${c && c.intervalos.length >= 3 ? blocoAnalise(c) : ''}
  ${c ? `<section class="cartao"><h2>🗓️ Menstruações</h2><ul class="lista">${menstruacoes().slice(-12).reverse().map((m, i, a) => { const prox = i ? a[i - 1].data : null; return `<li><div class="info"><b>${dataCurta(m.data)} de ${m.data.slice(0, 4)}</b><small>${m.dias || 5} dias${prox ? ` · ciclo de ${diffDias(m.data, prox)} dias` : ' · ciclo atual'}</small></div><button class="chip" data-vida-apagar-data="menstruacao|${m.data}">✕</button></li>`; }).join('')}</ul></section>` : ''}
  <section class="cartao">
    <div class="cabeca-lista"><h2>💗 Intimidade</h2><span class="sub">${doMes} neste mês</span></div>
    <p class="sub" style="margin:-4px 0 8px">Anote em "Como estou", no cartão Sexo e libido. Aparece aqui e no calendário.</p>
    ${intimos.length ? `<ul class="lista">${intimos.slice(0, 8).map(v => `<li><div class="info"><b>${dataCurta(v.data)}</b><small>${v.protegido ? 'com proteção' : v.protegido === false ? 'sem proteção' : 'sem detalhe'}</small></div><button class="chip" data-vida-apagar="${e(v.id)}">✕</button></li>`).join('')}</ul>` : '<p class="vazio">Nada registrado.</p>'}
  </section>`;
}

function cicloSaude() {
  const conds = condicoes();
  return `<section class="cartao">
    <h2>🩺 Condições da ${e(D.nomeDe('b'))}</h2>
    <form data-vida-form="saude">
      ${Object.entries(CONDICOES).map(([k, x]) => `<label class="check"><input type="checkbox" name="cond" value="${k}" ${conds.includes(k) ? 'checked' : ''}> ${x.nome}</label>`).join('')}
      <button class="btn pequeno escuro" style="margin-top:10px">Salvar</button>
    </form>
  </section>
  ${conds.map((k, i) => `<section class="cartao dica-saude"><span class="bola ${['c-roxo', 'c-laranja', 'c-azul'][i % 3]}">${['🌸', '🍽️', '🦋'][Object.keys(CONDICOES).indexOf(k)] || '💡'}</span><div><b>${CONDICOES[k].nome}</b><p>${CONDICOES[k].dica}</p></div></section>`).join('')}`;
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
  if (ds.forca) {
    const eu = D.get().local.eu || 'a';
    const msg = RPG.mandarForca(eu); aviso(`Enviado: “${msg}”`); render(); return true;
  }
  if (ds.exRow) {
    const form = t.closest('form'); const box = form.querySelector('.ex-rows'); const row = t.closest('.ex-row');
    if (ds.exRow === 'mais') { box.insertAdjacentHTML('beforeend', linhaEx()); box.lastElementChild.querySelector('input').focus(); }
    if (ds.exRow === 'tirar') { row.remove(); if (!box.children.length) box.insertAdjacentHTML('beforeend', linhaEx()); }
    if (ds.exRow === 'cima' && row.previousElementSibling) box.insertBefore(row, row.previousElementSibling);
    form.dataset.mexido = '1'; return true;
  }
  if (ds.treinoEditar !== undefined) { editandoTreino = ds.treinoEditar || null; render(); requestAnimationFrame(() => document.getElementById('editorTreino')?.scrollIntoView({ block: 'start', behavior: 'smooth' })); return true; }
  if (ds.treinoFeito) { D.salvarVida({ tipo: 'treino-feito', data: hojeISO(), quem: ds.quem, treino: ds.treinoFeito }); aviso('Treino registrado 💪'); render(); return true; }
  if (ds.treinoDesfazer) { D.removerVida(ds.treinoDesfazer); render(); return true; }
  if (ds.treinoApagar) {
    const doc = D.vidaItem('v-treinos') || { itens: [] };
    D.salvarVida({ id: 'v-treinos', itens: doc.itens.filter(x => x.id !== ds.treinoApagar) });
    editandoTreino = null; render(); return true;
  }
  if (ds.calAno) { verAno = !verAno; render(); return true; }
  if (ds.calDia) { diaMarcas = ds.calDia > hojeISO() ? hojeISO() : ds.calDia; subCiclo = 'dia'; render(); window.scrollTo(0, 0); return true; }
  if (ds.marca) {
    const data = diaMarcas || hojeISO(); const atual = diaReg(data)?.marcas || [];
    const marcas = atual.includes(ds.marca) ? atual.filter(x => x !== ds.marca) : [...atual, ds.marca];
    D.salvarVida({ id: `v-dia-${data}`, tipo: 'dia', data, quem: 'b', marcas });
    // Sexo anotado aqui também vira registro de intimidade (calendário e contagem)
    const sexo = ['Sexo com proteção', 'Sexo sem proteção', 'Sexo oral', 'Sexo anal'].filter(x => marcas.includes(x));
    const ex = doTipo('intimo').find(v => v.data === data);
    if (sexo.length) D.salvarVida({ id: ex?.id || `v-i-${data}`, tipo: 'intimo', data, protegido: marcas.includes('Sexo com proteção') ? true : marcas.includes('Sexo sem proteção') ? false : ex?.protegido });
    else if (ex && ['Sexo com proteção', 'Sexo sem proteção', 'Sexo oral', 'Sexo anal'].includes(ds.marca)) D.removerVida(ex.id);
    render(); return true;
  }
  if (ds.garrafa) {
    const q = pessoaVida() === 'casal' ? 'b' : pessoaVida(); const data = diaCorpo || hojeISO(); const r = corpoDe(q, data); const mt = metaAgua(q);
    const k = Number(ds.garrafa); const atual = Math.round((r.agua || 0) / mt.garrafa);
    const novo = atual === k ? k - 1 : k; // tocar de novo na última desmarca
    D.salvarVida({ ...r, id: `v-corpo-${q}-${data}`, tipo: 'corpo', quem: q, data, agua: novo * mt.garrafa });
    render(); return true;
  }
  if (ds.agua) {
    const q = pessoaVida() === 'casal' ? 'b' : pessoaVida(); const data = diaCorpo || hojeISO(); const r = corpoDe(q, data);
    D.salvarVida({ ...r, id: `v-corpo-${q}-${data}`, tipo: 'corpo', quem: q, data, agua: Math.max(0, (r.agua || 0) + Number(ds.agua)) });
    render(); return true;
  }
  if (ds.corpoNav) { const n = somaDias(diaCorpo || hojeISO(), Number(ds.corpoNav)); diaCorpo = n > hojeISO() ? hojeISO() : n; render(); return true; }
  if (ds.exAbrir) { exAberto = exAberto === ds.exAbrir ? null : ds.exAbrir; render(); return true; }
  if (ds.resp) {
    const q = pessoaVida(); const [k, v] = ds.resp.split('|'); const r = perfilDe(q);
    const perg = PL.PERGUNTAS.find(x => x.k === k);
    const val = perg.multi ? ((r[k] || []).includes(v) ? r[k].filter(x => x !== v) : [...(r[k] || []), v]) : v;
    D.salvarVida({ id: `v-perfil-${q}`, respostas: { ...r, [k]: val } });
    render(); return true;
  }
  if (ds.usarPlano) {
    const q = pessoaVida(); const plano = PL.gerarPlano(perfilDe(q), q);
    const doc = D.vidaItem('v-treinos') || { itens: [] };
    const outros = doc.itens.filter(t => !(t.gerado && (t.quem || 'casal') === q));
    const tem = doc.itens.some(t => t.gerado && (t.quem || 'casal') === q);
    if (tem && !confirm('Trocar a planilha sugerida que já está em uso por esta? Os treinos que vocês criaram à mão continuam.')) return true;
    D.salvarVida({ id: 'v-treinos', itens: [...outros, ...plano.map((t, i) => ({ id: `g${q}${Date.now().toString(36)}${i}`, nome: t.nome, quem: q, dias: t.dias, exercicios: t.exercicios, gerado: true }))] });
    subTreino = 'planilha'; aviso('Planilha pronta! Toque em ▶ começar no dia do treino.'); render(); window.scrollTo(0, 0); return true;
  }
  if (ds.diaNav) { const n = somaDias(diaMarcas || hojeISO(), Number(ds.diaNav)); diaMarcas = n > hojeISO() ? hojeISO() : n; render(); return true; }
  if (ds.subAba) {
    const [qual, k] = ds.subAba.split('|');
    if (qual === 'ciclo') subCiclo = k; else if (qual === 'treino') subTreino = k; else subComida = k;
    render(); window.scrollTo(0, 0); return true;
  }
  if (ds.compra) { const i = D.vidaItem(ds.compra); if (i) D.salvarVida({ id: i.id, feito: !i.feito }); render(); return true; }
  if (ds.compraCat !== undefined) {
    D.salvarLocal({ grupoCompra: ds.compraCat });
    const f = t.closest('form'); if (f) { f.grupo.value = ds.compraCat; f.querySelectorAll('[data-compra-cat]').forEach(b => b.classList.toggle('ativo', b === t.closest('[data-compra-cat]'))); f.nome.focus(); }
    return true;
  }
  if (ds.compraFiltro !== undefined) { D.salvarLocal({ filtroCompras: ds.compraFiltro }); render(); return true; }
  if (ds.compras === 'editar') { editandoCompras = !editandoCompras; render(); return true; }
  if (ds.compras === 'copiar') {
    const txt = textoCompras(true);
    if (!txt) { aviso('Tudo já foi comprado'); return true; }
    const ok = () => aviso('Lista copiada 📋 Cole no bloco de notas');
    const reserva = () => { const ta = document.createElement('textarea'); ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); ok(); } catch { aviso('Não deu para copiar'); } ta.remove(); };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(txt).then(ok, reserva); else reserva();
    return true;
  }
  if (ds.compras === 'secao') {
    const nome = (prompt('Nome da nova categoria (ex.: Pet, Farmácia, Festa):') || '').trim();
    if (!nome) return true;
    const em = (nome.match(/\p{Extended_Pictographic}/u) || [])[0] || '🛍️';
    const doc = D.vidaItem('v-compras-grupos') || {};
    const id = 'g' + Date.now().toString(36);
    D.salvarVida({ ...doc, id: 'v-compras-grupos', tipo: 'comprasgrupos', lista: [...(doc.lista || []), [id, em, nome.replace(/\p{Extended_Pictographic}/gu, '').trim() || nome]] });
    D.salvarLocal({ grupoCompra: id }); aviso(`Categoria "${nome}" criada`); render(); return true;
  }
  if (ds.compras === 'limpar') { compras().filter(i => i.feito).forEach(i => D.removerVida(i.id)); render(); return true; }
  if (ds.compras === 'cardapio') {
    const tem = new Set(compras().map(i => chave(i.nome)));
    const novos = ingredientesDoCardapio({ s: cardapioDaSemana(pessoaVida(), semanaVista || segundaDe(hojeISO()))?.ref }).filter(n => !tem.has(chave(n)));
    novos.forEach((nome, k) => D.salvarVida({ tipo: 'compra', nome, grupo: 'marmita', feito: false, criado: Date.now() + k }));
    aviso(novos.length ? `${novos.length} ${novos.length === 1 ? 'item entrou' : 'itens entraram'} na lista` : 'Nada novo no cardápio para a lista');
    render(); return true;
  }
  if (ds.extras) { mostrarExtras = true; render(); return true; }
  if (ds.pessoaVida) { D.salvarLocal({ pessoaVida: ds.pessoaVida }); editandoTreino = null; modoCardapio = 'ver'; semanaVista = null; editandoReceita = false; render(); return true; }
  if (ds.confirmarCardapio) {
    const q = pessoaVida(); const seg = ds.confirmarCardapio; const atual = cardapioDaSemana(q, seg);
    const doc = D.vidaItem(idDe('v-cardapios', q)) || { semanas: {} };
    const tem = new Set(doTipo('compra').filter(x => !x.feito).map(x => chave(x.nome)));
    const doLucas = q === 'b' && baseLucas() === 'kamila' && !(cardapioDaSemana('a', seg)?.inicio === seg) ? CA.derivarDaKamila(atual?.ref) : null;
    const novos = [...new Set([...ingredientesDoCardapio({ s: atual?.ref }), ...(doLucas ? ingredientesDoCardapio({ s: doLucas }) : [])])].filter(n => !tem.has(chave(n)));
    novos.forEach((nome, i) => D.salvarVida({ tipo: 'compra', nome, grupo: 'marmita', feito: false, criado: Date.now() + i, semana: seg }));
    D.salvarVida({ id: idDe('v-cardapios', q), semanas: doc.semanas || {}, confirmadas: { ...(doc.confirmadas || {}), [seg]: Date.now() } });
    aviso(novos.length ? `Cardápio confirmado: ${novos.length} itens na lista de compras 🛒` : 'Cardápio confirmado. A lista já tinha tudo.');
    render(); return true;
  }
  if (ds.semanaNav) { deslocSug = 0; semanaVista = somaDias(semanaVista || segundaDe(hojeISO()), Number(ds.semanaNav)); modoCardapio = 'ver'; render(); return true; }
  if (ds.faixa) { faixaPreco = ds.faixa; D.salvarLocal({ faixaPreco: ds.faixa }); render(); return true; }
  if (ds.baseLucas) { D.salvarLocal({ baseLucas: ds.baseLucas }); deslocSug = 0; render(); return true; }
  if (ds.qtdRef) { D.salvarLocal({ refeicoesDia: { ...(D.get().local.refeicoesDia || {}), [pessoaVida()]: Number(ds.qtdRef) } }); render(); return true; }
  if (ds.sugerirOutra) { deslocSug++; render(); return true; }
  if (ds.sugerirCardapio) {
    const q = pessoaVida(); const seg = ds.sugerirCardapio;
    const ja = semanasDe(q)[seg];
    const sug = sugestaoDe(q, seg);
    if (!sug) { aviso('Ainda não tenho base para sugerir'); return true; }
    if (ja && !confirm(`Trocar o cardápio da semana de ${dataCurta(seg)} por este?`)) return true;
    deslocSug = 0;
    const doc = D.vidaItem(idDe('v-cardapios', q)) || {};
    const conf = { ...(doc.confirmadas || {}) }; delete conf[seg];
    D.salvarVida({ ...doc, id: idDe('v-cardapios', q), semanas: { ...semanasDe(q), [seg]: sug }, confirmadas: conf });
    semanaVista = seg; modoCardapio = 'ver';
    aviso('Cardápio sugerido ✨ Confira e confirme para montar a lista'); render(); return true;
  }
  if (ds.usarIdeia) {
    const q = pessoaVida(); const seg = semanaVista || segundaDe(hojeISO());
    const ideia = (D.vidaItem(idDe('v-cardapio', q))?.dias || {})[ds.usarIdeia];
    if (ideia && confirm(`Usar o exemplo de ${SEMANA_LONGA[ds.usarIdeia]} como cardápio da semana de ${dataCurta(seg)}?`)) D.salvarVida({ ...(D.vidaItem(idDe('v-cardapios', q)) || {}), id: idDe('v-cardapios', q), semanas: { ...semanasDe(q), [seg]: { ...ideia } } });
    render(); window.scrollTo(0, 0); return true;
  }
  if (ds.apagarCardapio) {
    const q = pessoaVida();
    if (confirm('Apagar este cardápio? As semanas dele passam a usar o cardápio anterior.')) { const sem = { ...semanasDe(q) }; delete sem[ds.apagarCardapio]; D.salvarVida({ ...(D.vidaItem(idDe('v-cardapios', q)) || {}), id: idDe('v-cardapios', q), semanas: sem }); modoCardapio = 'ver'; }
    render(); return true;
  }
  if (ds.modoCardapio) { modoCardapio = ds.modoCardapio; render(); return true; }
  if (ds.editarReceita) { editandoReceita = true; render(); return true; }
  if (ds.vidaApagar) { D.removerVida(ds.vidaApagar); render(); return true; }
  if (ds.vidaApagarData) {
    const [tipo, data] = ds.vidaApagarData.split('|');
    doTipo(tipo).filter(v => v.data === data).forEach(v => D.removerVida(v.id));
    render(); return true;
  }
  return false;
}
export const SELETOR = '[data-base-lucas],[data-qtd-ref],[data-faixa],[data-sugerir-outra],[data-sugerir-cardapio],[data-forca],[data-ex-row],[data-confirmar-cardapio],[data-corpo-nav],[data-ex-abrir],[data-resp],[data-usar-plano],[data-semana-nav],[data-usar-ideia],[data-apagar-cardapio],[data-agua],[data-dia-nav],[data-sub-aba],[data-modo-cardapio],[data-editar-receita],[data-extras],[data-pessoa-vida],[data-cal-ano],[data-cal-dia],[data-marca],[data-compra],[data-compras],[data-treino-comecar],[data-sessao],[data-serie],[data-serie-mais],[data-descanso],[data-vida],[data-treino-editar],[data-treino-feito],[data-treino-desfazer],[data-treino-apagar],[data-vida-apagar],[data-vida-apagar-data],[data-garrafa],[data-compra-cat],[data-compra-filtro]';

export function aoEnviar(f, v, { aposSalvar }) {
  const qual = f.dataset.vidaForm;
  if (!qual) return false;
  if (qual === 'treino') {
    const doc = D.vidaItem('v-treinos') || { itens: [] };
    const linhas = [...f.querySelectorAll('.ex-row')].map(r => { const [n, se, re] = r.querySelectorAll('input'); return n.value.trim() ? `${n.value.trim()} ${Math.max(1, parseInt(se.value, 10) || 3)}x${re.value.trim().replace(/\s+/g, '') || '12'}` : ''; }).filter(Boolean);
    const item = { ...(doc.itens.find(x => x.id === v.id) || {}), id: v.id || `t${Date.now().toString(36)}`, nome: v.nome.trim(), quem: v.quem, exercicios: linhas.join('\n'),
      dias: [...f.querySelectorAll('input[name=dia]:checked')].map(i => Number(i.value)) };
    const itens = doc.itens.some(x => x.id === item.id) ? doc.itens.map(x => (x.id === item.id ? item : x)) : [...doc.itens, item];
    D.salvarVida({ id: 'v-treinos', itens });
    editandoTreino = null; aposSalvar('Treino salvo');
  } else if (qual === 'cardapio') {
    const q = pessoaVida(); const seg = semanaVista || segundaDe(hojeISO());
    const atual = cardapioDaSemana(q, seg);
    const inicio = modoCardapio === 'novo' ? somaDias(seg, 7) : atual?.inicio || seg;
    const antes = semanasDe(q)[inicio] || atual?.ref || {};
    D.salvarVida({ ...(D.vidaItem(idDe('v-cardapios', q)) || {}), id: idDe('v-cardapios', q), semanas: { ...semanasDe(q), [inicio]: Object.fromEntries(REFEICOES.map(([k]) => [k, (v[k] ?? antes[k] ?? '').trim()])) } });
    if (modoCardapio === 'novo') semanaVista = inicio;
    modoCardapio = 'ver'; mostrarExtras = false; aposSalvar(`Cardápio salvo: vale a partir de ${dataCurta(inicio)}`);
  } else if (qual === 'compra') {
    const grupo = v.grupo || 'marmita'; D.salvarLocal({ grupoCompra: grupo });
    for (const nome of v.nome.split(',').map(x => x.trim()).filter(Boolean).map(x => x.charAt(0).toUpperCase() + x.slice(1))) D.salvarVida({ tipo: 'compra', nome, grupo, feito: false, criado: Date.now() });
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
  } else if (qual === 'medidas') {
    const q = pessoaVida(); const data = diaCorpo || hojeISO(); const r = corpoDe(q, data);
    const medidas = Object.fromEntries(MEDIDAS.map(([k]) => { const t = String(v[k] || '').replace(',', '.').trim(); return [k, t ? Number(t) : null]; }));
    D.salvarVida({ ...r, id: `v-corpo-${q}-${data}`, tipo: 'corpo', quem: q, data, medidas });
    aposSalvar('Medidas anotadas 📐');
  } else if (qual === 'corpo') {
    const q = pessoaVida(); const data = diaCorpo || hojeISO(); const r = corpoDe(q, data);
    const n = x => { const t = String(x || '').replace(',', '.').trim(); return t ? Number(t) : null; };
    D.salvarVida({ ...r, id: `v-corpo-${q}-${data}`, tipo: 'corpo', quem: q, data, peso: n(v.peso), temp: n(v.temp), nota: (v.nota || '').trim() });
    aposSalvar('Anotado');
  } else if (qual === 'dia-extra') {
    const data = diaMarcas || hojeISO(); const r = diaReg(data) || {};
    const n = x => { const t = String(x || '').replace(',', '.').trim(); return t ? Number(t) : null; };
    D.salvarVida({ id: `v-dia-${data}`, tipo: 'dia', data, quem: 'b', marcas: r.marcas || [], peso: n(v.peso), temp: n(v.temp), nota: (v.nota || '').trim() });
    aposSalvar('Anotado');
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
export function aoMudar(alvo, { render = () => {} } = {}) {
  if (alvo.dataset?.compraNome) { const v = alvo.value.trim(); if (v) D.salvarVida({ id: alvo.dataset.compraNome, nome: v }); return true; }
  if (alvo.dataset?.compraQtd !== undefined) { D.salvarVida({ id: alvo.dataset.compraQtd, qtd: alvo.value.trim() }); return true; }
  if (alvo.dataset?.compraGrupo) { D.salvarVida({ id: alvo.dataset.compraGrupo, grupo: alvo.value }); render(); return true; }
  if (alvo.dataset?.aguaMeta) {
    const q = pessoaVida() === 'casal' ? 'b' : pessoaVida(); const mt = metaAgua(q);
    D.salvarVida({ ...(D.vidaItem(`v-agua-meta-${q}`) || {}), id: `v-agua-meta-${q}`, tipo: 'aguameta', quem: q, litros: mt.litros, garrafa: mt.garrafa, [alvo.dataset.aguaMeta]: Number(alvo.value) });
    import('./lembretes.js?v=1.31.0').then(L => L.agendar?.({ forcar: true })).catch(() => {});
    render(); return true;
  }
  if (alvo.hasAttribute?.('data-ex-grupo')) {
    if (!alvo.value) return true;
    const box = alvo.closest('form').querySelector('.ex-rows');
    const vazia = [...box.querySelectorAll('.ex-nome')].find(i => !i.value.trim());
    if (vazia) vazia.value = alvo.value; else { const g = EX.acharExercicio(alvo.value)?.grupo; box.insertAdjacentHTML('beforeend', linhaEx({ nome: alvo.value, series: g === 'Cardio' ? 1 : 3, reps: g === 'Cardio' ? '20min' : /Prancha/.test(alvo.value) ? '30s' : '12' })); }
    alvo.value = ''; alvo.closest('form').dataset.mexido = '1'; return true;
  }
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
