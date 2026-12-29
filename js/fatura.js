// Importar a fatura do cartão (CSV exportado do Nubank: date,title,amount).
// Atualiza o valor real da fatura no app e prevê as próximas com as parcelas já assumidas.
import * as D from './dados.js?v=1.20.2';
import { ocorrencias } from './previsao.js?v=1.20.2';
import { sugereCategoria } from './leitor.js?v=1.20.2';
import { reais, somaMeses, fimDoMes, partes, iso, escapar as e } from './util.js?v=1.20.2';

// ---------- leitura (funções puras, testadas) ----------
function linhasCsv(texto) {
  const out = [];
  let campo = '', linha = [], aspas = false;
  const t = texto.replace(/^\uFEFF/, '');
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (aspas) {
      if (c === '"' && t[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') aspas = false;
      else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === ',') { linha.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      linha.push(campo); campo = '';
      if (linha.some(x => x.trim())) out.push(linha);
      linha = [];
    } else campo += c;
  }
  linha.push(campo);
  if (linha.some(x => x.trim())) out.push(linha);
  return out;
}

// "1.234,56", "- 4.881,54", "10.00" → centavos
export function valorCsv(s) {
  let t = String(s).replace(/\s|R\$/g, '');
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  const n = Number(t);
  return Number.isFinite(n) ? Math.round(n * 100) : NaN;
}

export function lerCsvFatura(texto, nomeArquivo = '') {
  const ls = linhasCsv(texto);
  if (!ls.length) throw new Error('O arquivo está vazio.');
  const cab = ls[0].map(x => x.trim().toLowerCase());
  const iData = cab.indexOf('date'), iTit = cab.indexOf('title'), iVal = cab.indexOf('amount');
  if (iData < 0 || iTit < 0 || iVal < 0) throw new Error('Não parece uma fatura do Nubank (faltam as colunas date, title e amount).');
  const itens = [];
  let pagamentos = 0;
  for (const l of ls.slice(1)) {
    const titulo = (l[iTit] || '').trim();
    const valor = valorCsv(l[iVal]);
    if (!titulo || Number.isNaN(valor)) continue;
    if (valor < 0 && /pagamento recebido/i.test(titulo)) { pagamentos += -valor; continue; }
    const m = titulo.match(/Parcela (\d+)\s*\/\s*(\d+)/i);
    itens.push({ data: (l[iData] || '').trim(), titulo, valor, parcela: m ? { a: Number(m[1]), n: Number(m[2]) } : null });
  }
  const venc = (nomeArquivo.match(/(\d{4}-\d{2}-\d{2})/) || [])[1] || '';
  return { vencimento: venc, itens, pagamentos };
}

export function categoriaDaCompra(titulo) {
  if (/\biof\b/i.test(titulo)) return 'Taxas';
  if (/uber|99 ?app|99pop|nutag|estaciona|posto|combust|shell|ipiranga|clickbus/i.test(titulo)) return 'Transporte';
  if (/ifood|ifd\*|99food|rappi|pizza|restaurante|lanche|burger|bar\b|caf[eé]/i.test(titulo)) return 'Alimentação fora';
  if (/prime|netflix|spotify|disney|youtube|google.*one|adobe|canva|capcut|microsoft|anthropic|claude|melimais|meli\+|club|tim\*|claro|vivo|apple\.com|icloud|globoplay|\bmax\b/i.test(titulo)) return 'Assinaturas';
  if (/barbearia|sal[aã]o/i.test(titulo)) return 'Cuidados pessoais';
  return sugereCategoria(titulo, 'saida') || 'Compras';
}

export function analisarFatura(f, meses = 6) {
  const total = f.itens.reduce((s, i) => s + i.valor, 0);
  const parcelado = f.itens.filter(i => i.parcela).reduce((s, i) => s + i.valor, 0);
  const avista = total - parcelado;
  const comprometido = Array.from({ length: meses }, () => 0);
  for (const i of f.itens) {
    if (!i.parcela) continue;
    for (let k = 1; k <= i.parcela.n - i.parcela.a && k <= meses; k++) comprometido[k - 1] += i.valor;
  }
  const porCategoria = {};
  for (const i of f.itens) {
    const c = categoriaDaCompra(i.titulo);
    porCategoria[c] = (porCategoria[c] || 0) + i.valor;
  }
  const proximas = comprometido.map((c, k) => ({ k: k + 1, parcelas: c, estimativa: c + Math.max(0, avista) }));
  return { total, parcelado, avista, proximas, porCategoria };
}

// ---------- aplicar no app ----------
export function cartoes() {
  return D.lista().filter(l => l.tipo === 'saida' && l.repetir === 'mensal' && (l.categoria === 'Cartão de crédito' || /fatura/i.test(l.descricao)));
}

function ocorrenciaNoMes(l, data) {
  const { y, m } = partes(data);
  const ini = iso(y, m, 1);
  return ocorrencias({ ...l, ajustes: {} }, ini, fimDoMes(ini))[0]?.dataOriginal || null;
}

export function aplicarFatura({ vencimento, analise, cartaoId, prever }) {
  let l = cartaoId && D.get().lancamentos[cartaoId];
  if (!l) {
    l = D.salvarLancamento({ tipo: 'saida', descricao: 'Fatura do cartão', valor: analise.total, data: vencimento, repetir: 'mensal', categoria: 'Cartão de crédito', quem: 'casal' });
  }
  const ajustes = { ...(l.ajustes || {}) };
  const dOrig = ocorrenciaNoMes(l, vencimento);
  if (!dOrig) throw new Error('Essa fatura é de antes do lançamento do cartão começar.');
  ajustes[dOrig] = { valor: analise.total, ...(dOrig !== vencimento ? { data: vencimento } : {}), fonte: 'fatura', importadaEm: Date.now() };
  let previstas = 0;
  if (prever) {
    for (const p of analise.proximas) {
      const d = ocorrenciaNoMes(l, somaMeses(vencimento, p.k, partes(vencimento).d));
      if (!d) continue;
      const atual = ajustes[d];
      if (atual && atual.fonte !== 'estimativa') continue; // não mexe em fatura real nem em ajuste feito à mão
      // Nunca abaixo da média do cartão: novas compras parceladas vão aparecer.
      ajustes[d] = { valor: Math.max(p.estimativa, l.valor || 0), fonte: 'estimativa' };
      previstas++;
    }
  }
  D.salvarLancamento({ id: l.id, ajustes });
  return { descricao: l.descricao, previstas };
}

// ---------- tela ----------
let atual = null; // { nome, f, analise, erro }

const mesNome = d => new Date(`${d}T12:00:00Z`).toLocaleDateString('pt-BR', { month: 'long', timeZone: 'UTC' });

export function telaFatura() {
  const cs = cartoes();
  const topo = `
  <div class="topo"><div><h1>Importar fatura</h1><p class="sub">O app lê a fatura do cartão e acerta a previsão.</p></div>
    <button class="chip" data-ir="ajustes">Voltar</button></div>`;
  const escolher = `
  <section class="cartao">
    <h2>1. Exporte a fatura no Nubank</h2>
    <p class="sub" style="margin:-4px 0 10px">No app do Nubank, abra a fatura e exporte em <b>CSV</b>, do mesmo jeito que você já fez. O arquivo tem um nome parecido com <i>Nubank_2027-01-10.csv</i>.</p>
    <h2 style="margin-top:14px">2. Escolha o arquivo aqui</h2>
    <button class="btn largo" data-fatura-escolher>Escolher arquivo da fatura</button>
    ${atual?.erro ? `<p class="neg" style="margin-top:10px">${e(atual.erro)}</p>` : ''}
  </section>`;
  if (!atual?.analise) return topo + escolher;

  const { analise: a, f } = atual;
  const cats = Object.entries(a.porCategoria).sort((x, y) => y[1] - x[1]);
  const maior = cats[0]?.[1] || 1;
  const venc = f.vencimento;
  const piso = (cs.find(c => /nubank/i.test(c.descricao)) || cs[0])?.valor || 0;
  return `${topo}
  <section class="cartao">
    <div class="cabeca-lista"><h2>Fatura ${venc ? `de ${mesNome(venc)}` : ''}</h2><strong class="neg" style="font-size:22px">${reais(a.total)}</strong></div>
    <p class="dica" style="margin:-4px 0 10px">${f.itens.length} compras · ${e(atual.nome)}</p>
    <div class="kpis" style="margin:0 0 6px">
      <div class="kpi"><small>Parcelas</small><strong>${reais(a.parcelado)}</strong><span>compras antigas</span></div>
      <div class="kpi"><small>À vista</small><strong>${reais(a.avista)}</strong><span>deste mês</span></div>
    </div>
  </section>

  <section class="cartao">
    <h2>Onde foi o dinheiro</h2>
    ${cats.map(([c, v]) => `<div class="barra-cat"><div class="cabeca-lista"><span>${e(c)}</span><b>${reais(v)}</b></div><div class="barra"><i style="width:${Math.round((v / maior) * 100)}%"></i></div></div>`).join('')}
  </section>

  <section class="cartao">
    <h2>Próximas faturas</h2>
    <p class="sub" style="margin:-4px 0 10px">Parcelas que já estão assumidas, mais o mesmo ritmo de compras à vista deste mês (${reais(a.avista)}).${piso ? ` Por cautela, nunca abaixo da média de ${reais(piso)} do cartão, porque novas compras parceladas vão aparecer.` : ''}</p>
    <ul class="lista">${a.proximas.map(p => `<li><div class="info"><b>${venc ? maiusc(mesNome(somaMeses(venc, p.k, partes(venc).d))) : `+${p.k} mês`}</b><small>${reais(p.parcelas)} já em parcelas</small></div><span class="valor">${reais(Math.max(p.estimativa, piso))}</span></li>`).join('')}</ul>
  </section>

  <form class="cartao" data-fatura-form>
    <h2>Colocar no app</h2>
    <div class="linha l-2">
      <div><label>Vencimento</label><input type="date" name="vencimento" value="${e(venc)}" required></div>
      <div><label>Qual cartão</label><select name="cartao">${cs.map(c => `<option value="${c.id}" ${/nubank/i.test(c.descricao) ? 'selected' : ''}>${e(c.descricao)}</option>`).join('')}<option value="">Criar um novo</option></select></div>
    </div>
    <label class="check"><input type="checkbox" name="prever" checked> Prever as próximas 6 faturas com a estimativa acima</label>
    <button class="btn largo" style="margin-top:10px">Aplicar no app</button>
    <p class="dica">A fatura importada substitui a estimativa daquele mês. Ajustes que vocês fizeram à mão em outros meses não são mexidos.</p>
  </form>
  <button class="chip" data-fatura-outra>Escolher outro arquivo</button>`;
}

const maiusc = t => t.charAt(0).toUpperCase() + t.slice(1);

export function ligar({ render, aviso, irPara }) {
  // O campo do arquivo fica fora da tela que é redesenhada: no Android, ao voltar do seletor
  // o app sincroniza e redesenha, e um campo dentro da tela se perderia com o arquivo escolhido.
  const campo = document.createElement('input');
  campo.type = 'file';
  campo.id = 'arqFatura';
  campo.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0';
  document.body.appendChild(campo);
  campo.addEventListener('change', async () => {
    const arq = campo.files?.[0];
    if (!arq) return;
    try {
      const f = lerCsvFatura(await arq.text(), arq.name);
      if (!f.itens.length) throw new Error('Não encontrei compras nesse arquivo.');
      atual = { nome: arq.name, f, analise: analisarFatura(f) };
    } catch (err) {
      atual = { erro: err.message || 'Não consegui ler esse arquivo.' };
    }
    campo.value = '';
    if (location.hash !== '#fatura') irPara('fatura'); else render();
  });
  return {
    aoClicar(t) {
      if (t.dataset.faturaEscolher !== undefined) { campo.click(); return true; }
      if (t.dataset.faturaOutra === undefined) return false;
      atual = null; render(); return true;
    },
    aoEnviar(f, v) {
      if (f.dataset.faturaForm === undefined) return false;
      if (!atual?.analise) return true;
      try {
        const r = aplicarFatura({ vencimento: v.vencimento, analise: atual.analise, cartaoId: v.cartao, prever: !!v.prever });
        atual = null;
        aviso(`Fatura aplicada em "${r.descricao}"${r.previstas ? ` e ${r.previstas} próximas previstas` : ''}.`);
        irPara('horizonte');
      } catch (err) { aviso(err.message); }
      return true;
    },
  };
}
