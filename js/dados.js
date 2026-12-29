// Guarda tudo no aparelho (localStorage) e marca o que mudou para a sincronização enviar.
import { uid, hojeISO } from './util.js?v=1.34.1';

const CHAVE = 'caixa-a-dois:v1';

export const CATEGORIAS_PADRAO = [
  { nome: 'Moradia', orcamento: 0 },
  { nome: 'Mercado', orcamento: 0 },
  { nome: 'Alimentação fora', orcamento: 0 },
  { nome: 'Transporte', orcamento: 0 },
  { nome: 'Saúde', orcamento: 0 },
  { nome: 'Assinaturas', orcamento: 0 },
  { nome: 'Compras', orcamento: 0 },
  { nome: 'Lazer', orcamento: 0 },
  { nome: 'Educação', orcamento: 0 },
  { nome: 'Despesas fixas', orcamento: 0 },
  { nome: 'Cartão de crédito', orcamento: 0 },
  { nome: 'Investimentos', orcamento: 0 },
  { nome: 'Receita', orcamento: 0 },
  { nome: 'Outros', orcamento: 0 },
];

function vazio() {
  return {
    // Configuração compartilhada do casal (sincroniza)
    cfg: {
      id: 'cfg',
      pessoaA: '',
      pessoaB: '',
      saldoBase: 0,
      saldoBaseData: null,
      categorias: CATEGORIAS_PADRAO,
      atualizadoEm: 0,
    },
    lancamentos: {}, // id -> lançamento (sincroniza)
    vida: {}, // id ('v-...') -> registro da aba Vida: treinos, cardápio, ciclo (sincroniza)
    // Só deste aparelho
    local: {
      eu: 'a', // quem está usando este celular: 'a' ou 'b'
      caixaEntrada: [], // movimentações lidas das notificações esperando confirmação
      bancos: ['com.nu.production'], // apps cujas notificações viram lançamentos (padrão: só Nubank)
      vistos: [], // impressões digitais de notificações já processadas
      sync: { url: '', chave: '', casa: '', email: '', sessao: null, ultimoPull: 0 },
      sujos: [], // ids que precisam subir
      configurado: false,
    },
  };
}

let estado = carregar();
const ouvintes = new Set();

function carregar() {
  try {
    const bruto = localStorage.getItem(CHAVE);
    if (!bruto) return vazio();
    const e = JSON.parse(bruto);
    const base = vazio();
    return { ...base, ...e, cfg: { ...base.cfg, ...e.cfg }, local: { ...base.local, ...e.local, sync: { ...base.local.sync, ...(e.local?.sync || {}) } } };
  } catch {
    return vazio();
  }
}

function salvar() {
  localStorage.setItem(CHAVE, JSON.stringify(estado));
  for (const f of ouvintes) f(estado);
}

export function ouvir(f) { ouvintes.add(f); return () => ouvintes.delete(f); }
export function get() { return estado; }
// ---------- Aba Vida ----------
// Todo registro da Vida leva apagado: true. Assim, um celular ainda na versão antiga, que guardaria
// esses registros junto dos lançamentos, simplesmente os ignora. Para apagar de verdade usamos "removido".
export const vidaItens = () => Object.values(estado.vida || {}).filter(v => !v.removido);
export const vidaItem = id => { const v = (estado.vida || {})[id]; return v && !v.removido ? v : null; };
export function salvarVida(dados) {
  const id = dados.id || `v-${uid()}`;
  estado.vida ||= {};
  estado.vida[id] = { ...(estado.vida[id] || {}), ...dados, id, apagado: true, atualizadoEm: Date.now() };
  sujar(id); salvar();
  return estado.vida[id];
}
export function removerVida(id) { if (estado.vida?.[id]) salvarVida({ id, removido: true }); }

export function lista() { return Object.values(estado.lancamentos).filter(l => !l.apagado); }
export function todosLancamentos() { return Object.values(estado.lancamentos); }

