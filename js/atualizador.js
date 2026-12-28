// Atualização automática das telas e da lógica, sem instalar APK novo.
// O app confere um arquivo no Supabase de vocês; se houver versão nova, baixa em segundo plano
// e ela passa a valer da próxima vez que o app for aberto. Se a versão nova não abrir direito,
// o plugin volta sozinho para a anterior.
import { SUPABASE_URL } from './config.js';
import { VERSAO } from './versao.js';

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
}

export async function procurar({ avisar } = {}) {
  const p = plugin();
  if (!p) return { estado: 'navegador' };
  try {
    const r = await fetch(`${MANIFESTO}?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return { estado: 'sem-manifesto', erro: `servidor respondeu ${r.status}` };
    const m = await r.json();
    if (!m.version || !m.url || !maisNova(m.version, VERSAO)) return { estado: 'em-dia' };
    // Já baixada antes? Só agenda.
    const { bundles = [] } = await p.list();
    let pacote = bundles.find(b => b.version === m.version && b.status !== 'error');
    if (!pacote) pacote = await p.download({ url: m.url, version: m.version, checksum: m.checksum || '' });
    await p.next({ id: pacote.id });
    avisar?.(`Versão ${m.version} baixada. Vale na próxima vez que abrir o app.`);
    return { estado: 'baixada', versao: m.version };
  } catch (e) {
    const erro = e?.message || String(e);
    try { localStorage.setItem('caixa-a-dois:ultimo-erro-atualizacao', `${new Date().toISOString()} ${erro}`); } catch { /* ignora */ }
    return { estado: 'erro', erro };
  }
}

export function versaoAtual() { return VERSAO; }
