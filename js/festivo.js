// Temas festivos: Natal (neve e luzinhas) e Advento (coroa com velas, estrela e calendário com versículos).
// Só aparência: funciona no app instalado e no PC sem baixar nada.
import * as D from './dados.js?v=1.15.2';
import { hojeISO, somaDias, escapar as e } from './util.js?v=1.15.2';

export const FESTIVOS = ['natal', 'advento'];
export const ehFestivo = t => FESTIVOS.includes(t);
export const animando = () => D.get().local.animacao !== false && !matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- Partículas (neve no Natal, brilhos dourados no Advento) ----------
let tela = null, raf = 0, parts = [], tipoAtual = '';
function parar() { cancelAnimationFrame(raf); raf = 0; tela?.remove(); tela = null; parts = []; tipoAtual = ''; }
function iniciar(tipo) {
  if (tela && tipoAtual === tipo) return;
  parar(); tipoAtual = tipo;
  tela = document.createElement('canvas'); tela.className = 'festivo-canvas'; tela.setAttribute('aria-hidden', 'true');
  document.body.appendChild(tela);
  const ctx = tela.getContext('2d'); const dpr = Math.min(2, devicePixelRatio || 1);
  const medir = () => { tela.width = innerWidth * dpr; tela.height = innerHeight * dpr; };
  medir(); addEventListener('resize', medir);
  const n = tipo === 'natal' ? Math.round(Math.min(90, innerWidth / 6)) : Math.round(Math.min(40, innerWidth / 12));
  const nova = (topo) => ({ x: Math.random() * innerWidth, y: topo ? -10 : Math.random() * innerHeight, r: tipo === 'natal' ? 1 + Math.random() * 2.6 : 0.8 + Math.random() * 1.8,
    v: tipo === 'natal' ? 0.35 + Math.random() * 0.9 : 0.15 + Math.random() * 0.35, fase: Math.random() * 6.28, osc: 0.3 + Math.random() * 0.8 });
  parts = Array.from({ length: n }, () => nova(false));
  let t = 0;
  const passo = () => {
    t += 0.016;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of parts) {
      p.y += p.v; p.x += Math.sin(t * p.osc + p.fase) * 0.35;
      if (p.y > innerHeight + 10) Object.assign(p, nova(true));
      if (tipo === 'natal') {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fillStyle = 'rgba(255,255,255,.92)';
        ctx.shadowColor = 'rgba(150,170,200,.6)'; ctx.shadowBlur = 3; ctx.fill();
      } else {
        const brilho = 0.45 + 0.55 * Math.abs(Math.sin(t * 1.5 + p.fase));
        ctx.save(); ctx.translate(p.x, p.y); ctx.fillStyle = `rgba(222,178,60,${brilho})`; ctx.shadowColor = 'rgba(255,215,110,.9)'; ctx.shadowBlur = 6;
        ctx.beginPath(); const r = p.r * 2.2;
        for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); ctx.lineTo(Math.cos(a + Math.PI / 4) * r * 0.32, Math.sin(a + Math.PI / 4) * r * 0.32); }
        ctx.closePath(); ctx.fill(); ctx.restore();
      }
    }
    raf = requestAnimationFrame(passo);
  };
  passo();
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden) cancelAnimationFrame(raf); else if (tela && tipoAtual) { const t = tipoAtual; tipoAtual = ''; tela.remove(); tela = null; iniciar(t); } });

export function aplicar(tema) {
  const raiz = document.documentElement;
  const anim = ehFestivo(tema) && animando();
  raiz.dataset.anim = anim ? 'on' : 'off';
  if (anim) iniciar(tema); else parar();
  let luzes = document.getElementById('luzes-natal');
  if (tema === 'natal' && !luzes) {
    luzes = document.createElement('div'); luzes.id = 'luzes-natal'; luzes.setAttribute('aria-hidden', 'true');
    luzes.innerHTML = Array.from({ length: 18 }, (_, i) => `<i style="--i:${i}"></i>`).join('');
    document.body.prepend(luzes);
  }
  if (tema !== 'natal' && luzes) luzes.remove();
}