function sujar(id) {
  if (!estado.local.sujos.includes(id)) estado.local.sujos.push(id);
}

export function salvarLancamento(dados) {
  const id = dados.id || uid();
  const atual = estado.lancamentos[id] || {};
  estado.lancamentos[id] = {
    repetir: 'once', quem: 'casal', categoria: '', origem: 'manual', ajustes: {},
    criadoEm: Date.now(), criadoPor: estado.local.eu,
    ...atual, ...dados, id, atualizadoEm: Date.now(),
  };
  sujar(id);
  salvar();
  return estado.lancamentos[id];
}

export function ajustarOcorrencia(id, dataOriginal, ajuste) {
  const l = estado.lancamentos[id];
  if (!l) return;
  const ajustes = { ...(l.ajustes || {}) };
  ajustes[dataOriginal] = { ...(ajustes[dataOriginal] || {}), ...ajuste };
  salvarLancamento({ id, ajustes });
}

export function apagarLancamento(id) {
  const l = estado.lancamentos[id];
  if (!l) return;
  salvarLancamento({ id, apagado: true });
}

export function salvarCfg(parcial) {
  estado.cfg = { ...estado.cfg, ...parcial, id: 'cfg', atualizadoEm: Date.now() };
  sujar('cfg');
  salvar();
}

export function salvarLocal(parcial) {
  estado.local = { ...estado.local, ...parcial };
  salvar();
}

export function salvarSync(parcial) {
  estado.local.sync = { ...estado.local.sync, ...parcial };
  salvar();
}

// --- Caixa de entrada (notificações lidas) ---
export function adicionarNaCaixa(item) {
  const marca = item.marca;
  if (marca && estado.local.vistos.includes(marca)) return false;
  estado.local.caixaEntrada.unshift({ id: uid(), recebidoEm: Date.now(), ...item });
  if (marca) {
    estado.local.vistos.push(marca);
    if (estado.local.vistos.length > 500) estado.local.vistos = estado.local.vistos.slice(-500);
  }
  salvar();
  return true;
}

export function tirarDaCaixa(id) {
  estado.local.caixaEntrada = estado.local.caixaEntrada.filter(i => i.id !== id);
  salvar();
}

// --- Sincronização: o módulo sync usa estas funções ---
export function pegarSujos() {
  return estado.local.sujos.map(id => {
    if (id === 'cfg') return { id: 'cfg', tipo: 'cfg', dados: estado.cfg, atualizadoEm: estado.cfg.atualizadoEm };
    if (id.startsWith('v-')) return estado.vida[id] && { id, tipo: 'vida', dados: estado.vida[id], atualizadoEm: estado.vida[id].atualizadoEm };
    return estado.lancamentos[id] && { id, tipo: 'lanc', dados: estado.lancamentos[id], atualizadoEm: estado.lancamentos[id].atualizadoEm };
  }).filter(Boolean);
}

export function limparSujos(ids) {
  estado.local.sujos = estado.local.sujos.filter(i => !ids.includes(i));
  salvar();
}

// Junta o que veio da nuvem: vence quem foi alterado por último.
// doServidor: o servidor guarda a última gravação que recebeu. Ela vale, a não ser que este aparelho
// tenha uma mudança própria ainda não enviada. Assim um relógio adiantado não "trava" a versão antiga.
export function mesclarRemotos(registros, { doServidor = false } = {}) {
  let mudou = false;
  const pendentes = new Set(estado.local.sujos || []);
  const vence = (r, atual) => !atual || (doServidor ? !pendentes.has(r.id) && JSON.stringify(atual) !== JSON.stringify(r.dados) : (r.atualizadoEm || 0) > (atual.atualizadoEm || 0));
  for (const r of registros) {
    if (r.tipo === 'cfg') {
      if (doServidor ? !pendentes.has('cfg') && JSON.stringify({ ...estado.cfg, ...r.dados }) !== JSON.stringify(estado.cfg) : (r.atualizadoEm || 0) > (estado.cfg.atualizadoEm || 0)) { estado.cfg = { ...estado.cfg, ...r.dados }; mudou = true; }
      // Celular novo entrando numa casa que já existe: não precisa da tela de boas-vindas
      if (r.dados?.saldoBaseData && !estado.local.configurado) { estado.local.configurado = true; estado.local.eu = 'b'; mudou = true; }
    } else if (r.tipo === 'vida') {
      const atual = estado.vida[r.id];
      if (vence(r, atual)) { estado.vida[r.id] = r.dados; mudou = true; }
    } else {
      const atual = estado.lancamentos[r.id];
      if (vence(r, atual)) { estado.lancamentos[r.id] = r.dados; mudou = true; }
    }
  }
  if (mudou) salvar();
  return mudou;
}

