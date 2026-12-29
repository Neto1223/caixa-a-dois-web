// Sincronização entre os dois celulares usando o Supabase (banco na nuvem com plano gratuito).
// Cada um entra com seu e-mail e senha; os dois entram na mesma "casa" com um código.
// Tudo é feito por chamadas HTTP simples, sem biblioteca extra.
import * as D from './dados.js?v=1.32.1';
import { SUPABASE_URL, SUPABASE_CHAVE_PUBLICA } from './config.js?v=1.32.1';

let rodando = false;
let timer = null;

function cfg() {
  const s = D.get().local.sync;
  return { ...s, url: s.url || SUPABASE_URL, chave: s.chave || SUPABASE_CHAVE_PUBLICA };
}
export function temServidorPronto() { return !!(SUPABASE_URL && SUPABASE_CHAVE_PUBLICA); }
export function configurado() { const s = cfg(); return !!(s.url && s.chave && s.sessao && s.casa); }

async function http(caminho, { metodo = 'GET', corpo, cabecalhos = {}, auth = true } = {}) {
  const s = cfg();
  const h = { apikey: s.chave, 'Content-Type': 'application/json', ...cabecalhos };
  if (auth && s.sessao?.access_token) h.Authorization = `Bearer ${s.sessao.access_token}`;
  const r = await fetch(`${s.url.replace(/\/$/, '')}${caminho}`, { method: metodo, headers: h, body: corpo ? JSON.stringify(corpo) : undefined });
  const txt = await r.text();
  let json = null;
  try { json = txt ? JSON.parse(txt) : null; } catch { json = txt; }
  if (!r.ok) {
    const msg = json?.msg || json?.message || json?.error_description || json?.error || `Erro ${r.status}`;
    const e = new Error(msg); e.status = r.status; throw e;
  }
  return json;
}

function guardarSessao(j) {
  D.salvarSync({ sessao: { access_token: j.access_token, refresh_token: j.refresh_token, expira: Date.now() + (j.expires_in || 3600) * 1000, user: j.user?.id } });
}

export async function entrar(email, senha, criarConta) {
  if (criarConta) {
    const j = await http('/auth/v1/signup', { metodo: 'POST', corpo: { email, password: senha }, auth: false });
    if (!j.access_token) throw new Error('Conta criada. Confirme o e-mail que o Supabase enviou e depois toque em Entrar.');
    guardarSessao(j);
  } else {
    const j = await http('/auth/v1/token?grant_type=password', { metodo: 'POST', corpo: { email, password: senha }, auth: false });
    guardarSessao(j);
  }
  D.salvarSync({ email });
}

async function renovarSeprecisar() {
  const s = cfg().sessao;
  if (!s) throw new Error('Entre com seu e-mail primeiro.');
  if (Date.now() < s.expira - 60000) return;
  const j = await http('/auth/v1/token?grant_type=refresh_token', { metodo: 'POST', corpo: { refresh_token: s.refresh_token }, auth: false });
  guardarSessao(j);
}

export async function entrarNaCasa(codigo) {
  await renovarSeprecisar();
  const casa = codigo.trim();
  if (casa.length < 8) throw new Error('Use um código com pelo menos 8 caracteres.');
  await http('/rest/v1/membros', { metodo: 'POST', corpo: { casa }, cabecalhos: { Prefer: 'resolution=ignore-duplicates,return=minimal' } });
  D.salvarSync({ casa, ultimoPull: 0, ultimoRecebido: '' });
  // Primeira vez: sobe tudo o que já existe neste aparelho
  // Um celular que ainda não foi configurado não envia a configuração vazia dele
  // (senão apagaria os nomes e o saldo que o outro celular já cadastrou).
  const st = D.get();
  D.salvarLocal({ sujos: [...(st.local.configurado ? ['cfg'] : []), ...Object.keys(st.lancamentos)] });
}

export function sair() {
  D.salvarSync({ sessao: null, casa: '', ultimoPull: 0, ultimoRecebido: '' });
}

export async function sincronizar() {
  if (!configurado() || rodando) return { ok: false };
  rodando = true;
  try {
    await renovarSeprecisar();
    const s = cfg();
    // 1) Envia o que mudou aqui
    const sujos = D.pegarSujos();
    if (sujos.length) {
      const linhas = sujos.map(r => ({ casa: s.casa, id: r.id, tipo: r.tipo, dados: r.dados, atualizado_em: r.atualizadoEm || 0 }));
      for (let i = 0; i < linhas.length; i += 200) {
        await http('/rest/v1/registros?on_conflict=casa,id', { metodo: 'POST', corpo: linhas.slice(i, i + 200), cabecalhos: { Prefer: 'resolution=merge-duplicates,return=minimal' } });
      }
      D.limparSujos(sujos.map(r => r.id));
    }
    // 2) Baixa o que chegou no servidor desde a última vez. Usa a hora do SERVIDOR (recebido_em),
    //    não a hora em que o dado foi criado no celular: assim nada fica para trás quando
    //    alguém anota sem internet ou cria a conta depois.
    // Uma vez só (1.15.2): baixa tudo de novo para corrigir aparelhos que tinham ficado com versão antiga
    if (!D.get().local.ressinc1152) { D.salvarLocal({ ressinc1152: true }); s.ultimoRecebido = ''; }
    const cursor = s.ultimoRecebido || '1970-01-01T00:00:00Z';
    // 10 s de sobreposição para não perder gravações que chegaram ao mesmo tempo (mesclar é seguro repetir)
    const desde = new Date(new Date(cursor).getTime() - 10000).toISOString();
    const linhas = await http(`/rest/v1/registros?casa=eq.${encodeURIComponent(s.casa)}&recebido_em=gt.${encodeURIComponent(desde)}&select=id,tipo,dados,atualizado_em,recebido_em&order=recebido_em.asc&limit=5000`);
    const lista = linhas || [];
    const mudou = D.mesclarRemotos(lista.map(l => ({ id: l.id, tipo: l.tipo, dados: l.dados, atualizadoEm: Number(l.atualizado_em) })), { doServidor: true });
    const novoCursor = lista.length ? lista[lista.length - 1].recebido_em : cursor;
    D.salvarSync({ ultimoRecebido: novoCursor, ultimoOk: Date.now(), ultimoErro: '' });
    if (mudou) window.dispatchEvent(new Event('caixa:sincronizou'));
    return { ok: true, mudou, enviados: sujos.length };
  } catch (e) {
    D.salvarSync({ ultimoErro: e.message });
    return { ok: false, erro: e.message };
  } finally {
    rodando = false;
  }
}

export function ligarAutomatico() {
  clearInterval(timer);
  timer = setInterval(() => sincronizar(), 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sincronizar(); });
  window.addEventListener('online', () => sincronizar());
  sincronizar();
}

// Depois de salvar algo, sobe logo (com um pequeno atraso para juntar várias mudanças).
let atraso = null;
export function empurrarEmBreve() {
  clearTimeout(atraso);
  atraso = setTimeout(() => sincronizar(), 1500);
}
