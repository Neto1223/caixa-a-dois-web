// Passo a passo para montar a vida financeira do zero, e dicas rápidas em cada tela.
// Cada passo se marca como feito sozinho, olhando o que já foi cadastrado.
import * as D from './dados.js?v=1.15.2';
import * as N from './nativo.js?v=1.15.2';
import * as S from './sync.js?v=1.15.2';
import { movimentos } from './previsao.js?v=1.15.2';
import { hojeISO, reais, paraCentavos, somaDias, somaMeses, partes, iso, diasNoMes, escapar as e } from './util.js?v=1.15.2';

// ---------- saldo "agora" ----------
// Vale para o fim de ontem menos o que já está anotado hoje, para o que for anotado hoje entrar certo.
export function definirSaldoHoje(centavos) {
  const h = hojeISO();
  const movsHoje = movimentos(D.lista(), h, h).reduce((s, m) => s + m.valor, 0);
  D.salvarCfg({ saldoBase: centavos - movsHoje, saldoBaseData: somaDias(h, -1) });
}

// Próxima data com aquele dia do mês (hoje conta se ainda não passou).
function proximoDia(dia) {
  const h = hojeISO();
  const { y, m, d } = partes(h);
  const n = Math.max(1, Math.min(31, Number(dia) || 1));
  if (n >= d) return iso(y, m, Math.min(n, diasNoMes(y, m)));
  return somaMeses(iso(y, m, 1), 1, n);
}

const mensais = (filtro) => D.lista().filter(l => l.repetir === 'mensal' && filtro(l));

// ---------- os passos ----------
const SUGESTOES_FIXAS = [
  ['Aluguel', 'Moradia'], ['Condomínio', 'Moradia'], ['Luz', 'Moradia'], ['Água', 'Moradia'], ['Gás', 'Moradia'],
  ['Internet', 'Moradia'], ['Celular', 'Moradia'], ['Plano de saúde', 'Saúde'], ['Escola', 'Educação'],
  ['Academia', 'Saúde'], ['Seguro do carro', 'Transporte'], ['Financiamento', 'Despesas fixas'],
];
const SUGESTOES_ASSINATURAS = ['Netflix', 'Spotify', 'Disney+', 'Prime Video', 'Max', 'YouTube Premium', 'Globoplay', 'iCloud', 'Google One', 'Meli+'];
const LIMITES = ['Mercado', 'Alimentação fora', 'Transporte', 'Lazer', 'Compras'];

export function passos() {
  const st = D.get();
  const cats = st.cfg.categorias || [];
  return [
    {
      id: 'saldo', titulo: 'Quanto vocês têm hoje',
      porque: 'Tudo parte daqui. Some o que está nas contas de vocês dois agora (sem contar investimentos que não vão mexer).',
      feito: !!st.cfg.saldoBaseData,
    },
    {
      id: 'entradas', titulo: 'O que entra todo mês',
      porque: 'Salários, pró-labore, aluguel que recebem, pensão. Com o dia em que cai, o app sabe quando o dinheiro chega.',
      feito: mensais(l => l.tipo === 'entrada').length > 0,
    },
    {
      id: 'fixas', titulo: 'Contas fixas da casa',
      porque: 'Aquilo que vem todo mês, com valor parecido: aluguel, luz, internet, plano de saúde. É a base do mês de vocês.',
      feito: mensais(l => l.tipo === 'saida' && l.categoria !== 'Assinaturas').length >= 2,
    },
    {
      id: 'assinaturas', titulo: 'Assinaturas',
      porque: 'São pequenas, mas somadas pesam. Vale listar todas para enxergar o total e cortar o que ninguém usa.',
      feito: mensais(l => l.categoria === 'Assinaturas').length > 0 || !!st.local.guiaPulou?.assinaturas,
      pular: true,
    },
    {
      id: 'parcelas', titulo: 'Parcelas em andamento',
      porque: 'Compras parceladas que ainda faltam pagar. Assim o app já desconta cada parcela no mês certo.',
      feito: D.lista().some(l => l.repetir === 'parcelas') || !!st.local.guiaPulou?.parcelas,
      pular: true,
    },
    {
      id: 'limites', titulo: 'Quanto querem gastar por categoria',
      porque: 'Um combinado entre vocês. O app avisa quando uma categoria passar do limite no mês.',
      feito: cats.some(c => c.orcamento > 0),
    },
    {
      id: 'nubank', titulo: 'Ligar a leitura do Nubank',
      porque: 'Quando o Nubank avisar uma compra ou um Pix, o app já deixa pronto para vocês só confirmarem.',
      feito: !!st.local.leituraAtiva || !!st.local.guiaPulou?.nubank,
      pular: true,
    },
    {
      id: 'casal', titulo: 'Conectar os dois celulares',
      porque: 'Cada um anota no seu celular e tudo aparece para os dois.',
      feito: S.configurado(),
    },
  ];
}

