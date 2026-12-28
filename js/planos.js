// Planilhas sugeridas: montadas a partir das respostas de cada um.
// Seguem princípios de diretrizes conhecidas (não são prescrição individual):
// • OMS, 2020: adultos, 150 a 300 min por semana de atividade moderada + fortalecimento muscular 2 ou mais dias.
// • ACSM, posicionamento sobre progressão no treino de força (2009): iniciante com 1 a 3 séries de 8 a 12
//   repetições, 2 a 3 vezes por semana; aumentar a carga quando passar das repetições do alvo.
// • Diretriz internacional de SOP (2023): aeróbico + força em 2 dias não seguidos; 250 min por semana
//   ajudam no controle do peso; benefícios para a insulina mesmo sem perder peso.

export const PERGUNTAS = [
  { k: 'objetivo', t: 'Qual o principal objetivo?', op: [['emagrecer', 'Emagrecer'], ['massa', 'Ganhar massa e força'], ['saude', 'Saúde e disposição']] },
  { k: 'local', t: 'Onde vai treinar?', op: [['academia', 'Academia'], ['casa', 'Em casa ou no parque']] },
  { k: 'dias', t: 'Quantos dias por semana dá para treinar?', op: [['2', '2 dias'], ['3', '3 dias'], ['4', '4 dias'], ['5', '5 dias']] },
  { k: 'nivel', t: 'Como está hoje?', op: [['iniciante', 'Começando ou parado há meses'], ['intermediario', 'Treino há mais de 6 meses']] },
  { k: 'tempo', t: 'Quanto tempo por treino?', op: [['30', '30 min'], ['45', '45 min'], ['60', '1 hora']] },
  { k: 'limites', t: 'Alguma dor ou limitação?', multi: true, op: [['joelho', 'Joelho'], ['coluna', 'Coluna ou lombar'], ['ombro', 'Ombro'], ['impacto', 'Prefiro sem impacto']] },
];

// Respostas iniciais: o que já sabemos de cada um. Ninguém precisa aceitar sem conferir.
export const PADRAO = {
  a: { objetivo: 'saude', local: 'academia', dias: '3', nivel: 'iniciante', tempo: '45', limites: [] },
  b: { objetivo: 'emagrecer', local: 'academia', dias: '3', nivel: 'iniciante', tempo: '45', limites: ['impacto'] },
  casal: { objetivo: 'saude', local: 'casa', dias: '2', nivel: 'iniciante', tempo: '45', limites: [] },
};

const DIAS_DA_SEMANA = { 2: [[2], [5]], 3: [[1, 5], [3]], 4: [[1], [2], [4], [5]], 5: [[1], [2], [3], [4], [5]] };

// Trocas por limitação: [exercício que sai, exercício que entra]
const TROCAS = {
  joelho: [['Agachamento com barra', 'Leg press'], ['Agachamento goblet', 'Ponte de glúteo'], ['Afundo com halteres', 'Cadeira abdutora'], ['Afundo parado', 'Ponte de glúteo'], ['Subida no banco', 'Cadeira flexora'], ['Agachamento livre', 'Ponte de glúteo'], ['Polichinelo', 'Bicicleta ergométrica'], ['Escalador', 'Prancha']],
  coluna: [['Levantamento terra', 'Hip thrust'], ['Levantamento terra romeno', 'Cadeira flexora'], ['Remada curvada', 'Remada baixa'], ['Agachamento com barra', 'Leg press'], ['Kettlebell swing', 'Ponte de glúteo'], ['Superman', 'Dead bug']],
  ombro: [['Desenvolvimento com halteres', 'Face pull'], ['Desenvolvimento máquina', 'Face pull'], ['Supino reto com barra', 'Supino máquina'], ['Barra fixa', 'Puxada alta'], ['Tríceps francês na polia', 'Tríceps na polia']],
  impacto: [['Polichinelo', 'Elíptico'], ['Escalador', 'Prancha'], ['Afundo com halteres', 'Afundo parado'], ['Kettlebell swing', 'Ponte de glúteo']],
};

