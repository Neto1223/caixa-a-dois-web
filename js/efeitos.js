// Animações com significado: o coração bate, o dinheiro cai, a folha do calendário vira.
// Leves (poucas partículas, só transform/opacity) e desligadas para quem pede menos movimento.

const calmo = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// Bichinhos que saem de um botão: 'sobe' (corações), 'cai' (moedas) ou 'estoura' (confete)
export function particulas(el, emojis, { modo = 'sobe', qtd = 7 } = {}) {
  if (!el || calmo() || !el.getBoundingClientRect) return;
  const r = el.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  for (let i = 0; i < qtd; i++) {
    const s = document.createElement('span'); s.className = 'particula'; s.textContent = emojis[i % emojis.length];
    s.style.left = `${cx}px`; s.style.top = `${cy}px`; s.style.fontSize = `${14 + Math.random() * 10}px`;
    document.body.appendChild(s);
    const ang = (Math.random() - .5) * (modo === 'estoura' ? Math.PI * 2 : 1.6);
    const dist = 40 + Math.random() * 50;
    const dx = modo === 'estoura' ? Math.cos(ang) * dist : (Math.random() - .5) * 90;
    const dy = modo === 'sobe' ? -(50 + Math.random() * 60) : modo === 'cai' ? 120 + Math.random() * 120 : Math.sin(ang) * dist;
    const rot = (Math.random() - .5) * (modo === 'cai' ? 540 : 60);
    const dur = modo === 'cai' ? 900 + Math.random() * 500 : 700 + Math.random() * 400;
    const frames = modo === 'cai'
      ? [{ transform: 'translate(-50%,-50%) translateY(-20px) scale(.6)', opacity: 0 }, { transform: `translate(-50%,-50%) translate(${dx * .3}px, 10px) scale(1)`, opacity: 1, offset: .15 }, { transform: `translate(-50%,-50%) translate(${dx}px, ${dy}px) rotate(${rot}deg)`, opacity: 0 }]
      : [{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 0 }, { transform: `translate(-50%,-50%) translate(${dx * .4}px, ${dy * .4}px) scale(1.1)`, opacity: 1, offset: .3 }, { transform: `translate(-50%,-50%) translate(${dx}px, ${dy}px) rotate(${rot}deg) scale(.8)`, opacity: 0 }];
    s.animate(frames, { duration: dur, delay: i * 45, easing: modo === 'cai' ? 'cubic-bezier(.4,0,.8,.6)' : 'cubic-bezier(.2,.9,.25,1)', fill: 'both' }).onfinish = () => s.remove();
  }
}

// Reinicia uma animação CSS num elemento (para poder repetir a cada toque)
export function tocar(el, classe, ms = 900) {
  if (!el || calmo()) return;
  el.classList.remove(classe); void el.offsetWidth; el.classList.add(classe);
  clearTimeout(el['_t' + classe]); el['_t' + classe] = setTimeout(() => el.classList.remove(classe), ms);
}

// Cada área com o seu jeitinho
export let arrastandoAba = false;
export const definirArrasto = v => { arrastandoAba = v; };
export function aoEntrarArea(btn) {
  const a = btn?.dataset?.area;
  if (arrastandoAba) return; // durante o arrasto entre abas, só anima quando o dedo solta
  if (a === 'vida') { tocar(btn, 'fx-bate'); particulas(btn, ['💚', '💗', '🤍'], { modo: 'estoura', qtd: 7 }); }
  else if (a === 'fin') { tocar(btn, 'fx-moeda'); particulas(btn, ['🪙', '💵', '🪙'], { modo: 'estoura', qtd: 7 }); }
  else if (a === 'agenda') { tocar(btn, 'fx-folha'); particulas(btn, ['📅', '🗓️', '✨'], { modo: 'estoura', qtd: 7 }); }
  else if (a === 'tarefas') { tocar(btn, 'fx-marca', 900); particulas(btn, ['✅', '✔️', '⭐'], { modo: 'estoura', qtd: 7 }); }
}

// Comemorações pelo que acabou de acontecer, lidas pelo aviso que aparece embaixo
const COMEMORA = [
  [/💪|treino/i, ['💪', '🔥', '⭐'], 'estoura'],
  [/✅|confirmad|feito|concluí/i, ['✨', '✅', '🎉'], 'estoura'],
  [/🎉|parabéns|nível|conquist|\bmetas?\b/i, ['🎉', '🎊', '✨', '⭐'], 'estoura'],
  [/entrada|receb|salário|💰/i, ['🪙', '💵', '✨'], 'sobe'],
  [/💧|água/i, ['💧', '💦'], 'sobe'],
  [/📥|importad/i, ['📅', '✨'], 'sobe'],
  [/❤️|💚|💗/, ['💗', '💚'], 'sobe'],
];
export function comemorar(el, txt) {
  const r = COMEMORA.find(([re]) => re.test(String(txt || '')));
  if (r) particulas(el, r[1], { modo: r[2], qtd: r[2] === 'estoura' ? 10 : 7 });
}