export function progresso() {
  const ps = passos();
  return { feitos: ps.filter(p => p.feito).length, total: ps.length, proximo: ps.find(p => !p.feito) };
}

// Cartão de convite no Diário
export function cartaoGuia() {
  const st = D.get();
  if (!st.local.configurado || st.local.guiaFechado) return '';
  const { feitos, total, proximo } = progresso();
  if (!proximo) return '';
  const pct = Math.round((feitos / total) * 100);
  return `
  <section class="cartao guia-convite">
    <div class="cabeca-lista"><h2>${feitos === 0 ? 'Quer montar sua vida financeira do zero?' : 'Continue montando a vida financeira de vocês'}</h2>
      <button class="chip" data-guia-fechar title="Esconder">✕</button></div>
    <p class="sub" style="margin:-4px 0 10px">${feitos === 0 ? 'Em poucos minutos, passo a passo, o app passa a prever o mês de vocês.' : `Próximo passo: <b>${e(proximo.titulo)}</b>.`}</p>
    <div class="barra"><i style="width:${pct}%"></i></div>
    <p class="dica">${feitos} de ${total} passos</p>
    <button class="btn largo" data-ir="guia" style="margin-top:8px">${feitos === 0 ? 'Começar o passo a passo' : 'Continuar'}</button>
  </section>`;
}

// ---------- a tela do guia ----------
let aberto = null; // id do passo aberto

function listaJa(filtro, vazio) {
  const ls = D.lista().filter(filtro);
  if (!ls.length) return `<p class="dica">${vazio}</p>`;
  return `<ul class="lista">${ls.map(l => `<li><div class="info"><b>${e(l.descricao)}</b><small>${l.repetir === 'parcelas' ? `${l.parcelas}x · ` : ''}dia ${partes(l.data).d}${l.quem && l.quem !== 'casal' ? ` · ${e(D.nomeDe(l.quem))}` : ''}</small></div><span class="valor ${l.tipo === 'entrada' ? 'pos' : ''}">${reais((l.tipo === 'entrada' ? 1 : -1) * (l.repetir === 'parcelas' ? Math.round(l.valor / l.parcelas) : l.valor), { sinal: true })}</span></li>`).join('')}</ul>`;
}

function quemSelect(sel = 'casal') {
  return `<select name="quem">${['casal', 'a', 'b'].map(q => `<option value="${q}" ${q === sel ? 'selected' : ''}>${e(D.nomeDe(q))}</option>`).join('')}</select>`;
}