const BLOCOS = {
  academia: {
    fullA: ['Leg press', 'Supino máquina', 'Puxada alta', 'Ponte de glúteo', 'Elevação lateral', 'Prancha'],
    fullB: ['Agachamento goblet', 'Remada baixa', 'Supino com halteres', 'Cadeira flexora', 'Face pull', 'Dead bug'],
    supA: ['Supino com halteres', 'Puxada alta', 'Desenvolvimento máquina', 'Remada baixa', 'Rosca direta com halteres', 'Tríceps na polia'],
    supB: ['Supino inclinado máquina', 'Remada unilateral com halter', 'Elevação lateral', 'Face pull', 'Rosca martelo', 'Tríceps francês na polia'],
    infA: ['Agachamento com barra', 'Leg press', 'Cadeira extensora', 'Mesa flexora', 'Panturrilha em pé', 'Prancha'],
    infB: ['Levantamento terra romeno', 'Hip thrust', 'Afundo parado', 'Cadeira abdutora', 'Panturrilha sentado', 'Dead bug'],
    cardio: ['Elíptico', 'Bicicleta ergométrica', 'Caminhada na esteira'],
  },
  casa: {
    fullA: ['Agachamento livre', 'Flexão inclinada', 'Ponte de glúteo', 'Superman', 'Prancha'],
    fullB: ['Afundo parado', 'Flexão de braço', 'Coice de glúteo', 'Abertura com elástico', 'Dead bug'],
    supA: ['Flexão de braço', 'Abertura com elástico', 'Flexão inclinada', 'Superman', 'Prancha'],
    supB: ['Flexão inclinada', 'Superman', 'Abertura com elástico', 'Dead bug'],
    infA: ['Agachamento livre', 'Afundo parado', 'Ponte de glúteo', 'Panturrilha em pé', 'Prancha'],
    infB: ['Subida no banco', 'Coice de glúteo', 'Sentar e levantar do banco', 'Panturrilha em pé', 'Dead bug'],
    cardio: ['Caminhada ao ar livre', 'Polichinelo', 'Escalador'],
  },
};

function aplicaTrocas(lista, limites) {
  let l = [...lista];
  for (const lim of limites || []) for (const [sai, entra] of TROCAS[lim] || []) l = l.map(x => (x === sai ? entra : x));
  return [...new Set(l)];
}

function series(r) {
  const ini = r.nivel === 'iniciante';
  if (r.objetivo === 'massa') return ini ? '3x10' : '4x8';
  if (r.objetivo === 'emagrecer') return ini ? '2x15' : '3x12';
  return ini ? '2x12' : '3x10';
}
function cardioMin(r) {
  const t = Number(r.tempo) || 45;
  if (r.objetivo === 'emagrecer') return t >= 60 ? 25 : t >= 45 ? 20 : 10;
  if (r.objetivo === 'saude') return t >= 45 ? 15 : 10;
  return t >= 60 ? 10 : 0;
}