// ---------- Datas do Advento ----------
function natalDe(ano) { return `${ano}-12-25`; }
function primeiroDomingoAdvento(ano) {
  const natal = new Date(`${natalDe(ano)}T12:00:00Z`);
  const dow = natal.getUTCDay();                       // domingo antes do Natal = 4º domingo
  const quarto = somaDias(natalDe(ano), -(dow === 0 ? 7 : dow));
  return somaDias(quarto, -21);
}
export function estadoAdvento(h = hojeISO()) {
  const ano = Number(h.slice(0, 4));
  const tempoNatal = h >= `${ano}-12-25` || h <= `${ano}-01-06`;
  if (tempoNatal) return { fase: 'natal', velas: 5 };
  const inicio = primeiroDomingoAdvento(ano);
  if (h < inicio) return { fase: 'antes', velas: 0, faltam: Math.round((new Date(`${inicio}T12:00:00Z`) - new Date(`${h}T12:00:00Z`)) / 864e5) };
  const semana = Math.min(4, Math.floor((new Date(`${h}T12:00:00Z`) - new Date(`${inicio}T12:00:00Z`)) / (7 * 864e5)) + 1);
  return { fase: 'advento', velas: semana, semana };
}
const VELAS = [['esperança', '#6b2fa0'], ['paz', '#6b2fa0'], ['alegria', '#e5739d'], ['amor', '#6b2fa0']];
export function coroa(h = hojeISO()) {
  const st = estadoAdvento(h);
  const txt = st.fase === 'natal' ? 'Tempo do Natal: Cristo nasceu! ✨' : st.fase === 'advento' ? `${st.semana}º domingo do Advento: vela da ${VELAS[st.semana - 1][0]}` : `Faltam ${st.faltam} dias para o Advento`;
  return `<div class="coroa-advento">
    <div class="coroa">${VELAS.map(([n, cor], i) => `<span class="vela ${i < st.velas ? 'acesa' : ''}" style="--cor:${cor}" title="Vela da ${n}"><b></b></span>`).join('')}
      <span class="vela cristo ${st.velas >= 5 ? 'acesa' : ''}" style="--cor:#f6f1e3" title="Vela de Cristo"><b></b></span><i class="ramos"></i></div>
    <p>${txt}</p>
  </div>`;
}
export function faixaNatal(h = hojeISO()) {
  const ano = Number(h.slice(0, 4)); const natal = natalDe(ano);
  const dias = Math.round((new Date(`${natal}T12:00:00Z`) - new Date(`${h}T12:00:00Z`)) / 864e5);
  const txt = h > natal || h <= `${ano}-01-06` ? 'Feliz Natal e um Ano Novo abençoado! 🎄' : dias === 0 ? 'Feliz Natal! 🎅' : `Faltam ${dias} ${dias === 1 ? 'dia' : 'dias'} para o Natal 🎄`;
  return `<div class="faixa-natal"><span class="arvore">🎄</span><p>${txt}</p><span class="presente">🎁</span></div>`;
}