function corpo(p) {
  const st = D.get();
  switch (p.id) {
    case 'saldo':
      return `<form data-guia-form="saldo" class="linha l-valor">
        <div class="campo-valor"><label>Saldo de hoje (R$)</label><input name="valor" inputmode="decimal" placeholder="0,00" required></div>
        <div style="align-self:end"><button class="btn largo">Salvar</button></div></form>
        <p class="dica">Dica: abra o app de cada banco e some. Pode ser aproximado, dá para corrigir depois em Casa.</p>`;
    case 'entradas':
      return `${listaJa(l => l.repetir === 'mensal' && l.tipo === 'entrada', 'Nada cadastrado ainda.')}
        <form data-guia-form="entradas" style="margin-top:10px">
          <div class="linha l-valor"><div><label>O que é</label><input name="descricao" placeholder="Ex.: Salário" required></div>
            <div class="campo-valor"><label>Valor</label><input name="valor" inputmode="decimal" placeholder="0,00" required></div></div>
          <div class="linha l-2"><div><label>Dia que cai</label><input name="dia" type="number" min="1" max="31" placeholder="5" required></div>
            <div><label>De quem</label>${quemSelect(st.local.eu || 'a')}</div></div>
          <button class="btn">Adicionar</button></form>`;
    case 'fixas':
      return `${listaJa(l => l.repetir === 'mensal' && l.tipo === 'saida' && l.categoria !== 'Assinaturas', 'Nada cadastrado ainda.')}
        <p class="dica" style="margin-top:10px">Toque numa sugestão ou escreva:</p>
        <div class="btns" style="margin:6px 0">${SUGESTOES_FIXAS.map(([n, c]) => `<button type="button" class="chip" data-sugestao="${e(n)}" data-cat="${e(c)}">${e(n)}</button>`).join('')}</div>
        <form data-guia-form="fixas">
          <input type="hidden" name="categoria" value="Despesas fixas">
          <div class="linha l-valor"><div><label>Conta</label><input name="descricao" placeholder="Ex.: Aluguel" required></div>
            <div class="campo-valor"><label>Valor</label><input name="valor" inputmode="decimal" placeholder="0,00" required></div></div>
          <div class="linha l-2"><div><label>Dia que vence</label><input name="dia" type="number" min="1" max="31" placeholder="10" required></div>
            <div><label>De quem</label>${quemSelect('casal')}</div></div>
          <button class="btn">Adicionar</button></form>
        <p class="dica">Conta que muda todo mês (como luz)? Coloque a média. Quando chegar o valor certo, toque nela e use "Salvar só esta".</p>`;
    case 'assinaturas':
      return `${listaJa(l => l.repetir === 'mensal' && l.categoria === 'Assinaturas', 'Nenhuma ainda.')}
        <div class="btns" style="margin:10px 0 6px">${SUGESTOES_ASSINATURAS.map(n => `<button type="button" class="chip" data-sugestao="${e(n)}" data-cat="Assinaturas">${e(n)}</button>`).join('')}</div>
        <form data-guia-form="assinaturas">
          <input type="hidden" name="categoria" value="Assinaturas">
          <div class="linha l-valor"><div><label>Assinatura</label><input name="descricao" placeholder="Ex.: Netflix" required></div>
            <div class="campo-valor"><label>Valor</label><input name="valor" inputmode="decimal" placeholder="0,00" required></div></div>
          <div class="linha l-2"><div><label>Dia da cobrança</label><input name="dia" type="number" min="1" max="31" placeholder="15" required></div>
            <div><label>De quem</label>${quemSelect('casal')}</div></div>
          <button class="btn">Adicionar</button></form>`;
    case 'parcelas':
      return `${listaJa(l => l.repetir === 'parcelas', 'Nenhuma ainda.')}
        <form data-guia-form="parcelas" style="margin-top:10px">
          <div class="linha l-valor"><div><label>O que foi comprado</label><input name="descricao" placeholder="Ex.: Geladeira" required></div>
            <div class="campo-valor"><label>Valor da parcela</label><input name="valor" inputmode="decimal" placeholder="0,00" required></div></div>
          <div class="linha l-2"><div><label>Quantas faltam</label><input name="faltam" type="number" min="1" max="72" placeholder="4" required></div>
            <div><label>Dia que vence</label><input name="dia" type="number" min="1" max="31" placeholder="10" required></div></div>
          <button class="btn">Adicionar</button></form>
        <p class="dica">Atenção: se as parcelas estão no cartão e vocês já anotam a fatura inteira todo mês, não cadastre aqui também, senão conta duas vezes.</p>`;
    case 'limites': {
      const cats = st.cfg.categorias || [];
      return `<form data-guia-form="limites">
        ${LIMITES.map(n => { const c = cats.find(x => x.nome === n); return `<div class="linha l-valor" style="margin-bottom:6px"><label style="align-self:center;margin:0">${e(n)}</label><input name="${e(n)}" inputmode="decimal" placeholder="sem limite" value="${c?.orcamento ? (c.orcamento / 100).toFixed(2).replace('.', ',') : ''}" style="text-align:right"></div>`; }).join('')}
        <button class="btn">Salvar limites</button></form>
        <p class="dica">Não sabem por onde começar? Usem um mês e vejam na aba Mês quanto foi em cada categoria. Depois voltem aqui.</p>`;
    }
    case 'nubank':
      return N.ehApp()
        ? `<p class="sub">Toque no botão, procure "Caixa a Dois" na lista e ative.</p>
           <div class="btns" style="margin-top:8px"><button class="btn" data-guia-acao="permissao">Ativar leitura</button></div>
           <p class="dica">Se o Android falar em "configuração restrita": Configurações › Aplicativos › Caixa a Dois › três pontinhos › "Permitir configurações restritas". Depois tente de novo.</p>`
        : `<p class="sub">Isso só funciona no app instalado no Android. No computador, pode pular este passo.</p>`;
    case 'casal':
      return S.configurado()
        ? `<p class="sub">Tudo certo: este aparelho já está na casa.</p>`
        : `<p class="sub">Vá em <b>Casa › Sincronizar</b> e entre com seu e-mail e o código da casa (o mesmo nos dois celulares).</p>
           <div class="btns" style="margin-top:8px"><button class="btn" data-ir="ajustes">Ir para Casa</button></div>`;
    default: return '';
  }
}

