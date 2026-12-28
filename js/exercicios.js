// Catálogo de exercícios: nome em português, imagens (2 quadros que alternam, como um gif),
// dica de execução e busca de vídeo.
// Imagens: base aberta free-exercise-db (github.com/yuhonas/free-exercise-db). Os dados são de
// domínio público, mas o autor avisa que as imagens vieram de outro projeto e não garante que sejam
// livres. Por isso elas não são copiadas para o app: são carregadas do GitHub só na hora de mostrar,
// para uso pessoal do casal.
import { escapar as e } from './util.js?v=1.18.0';

const BASE_IMG = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/';

// [nome, id da imagem, grupo, dica, outros nomes]
const LISTA = [
  // Pernas e glúteos
  ['Leg press', 'Leg_Press', 'Pernas', 'Pés na largura do quadril. Desça até o joelho formar 90 graus, sem tirar a lombar do encosto. Não trave o joelho no fim.'],
  ['Agachamento goblet', 'Goblet_Squat', 'Pernas', 'Segure o halter colado no peito. Desça como se fosse sentar, peito aberto e joelhos na direção dos pés.'],
  ['Agachamento com barra', 'Barbell_Squat', 'Pernas', 'Barra apoiada no alto das costas. Desça controlando, coluna neutra, e suba empurrando o chão com o pé inteiro.'],
  ['Sentar e levantar do banco', 'Chair_Squat', 'Pernas', 'Ótimo para começar. Sente no banco de leve e levante sem usar as mãos. Joelhos alinhados com os pés.', ['agachamento no banco']],
  ['Agachamento livre', 'Bodyweight_Squat', 'Pernas', 'Sem peso. Braços à frente para equilibrar, desça até onde conseguir manter os calcanhares no chão.'],
  ['Levantamento terra romeno', 'Romanian_Deadlift', 'Pernas', 'Joelhos levemente dobrados, leve o quadril para trás e desça a barra rente às pernas, coluna reta. Sinta atrás da coxa.', ['stiff', 'terra romeno']],
  ['Levantamento terra', 'Barbell_Deadlift', 'Pernas', 'Barra encostada na canela, costas retas e abdômen firme. Suba empurrando o chão e estendendo quadril e joelhos juntos.'],
  ['Ponte de glúteo', 'Barbell_Glute_Bridge', 'Glúteos', 'Deitada, pés apoiados. Suba o quadril apertando o glúteo e segure 1 segundo no alto. Pode fazer sem peso.', ['elevação de quadril', 'ponte']],
  ['Hip thrust', 'Barbell_Hip_Thrust', 'Glúteos', 'Costas apoiadas no banco. Suba o quadril até o tronco ficar reto, queixo para baixo, e aperte o glúteo no alto.', ['elevação pélvica']],
  ['Cadeira extensora', 'Leg_Extensions', 'Pernas', 'Ajuste o encosto para o joelho ficar no eixo da máquina. Estenda devagar e desça controlando.', ['extensora']],
  ['Mesa flexora', 'Lying_Leg_Curls', 'Pernas', 'Quadril colado no banco. Traga o calcanhar em direção ao glúteo e volte devagar.'],
  ['Cadeira flexora', 'Seated_Leg_Curl', 'Pernas', 'Coxa presa pelo apoio. Dobre os joelhos puxando o rolo para baixo e volte devagar.', ['flexora']],
  ['Cadeira abdutora', 'Thigh_Abductor', 'Glúteos', 'Abra as pernas contra a resistência, segure 1 segundo e volte sem deixar o peso bater.', ['abdutora']],
  ['Cadeira adutora', 'Thigh_Adductor', 'Pernas', 'Feche as pernas contra a resistência, com controle na volta.', ['adutora']],
  ['Panturrilha em pé', 'Standing_Calf_Raises', 'Pernas', 'Suba na ponta dos pés o mais alto que conseguir, segure e desça até alongar.', ['panturrilha']],
  ['Panturrilha sentado', 'Seated_Calf_Raise', 'Pernas', 'Joelhos a 90 graus. Suba os calcanhares, segure no alto e desça devagar.'],
  ['Afundo com halteres', 'Dumbbell_Lunges', 'Pernas', 'Dê um passo à frente e desça até os dois joelhos ficarem perto de 90 graus. Tronco reto.', ['afundo', 'passada']],
  ['Afundo parado', 'Split_Squats', 'Pernas', 'Pés afastados, um à frente do outro. Desça e suba no lugar, sem dar passos.', ['agachamento búlgaro']],
  ['Subida no banco', 'Dumbbell_Step_Ups', 'Pernas', 'Suba no banco empurrando com a perna da frente, sem dar impulso com a de trás. Banco baixo para começar.', ['step up']],
  ['Coice de glúteo', 'Glute_Kickback', 'Glúteos', 'Em quatro apoios, leve uma perna para trás e para cima apertando o glúteo, sem arquear a lombar.', ['glúteo quatro apoios']],
  // Peito
  ['Flexão de braço', 'Pushups', 'Peito', 'Corpo reto da cabeça ao pé. Desça o peito até perto do chão. Se for difícil, apoie os joelhos.', ['flexão']],
  ['Flexão inclinada', 'Incline_Push-Up', 'Peito', 'Mãos num banco ou na parede. Quanto mais alto o apoio, mais fácil. Corpo sempre reto.'],
  ['Supino reto com barra', 'Barbell_Bench_Press_-_Medium_Grip', 'Peito', 'Escápulas encaixadas e pés firmes. Desça a barra até a linha do peito e empurre sem tirar o quadril do banco.', ['supino reto']],
  ['Supino com halteres', 'Dumbbell_Bench_Press', 'Peito', 'Desça os halteres até a altura do peito, cotovelos a uns 45 graus do corpo, e empurre juntando em cima.'],
  ['Supino máquina', 'Leverage_Chest_Press', 'Peito', 'Ajuste o banco para a pegada ficar na altura do meio do peito. Empurre sem tirar as costas do encosto.', ['chest press']],
  ['Supino inclinado máquina', 'Leverage_Incline_Chest_Press', 'Peito', 'Mesma ideia do supino máquina, com foco na parte de cima do peito.'],
  // Costas
  ['Puxada alta', 'Wide-Grip_Lat_Pulldown', 'Costas', 'Puxe a barra até a altura do queixo levando os cotovelos para baixo. Tronco levemente inclinado, sem balançar.', ['pulldown', 'puxada frente']],
  ['Remada baixa', 'Seated_Cable_Rows', 'Costas', 'Coluna reta. Puxe o triângulo até a barriga juntando as escápulas e volte alongando.', ['remada sentada']],
  ['Remada unilateral com halter', 'One-Arm_Dumbbell_Row', 'Costas', 'Mão e joelho apoiados no banco. Puxe o halter em direção ao quadril, sem girar o tronco.', ['serrote']],
  ['Remada curvada', 'Bent_Over_Barbell_Row', 'Costas', 'Tronco inclinado, costas retas. Puxe a barra até a barriga. Evite se tiver dor lombar.'],
  ['Barra fixa assistida', 'Band_Assisted_Pull-Up', 'Costas', 'Use o elástico ou a máquina de barra assistida. Suba até o queixo passar a barra e desça devagar.'],
  ['Barra fixa', 'Pullups', 'Costas', 'Pegada um pouco mais larga que os ombros. Suba sem balançar e desça até esticar os braços.'],
  ['Extensão lombar', 'Hyperextensions_Back_Extensions', 'Costas', 'No banco romano, desça o tronco com a coluna reta e suba até alinhar com as pernas. Sem passar disso.', ['banco romano']],
  // Ombros e braços
  ['Desenvolvimento com halteres', 'Dumbbell_Shoulder_Press', 'Ombros', 'Sentado com encosto. Empurre os halteres para cima sem arquear a lombar.', ['desenvolvimento']],
  ['Desenvolvimento máquina', 'Machine_Shoulder_Military_Press', 'Ombros', 'Costas no encosto, empurre até quase esticar os braços e desça até a altura das orelhas.'],
  ['Elevação lateral', 'Side_Lateral_Raise', 'Ombros', 'Cotovelos levemente dobrados. Suba os halteres até a altura dos ombros, sem impulso. Carga leve.'],
  ['Face pull', 'Face_Pull', 'Ombros', 'Corda na polia alta. Puxe em direção ao rosto abrindo os cotovelos. Ótimo para a postura.'],
  ['Abertura com elástico', 'Band_Pull_Apart', 'Ombros', 'Braços esticados à frente, abra o elástico até encostar no peito, juntando as escápulas.'],
  ['Rosca direta com halteres', 'Dumbbell_Bicep_Curl', 'Braços', 'Cotovelos colados ao corpo. Suba sem balançar o tronco e desça devagar.', ['rosca direta', 'rosca']],
  ['Rosca martelo', 'Hammer_Curls', 'Braços', 'Pegada neutra, palmas viradas uma para a outra. Mesmos cuidados da rosca direta.'],
  ['Tríceps na polia', 'Triceps_Pushdown_-_Rope_Attachment', 'Braços', 'Cotovelos parados ao lado do corpo. Estenda os braços e volte até 90 graus.', ['tríceps corda', 'tríceps pulley']],
  ['Tríceps francês na polia', 'Cable_Rope_Overhead_Triceps_Extension', 'Braços', 'De costas para a polia, braços acima da cabeça. Estenda sem abrir os cotovelos.', ['tríceps francês']],
  // Abdômen e core
  ['Prancha', 'Plank', 'Abdômen', 'Antebraços no chão, corpo reto, abdômen e glúteo firmes. Não deixe o quadril cair. Respire.'],
  ['Dead bug', 'Dead_Bug', 'Abdômen', 'Deitado, braços e pernas para cima. Estique braço e perna opostos sem tirar a lombar do chão.', ['inseto morto']],
  ['Superman', 'Superman', 'Costas', 'Deitado de bruços, levante braços e pernas juntos, segure 2 segundos e desça.'],
  ['Pallof press', 'Pallof_Press', 'Abdômen', 'De lado para a polia, empurre a corda à frente do peito sem deixar o tronco girar.'],
  ['Abdominal máquina', 'Ab_Crunch_Machine', 'Abdômen', 'Enrole o tronco contraindo o abdômen, sem puxar com os braços.'],
  ['Caminhada do fazendeiro', 'Farmers_Walk', 'Corpo todo', 'Um halter pesado em cada mão, ombros para trás. Caminhe com passos curtos e firmes.'],
  ['Kettlebell swing', 'One-Arm_Kettlebell_Swings', 'Corpo todo', 'O movimento vem do quadril, não dos braços. Leve o quadril para trás e projete à frente.'],
  // Cardio
  ['Caminhada na esteira', 'Walking_Treadmill', 'Cardio', 'Ritmo em que dá para conversar, mas não cantar. Inclinação de 3 a 6% deixa mais forte sem impacto.', ['esteira']],
  ['Caminhada ao ar livre', 'Walking_Outdoor', 'Cardio', 'Passos firmes e braços soltos. Bom para fazer juntos.', ['caminhada']],
  ['Elíptico', 'Elliptical_Trainer', 'Cardio', 'Sem impacto nas articulações. Mantenha o tronco reto e use também os braços.', ['transport']],
  ['Bicicleta ergométrica', 'Bicycling_Stationary', 'Cardio', 'Banco na altura do quadril: o joelho fica quase esticado quando o pedal está embaixo.', ['bicicleta', 'bike']],
  ['Remo ergômetro', 'Rowing_Stationary', 'Cardio', 'Empurre primeiro com as pernas, depois puxe com os braços. Coluna reta.', ['remo']],
  ['Escada', 'Stairmaster', 'Cardio', 'Ritmo constante, sem se apoiar com força no corrimão.', ['stairmaster', 'simulador de escada']],
  ['Polichinelo', 'Jumping_Jacks', 'Cardio', 'Tem impacto. Se o joelho incomodar, faça a versão sem pulo, abrindo uma perna de cada vez.'],
  ['Escalador', 'Mountain_Climbers', 'Cardio', 'Em posição de flexão, traga os joelhos alternados em direção ao peito, quadril baixo.'],
];

