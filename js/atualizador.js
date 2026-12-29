// Atualização automática das telas e da lógica, sem instalar APK novo.
// O app confere um arquivo no Supabase de vocês; se houver versão nova, baixa em segundo plano
// e ela passa a valer da próxima vez que o app for aberto. Se a versão nova não abrir direito,
// o plugin volta sozinho para a anterior.
import { SUPABASE_URL } from './config.js?v=1.26.0';
import { VERSAO } from './versao.js?v=1.26.0';

const MANIFESTO = `${SUPABASE_URL}/storage/v1/object/public/atualizacoes/versao.json`;
let cache = null;

function plugin() {
  const C = window.Capacitor;
  if (!C || !C.isNativePlatform?.()) return null;
  if (!cache) cache = C.registerPlugin('CapacitorUpdater');
  return cache;
}

function maisNova(a, b) {
  const pa = String(a).split('.').map(Number), pb = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0); }
  return false;
}

// Precisa ser chamado logo que o app abre: avisa que esta versão funcionou.
export async function confirmarQueAbriu() {
  const p = plugin();
  if (!p) return;
  try { await p.notifyAppReady(); } catch { /* sem plugin, segue */ }
  setTimeout(limparAntigas, 8000);
}

// Apaga do celular as versões antigas já baixadas (cada uma ocupa uns 600 KB).
// Fica só a versão em uso e as mais novas que ainda vão entrar.
async function limparAntigas() {
  const p = plugin();
  if (!p) return;
  try {
    const atual = (await p.current())?.bundle?.id;
    const { bundles = [] } = await p.list();
    for (const b of bundles) {
      if (!b.id || b.id === 'builtin' || b.id === atual) continue;
      if (b.status === 'success' && !maisNova(b.version, VERSAO)) await p.delete({ id: b.id }).catch(() => {});
    }
  } catch { /* se não der, tenta de novo na próxima abertura */ }
}

// Se ninguém tocou na tela ainda (app acabou de abrir), dá para trocar de versão na hora.
const abertoEm = Date.now();
let mexeu = false;
['pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, () => { mexeu = true; }, { once: true, capture: true }));
const podeTrocarJa = () => !mexeu && Date.now() - abertoEm < 20000;

// Versão nova encontrada (fica guardada para o cartão "Atualizar agora")
const CHAVE = 'caixa-a-dois:versao-pronta';
export function versaoPronta() {
  try { const v = localStorage.getItem(CHAVE); return v && maisNova(v, VERSAO) ? v : null; } catch { return null; }
}
let aoAchar = null;
export function quandoAcharNova(fn) { aoAchar = fn; }
function marcarPronta(v) {
  try {
    if (localStorage.getItem(CHAVE) === v) return;
    localStorage.setItem(CHAVE, v);
  } catch { /* ignora */ }
  aoAchar?.(v);
}

export async function procurar({ avisar, aplicarJa = false } = {}) {
  const p = plugin();
  if (!p) { // PC: só confere se o site tem versão nova, e o cartão recarrega a página
    // Confere a versão que o PRÓPRIO site já está servindo (ele demora uns minutos para receber a nova)
    try {
      const html = await (await fetch(`${location.pathname}?t=${Date.now()}`, { cache: 'no-store' })).text();
      const v = html.match(/app\.js\?v=([\d.]+)/)?.[1];
      if (v && maisNova(v, VERSAO)) marcarPronta(v);
      else try { localStorage.removeItem(CHAVE); } catch { /* ignora */ }
    } catch { /* sem internet */ }
    return { estado: 'navegador' };
  }
  try {
    const r = await fetch(`${MANIFESTO}?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return { estado: 'sem-manifesto', erro: `servidor respondeu ${r.status}` };
    const m = await r.json();
    if (!m.version || !m.url || !maisNova(m.version, VERSAO)) return { estado: 'em-dia' };
    const { bundles = [] } = await p.list();
    const mesmas = bundles.filter(b => b.version === m.version);
    // Essa versão já falhou neste aparelho: não fica tentando em loop, só avisa.
    if (mesmas.some(b => b.status === 'error')) return { estado: 'erro', erro: `a versão ${m.version} falhou ao abrir e foi desfeita` };
    let pacote = mesmas.find(b => b.status === 'success' || b.status === 'pending');
    if (!pacote) pacote = await p.download({ url: m.url, version: m.version, checksum: m.checksum || '' });
    if (aplicarJa || podeTrocarJa()) {
      await p.set({ id: pacote.id }); // recarrega o app já na versão nova
      return { estado: 'aplicada', versao: m.version };
    }
    await p.next({ id: pacote.id });
    marcarPronta(m.version);
    return { estado: 'baixada', versao: m.version };
  } catch (e) {
    const erro = e?.message || String(e);
    try { localStorage.setItem('caixa-a-dois:ultimo-erro-atualizacao', `${new Date().toISOString()} ${erro}`); } catch { /* ignora */ }
    return { estado: 'erro', erro };
  }
}

export function versaoAtual() { return VERSAO; }