// Devolve os treinos sugeridos: [{ nome, dias, exercicios (texto, um por linha), porque }]
export function gerarPlano(r, quem) {
  const b = BLOCOS[r.local] || BLOCOS.academia;
  const n = Math.min(5, Math.max(2, Number(r.dias) || 3));
  const s = series(r); const cm = cardioMin(r);
  const maxEx = Number(r.tempo) <= 30 ? 4 : Number(r.tempo) >= 60 ? 7 : 5;
  const cardio = aplicaTrocas([b.cardio[0]], r.limites)[0];
  const monta = (lista, extraCardio = true) => {
    const ex = aplicaTrocas(lista, r.limites).slice(0, maxEx).map(x => `${x} ${x === 'Prancha' ? s.split('x')[0] + 'x30s' : x === 'Dead bug' ? s.split('x')[0] + 'x10' : s}`);
    if (extraCardio && cm) ex.push(`${cardio} 1x${cm}min`);
    return ex.join('\n');
  };
  const dias = DIAS_DA_SEMANA[n];
  let treinos;
  if (quem === 'casal') {
    treinos = [
      { nome: 'Treino a dois', dias: [6], exercicios: monta(r.local === 'casa' ? ['Agachamento livre', 'Flexão inclinada', 'Ponte de glúteo', 'Abertura com elástico', 'Prancha'] : b.fullA), porque: 'Um treino de corpo todo para fazerem juntos no fim de semana. Cada um usa a carga que aguenta.' },
      { nome: 'Caminhada juntos', dias: [0], exercicios: `Caminhada ao ar livre 1x${Math.max(30, Number(r.tempo) || 45)}min`, porque: 'Ritmo de conversa. Conta para os 150 minutos de atividade por semana da OMS.' },
    ];
    if (n >= 3) treinos.push({ nome: 'Cardio a dois', dias: [3], exercicios: `${aplicaTrocas(['Bicicleta ergométrica'], r.limites)[0]} 1x30min\nPrancha 3x30s`, porque: 'Mais um dia de movimento juntos no meio da semana.' });
  } else if (n <= 3) {
    treinos = [
      { nome: 'Treino A: corpo todo', dias: dias[0], exercicios: monta(b.fullA), porque: 'Para quem treina 2 ou 3 vezes, trabalhar o corpo todo em cada treino é o que mais rende.' },
      { nome: 'Treino B: corpo todo', dias: dias[1] || [], exercicios: monta(b.fullB), porque: 'Varia os exercícios do A para trabalhar os mesmos músculos de outro jeito.' },
    ];
  } else {
    treinos = [
      { nome: 'Superior A', dias: dias[0], exercicios: monta(b.supA, r.objetivo !== 'massa'), porque: 'Com 4 ou mais dias, dividir parte de cima e de baixo dá tempo de cada músculo descansar.' },
      { nome: 'Inferior A', dias: dias[1], exercicios: monta(b.infA), porque: 'Pernas e glúteos: os maiores músculos, os que mais ajudam no metabolismo.' },
      { nome: 'Superior B', dias: dias[2], exercicios: monta(b.supB, r.objetivo !== 'massa'), porque: 'Variação da parte de cima.' },
      { nome: 'Inferior B', dias: dias[3], exercicios: monta(b.infB), porque: 'Variação de pernas, com mais foco atrás da coxa e glúteo.' },
    ];
    if (n === 5) treinos.push({ nome: 'Cardio e abdômen', dias: dias[4], exercicios: `${cardio} 1x30min\nPrancha 3x30s\nDead bug 3x10\nPallof press 3x12`, porque: 'Um dia mais leve para somar minutos de aeróbico.' });
  }
  return treinos;
}

export function dicas(r, quem, condicoes = []) {
  const l = [
    'Comece leve: nas 2 primeiras semanas, use uma carga que daria para fazer mais 3 ou 4 repetições. O foco é aprender o movimento.',
    'Quando fizer todas as séries com as repetições do alvo, o app sugere subir 2,5 kg. Esse aumento aos poucos é o que dá resultado.',
    'Aqueça 5 minutos antes (bicicleta, esteira ou os próprios exercícios sem peso).',
    'Durma bem e coma proteína em todas as refeições: o músculo se forma no descanso.',
  ];
  if (r.objetivo === 'emagrecer') l.push('Para emagrecer, a alimentação manda mais que o treino. O treino de força ajuda a perder gordura sem perder músculo.');
  if (r.objetivo === 'massa') l.push('Para ganhar massa, priorize a carga e o descanso de 1min30 a 2min entre séries. Cardio curto e leve.');
  if (quem === 'b' && condicoes.includes('sop')) l.push('Na SOP, a diretriz internacional (2023) indica aeróbico e força em pelo menos 2 dias não seguidos. Isso melhora a resposta à insulina mesmo antes de o peso cair.');
  if (quem === 'b' && condicoes.includes('ri')) l.push('Com resistência à insulina, uma caminhada de 10 a 15 minutos depois das refeições ajuda a baixar o açúcar no sangue.');
  if (quem === 'b' && condicoes.includes('hashimoto')) l.push('Com Hashimoto, cansaço fora do normal pode ser sinal de que o remédio precisa de ajuste. Se o treino ficar muito pesado de repente, vale falar com a médica.');
  if ((r.limites || []).length) l.push('As trocas por causa das limitações já estão feitas. Se doer durante o exercício (dor, não cansaço), pare e procure um profissional.');
  return l;
}