export function telaGuia() {
  const ps = passos();
  const { feitos, total } = progresso();
  if (!aberto || !ps.find(p => p.id === aberto)) aberto = (ps.find(p => !p.feito) || ps[0]).id;
  const pct = Math.round((feitos / total) * 100);
  return `
  <div class="topo"><div><h1>Passo a passo</h1><p class="sub">Montando a vida financeira de vocês do zero.</p></div>
    <button class="chip" data-ir="diario">Voltar</button></div>
  <section class="cartao"><div class="barra"><i style="width:${pct}%"></i></div><p class="dica">${feitos} de ${total} passos feitos${feitos === total ? '. Pronto! O app já conhece o mês de vocês.' : ''}</p></section>
  ${ps.map((p, i) => `
    <section class="cartao passo-guia ${p.feito ? 'feito' : ''} ${p.id === aberto ? 'aberto' : ''}">
      <button class="cab-passo" data-guia-abrir="${p.id}">
        <span class="num">${p.feito ? '✓' : i + 1}</span>
        <span class="tit">${e(p.titulo)}</span>
        <span class="seta">${p.id === aberto ? '–' : '+'}</span>
      </button>
      ${p.id === aberto ? `<div class="corpo-passo">
        <p class="sub" style="margin:0 0 10px">${e(p.porque)}</p>
        ${corpo(p)}
        <div class="btns" style="margin:12px 0 0">
          ${p.feito ? `<button class="btn contorno pequeno" data-guia-proximo>Próximo passo</button>` : ''}
          ${!p.feito && p.pular ? `<button class="chip" data-guia-pular="${p.id}">Não tenho / pular</button>` : ''}
        </div>
      </div>` : ''}
    </section>`).join('')}`;
}

