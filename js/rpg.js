// Modo jogo do treino: XP, nível, sequência, conquistas, desafio da semana em dupla e "mandar força".
// Tudo é calculado a partir do que já foi anotado (treinos, água, peso, medidas), então nada se perde nem se duplica.
import * as D from './dados.js?v=1.29.1';
import { hojeISO, somaDias, dataCurta } from './util.js?v=1.29.1';

const doTipo = t => D.vidaItens().filter(v => v.tipo === t);
const diaSemana = iso => new Date(`${iso}T12:00:00Z`).getUTCDay();
const segundaDe = d => somaDias(d, -((diaSemana(d) + 6) % 7));
const chave = n => String(n).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
const num = t => { const n = parseFloat(String(t ?? '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };

export const XP = { treino: 100, completo: 40, recorde: 30, agua: 15, medida: 20, desafio: 150, forca: 5 };

const TITULOS = [
  [1, 'Recruta', 'Recruta'], [3, 'Aprendiz', 'Aprendiz'], [5, 'Guerreiro', 'Guerreira'], [8, 'Veterano', 'Veterana'],
  [12, 'Campeão', 'Campeã'], [16, 'Mestre', 'Mestra'], [20, 'Lenda', 'Lenda'],
];
// XP para passar do nível L para o L+1: 300, 400, 500...
export function nivelDe(xp) {
  let nivel = 1, base = 0, custo = 300;
  while (xp >= base + custo) { base += custo; nivel++; custo += 100; }
  return { nivel, noNivel: xp - base, custo };
}
export const tituloDe = (nivel, q) => { let t = TITULOS[0]; for (const x of TITULOS) if (nivel >= x[0]) t = x; return q === 'b' ? t[2] : t[1]; };

// Dias em que cada um treinou
function diasTreino(q) {
  const s = new Set();
  for (const x of [...doTipo('sessao'), ...doTipo('treino-feito')]) if (x.quem === q) s.add(x.data);
  return s;
}
const metaSemanal = q => {
  const dias = new Set();
  for (const t of D.vidaItem('v-treinos')?.itens || []) if ((t.quem || 'casal') === q || (t.quem || 'casal') === 'casal') (t.dias || []).forEach(d => dias.add(d));
  return Math.max(2, Math.min(6, dias.size || 3));
};
const metaMl = q => { const m = D.vidaItem(`v-agua-meta-${q}`) || {}; return Math.round((Number(m.litros) || 3) * 1000); };
const aguaDias = q => { const mt = metaMl(q); return doTipo('corpo').filter(x => x.quem === q && (x.agua || 0) >= mt).map(x => x.data); };

// Desafios em dupla: um por semana, em rodízio
const DESAFIOS = [
  { id: 'tres', t: 'Os dois treinam 3 vezes', desc: 'Cada um faz 3 treinos nesta semana.', meta: 3, conta: (q, dias) => dias.treino[q].length },
  { id: 'agua', t: 'Semana hidratada', desc: 'Cada um bate a meta de água em 4 dias.', meta: 4, conta: (q, dias) => dias.agua[q].length },
  { id: 'junto', t: 'Treino lado a lado', desc: 'Treinar no mesmo dia, 2 vezes na semana.', meta: 2, conta: (q, dias) => dias.treino.a.filter(d => dias.treino.b.includes(d)).length },
  { id: 'quatro', t: 'Desafio dos 4', desc: 'Cada um faz 4 treinos nesta semana.', meta: 4, conta: (q, dias) => dias.treino[q].length },
];
export function desafioDa(seg) {
  const n = Math.floor(new Date(`${seg}T12:00:00Z`).getTime() / (7 * 864e5));
  const d = DESAFIOS[((n % DESAFIOS.length) + DESAFIOS.length) % DESAFIOS.length];
  const ate = somaDias(seg, 6);
  const naSemana = arr => [...arr].filter(x => x >= seg && x <= ate);
  const dias = { treino: { a: naSemana(diasTreino('a')), b: naSemana(diasTreino('b')) }, agua: { a: naSemana(aguaDias('a')), b: naSemana(aguaDias('b')) } };
  const prog = { a: Math.min(d.meta, d.conta('a', dias)), b: Math.min(d.meta, d.conta('b', dias)) };
  return { ...d, seg, prog, feito: prog.a >= d.meta && prog.b >= d.meta };
}

export function ficha(q, hoje = hojeISO()) {
  const sess = doTipo('sessao').filter(x => x.quem === q).sort((a, b) => (a.data < b.data ? -1 : 1));
  const treinos = diasTreino(q);
  let xp = 0; const log = [];
  const ganhar = (n, motivo, data) => { xp += n; log.push({ n, motivo, data }); };
  for (const x of doTipo('treino-feito').filter(x => x.quem === q)) ganhar(XP.treino, 'Treino feito', x.data);
  // Recordes de carga e treinos completos
  const melhor = {}; let recordes = 0;
  for (const s of sess) {
    ganhar(XP.treino, s.nomeTreino || 'Treino', s.data);
    const todas = (s.exercicios || []).flatMap(ex => ex.series || []);
    if (todas.length && todas.every(z => z.feito)) ganhar(XP.completo, 'Treino completo', s.data);
    for (const ex of s.exercicios || []) {
      const kg = Math.max(0, ...(ex.series || []).filter(z => z.feito).map(z => num(z.kg)));
      if (!kg) continue;
      const k = chave(ex.nome);
      if (melhor[k] && kg > melhor[k]) { recordes++; ganhar(XP.recorde, `Recorde: ${ex.nome} ${String(kg).replace('.', ',')} kg`, s.data); }
      melhor[k] = Math.max(melhor[k] || 0, kg);
    }
  }
  const agua = aguaDias(q); agua.forEach(d => ganhar(XP.agua, 'Bateu a meta de água', d));
  const medidasDatas = doTipo('corpo').filter(x => x.quem === q && (x.peso || (x.medidas && Object.values(x.medidas).some(Boolean)))).map(x => x.data);
  const semMed = new Set(medidasDatas.map(segundaDe)); semMed.forEach(s => ganhar(XP.medida, 'Peso ou medidas anotados', s));
  // Desafios das semanas que já acabaram (e o desta, se já foi cumprido)
  let desafios = 0;
  const primeira = [...treinos].sort()[0];
  if (primeira) for (let s = segundaDe(primeira); s <= segundaDe(hoje); s = somaDias(s, 7)) { const d = desafioDa(s); if (d.feito) { desafios++; ganhar(XP.desafio, `Desafio em dupla: ${d.t}`, somaDias(s, 6) > hoje ? hoje : somaDias(s, 6)); } }
  const forcas = doTipo('forca').filter(x => x.de === q); new Set(forcas.map(x => x.data)).forEach(d => ganhar(XP.forca, 'Mandou força', d));

  // Sequência: semanas seguidas batendo a meta de treinos (a semana atual só conta se já bateu)
  const meta = metaSemanal(q);
  const naSemana = s => [...treinos].filter(d => d >= s && d <= somaDias(s, 6)).length;
  let seq = 0; let s = segundaDe(hoje);
  if (naSemana(s) >= meta) seq++;
  for (s = somaDias(s, -7); naSemana(s) >= meta; s = somaDias(s, -7)) seq++;
  let melhorSeq = 0, corr = 0;
  if (primeira) for (let w = segundaDe(primeira); w <= segundaDe(hoje); w = somaDias(w, 7)) { corr = naSemana(w) >= meta ? corr + 1 : 0; melhorSeq = Math.max(melhorSeq, corr); }

  const nv = nivelDe(xp);
  const total = treinos.size;
  const pesos = doTipo('corpo').filter(x => x.quem === q && x.peso).sort((a, b) => (a.data < b.data ? -1 : 1));
  const perdeu = pesos.length > 1 ? pesos[0].peso - pesos[pesos.length - 1].peso : 0;
  const juntos = [...treinos].filter(d => diasTreino(q === 'a' ? 'b' : 'a').has(d)).length;
  const CONQ = [
    ['🥇', 'Primeiro passo', 'Fez o primeiro treino', total >= 1],
    ['🔟', 'Pegou o ritmo', '10 treinos feitos', total >= 10],
    ['🏅', 'Dedicação', '25 treinos feitos', total >= 25],
    ['🏆', 'Meio centenário', '50 treinos feitos', total >= 50],
    ['👑', 'Centenário', '100 treinos feitos', total >= 100],
    ['📅', 'Semana cumprida', `Bateu a meta de ${meta} treinos numa semana`, melhorSeq >= 1],
    ['🔥', 'Um mês firme', '4 semanas seguidas batendo a meta', melhorSeq >= 4],
    ['☄️', 'Imparável', '12 semanas seguidas batendo a meta', melhorSeq >= 12],
    ['💪', 'Mais forte', 'Bateu o primeiro recorde de carga', recordes >= 1],
    ['🦾', 'Máquina', '10 recordes de carga', recordes >= 10],
    ['💧', 'Gota a gota', '7 dias batendo a meta de água', agua.length >= 7],
    ['📐', 'De olho no corpo', 'Anotou peso ou medidas', medidasDatas.length >= 1],
    ['⚖️', 'Primeiros 2 kg', 'Perdeu 2 kg desde a primeira pesagem', perdeu >= 2],
    ['🎯', '5 kg a menos', 'Perdeu 5 kg desde a primeira pesagem', perdeu >= 5],
    ['❤️', 'Lado a lado', 'Treinou no mesmo dia que o outro', juntos >= 1],
    ['🤝', 'Dupla imbatível', 'Cumpriu 4 desafios em dupla', desafios >= 4],
  ].map(([em, t, d, ok]) => ({ em, t, d, ok }));
  return { q, xp, ...nv, titulo: tituloDe(nv.nivel, q), seq, melhorSeq, meta, semana: naSemana(segundaDe(hoje)), total, recordes, conquistas: CONQ, log: log.sort((a, b) => (a.data < b.data ? 1 : -1)) };
}

// Força: um recadinho que o outro recebe no celular
const FRASES = {
  a: ['Bora, {n}! Hoje é dia de treino 💪', '{n}, você está mandando muito bem! 🔥', 'Orgulho de você, {n}! Continua assim ❤️', 'Só mais um treino, {n}. Eu acredito em você! 🏋️'],
  b: ['Bora, {n}! Hoje é dia de treino 💪', '{n}, você está mandando muito bem! 🔥', 'Orgulho de você, {n}! Continua assim ❤️', 'Só mais um treino, {n}. Eu acredito em você! 🏋️'],
};
export function mandarForca(de) {
  const para = de === 'a' ? 'b' : 'a';
  const l = FRASES[de]; const msg = l[Math.floor(Math.random() * l.length)].replace('{n}', D.nomeDe(para));
  D.salvarVida({ tipo: 'forca', de, para, data: hojeISO(), quando: Date.now(), msg });
  return msg;
}
export const forcasRecebidas = q => doTipo('forca').filter(x => x.para === q).sort((a, b) => (b.quando || 0) - (a.quando || 0));
export const forcaHoje = de => doTipo('forca').some(x => x.de === de && x.data === hojeISO());
export { dataCurta };