// ---------- Calendário do Advento: 24 portinhas, um versículo e um gesto a dois por dia ----------
const CAL = [
  ['Isaías 9:2', 'O povo que andava em trevas viu uma grande luz.', 'Acendam uma vela no jantar e agradeçam por uma coisa boa do dia.'],
  ['Isaías 7:14', 'Eis que a virgem conceberá e dará à luz um filho, e lhe chamará Emanuel.', 'Escrevam juntos um pedido de oração para este Advento.'],
  ['Miquéias 5:2', 'E tu, Belém, pequena entre as cidades de Judá, de ti sairá o que há de reinar.', 'Lembrem de algo pequeno que fez uma grande diferença na vida de vocês.'],
  ['Isaías 11:1', 'Do tronco de Jessé sairá um rebento, e das suas raízes, um renovo.', 'Liguem para alguém da família que vocês não falam há tempo.'],
  ['Isaías 40:3', 'Preparai o caminho do Senhor.', 'Arrumem juntos um cantinho da casa para o presépio ou para orar.'],
  ['Jeremias 23:5', 'Eis que vêm dias em que levantarei a Davi um Renovo justo.', 'Cada um diz uma qualidade que admira no outro.'],
  ['Lucas 1:30-31', 'Não temas, Maria, porque achaste graça diante de Deus.', 'Conte ao outro um medo, e orem juntos por ele.'],
  ['Lucas 1:37', 'Porque para Deus não haverá impossíveis.', 'Escolham um sonho a dois para entregar em oração.'],
  ['Lucas 1:38', 'Aqui está a serva do Senhor; cumpra-se em mim segundo a tua palavra.', 'Façam algo que o outro gosta, sem ele pedir.'],
  ['Lucas 1:46-47', 'A minha alma engrandece ao Senhor, e o meu espírito se alegra em Deus, meu Salvador.', 'Ouçam juntos uma música de louvor.'],
  ['Mateus 1:21', 'Ele salvará o seu povo dos seus pecados.', 'Peçam perdão por algo pequeno da semana e recomecem leves.'],
  ['Mateus 1:23', 'Emanuel, que quer dizer: Deus conosco.', 'Jantem sem celular na mesa.'],
  ['Lucas 1:78-79', 'A aurora lá do alto nos visitou, para iluminar os que estão nas trevas.', 'Vejam o nascer ou o pôr do sol juntos.'],
  ['Gálatas 4:4', 'Vindo a plenitude do tempo, Deus enviou seu Filho.', 'Separem 15 minutos só para conversar sobre o ano.'],
  ['João 1:14', 'E o Verbo se fez carne e habitou entre nós, cheio de graça e de verdade.', 'Separem roupas ou brinquedos para doar.'],
  ['João 1:5', 'A luz resplandece nas trevas, e as trevas não prevaleceram contra ela.', 'Mandem uma mensagem de carinho para quem está passando por um momento difícil.'],
  ['João 3:16', 'Porque Deus amou o mundo de tal maneira que deu o seu Filho unigênito.', 'Doem um alimento ou uma cesta básica.'],
  ['João 8:12', 'Eu sou a luz do mundo; quem me segue não andará nas trevas.', 'Montem juntos as luzinhas da casa.'],
  ['Tito 2:11', 'A graça de Deus se manifestou, trazendo salvação a todos.', 'Agradeçam a alguém que serve vocês: porteiro, entregador, atendente.'],
  ['1 João 4:9', 'Nisto se manifestou o amor de Deus: em ter enviado o seu Filho ao mundo.', 'Escrevam um bilhete de amor um para o outro.'],
  ['Mateus 2:2', 'Vimos a sua estrela no Oriente e viemos adorá-lo.', 'Façam uma caminhada à noite olhando as estrelas.'],
  ['Mateus 2:10-11', 'Vendo a estrela, alegraram-se com grande alegria.', 'Embrulhem juntos os presentes da família.'],
  ['Lucas 2:10-11', 'Eu vos trago boas notícias de grande alegria: hoje vos nasceu o Salvador, que é Cristo, o Senhor.', 'Leiam juntos Lucas 2:1-20.'],
  ['Lucas 2:14', 'Glória a Deus nas alturas, e paz na terra aos homens de boa vontade.', 'Orem juntos pela ceia e por quem estará à mesa.'],
];
export const NATAL = ['Isaías 9:6', 'Porque um menino nos nasceu, um filho se nos deu; e o seu nome será Maravilhoso Conselheiro, Deus Forte, Pai da Eternidade, Príncipe da Paz.', 'Feliz Natal! Abracem-se e agradeçam pelo ano que viveram juntos.'];

let aberto = null;
export function cartaoCalendario(h = hojeISO()) {
  const mes = h.slice(5, 7), dia = Number(h.slice(8, 10));
  const libera = n => mes === '12' ? n <= dia : mes === '01' && dia <= 6;
  const vistos = new Set(D.get().local.adventoVisto || []);
  const sel = aberto ?? (mes === '12' && dia <= 24 ? dia : mes === '12' && dia >= 25 || mes === '01' ? 25 : null);
  const v = sel === 25 ? NATAL : sel ? CAL[sel - 1] : null;
  return `<section class="cartao calendario-advento">
    <h2>⭐ Calendário do Advento</h2>
    <p class="sub" style="margin:-4px 0 10px">Uma portinha por dia de dezembro, com um versículo e um gesto para fazerem juntos.</p>
    <div class="portas">${CAL.map((_, i) => { const n = i + 1; const ok = libera(n); return `<button class="porta ${ok ? 'liberada' : ''} ${vistos.has(n) ? 'vista' : ''} ${sel === n ? 'sel' : ''}" ${ok ? `data-advento="${n}"` : 'disabled'}>${ok ? n : '🔒'}</button>`; }).join('')}
      <button class="porta natal ${libera(24) && (mes === '01' || dia >= 25) ? 'liberada' : ''} ${sel === 25 ? 'sel' : ''}" ${mes === '01' || (mes === '12' && dia >= 25) ? 'data-advento="25"' : 'disabled'}>🌟</button></div>
    ${v ? `<div class="versiculo"><b>${sel === 25 ? 'Natal' : `Dia ${sel}`} · ${e(v[0])}</b><p>“${e(v[1])}”</p><small>💞 Gesto a dois: ${e(v[2])}</small></div>` : `<p class="dica" style="margin:8px 0 0">As portinhas começam a abrir em 1º de dezembro.</p>`}
  </section>`;
}
export function aoClicar(t, { render }) {
  if (t.dataset.advento) {
    aberto = Number(t.dataset.advento);
    D.salvarLocal({ adventoVisto: [...new Set([...(D.get().local.adventoVisto || []), aberto])] });
    render(); return true;
  }
  return false;
}
export const SELETOR = '[data-advento]';
