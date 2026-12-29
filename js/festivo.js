// Temas festivos: Natal (neve e luzinhas) e Advento (coroa com velas, estrela e calendário com versículos).
// Só aparência: funciona no app instalado e no PC sem baixar nada.
import * as D from './dados.js?v=1.32.1';
import { hojeISO, somaDias, escapar as e } from './util.js?v=1.32.1';

export const FESTIVOS = ['natal', 'advento', 'anonovo', 'carnaval', 'pascoa', 'namorados', 'junina', 'neon', 'magia', 'herois'];
export const ehFestivo = t => FESTIVOS.includes(t);
// Temas que vocês escolhem (os de data ligam sozinhos)
// [id, emoji, nome, descrição, disponível até]
export const ESCOLHA = [
  ['neon', '🌆', 'Noite neon', 'Cidade grande à noite: rosa e azul neon e chuva brilhando', '2027-01-19'],
  ['magia', '🏰', 'Escola de magia', 'Castelo à noite, velas flutuando e brilhos dourados', '2027-03-31'],
  ['herois', '🛡️', 'Multiverso de heróis', 'Vermelho, azul e dourado, com faíscas de portal girando', '2026-12-30'],
];
// Todos os temas, para experimentar
export const TODOS = [['claro', '☀️', 'Claro'], ['escuro', '🌙', 'Escuro'], ['neon', '🌆', 'Noite neon'], ['magia', '🏰', 'Escola de magia'], ['herois', '🛡️', 'Heróis'], ['anonovo', '🎆', 'Ano Novo'], ['carnaval', '🎭', 'Carnaval'], ['pascoa', '✝️', 'Páscoa'], ['namorados', '💘', 'Namorados'], ['junina', '🌽', 'Festa Junina'], ['advento', '🕯️', 'Advento'], ['natal', '🎄', 'Natal']];
export const disponivel = id => { const t = ESCOLHA.find(x => x[0] === id); return !t || hojeISO() <= t[4]; };
// Datas comemorativas: ligam sozinhas e voltam ao tema de vocês quando passam
export function pascoaDe(ano) { // algoritmo de Meeus/Jones/Butcher
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e2 = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e2 + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}
export function datasDoAno(ano) {
  const p = pascoaDe(ano);
  return [
    ['anonovo', `${ano}-01-01`, `${ano}-01-01`, 'Ano Novo', '🎆'],
    ['carnaval', somaDias(p, -50), somaDias(p, -46), 'Carnaval', '🎭'],
    ['pascoa', somaDias(p, -1), somaDias(p, 1), 'Páscoa', '✝️'],
    ['namorados', `${ano}-06-12`, `${ano}-06-12`, 'Dia dos Namorados', '💘'],
    ['junina', `${ano}-06-13`, `${ano}-06-29`, 'Festa Junina', '🌽'],
    ['advento', primeiroDomingoAdvento(ano), `${ano}-12-23`, 'Advento', '🕯️'],
    ['natal', `${ano}-12-24`, `${ano}-12-26`, 'Natal', '🎄'],
    ['anonovo', `${ano}-12-31`, `${ano}-12-31`, 'Ano Novo', '🎆'],
  ];
}
export function temaDaData(h = hojeISO()) {
  const d = datasDoAno(Number(h.slice(0, 4))).find(([, de, ate]) => h >= de && h <= ate);
  return d ? { id: d[0], ate: d[2], nome: d[3], em: d[4] } : null;
}
export function proximasDatas(h = hojeISO(), n = 4) {
  const ano = Number(h.slice(0, 4));
  return [...datasDoAno(ano), ...datasDoAno(ano + 1)].filter(([, , ate]) => ate >= h).slice(0, n).map(([id, de, ate, nome, em]) => ({ id, de, ate, nome, em }));
}
// O tema que vale agora: a data comemorativa (se a troca automática estiver ligada) ou o escolhido
export function temaEfetivo() {
  const l = D.get().local;
  if (l.temaTeste) return l.temaTeste;
  const escolhido = l.tema === 'escuro' || (['neon', 'magia', 'herois'].includes(l.tema) && disponivel(l.tema)) ? l.tema : 'claro';
  const data = l.temaAuto !== false ? temaDaData() : null;
  return data ? data.id : escolhido;
}
export const animando = () => D.get().local.animacao !== false && !matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- Partículas (neve no Natal, brilhos dourados no Advento) ----------
let tela = null, raf = 0, parts = [], tipoAtual = '';
function parar() { cancelAnimationFrame(raf); raf = 0; tela?.remove(); tela = null; parts = []; tipoAtual = ''; }
const CORES_FOGOS = ['#ffd166', '#ef476f', '#06d6a0', '#4cc9f0', '#f72585', '#ffffff'];
// Animações discretas: menos partículas e mais devagar, para enfeitar sem atrapalhar
const QTD = { carnaval: 34, herois: 28, natal: 40, advento: 20, anonovo: 0, pascoa: 16, namorados: 12, junina: 22, neon: 26, magia: 9 };
const LENTO = 0.5;
function iniciar(tipo) {
  if (tela && tipoAtual === tipo) return;
  parar(); tipoAtual = tipo;
  tela = document.createElement('canvas'); tela.className = 'festivo-canvas'; tela.setAttribute('aria-hidden', 'true');
  document.body.appendChild(tela);
  const ctx = tela.getContext('2d'); const dpr = Math.min(2, devicePixelRatio || 1);
  const W = () => innerWidth, H = () => innerHeight;
  const medir = () => { tela.width = W() * dpr; tela.height = H() * dpr; };
  medir(); addEventListener('resize', medir);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const nova = topo => {
    const p = { x: rnd(0, W()), y: topo ? -12 : rnd(0, H()), fase: rnd(0, 6.28), osc: rnd(0.3, 1.1) };
    if (tipo === 'natal') Object.assign(p, { r: rnd(1, 3.6), v: rnd(0.35, 1.25) });
    else if (tipo === 'advento') Object.assign(p, { r: rnd(0.8, 2.6), v: rnd(0.15, 0.5) });
    else if (tipo === 'pascoa') Object.assign(p, { r: rnd(3, 9), v: -rnd(0.15, 0.45), y: topo ? H() + 12 : rnd(0, H()) });
    else if (tipo === 'namorados') Object.assign(p, { r: rnd(6, 13), v: -rnd(0.3, 0.8), y: topo ? H() + 14 : rnd(0, H()), cor: Math.random() < .5 ? '#e0457b' : '#ff8fb1' });
    else if (tipo === 'junina') Object.assign(p, { r: rnd(3, 6), v: rnd(0.6, 1.4), cor: CORES_FOGOS[Math.floor(rnd(0, 5))], giro: rnd(0, 6.28) });
    else if (tipo === 'carnaval') Object.assign(p, { r: rnd(3, 7), v: rnd(0.8, 1.8), cor: ['#9c36b5', '#2f9e44', '#fab005', '#e64980', '#1c7ed6', '#fd7e14'][Math.floor(rnd(0, 6))], giro: rnd(0, 6.28), fita: Math.random() < 0.15 });
    else if (tipo === 'herois') Object.assign(p, { ang: rnd(0, 6.28), raio: rnd(20, 70), vel: rnd(0.01, 0.03), r: rnd(1, 2.6), vida: rnd(0, 1) });
    else if (tipo === 'neon') Object.assign(p, { r: rnd(8, 22), v: rnd(5, 9), cor: Math.random() < .5 ? 'rgba(255,60,180,' : 'rgba(60,220,255,' });
    else if (tipo === 'magia') Object.assign(p, { r: rnd(5, 8), v: rnd(0.08, 0.2) * (Math.random() < .5 ? 1 : -1), base: rnd(40, H() - 120), y: 0 });
    return p;
  };
  parts = Array.from({ length: Math.round((QTD[tipo] || 30) * Math.min(1, W() / 420)) }, () => nova(false));
  const fogos = []; let proximo = 0;
  let t = 0;
  const estrela = (r, pontas = 4, miolo = 0.32) => { ctx.beginPath(); for (let i = 0; i < pontas; i++) { const a = i * 2 * Math.PI / pontas; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); ctx.lineTo(Math.cos(a + Math.PI / pontas) * r * miolo, Math.sin(a + Math.PI / pontas) * r * miolo); } ctx.closePath(); };
  const coracao = r => { ctx.beginPath(); ctx.moveTo(0, r * 0.35); ctx.bezierCurveTo(-r, -r * 0.4, -r * 0.4, -r * 1.1, 0, -r * 0.45); ctx.bezierCurveTo(r * 0.4, -r * 1.1, r, -r * 0.4, 0, r * 0.35); ctx.fill(); };
  const passo = () => {
    t += 0.016 * LENTO;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W(), H());
    if (tipo === 'anonovo') {
      if (t > proximo) { proximo = t + rnd(1.4, 3); fogos.push({ x: rnd(W() * 0.15, W() * 0.85), y: H() + 5, vy: -rnd(6, 8.5), alvo: rnd(H() * 0.12, H() * 0.45), cor: CORES_FOGOS[Math.floor(rnd(0, 6))], estouro: null }); }
      for (let i = fogos.length - 1; i >= 0; i--) {
        const f = fogos[i];
        if (!f.estouro) {
          f.y += f.vy; f.vy *= 0.985;
          ctx.fillStyle = f.cor; ctx.beginPath(); ctx.arc(f.x, f.y, 2, 0, 6.283); ctx.fill();
          if (f.y <= f.alvo || f.vy > -1.2) f.estouro = Array.from({ length: 46 }, (_, k) => { const a = k / 46 * 6.283, v = rnd(1.4, 3.6); return { x: f.x, y: f.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vida: 1 }; });
        } else {
          let vivas = 0;
          for (const q of f.estouro) {
            q.x += q.vx; q.y += q.vy; q.vy += 0.035; q.vx *= 0.985; q.vida -= 0.012;
            if (q.vida <= 0) continue; vivas++;
            ctx.globalAlpha = q.vida; ctx.fillStyle = f.cor; ctx.shadowColor = f.cor; ctx.shadowBlur = 6;
            ctx.beginPath(); ctx.arc(q.x, q.y, 1.8, 0, 6.283); ctx.fill();
          }
          ctx.globalAlpha = 1; ctx.shadowBlur = 0;
          if (!vivas) fogos.splice(i, 1);
        }
      }
    }
    for (const p of parts) {
      if (tipo === 'herois') { // faíscas girando num portal no canto
        const cx = W() * 0.82, cy = H() * 0.2;
        p.ang += p.vel * LENTO; p.vida += 0.008 * LENTO; if (p.vida > 1) { p.vida = 0; p.raio = rnd(20, 70); }
        const rr = p.raio + p.vida * 40;
        const x = cx + Math.cos(p.ang) * rr, y = cy + Math.sin(p.ang) * rr * 0.9;
        ctx.globalAlpha = 1 - p.vida; ctx.fillStyle = '#ffb347'; ctx.shadowColor = '#ff8c1a'; ctx.shadowBlur = 8;
        ctx.beginPath(); ctx.arc(x, y, p.r, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1; ctx.shadowBlur = 0;
        continue;
      }
      if (tipo === 'magia') {
        p.x += p.v * LENTO; if (p.x < -20) p.x = W() + 20; if (p.x > W() + 20) p.x = -20;
        const y = p.base + Math.sin(t * 0.6 + p.fase) * 14;
        ctx.save(); ctx.translate(p.x, y);
        ctx.fillStyle = '#f3ead2'; ctx.fillRect(-p.r * 0.35, 0, p.r * 0.7, p.r * 2.4);
        const fl = 1 + Math.sin(t * 9 + p.fase) * 0.12;
        ctx.fillStyle = 'rgba(255,200,90,.95)'; ctx.shadowColor = 'rgba(255,190,80,1)'; ctx.shadowBlur = 14;
        ctx.beginPath(); ctx.ellipse(0, -p.r * 0.55, p.r * 0.32, p.r * 0.6 * fl, 0, 0, 6.283); ctx.fill(); ctx.restore();
        continue;
      }
      p.y += p.v * LENTO;
      if (tipo !== 'neon') p.x += Math.sin(t * p.osc + p.fase) * (tipo === 'namorados' || tipo === 'pascoa' ? 0.5 : 0.35);
      if (p.y > H() + 20 || p.y < -30) Object.assign(p, nova(true));
      ctx.save(); ctx.translate(p.x, p.y);
      if (tipo === 'natal') { ctx.beginPath(); ctx.arc(0, 0, p.r, 0, 6.283); ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.shadowColor = 'rgba(150,170,200,.6)'; ctx.shadowBlur = 3; ctx.fill(); }
      else if (tipo === 'advento') { const b = 0.45 + 0.55 * Math.abs(Math.sin(t * 1.5 + p.fase)); ctx.fillStyle = `rgba(222,178,60,${b})`; ctx.shadowColor = 'rgba(255,215,110,.9)'; ctx.shadowBlur = 6; estrela(p.r * 2.2); ctx.fill(); }
      else if (tipo === 'pascoa') { const g = ctx.createRadialGradient(0, 0, 0, 0, 0, p.r); g.addColorStop(0, 'rgba(255,240,180,.7)'); g.addColorStop(1, 'rgba(255,240,180,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, p.r, 0, 6.283); ctx.fill(); }
      else if (tipo === 'namorados') { ctx.globalAlpha = 0.75; ctx.fillStyle = p.cor; ctx.rotate(Math.sin(t + p.fase) * 0.3); coracao(p.r); }
      else if (tipo === 'junina') { ctx.rotate(p.giro + t * 2); ctx.fillStyle = p.cor; ctx.fillRect(-p.r / 2, -p.r / 3, p.r, p.r * 0.66); }
      else if (tipo === 'carnaval') { ctx.rotate(p.giro + t * 2.5); ctx.fillStyle = p.cor; if (p.fita) { ctx.strokeStyle = p.cor; ctx.lineWidth = 2; ctx.beginPath(); for (let k = 0; k < 6; k++) ctx.lineTo(Math.sin(k + t * 3) * 4, k * 5); ctx.stroke(); } else ctx.fillRect(-p.r / 2, -p.r / 3, p.r, p.r * 0.66); }
      else if (tipo === 'neon') { const g = ctx.createLinearGradient(0, -p.r, 0, 0); g.addColorStop(0, p.cor + '0)'); g.addColorStop(1, p.cor + '.8)'); ctx.strokeStyle = g; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(0, -p.r); ctx.lineTo(0, 0); ctx.stroke(); }
      ctx.restore();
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
  let band = document.getElementById('bandeirinhas');
  if (tema === 'junina' && !band) {
    band = document.createElement('div'); band.id = 'bandeirinhas'; band.setAttribute('aria-hidden', 'true');
    band.innerHTML = Array.from({ length: 16 }, (_, i) => `<i style="--i:${i}"></i>`).join('');
    document.body.prepend(band);
  }
  if (tema !== 'junina' && band) band.remove();
}
// Faixa no topo das telas iniciais
export function faixa(tema, h = hojeISO()) {
  if (tema === 'natal') return faixaNatal(h);
  if (tema === 'advento') return coroa(h);
  const ano = Number(h.slice(0, 4));
  const f = {
    anonovo: h.endsWith('12-31') ? ['🥂', `Hoje à meia-noite começa ${ano + 1}. Que seja um ano abençoado para vocês!`, '🎆'] : ['🎆', `Feliz ${ano}! Um ano novo cheio de conquistas a dois.`, '🥂'],
    pascoa: ['✝️', 'Feliz Páscoa! Ele ressuscitou. Aleluia!', '🕊️'],
    namorados: ['💘', 'Feliz Dia dos Namorados! Que tal um programa a dois hoje?', '🌹'],
    carnaval: ['🎭', 'É Carnaval! Alegria, descanso e muito cuidado um com o outro.', '🎉'],
    junina: ['🌽', 'Arraiá! Mês de quentão sem álcool, pipoca e pé de moleque.', '🔥'],
  }[tema];
  return f ? `<div class="faixa-festa faixa-${tema}"><span class="i1">${f[0]}</span><p>${f[1]}</p><span class="i2">${f[2]}</span></div>` : '';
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
  ['Isaías 9:2', 'O povo que andava em trevas viu grande luz.', 'Acendam uma vela no jantar e agradeçam por uma coisa boa do dia.'],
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
  ['Lucas 2:10-11', 'Estou aqui para lhes trazer boa-nova de grande alegria, que será para todo o povo: é que hoje, na cidade de Davi, lhes nasceu o Salvador, que é Cristo, o Senhor.', 'Leiam juntos Lucas 2:1-20.'],
  ['Lucas 2:14', 'Glória a Deus nas maiores alturas, e paz na terra entre os homens, a quem ele quer bem.', 'Orem juntos pela ceia e por quem estará à mesa.'],
];
export const NATAL = ['Isaías 9:6', 'Porque um menino nos nasceu, um filho se nos deu. O governo está sobre os seus ombros, e o seu nome será: Maravilhoso Conselheiro, Deus Forte, Pai da Eternidade, Príncipe da Paz.', 'Feliz Natal! Abracem-se e agradeçam pelo ano que viveram juntos.'];

const LIVROS = { 'Isaías': 'is', 'Miquéias': 'mq', 'Jeremias': 'jr', 'Lucas': 'lc', 'Mateus': 'mt', 'Gálatas': 'gl', 'João': 'jo', 'Tito': 'tt', '1 João': '1jo' };
// Abre o trecho na Nova Almeida Atualizada (a Bíblia de vocês)
export function linkNAA(ref) {
  const m = ref.match(/^(.+) (\d+):([\d-]+)$/); if (!m || !LIVROS[m[1]]) return '';
  return `https://www.bibliaonline.com.br/naa/${LIVROS[m[1]]}/${m[2]}/${m[3].replace('-', ',')}`;
}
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
    ${v ? `<div class="versiculo"><b>${sel === 25 ? 'Natal' : `Dia ${sel}`} · ${e(v[0])}</b><p>“${e(v[1])}”</p><a class="ler-naa" href="${linkNAA(v[0])}" target="_blank" rel="noopener">📖 Ler na NAA</a><small>💞 Gesto a dois: ${e(v[2])}</small></div>` : `<p class="dica" style="margin:8px 0 0">As portinhas começam a abrir em 1º de dezembro.</p>`}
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