export function exportar() {
  return JSON.stringify({ versao: 1, exportadoEm: new Date().toISOString(), cfg: estado.cfg, lancamentos: estado.lancamentos, vida: estado.vida || {} }, null, 2);
}

export function importar(json) {
  const d = JSON.parse(json);
  if (!d.lancamentos || !d.cfg) throw new Error('Arquivo não parece um backup do Plano a Dois.');
  estado.cfg = { ...estado.cfg, ...d.cfg, atualizadoEm: Date.now() };
  for (const l of Object.values(d.lancamentos)) estado.lancamentos[l.id] = { ...l, atualizadoEm: Date.now() };
  estado.vida = { ...(estado.vida || {}), ...(d.vida || {}) };
  estado.local.sujos = ['cfg', ...Object.keys(estado.lancamentos), ...Object.keys(estado.vida || {})];
  salvar();
}

export function nomeDe(quem) {
  const c = estado.cfg;
  if (quem === 'a') return c.pessoaA || 'Pessoa 1';
  if (quem === 'b') return c.pessoaB || 'Pessoa 2';
  return 'Casal';
}

export function dadosDeExemplo() {
  const h = hojeISO();
  const [y, m] = h.split('-').map(Number);
  const prox = (d) => { const mm = m === 12 ? 1 : m + 1; const yy = m === 12 ? y + 1 : y; return `${yy}-${String(mm).padStart(2, '0')}-${String(d).padStart(2, '0')}`; };
  salvarCfg({ saldoBase: 250000, saldoBaseData: h });
  salvarLancamento({ tipo: 'entrada', descricao: 'Salário', valor: 650000, data: prox(5), repetir: 'mensal', categoria: 'Receita', quem: 'a' });
  salvarLancamento({ tipo: 'entrada', descricao: 'Salário', valor: 420000, data: prox(10), repetir: 'mensal', categoria: 'Receita', quem: 'b' });
  salvarLancamento({ tipo: 'saida', descricao: 'Aluguel', valor: 180000, data: prox(5), repetir: 'mensal', categoria: 'Moradia', quem: 'casal' });
  salvarLancamento({ tipo: 'saida', descricao: 'Fatura do cartão', valor: 320000, data: prox(8), repetir: 'mensal', categoria: 'Cartão de crédito', quem: 'casal' });
  salvarLancamento({ tipo: 'saida', descricao: 'Internet', valor: 12000, data: prox(12), repetir: 'mensal', categoria: 'Moradia', quem: 'casal' });
  salvarLancamento({ tipo: 'saida', descricao: 'Mercado do mês', valor: 150000, data: prox(2), repetir: 'mensal', categoria: 'Mercado', quem: 'casal' });
  salvarLancamento({ tipo: 'saida', descricao: 'Streaming', valor: 5590, data: prox(15), repetir: 'mensal', categoria: 'Assinaturas', quem: 'casal' });
  salvarLancamento({ tipo: 'saida', descricao: 'Padaria', valor: 2350, data: h, repetir: 'once', categoria: 'Alimentação fora', quem: 'a' });
}