// ---------- dicas rápidas ----------
const DICAS = {
  horizonte: 'Cada linha é um dia do mês e mostra como o saldo fica no fim dele. Verde é folga, amarelo é perto do zero e vermelho é saldo negativo. Toque num dia para ver o que entra e sai.',
  mes: 'Aqui é o retrato do mês: quanto entrou, quanto saiu e em quê. Use as setas para ver meses passados ou os próximos.',
  simular: 'Antes de uma compra maior, teste aqui. O app diz se o saldo aguenta até o fim do mês que vem, à vista ou parcelado.',
  diario: 'Anotou um gasto com data futura? Ele entra como "previsto" e já conta nos Saldos. Quando acontecer, toque em "previsto" para marcar como feito.',
};

export function dica(chave) {
  const vistas = D.get().local.dicasVistas || [];
  if (!DICAS[chave] || vistas.includes(chave) || !D.get().local.configurado) return '';
  return `<section class="cartao dica-cartao"><p style="margin:0 0 8px">💡 ${e(DICAS[chave])}</p><button class="chip" data-dica-ok="${chave}">Entendi</button></section>`;
}

// ---------- eventos (o app chama; devolve true se tratou) ----------
export function aoClicar(t, { render, aviso }) {
  const ds = t.dataset;
  if (ds.guiaAbrir) { aberto = aberto === ds.guiaAbrir ? '' : ds.guiaAbrir; render(); return true; }
  if (ds.guiaProximo !== undefined) { const p = passos().find(x => !x.feito); aberto = p ? p.id : aberto; render(); window.scrollTo(0, 0); return true; }
  if (ds.guiaPular) { D.salvarLocal({ guiaPulou: { ...(D.get().local.guiaPulou || {}), [ds.guiaPular]: true } }); aberto = ''; render(); return true; }
  if (ds.guiaFechar !== undefined) { D.salvarLocal({ guiaFechado: true }); aviso('Tudo bem. O passo a passo continua em Casa.'); render(); return true; }
  if (ds.dicaOk) { D.salvarLocal({ dicasVistas: [...(D.get().local.dicasVistas || []), ds.dicaOk] }); render(); return true; }
  if (ds.sugestao) {
    const f = t.closest('.corpo-passo')?.querySelector('form');
    if (f) { f.descricao.value = ds.sugestao; if (f.categoria) f.categoria.value = ds.cat || f.categoria.value; f.valor.focus(); }
    return true;
  }
  if (ds.guiaAcao === 'permissao') { N.abrirPermissao(); return true; }
  return false;
}

export function aoEnviar(f, v, { aposSalvar, aviso }) {
  const qual = f.dataset.guiaForm;
  if (!qual) return false;
  const valor = paraCentavos(v.valor);
  if (qual === 'saldo') { definirSaldoHoje(valor); D.salvarLocal({ configurado: true }); aposSalvar('Saldo salvo'); return true; }
  if (qual === 'limites') {
    const cats = [...(D.get().cfg.categorias || [])];
    for (const n of LIMITES) {
      const orc = paraCentavos(v[n]);
      const i = cats.findIndex(c => c.nome === n);
      if (i >= 0) cats[i] = { ...cats[i], orcamento: orc }; else if (orc) cats.push({ nome: n, orcamento: orc });
    }
    D.salvarCfg({ categorias: cats });
    aposSalvar('Limites salvos');
    return true;
  }
  if (!valor) { aviso('Coloque um valor'); return true; }
  const base = { descricao: v.descricao.trim(), quem: v.quem || 'casal', data: proximoDia(v.dia) };
  if (qual === 'entradas') D.salvarLancamento({ ...base, tipo: 'entrada', valor, repetir: 'mensal', categoria: 'Receita' });
  if (qual === 'fixas' || qual === 'assinaturas') D.salvarLancamento({ ...base, tipo: 'saida', valor, repetir: 'mensal', categoria: v.categoria });
  if (qual === 'parcelas') {
    const n = Math.max(1, Number(v.faltam) || 1);
    D.salvarLancamento({ ...base, tipo: 'saida', valor: valor * n, repetir: 'parcelas', parcelas: n, categoria: 'Compras' });
  }
  aposSalvar(`${base.descricao} adicionado`);
  return true;
}