const sem = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
export const CATALOGO = LISTA.map(([nome, img, grupo, dica, outros = []]) => ({ nome, img, grupo, dica, chaves: [nome, ...outros].map(sem) }));

// Acha o exercício pelo nome escrito no treino (aceita apelidos e nomes parecidos)
export function acharExercicio(nome) {
  const n = sem(nome);
  if (!n) return null;
  let melhor = null;
  for (const ex of CATALOGO) for (const c of ex.chaves) {
    if (n === c) return ex;
    if ((n.startsWith(c) || n.includes(c)) && (!melhor || c.length > melhor.c.length)) melhor = { ex, c };
  }
  return melhor?.ex || null;
}

export const linkVideo = nome => `https://www.youtube.com/results?search_query=${encodeURIComponent(`${nome} como fazer execução correta`)}`;

// Dois quadros que se alternam (parece um gif e pesa pouco). Carrega só quando aparece na tela.
export function animacao(ex, classe = '') {
  if (!ex) return `<span class="ex-anim vazio ${classe}">🏋️</span>`;
  return `<span class="ex-anim ${classe}" title="${e(ex.nome)}"><img loading="lazy" alt="" src="${BASE_IMG}${ex.img}/0.jpg"><img loading="lazy" alt="${e(ex.nome)}" src="${BASE_IMG}${ex.img}/1.jpg"></span>`;
}

export function detalhe(ex, nome) {
  return `<div class="ex-detalhe">${animacao(ex, 'grande')}
    ${ex ? `<p><b>${e(ex.grupo)}.</b> ${e(ex.dica)}</p>` : '<p class="sub">Este exercício não está no catálogo, então não tenho imagem dele.</p>'}
    <a class="btn contorno largo" href="${linkVideo(ex?.nome || nome)}" target="_blank" rel="noopener">▶ Ver vídeos de como fazer</a></div>`;
}
