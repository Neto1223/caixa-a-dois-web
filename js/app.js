import * as D from './dados.js?v=1.34.0';
import * as S from './sync.js?v=1.34.0';
import * as N from './nativo.js?v=1.34.0';
import * as A from './atualizador.js?v=1.34.0';
import * as G from './guia.js?v=1.34.0';
import * as R from './reserva.js?v=1.34.0';
import * as F from './fatura.js?v=1.34.0';
import * as M from './metas.js?v=1.34.0';
import * as T from './tabela.js?v=1.34.0';
import * as J from './jornada.js?v=1.34.0';
import * as I from './icones.js?v=1.34.0';
import * as V from './vale.js?v=1.34.0';
import * as VI from './vida.js?v=1.34.0';
import * as L from './lembretes.js?v=1.34.0';
import * as NV from './novidades.js?v=1.34.0';
import * as FX from './efeitos.js?v=1.34.0';
import * as FE from './festivo.js?v=1.34.0';
import * as AG from './agenda.js?v=1.34.0';
import * as TF from './tarefas.js?v=1.34.0';
TF.definirAgenda(d => AG.ocorrencias(d, d));
import { definirSaldoHoje } from './guia.js?v=1.34.0';
import { lerNotificacao, BANCOS, NOMES_MEIO } from './leitor.js?v=1.34.0';
import { indicadores, movimentos, resumoMes, simularCompra, serie, saldoEm } from './previsao.js?v=1.34.0';
import {
  hojeISO, reais, paraCentavos, dataCurta, dataBR, mesAno, mesLongo, somaDias, somaMeses,
  fimDoMes, inicioDoMes, escapar as e, partes,
} from './util.js?v=1.34.0';

const tela = document.getElementById('tela');
const folha = document.getElementById('folha');
let aba = location.hash.slice(1) || 'diario';
let ultimaFin = aba === 'vida' || aba === 'ajustes' ? 'diario' : aba;
let area = aba === 'vida' ? 'vida' : 'fin';
let mesVisto = inicioDoMes(hojeISO());
let secCasa = ''; // seção aberta na tela Casa ('' = grade de cartões)
const pilhaNav = []; // histórico de telas para o gesto de voltar
let restaurando = false;
let janelaHorizonte = 90;
let ultimaSimulacao = null;

const hoje = () => hojeISO();
const maiuscula = t => t.charAt(0).toUpperCase() + t.slice(1);
const cats = () => D.get().cfg.categorias || [];

// ---------- avisos ----------
let tAviso;
function aviso(txt) {
  const a = document.getElementById('aviso');
  a.textContent = txt;
  a.classList.add('mostra');
  clearTimeout(tAviso);
  tAviso = setTimeout(() => a.classList.remove('mostra'), 2600);
  setTimeout(() => FX.comemorar(a, txt), 120);
}

function aposSalvar(msg) {
  if (msg) aviso(msg);
  S.empurrarEmBreve();
  render();
}

// ---------- pedaços reutilizáveis ----------
function opcoesCategoria(sel) {
  return `<option value="">sem categoria</option>` + cats().map(c => `<option ${c.nome === sel ? 'selected' : ''}>${e(c.nome)}</option>`).join('');
}

// "Como foi pago": crédito vai para a fatura e não mexe no saldo da conta.
function opcoesMeio(sel = '', tipo = 'saida') {
  const ops = tipo === 'entrada'
    ? [['', 'Na conta'], ['pix', 'Pix']]
    : [['', 'Na conta'], ['pix', 'Pix'], ['debito', 'Débito'], ['credito', 'Crédito (vai para a fatura)'], ['boleto', 'Boleto'], ['dinheiro', 'Dinheiro']];
  return ops.map(([v, n]) => `<option value="${v}" ${v === (sel || '') ? 'selected' : ''}>${n}</option>`).join('');
}

function opcoesQuem(sel) {
  return ['casal', 'a', 'b'].map(q => `<option value="${q}" ${q === sel ? 'selected' : ''}>${e(D.nomeDe(q))}</option>`).join('');
}

function itemMov(m, { mostrarData = true } = {}) {
  const feito = m.data <= hoje();
  const det = [mostrarData ? dataCurta(m.data) : '', m.quem !== 'casal' ? D.nomeDe(m.quem) : '', m.recorrente ? ({ mensal: 'todo mês', diario: 'estimativa' }[m.repetir] || 'parcela') : '', m.meio ? (m.meio === 'credito' && m.valor < 0 ? 'no crédito' : NOMES_MEIO[m.meio]) : '', m.origem === 'notificacao' ? 'via notificação' : '']
    .filter(Boolean).join(' · ');
  return `<li class="mov">
    ${I.bolinha(m.categoria, m.tipo)}
    <div class="info" data-editar="${e(m.id)}" data-occ="${e(m.dataOriginal)}">
      <b>${e(m.descricao)}</b><small>${e(det || m.categoria || '')}</small>
    </div>
    <div class="lado">
      <span class="valor ${m.valor > 0 ? 'pos' : ''} ${m.meio === 'credito' && m.valor < 0 ? 'cartao' : ''}">${reais(m.valor, { sinal: true })}</span>
      ${feito ? `<span class="estado feito">✓ feito</span>` : `<button class="estado" data-feito="${e(m.id)}" data-occ="${e(m.dataOriginal)}" title="Marcar como feito hoje">previsto</button>`}
    </div>
  </li>`;
}

// ---------- DIÁRIO ----------
const DIAS_SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

function festivoTopo() {
  return FE.faixa(FE.temaEfetivo());
}
function telaDiario() {
  const st = D.get();
  const h = hoje();
  const k = indicadores(st.cfg, M.comPrevisao(D.lista(), h), h);
  const movsHoje = [...movimentos(D.lista(), h, h), ...movimentos(D.lista(), h, h, { cartao: true })];
  const proximos = movimentos(D.lista(), somaDias(h, 1), somaDias(h, 30)).slice(0, 8);
  const caixa = st.local.caixaEntrada;
  const previstas = caixa.length ? movimentos(D.lista(), somaDias(h, -15), somaDias(h, 45)) : [];
  const nome = st.local.configurado ? D.nomeDe(st.local.eu || 'a') : '';
  const dataLonga = `${DIAS_SEMANA[new Date(`${h}T12:00:00Z`).getUTCDay()]}, ${new Date(`${h}T12:00:00Z`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', timeZone: 'UTC' })}`;
  const aperto = k.diasNegativos > 0;

  return `
  ${festivoTopo()}
  <div class="ola">
    <p>${maiuscula(dataLonga)}</p>
    <h1>${nome ? `Oi, ${e(nome)}! 👋` : 'Plano a Dois'}</h1>
  </div>

  ${!st.local.configurado ? telaBoasVindas() : `
  <section class="heroi ${aperto ? 'alerta' : ''}" data-ir="horizonte">
    <small>Saldo da conta agora</small>
    <strong>${reais(k.saldoHoje)}</strong>
    <div class="heroi-linha">
      <div><span>Fecha ${mesAno(k.fimMesQueVem.data).toLowerCase()}</span><b>${reais(k.fimMesQueVem.saldo)}</b></div>
      <div><span>Dia mais apertado</span><b>${reais(k.pontoMaisBaixo.saldo)} <em>${dataCurta(k.pontoMaisBaixo.data)}</em></b></div>
    </div>
    <div class="selo-heroi">${aperto ? `⚠️ ${k.diasNegativos} ${k.diasNegativos === 1 ? 'dia' : 'dias'} no vermelho a partir de ${dataCurta(k.primeiroNegativo)}` : '✅ Sem dias no vermelho até o fim do mês que vem'}</div>
  </section>

  <div class="atalhos">
    <button data-anotar="saida"><span class="bola c-vermelho">${I.icone('saiu')}</span>Saiu</button>
    <button data-anotar="entrada"><span class="bola c-verde">${I.icone('entrou')}</span>Entrou</button>
    <button data-ir="simular"><span class="bola c-roxo">${I.icone('frasco')}</span>Testar compra</button>
    <button data-ir="fatura"><span class="bola c-laranja">${I.icone('arquivo')}</span>Fatura</button>
  </div>
  ${M.seletorModo()}`}

  ${caixa.length ? `
  <section class="cartao caixa">
    <div class="cabeca-lista"><h2>${I.icone('sino', 'tit')} Chegou pelo banco (${caixa.length})</h2>
      ${caixa.length > 1 ? `<button class="btn pequeno" data-acao="confirmar-todos">Confirmar todos</button>` : ''}</div>
    <p class="sub" style="margin:-4px 0 8px">Confira e confirme. Nada entra nas contas sem o seu toque.</p>
    <ul class="lista">${caixa.map(i => `
      <li>
        ${I.bolinha(i.categoria, i.tipo)}
        <div class="info" data-caixa-editar="${e(i.id)}">
          <b>${e(i.descricao)}</b>
          <small>${e([dataCurta(i.data), i.meio ? (i.meio === 'credito' && i.tipo === 'saida' ? 'crédito · vai para a fatura' : NOMES_MEIO[i.meio]) : '', i.categoria || 'sem categoria'].filter(Boolean).join(' · '))}${i.confianca === 'baixa' ? ' · confira se entrou ou saiu' : ''}</small>
          <div class="original">“${e(i.textoOriginal.slice(0, 120))}”</div>
          ${(() => { const sg = V.sugestaoPara(i, previstas); return sg ? `<div class="sugere">Parece ser <b>${e(sg.descricao)}</b>, previsto ${reais(Math.abs(sg.valor))} em ${dataCurta(sg.data)}.
            <button class="chip feito" data-casar="${e(i.id)}" data-lid="${e(sg.id)}" data-occ="${e(sg.dataOriginal)}">É esse ✓</button></div>` : ''; })()}
        </div>
        <div class="acoes-caixa">
          <span class="valor ${i.tipo === 'entrada' ? 'pos' : ''}">${reais(i.tipo === 'entrada' ? i.valor : -i.valor, { sinal: true })}</span>
          <div><button class="chip feito" data-caixa-ok="${e(i.id)}">✓ ok</button>
          <button class="chip" data-caixa-fora="${e(i.id)}">ignorar</button></div>
        </div>
      </li>`).join('')}
    </ul>
  </section>` : ''}

  ${G.cartaoGuia()}

  <section class="cartao">
    <div class="cabeca-lista"><h2>${I.icone('calendario', 'tit')} Hoje</h2></div>
    ${movsHoje.length ? `<ul class="lista">${movsHoje.map(m => itemMov(m, { mostrarData: false })).join('')}</ul>` : `<p class="vazio">Nada anotado hoje ainda. Toque no <b>+</b> para anotar.</p>`}
  </section>

  ${R.cartaoReserva()}


  <section class="cartao">
    <div class="cabeca-lista"><h2>${I.icone('raio', 'tit')} Próximos 30 dias</h2><button class="chip" data-ir="horizonte">ver tudo</button></div>
    ${proximos.length ? `<ul class="lista">${proximos.map(m => itemMov(m)).join('')}</ul>` : `<p class="vazio">Sem nada previsto. Cadastre salário, aluguel e contas fixas com “todo mês”.</p>`}
  </section>

  ${J.cartaoJornada()}
  ${G.dica('diario')}`;
}

// ---------- Lembretes ----------
function cartaoLembretes() {
  const c = L.config(); const eu = D.get().local.eu || 'a';
  const sw = (k, t, d) => `<label class="lemb"><input type="checkbox" data-lemb="${k}" ${c[k] ? 'checked' : ''}><span><b>${t}</b><small>${d}</small></span></label>`;
  return `<section class="cartao" id="cartaoLembretes">
    <h2>🔔 Lembretes no celular</h2>
    <p class="sub" style="margin:-4px 0 10px">Cada celular avisa o próprio dono: este aqui avisa ${e(D.nomeDe(eu))}. Funciona no app instalado, sem precisar de internet.</p>
    ${L.disponivel() ? `<div class="btns" style="margin:0 0 12px"><button class="btn pequeno" data-acao="lemb-permitir">Permitir notificações</button><button class="btn pequeno contorno" data-acao="lemb-testar">Mandar um teste</button></div>` : '<p class="dica">No PC não dá para mandar notificação. Ligue tudo pelo app no celular.</p>'}
    ${sw('agua', '💧 Água', `Duas conferidas por dia, às ${c.aguaH1} e às ${c.aguaH2}, comparando com a meta (${VI.metaAgua(eu).litros.toLocaleString('pt-BR')} L). A meta muda em Vida › Treino › Corpo`)}
    ${sw('refeicoes', '🍽️ Refeições do cardápio', 'Na hora de cada refeição, com o que tem no cardápio da semana')}
    ${sw('treino', '🏋️ Treino', `Nos dias de treino, às ${c.treinoHora}${eu === 'b' ? ', e água 2 horas antes' : ''}`)}
    ${sw('financas', '💸 Contas e salário', 'Na véspera e no dia de cada conta, quando entra dinheiro e se o saldo for ficar negativo')}
    ${sw('agenda', '📅 Agenda', 'Os lembretes que vocês escolherem em cada evento, e quando o outro marcar algo novo')}
    ${sw('tarefas', '✅ Tarefas e conversa', 'No horário marcado (ou às 9h) e quando o outro escrever na conversa das Tarefas')}
    ${sw('mercado', '🛒 Mercado', 'Sexta para confirmar o cardápio, sábado para a lista, domingo para as marmitas')}
    ${eu === 'b' ? sw('ciclo', '🌸 Ciclo', '2 dias antes de a menstruação poder chegar') + sw('diario', '📝 Como estou', 'Todo dia às 21h30, para anotar humor e sintomas') : ''}
    <div class="linha l-2" style="margin-top:10px">
      <div><label>Água: 1ª conferida</label><input type="time" data-lemb-valor="aguaH1" value="${c.aguaH1}"></div>
      <div><label>Água: 2ª conferida</label><input type="time" data-lemb-valor="aguaH2" value="${c.aguaH2}"></div>
      <div><label>Horário do treino</label><input type="time" data-lemb-valor="treinoHora" value="${c.treinoHora}"></div>
    </div>
    <details style="margin-top:6px"><summary class="sub">Horário de cada refeição</summary>
      <div class="linha l-2" style="margin-top:8px">${VI.REFEICOES.map(([k, n]) => `<div><label>${n}</label><input type="time" data-lemb-hora="${k}" value="${c.horarios[k] || ''}"></div>`).join('')}</div>
    </details>
  </section>`;
}

// Anotar em uma folha que sobe de baixo (pelo + ou pelos atalhos Saiu/Entrou).
// Pix enviado não gera aviso do banco: atalhos com as pessoas que mais recebem Pix de vocês
function pixRecentes() {
  const l = D.lista().filter(x => x.tipo === 'saida' && x.descricao && !x.apagado).sort((a, b) => (a.data < b.data ? 1 : -1)).slice(0, 400);
  const conta = new Map();
  for (const x of l) { const k = x.descricao.trim(); const c = conta.get(k) || { n: 0, pix: 0, x }; c.n++; if (x.meio === 'pix') c.pix++; conta.set(k, c); }
  return [...conta.values()].filter(c => c.pix).sort((a, b) => b.pix - a.pix || b.n - a.n).slice(0, 6).map(c => c.x);
}
function lerComprovante(txt) {
  const t = String(txt || '').replace(/\r/g, '');
  const v = t.match(/R\$\s*([\d.]+,\d{2})/); const nome = t.match(/(?:para|destinat[aá]rio|recebedor|favorecido|quem recebeu|nome)\s*:?\s*\n?\s*([A-ZÀ-Úa-zà-ú][A-Za-zÀ-ú .'-]{2,40})/i);
  const data = t.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  return { valor: v ? v[1] : '', nome: nome ? nome[1].trim().replace(/\s+(CPF|CNPJ|Institui|Banco|Chave).*$/i, '') : '', data: data ? `${data[3]}-${data[2]}-${data[1]}` : '' };
}
function abrirAnotar(tipo = 'saida') {
  const h = hoje();
  const pix = pixRecentes();
  folha.innerHTML = `
    <h2>Anotar</h2>
    <div class="alterna">
      <button type="button" class="${tipo === 'saida' ? 'ativo saiu' : ''}" data-ntipo="saida">− Saiu</button>
      <button type="button" class="${tipo === 'entrada' ? 'ativo entrou' : ''}" data-ntipo="entrada">+ Entrou</button>
    </div>
    <form id="formNovo" autocomplete="off" method="dialog">
      <input type="hidden" name="tipo" value="${tipo}">
      <div class="pix-rapido" ${tipo === 'saida' ? '' : 'hidden'}><small>📲 Pix enviado</small><div>${pix.map((x, i) => `<button type="button" class="chip" data-pix="${i}">${e(x.descricao.length > 22 ? x.descricao.slice(0, 21) + '…' : x.descricao)}</button>`).join('')}<button type="button" class="chip" data-pix-colar>📋 Colar comprovante</button></div></div>
      <div class="campo-grande"><label for="nValor">Valor (R$)</label><input id="nValor" name="valor" inputmode="decimal" placeholder="0,00" required></div>
      <div class="linha"><div><label for="nDesc">O que foi</label><input id="nDesc" name="descricao" placeholder="Ex.: Mercado da semana" required></div></div>
      <div class="linha l-2">
        <div><label for="nCat">Categoria</label><select id="nCat" name="categoria">${opcoesCategoria(tipo === 'entrada' ? 'Receita' : '')}</select></div>
        <div><label for="nMeio">Como foi pago</label><select id="nMeio" name="meio">${opcoesMeio('', tipo)}</select></div>
      </div>
      <details class="mais-opcoes"><summary>Data, quem e repetição</summary>
        <div class="linha l-2" style="margin-top:10px">
          <div><label for="nData">Data</label><input id="nData" type="date" name="data" value="${h}" required></div>
          <div><label for="nQuem">De quem</label><select id="nQuem" name="quem">${opcoesQuem('casal')}</select></div>
        </div>
        <div class="linha l-2">
          <div><label for="nRep">Repetir</label>
            <select id="nRep" name="repetir"><option value="once">só desta vez</option><option value="mensal">todo mês</option><option value="parcelas">parcelado</option></select></div>
          <div id="campoParcelas" hidden><label for="nParc">Quantas vezes?</label><input id="nParc" name="parcelas" type="number" min="2" max="72" value="2"></div>
        </div>
        <p class="dica">Data futura entra como previsto. No parcelado, o valor é o total.</p>
      </details>
      <div class="btns" style="margin:14px 0 0"><button class="btn largo" value="ok">Anotar</button></div>
      <button class="fechar-folha" value="fechar" formnovalidate aria-label="Fechar">✕</button>
    </form>`;
  folha.showModal();
  const f = folha.querySelector('form');
  f.querySelectorAll('[data-pix]').forEach(b => b.onclick = () => {
    const x = pix[Number(b.dataset.pix)]; f.descricao.value = x.descricao; f.meio.value = 'pix';
    if (x.categoria) f.categoria.value = x.categoria; if (x.quem) f.quem.value = x.quem;
    f.querySelectorAll('[data-pix]').forEach(c => c.classList.toggle('ativo', c === b)); f.valor.focus();
  });
  const colar = f.querySelector('[data-pix-colar]');
  if (colar) colar.onclick = async () => {
    let txt = ''; try { txt = await navigator.clipboard.readText(); } catch { /* sem permissão */ }
    if (!txt) txt = prompt('Cole aqui o texto do comprovante do Pix') || '';
    const r = lerComprovante(txt);
    if (!r.valor && !r.nome) { aviso('Não achei valor nem nome nesse texto. Se o banco só compartilha imagem, anote pelo atalho.'); return; }
    if (r.valor) f.valor.value = r.valor; if (r.nome) f.descricao.value = `Pix ${r.nome}`; f.meio.value = 'pix'; if (r.data && r.data <= h) f.data.value = r.data;
    aviso(`Lido do comprovante: ${[r.valor && `R$ ${r.valor}`, r.nome].filter(Boolean).join(', ')}. Confira e toque em Anotar.`);
  };
  f.querySelectorAll('[data-ntipo]').forEach(b => b.onclick = () => {
    const t = b.dataset.ntipo;
    f.tipo.value = t;
    f.querySelector('.pix-rapido').hidden = t !== 'saida';
    f.querySelectorAll('[data-ntipo]').forEach(x => x.className = '');
    b.className = `ativo ${t === 'saida' ? 'saiu' : 'entrou'}`;
    f.categoria.innerHTML = opcoesCategoria(t === 'entrada' ? 'Receita' : f.categoria.value);
    f.meio.innerHTML = opcoesMeio(f.meio.value, t);
  });
  f.repetir.onchange = () => { f.querySelector('#campoParcelas').hidden = f.repetir.value !== 'parcelas'; };
  setTimeout(() => f.valor.focus(), 60);
  f.onsubmit = ev => {
    if (ev.submitter?.value !== 'ok') return;
    const v = Object.fromEntries(new FormData(f));
    const valor = paraCentavos(v.valor);
    if (!valor) { ev.preventDefault(); aviso('Coloque um valor'); return; }
    D.salvarLancamento({
      tipo: v.tipo, descricao: v.descricao.trim(), valor, data: v.data, categoria: v.categoria, quem: v.quem, meio: v.meio || '',
      repetir: v.repetir, parcelas: v.repetir === 'parcelas' ? Math.max(2, Number(v.parcelas) || 2) : 1,
    });
    aposSalvar(v.data > hoje() ? 'Anotado como previsto' : 'Anotado');
  };
}

function telaBoasVindas() {
  const c = D.get().cfg;
  return `
  <section class="cartao" style="border-color:var(--verde)">
    <h2>Vamos começar</h2>
    <p class="sub" style="margin:-4px 0 12px">Três informações e o app já calcula o futuro de vocês.</p>
    <form id="formInicio">
      <div class="linha l-2">
        <div><label for="iA">Seu nome</label><input id="iA" name="pessoaA" value="${e(c.pessoaA)}" required></div>
        <div><label for="iB">Nome dela (ou dele)</label><input id="iB" name="pessoaB" value="${e(c.pessoaB)}" required></div>
      </div>
      <div class="linha">
        <div><label for="iS">Quanto vocês têm em conta hoje, somando tudo (R$)</label><input id="iS" name="saldo" inputmode="decimal" placeholder="0,00" required></div>
      </div>
      <button class="btn largo">Começar</button>
    </form>
    <p class="dica" style="margin-top:10px"><b>É o segundo celular?</b> Não preencha aqui. <a href="#" data-ir="ajustes" style="color:var(--verde)">Entre na casa</a> e os dados chegam sozinhos.</p>
    <p class="dica">Só quer olhar? <a href="#" data-acao="exemplo" style="color:var(--verde)">Carregar dados de exemplo</a></p>
  </section>`;
}

// ---------- HORIZONTE ----------
function telaHorizonte() {
  const st = D.get();
  const h = hoje();
  const ate = somaDias(h, janelaHorizonte);
  const pts = serie(st.cfg, M.comPrevisao(D.lista(), h), h, ate);
  let min = pts[0], max = pts[0];
  for (const p of pts) { if (p.saldo < min.saldo) min = p; if (p.saldo > max.saldo) max = p; }
  const negativos = pts.filter(p => p.saldo < 0).length;

  // Saldo no fim de cada mês
  const fins = [];
  for (let d = fimDoMes(h); d <= fimDoMes(ate); d = fimDoMes(somaMeses(d, 1, 1))) {
    const p = pts.find(x => x.data === d) || pts[pts.length - 1];
    fins.push({ data: d, saldo: p.saldo });
  }

  const visao = st.local.visaoHorizonte === 'grafico' ? 'grafico' : 'tabela';
  const cabeca = `
  <div class="topo"><div><h1>Saldos</h1></div>
    <div class="modo-previsao" style="margin:0"><div class="seg">
      <button class="${visao === 'tabela' ? 'ativo' : ''}" data-visao="tabela">Tabela</button>
      <button class="${visao === 'grafico' ? 'ativo' : ''}" data-visao="grafico">Gráfico</button>
    </div></div></div>
  ${G.dica('horizonte')}
  ${M.seletorModo()}`;
  if (visao === 'tabela') return cabeca + T.telaTabela();
  return `${cabeca}
  <div class="btns">${[30, 90, 180, 365].map(n => `<button class="chip ${n === janelaHorizonte ? 'feito' : ''}" data-janela="${n}">${n} dias</button>`).join('')}</div>
  <section class="cartao">
    <div class="grafico" id="grafico">${grafico(pts)}<div class="dica-graf" id="dicaGraf"></div></div>
  </section>
  <div class="kpis">
    <div class="kpi"><small>Mais baixo</small><strong class="${min.saldo < 0 ? 'neg' : ''}">${reais(min.saldo)}</strong><span>${dataCurta(min.data)}</span></div>
    <div class="kpi"><small>Mais alto</small><strong>${reais(max.saldo)}</strong><span>${dataCurta(max.data)}</span></div>
    <div class="kpi"><small>Dias no vermelho</small><strong class="${negativos ? 'neg' : 'pos'}">${negativos || 'nenhum'}</strong><span>em ${janelaHorizonte} dias</span></div>
  </div>
  <section class="cartao">
    <h2>Fim de cada mês</h2>
    <ul class="lista">${fins.map(f => `<li><div class="info"><b>${maiuscula(mesLongo(f.data))}</b><small>dia ${partes(f.data).d}</small></div><span class="valor ${f.saldo < 0 ? 'neg' : ''}">${reais(f.saldo)}</span></li>`).join('')}</ul>
  </section>`;
}

function grafico(pts) {
  const L = 400, A = 230, mx = 4, mt = 12, mb = 22, ml = 4;
  const vals = pts.map(p => p.saldo);
  let lo = Math.min(0, ...vals), hi = Math.max(0, ...vals);
  if (hi === lo) hi = lo + 100;
  const pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
  const x = i => ml + (i / (pts.length - 1)) * (L - ml - mx);
  const y = v => mt + (1 - (v - lo) / (hi - lo)) * (A - mt - mb);
  const linha = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.saldo).toFixed(1)}`).join('');
  const zero = y(0);
  // Área vermelha só abaixo de zero
  const area = `${linha}L${x(pts.length - 1).toFixed(1)},${zero.toFixed(1)}L${x(0).toFixed(1)},${zero.toFixed(1)}Z`;
  // Marcas de mês no eixo
  const marcas = [];
  pts.forEach((p, i) => { if (partes(p.data).d === 1) marcas.push(`<text x="${x(i).toFixed(1)}" y="${A - 8}" style="fill:var(--suave)" font-size="11" text-anchor="middle">${mesAno(p.data).split('/')[0].toLowerCase()}</text><line x1="${x(i).toFixed(1)}" x2="${x(i).toFixed(1)}" y1="${mt}" y2="${A - mb}" style="stroke:var(--borda)" stroke-width="1"/>`); });
  let iMin = 0; pts.forEach((p, i) => { if (p.saldo < pts[iMin].saldo) iMin = i; });
  return `<svg viewBox="0 0 ${L} ${A}" role="img" aria-label="Saldo previsto dia a dia">
    <defs><clipPath id="abaixo"><rect x="0" y="${zero}" width="${L}" height="${A}"/></clipPath></defs>
    ${marcas.join('')}
    <path d="${area}" style="fill:var(--vermelho)" opacity=".28" clip-path="url(#abaixo)"/>
    <line x1="${ml}" x2="${L - mx}" y1="${zero}" y2="${zero}" style="stroke:var(--suave)" stroke-dasharray="4 4" stroke-width="1"/>
    <text x="${L - mx}" y="${zero - 5}" style="fill:var(--suave)" font-size="11" text-anchor="end">R$ 0</text>
    <path d="${linha}" fill="none" style="stroke:var(--verde)" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="${x(iMin)}" cy="${y(pts[iMin].saldo)}" r="5" style="fill:${pts[iMin].saldo < 0 ? 'var(--vermelho)' : 'var(--verde)'}" style="stroke:var(--cartao)" stroke-width="2"/>
    <line id="cruz" x1="0" x2="0" y1="${mt}" y2="${A - mb}" style="stroke:var(--texto)" stroke-width="1" opacity="0"/>
    <circle id="pontoCruz" r="5" style="fill:var(--texto)" opacity="0"/>
    <rect id="alvo" x="0" y="0" width="${L}" height="${A}" fill="transparent"/>
  </svg>`;
}

function ligarGrafico() {
  const box = document.getElementById('grafico');
  if (!box) return;
  const st = D.get();
  const h = hoje();
  const pts = serie(st.cfg, M.comPrevisao(D.lista(), h), h, somaDias(h, janelaHorizonte));
  const svg = box.querySelector('svg');
  const dica = document.getElementById('dicaGraf');
  const L = 400, A = 230, mx = 4, mt = 12, mb = 22, ml = 4;
  const vals = pts.map(p => p.saldo);
  let lo = Math.min(0, ...vals), hi = Math.max(0, ...vals);
  if (hi === lo) hi = lo + 100;
  const pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
  const y = v => mt + (1 - (v - lo) / (hi - lo)) * (A - mt - mb);
  const mover = (ev) => {
    const r = svg.getBoundingClientRect();
    const cx = (ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left;
    const fx = (cx / r.width) * L;
    const i = Math.max(0, Math.min(pts.length - 1, Math.round(((fx - ml) / (L - ml - mx)) * (pts.length - 1))));
    const px = ml + (i / (pts.length - 1)) * (L - ml - mx);
    const p = pts[i];
    svg.querySelector('#cruz').setAttribute('x1', px); svg.querySelector('#cruz').setAttribute('x2', px); svg.querySelector('#cruz').setAttribute('opacity', '.5');
    const pc = svg.querySelector('#pontoCruz'); pc.setAttribute('cx', px); pc.setAttribute('cy', y(p.saldo)); pc.setAttribute('opacity', '1');
    dica.style.display = 'block';
    dica.style.left = `${Math.max(60, Math.min(r.width - 60, (px / L) * r.width))}px`;
    dica.style.top = `${(y(p.saldo) / A) * r.height}px`;
    dica.innerHTML = `${dataCurta(p.data)}: <b class="${p.saldo < 0 ? 'neg' : ''}">${reais(p.saldo)}</b>`;
  };
  const sair = () => { dica.style.display = 'none'; svg.querySelector('#cruz').setAttribute('opacity', '0'); svg.querySelector('#pontoCruz').setAttribute('opacity', '0'); };
  svg.addEventListener('pointermove', mover);
  svg.addEventListener('pointerdown', mover);
  svg.addEventListener('pointerleave', sair);
}

// ---------- MÊS ----------
function telaMes() {
  const ini = mesVisto, fim = fimDoMes(mesVisto);
  const r = resumoMes(M.comPrevisao(D.lista(), hoje()), ini, fim);
  const sobra = r.entradas - r.saidas - r.guardado;
  const orc = Object.fromEntries(cats().map(c => [c.nome, c.orcamento || 0]));
  const linhasCat = Object.keys({ ...r.porCategoria, ...Object.fromEntries(cats().filter(c => c.orcamento).map(c => [c.nome, 0])) })
    .map(n => ({ nome: n, gasto: r.porCategoria[n] || 0, orcamento: orc[n] || 0 }))
    .filter(c => c.nome !== 'Receita')
    .sort((a, b) => b.gasto - a.gasto);

  return `
  <div class="topo"><div><h1>Totais do mês</h1></div>
    <div class="modo-previsao" style="margin:0"><div class="seg">
      <button class="${visaoMes() === 'tudo' ? 'ativo' : ''}" data-visao-mes="tudo">Tudo</button>
      <button class="${visaoMes() === 'resumo' ? 'ativo' : ''}" data-visao-mes="resumo">Resumo</button>
    </div></div></div>
  ${G.dica('mes')}
  <div class="mes-nav">
    <button data-mes="-1" aria-label="Mês anterior">‹</button>
    <h2>${maiuscula(mesLongo(ini))}</h2>
    <button data-mes="1" aria-label="Próximo mês">›</button>
  </div>
  ${visaoMes() === 'tudo' ? tudoDoMes(r, sobra) : `
  <div class="kpis">
    <div class="kpi"><small>Entrou</small><strong class="pos">${reais(r.entradas)}</strong></div>
    <div class="kpi"><small>Saiu</small><strong class="neg">${reais(r.saidas)}</strong></div>
    <div class="kpi"><small>Sobrou</small><strong class="${sobra < 0 ? 'neg' : 'pos'}">${reais(sobra)}</strong></div>
  </div>
  ${r.guardado ? `<p class="dica" style="margin:-4px 0 12px">Guardado na reserva neste mês: <b>${reais(r.guardado)}</b> (não conta como gasto).</p>` : ''}
  ${M.cartaoNumeros(ini)}
  ${r.noCartao ? `<section class="cartao"><div class="cabeca-lista"><h2>No cartão de crédito</h2><strong>${reais(r.noCartao)}</strong></div>
    <p class="sub" style="margin:-4px 0 8px">Compras anotadas no crédito neste mês. Não saem do saldo agora: entram na fatura. Para não contar duas vezes, a fatura de verdade continua vindo pelo importador ou pela estimativa.</p>
    <ul class="lista">${r.comprasCartao.slice(-8).reverse().map(m => itemMov(m)).join('')}</ul></section>` : ''}

  <section class="cartao">
    <h2>Por categoria</h2>
    ${linhasCat.length ? linhasCat.map(c => {
      const pct = c.orcamento ? Math.min(100, Math.round((c.gasto / c.orcamento) * 100)) : 0;
      const estourou = c.orcamento && c.gasto > c.orcamento;
      return `<div class="cat"><div class="cab"><b class="cat-nome">${I.bolinha(c.nome, 'saida').replace('class="bola', 'class="bola peq')}${e(c.nome)}</b><span>${reais(c.gasto)}${c.orcamento ? ` de ${reais(c.orcamento)}` : ''}</span></div>
        ${c.orcamento ? `<div class="barra"><i class="${estourou ? 'estourou' : ''}" style="width:${pct}%"></i></div>
        <small class="${estourou ? 'neg' : 'sub'}">${estourou ? `passou ${reais(c.gasto - c.orcamento)} do combinado` : `restam ${reais(c.orcamento - c.gasto)}`}</small>` : ''}
      </div>`;
    }).join('') : '<p class="vazio">Nenhum gasto neste mês.</p>'}
    <p class="dica">Defina quanto vocês combinaram gastar por categoria na aba Casa.</p>
  </section>

  <section class="cartao">
    <h2>Por pessoa</h2>
    ${['casal', 'a', 'b'].map(q => `<div class="cat"><div class="cab"><b>${e(D.nomeDe(q))}</b><span>${reais(r.porQuem[q] || 0)}</span></div></div>`).join('')}
  </section>

  <section class="cartao">
    <h2>Todos os movimentos</h2>
    ${r.movimentos.length ? `<ul class="lista">${r.movimentos.map(m => itemMov(m)).join('')}</ul>` : '<p class="vazio">Nada por aqui.</p>'}
  </section>`}`;
}

const visaoMes = () => D.get().local.visaoMes === 'resumo' ? 'resumo' : 'tudo';

// Tudo o que entra e sai no mês, numa tabela só, agrupado por categoria.
function tudoDoMes(r, sobra) {
  const linha = m => `<tr data-editar="${e(m.id)}" data-occ="${e(m.dataOriginal)}" class="${m.data > hoje() ? 'prev' : ''}">
      <td class="desc">${e(m.descricao)}<small>${[m.quem !== 'casal' ? D.nomeDe(m.quem) : '', m.repetir === 'mensal' ? 'todo mês' : m.repetir === 'parcelas' ? 'parcela' : '', m.meio === 'credito' ? 'no crédito' : ''].filter(Boolean).join(' · ')}</small></td>
      <td class="dia">${partes(m.data).d}</td>
      <td class="n">${reais(Math.abs(m.valor))}</td></tr>`;
  const grupo = (titulo, cor, itens, extra = '') => {
    const total = itens.reduce((s, m) => s + Math.abs(m.valor), 0) + (extra ? extra.valor : 0);
    return `<tbody class="grupo"><tr class="cab-grupo"><td colspan="2"><span class="rot">${titulo}</span></td><td class="n">${reais(total)}</td></tr>
      ${itens.map(linha).join('')}${extra ? `<tr class="extra"><td class="desc">${extra.nome}<small>${extra.det}</small></td><td class="dia">—</td><td class="n">${reais(extra.valor)}</td></tr>` : ''}</tbody>`;
  };
  const movs = r.movimentos;
  const entradas = movs.filter(m => m.valor > 0 && m.categoria !== R.CATEGORIA).sort((a, b) => a.data < b.data ? -1 : 1);
  const diaadia = movs.filter(m => m.repetir === 'diario');
  const saidas = movs.filter(m => m.valor < 0 && m.repetir !== 'diario');
  const porCat = {};
  for (const m of saidas) (porCat[m.categoria || 'Sem categoria'] ||= []).push(m);
  const cats = Object.entries(porCat).map(([n, it]) => ({ n, it: it.sort((a, b) => a.data < b.data ? -1 : 1), t: it.reduce((s, m) => s - m.valor, 0) })).sort((a, b) => b.t - a.t);
  const ddValor = diaadia.reduce((s, m) => s - m.valor, 0);
  const totalSai = saidas.reduce((s, m) => s - m.valor, 0) + ddValor;
  const cartao = r.comprasCartao || [];
  return `
  <div class="kpis">
    <div class="kpi"><small>Entra</small><strong class="pos">${reais(entradas.reduce((s, m) => s + m.valor, 0))}</strong></div>
    <div class="kpi"><small>Sai</small><strong class="neg">${reais(totalSai)}</strong></div>
    <div class="kpi"><small>Sobra</small><strong class="${sobra < 0 ? 'neg' : 'pos'}">${reais(sobra)}</strong></div>
  </div>
  <section class="cartao tabela-cartao">
    <table class="tab-tudo">
      <thead><tr><th><span class="rot">${I.bolinhaTipo('entradas', true)} Entradas</span></th><th class="dia">Dia</th><th class="n">Valor</th></tr></thead>
      ${entradas.length ? `<tbody>${entradas.map(linha).join('')}</tbody>` : '<tbody><tr><td colspan="3" class="vazio">Nenhuma entrada neste mês.</td></tr></tbody>'}
    </table>
  </section>
  <section class="cartao tabela-cartao">
    <table class="tab-tudo">
      <thead><tr><th><span class="rot">${I.bolinhaTipo('contas', true)} Saídas</span></th><th class="dia">Dia</th><th class="n">Valor</th></tr></thead>
      ${cats.map(c => grupo(`${I.bolinha(c.n, 'saida').replace('class="bola', 'class="bola peq')} ${e(c.n)}`, '', c.it)).join('')}
      ${ddValor ? grupo(`${I.bolinhaTipo('diaadia', true)} Dia a dia`, '', [], { nome: 'Estimativa do dia a dia', det: 'para os dias que faltam, pelo combinado em Metas', valor: ddValor }) : ''}
      <tfoot><tr><td colspan="2">Total que sai</td><td class="n">${reais(totalSai)}</td></tr></tfoot>
    </table>
  </section>
  ${cartao.length ? `<section class="cartao tabela-cartao">
    <table class="tab-tudo">
      <thead><tr><th><span class="rot">${I.bolinhaTipo('cartao', true)} Compras no crédito</span></th><th class="dia">Dia</th><th class="n">Valor</th></tr></thead>
      <tbody>${cartao.map(linha).join('')}</tbody>
      <tfoot><tr><td colspan="2">Entram na próxima fatura</td><td class="n">${reais(cartao.reduce((s, m) => s - m.valor, 0))}</td></tr></tfoot>
    </table>
  </section>` : ''}
  <p class="dica" style="margin:-4px 2px 14px">Toque numa linha para editar. Linhas mais claras ainda vão acontecer. A fatura do cartão aparece como uma linha só; o detalhe fica na tela Fatura.</p>`;
}

// ---------- SIMULAR ----------
function telaSimular() {
  const s = ultimaSimulacao;
  const textos = {
    cabe: 'Cabe. O saldo continua positivo em todos os dias até o fim do mês que vem.',
    aperta: 'Cuidado: com essa compra o saldo fica negativo em algum momento.',
    piora: 'O saldo já ficaria negativo, e essa compra aumenta o aperto.',
  };
  return `
  <div class="topo"><div><h1>Simular</h1><p class="sub">Testa uma compra antes de fazer. Nada é salvo.</p></div></div>
  ${G.dica('simular')}
  <section class="cartao">
    <form id="formSim" autocomplete="off">
      <div class="linha l-valor">
        <div><label for="sDesc">O que você quer comprar</label><input id="sDesc" name="descricao" placeholder="Ex.: Geladeira" value="${e(s?.entrada.descricao || '')}"></div>
        <div class="campo-valor"><label for="sValor">Valor total</label><input id="sValor" name="valor" inputmode="decimal" placeholder="0,00" required value="${s ? (s.entrada.valor / 100).toFixed(2).replace('.', ',') : ''}"></div>
      </div>
      <div class="linha l-2">
        <div><label for="sData">Quando</label><input id="sData" type="date" name="data" value="${s?.entrada.data || hoje()}"></div>
        <div><label for="sParc">Parcelas</label><select id="sParc" name="parcelas">${[1, 2, 3, 4, 5, 6, 8, 10, 12, 18, 24].map(n => `<option value="${n}" ${n === (s?.entrada.parcelas || 1) ? 'selected' : ''}>${n === 1 ? 'à vista' : `${n}x`}</option>`).join('')}</select></div>
      </div>
      <button class="btn largo">Testar</button>
    </form>
    ${s ? `
      <div class="veredito ${s.r.veredito}">${textos[s.r.veredito]}</div>
      <div class="compara">
        <span class="t"></span><span class="t">sem</span><span class="t">com a compra</span>
        <span>Fecha ${mesAno(s.r.antes.fimMesQueVem.data)}</span><b>${reais(s.r.antes.fimMesQueVem.saldo)}</b><b class="${s.r.depois.fimMesQueVem.saldo < 0 ? 'neg' : ''}">${reais(s.r.depois.fimMesQueVem.saldo)}</b>
        <span>Ponto mais baixo</span><b>${reais(s.r.antes.pontoMaisBaixo.saldo)}</b><b class="${s.r.depois.pontoMaisBaixo.saldo < 0 ? 'neg' : ''}">${reais(s.r.depois.pontoMaisBaixo.saldo)}</b>
        <span>Dias de aperto</span><b>${s.r.antes.diasNegativos}</b><b class="${s.r.depois.diasNegativos ? 'neg' : ''}">${s.r.depois.diasNegativos}</b>
      </div>
      <div class="btns" style="margin-top:12px"><button class="btn contorno" data-acao="simulacao-virar">Comprei! Anotar de verdade</button></div>` : ''}
  </section>`;
}

// ---------- CASA (ajustes) ----------
function telaCasa() {
  const st = D.get();
  const c = st.cfg, s = st.local.sync;
  const h = hoje();
  const saldo = saldoEm(c, D.lista(), h);
  const SEC = {
    lembretes: () => `${cartaoLembretes()}`,
    aparencia: () => `<section class="cartao">
    <h2>${I.icone('brilho', 'tit')} Aparência</h2>
    <div class="modo-previsao" style="margin:0"><div class="seg">
      <button class="${!['escuro', 'neon', 'magia'].includes(st.local.tema) ? 'ativo' : ''}" data-escolher-tema="claro">☀️ Claro</button>
      <button class="${st.local.tema === 'escuro' ? 'ativo' : ''}" data-escolher-tema="escuro">🌙 Escuro</button>
    </div></div>
    ${(() => { const ef = FE.temaEfetivo(); const data = st.local.temaAuto !== false ? FE.temaDaData() : null; const fmt = d => dataCurta(d); return `
    <p class="grupo-marcas" style="margin-top:14px">Temas especiais ${NV.bolinha('temas')}</p>
    <div class="temas-festivos">${FE.ESCOLHA.filter(([id]) => FE.disponivel(id)).map(([id, em, nome, desc, ate]) => `<button class="tema-card ${id} ${st.local.tema === id ? 'ativo' : ''}" data-escolher-tema="${id}"><span>${em}</span><b>${nome}</b><small>${desc}</small><em class="ate">Disponível até ${fmt(ate)}</em></button>`).join('')}</div>
    <details class="experimentar" ${st.local.temaTeste ? 'open' : ''}><summary>👀 Experimentar todos os temas ${NV.bolinha('temas-teste')}</summary>
      <p class="dica" style="margin:6px 0">Toque para ver como cada tema fica, inclusive os de data. É só uma prévia: o tema de vocês não muda.</p>
      <div class="exp-grade">${FE.TODOS.map(([id, em, nome]) => `<button class="${st.local.temaTeste === id ? 'ativo' : ''}" data-testar-tema="${id}">${em} ${nome}</button>`).join('')}</div>
      ${st.local.temaTeste ? '<button class="btn contorno" style="margin-top:8px;width:100%" data-testar-tema="">Sair da prévia e voltar ao normal</button>' : ''}
    </details>
    <label class="lemb" style="margin-top:10px"><input type="checkbox" data-tema-auto ${st.local.temaAuto !== false ? 'checked' : ''}><span><b>🗓️ Temas das datas comemorativas</b><small>Ligam sozinhos na data e voltam para o tema de vocês quando ela passa.</small></span></label>
    ${data ? `<div class="tema-agora">${data.em} <span>Hoje está valendo o tema <b>${data.nome}</b>, até ${fmt(data.ate)}. Depois volta para ${st.local.tema === 'escuro' ? 'o Escuro' : FE.ESCOLHA.find(x => x[0] === st.local.tema)?.[2] || 'o Claro'}.</span></div>` : ''}
    <ul class="prox-datas">${FE.proximasDatas(hojeISO(), 4).map(d => `<li><span>${d.em}</span><b>${d.nome}</b><small>${d.de === d.ate ? fmt(d.de) : `${fmt(d.de)} até ${fmt(d.ate)}`}</small></li>`).join('')}</ul>
    ${FE.ehFestivo(ef) ? `<label class="lemb" style="margin-top:8px"><input type="checkbox" data-animacao ${st.local.animacao !== false ? 'checked' : ''}><span><b>✨ Animação</b><small>Neve, fogos, velas e brilhos dos temas. Desligue se preferir o app parado ou para economizar bateria.</small></span></label>` : ''}`; })()}
  </section>`,
    voces: () => `<section class="cartao">
    <h2>Vocês</h2>
    <form id="formNomes">
      <div class="linha l-2">
        <div><label for="cA">Pessoa 1</label><input id="cA" name="pessoaA" value="${e(c.pessoaA)}"></div>
        <div><label for="cB">Pessoa 2</label><input id="cB" name="pessoaB" value="${e(c.pessoaB)}"></div>
      </div>
      <div class="linha"><div><label for="cEu">Quem usa este celular</label>
        <select id="cEu" name="eu"><option value="a" ${st.local.eu === 'a' ? 'selected' : ''}>${e(D.nomeDe('a'))}</option><option value="b" ${st.local.eu === 'b' ? 'selected' : ''}>${e(D.nomeDe('b'))}</option></select></div></div>
      <button class="btn">Salvar</button>
    </form>
  </section>`,
    saldo: () => `<section class="cartao">
    <h2>Saldo em conta</h2>
    <p class="sub" style="margin:-4px 0 10px">Pelo app, vocês têm hoje <b>${reais(saldo)}</b>. Se não bater com o banco, corrija aqui.</p>
    <form id="formSaldo" class="linha l-valor">
      <div class="campo-valor"><label for="cSaldo">Saldo real agora (R$)</label><input id="cSaldo" name="saldo" inputmode="decimal" placeholder="${(saldo / 100).toFixed(2).replace('.', ',')}"></div>
      <div style="align-self:end"><button class="btn largo">Corrigir</button></div>
    </form>
  </section>`,
    reserva: () => `${R.cartaoAjuste()}`,
    vale: () => V.cartaoVale() || '<section class="cartao"><p class="sub">O vale alimentação ainda não foi cadastrado.</p></section>',
    metas: () => `${M.cartaoAjuste()}`,
    leitura: () => `<section class="cartao" id="secLeitura">
    <h2>Ler notificações do banco</h2>
    <div id="statusLeitura" class="sub">Verificando…</div>
    <form id="formBancos" style="margin-top:12px">
      <label>De quais apps ler</label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px 12px;margin:6px 0 10px">
        ${[...new Map(Object.entries(BANCOS).map(([pac, nome]) => [nome, pac])).entries()].sort((x, y) => (y[1] === 'com.nu.production') - (x[1] === 'com.nu.production') || x[0].localeCompare(y[0])).map(([nome]) => {
          const pacs = Object.entries(BANCOS).filter(([, n]) => n === nome).map(([p]) => p);
          const marcado = pacs.some(p => (st.local.bancos || ['com.nu.production']).includes(p));
          return `<label style="display:flex;gap:8px;align-items:center;font-weight:500;margin:0"><input type="checkbox" name="banco" value="${pacs.join(',')}" ${marcado ? 'checked' : ''} style="width:auto">${e(nome)}</label>`;
        }).join('')}
      </div>
      <button class="btn pequeno">Salvar bancos</button>
      <p class="dica">Notificações de outros apps são ignoradas.</p>
    </form>
    <details style="margin-top:10px"><summary class="sub" style="cursor:pointer">Testar com um texto de notificação</summary>
      <form id="formTeste" style="margin-top:8px">
        <textarea name="texto" placeholder="Cole aqui o texto, ex.: Compra de R$ 52,90 APROVADA em PADARIA CENTRAL"></textarea>
        <button class="btn pequeno" style="margin-top:8px">Ler este texto</button>
      </form>
      <div id="resultadoTeste" class="dica"></div>
    </details>
  </section>`,
    categorias: () => `<section class="cartao">
    <h2>Combinado por categoria (por mês)</h2>
    <form id="formCats">
      ${cats().map((k, i) => `<div class="linha l-valor" style="margin-bottom:6px"><input name="nome${i}" value="${e(k.nome)}" aria-label="Categoria"><input name="orc${i}" inputmode="decimal" placeholder="sem limite" value="${k.orcamento ? (k.orcamento / 100).toFixed(2).replace('.', ',') : ''}" aria-label="Limite de ${e(k.nome)}" style="text-align:right"></div>`).join('')}
      <div class="linha l-valor"><input name="nomeNova" placeholder="+ nova categoria"><input name="orcNova" inputmode="decimal" placeholder="limite" style="text-align:right"></div>
      <button class="btn">Salvar categorias</button>
      <p class="dica">Para tirar uma categoria, apague o nome dela.</p>
    </form>
  </section>`,
    sync: () => `<section class="cartao">
    <h2>Sincronizar os dois celulares</h2>
    ${S.configurado() ? `
      <p><span class="status pos">Ligado</span> · casa <b>${e(s.casa)}</b> · ${e(s.email)}</p>
      <p class="sub">${s.ultimoOk ? `Última sincronização: ${new Date(s.ultimoOk).toLocaleString('pt-BR')}` : 'Ainda não sincronizou.'}${s.ultimoErro ? `<br><span class="neg">Erro: ${e(s.ultimoErro)}</span>` : ''}</p>
      <div class="btns"><button class="btn pequeno" data-acao="sync-agora">Sincronizar agora</button><button class="btn pequeno perigo" data-acao="sync-sair">Desligar</button></div>
    ` : `
      <p class="sub" style="margin:-4px 0 10px">Cada um entra com o próprio e-mail. Usem o mesmo código da casa nos dois celulares.</p>
      <form id="formSync" autocomplete="off">
        ${S.temServidorPronto() ? '' : `<div class="linha"><div><label for="sUrl">Endereço do projeto (Project URL)</label><input id="sUrl" name="url" value="${e(s.url)}"></div></div>
        <div class="linha"><div><label for="sChave">Chave pública (anon key)</label><input id="sChave" name="chave" value="${e(s.chave)}"></div></div>`}
        <div class="linha l-2">
          <div><label for="sEmail">Seu e-mail</label><input id="sEmail" name="email" type="email" value="${e(s.email)}"></div>
          <div><label for="sSenha">Senha</label><input id="sSenha" name="senha" type="password" minlength="6"></div>
        </div>
        <div class="linha"><div><label for="sCasa">Código da casa (o mesmo nos dois celulares)</label><input id="sCasa" name="casa" placeholder="crie um código difícil, ex.: nosso-lar-7Kp2xQ" value="${e(s.casa)}"></div></div>
        <div class="btns"><button class="btn" name="modo" value="entrar">Entrar</button><button class="btn contorno" name="modo" value="criar">Criar minha conta</button></div>
      </form>
      <p id="syncMsg" class="dica"></p>`}
  </section>`,
    sobre: () => `<section class="cartao">
    <h2>Versão do app</h2>
    <p class="sub" style="margin:-4px 0 10px">Você está na versão <b>${A.versaoAtual()}</b>. As novidades chegam sozinhas quando o app abre.</p>
    <button class="btn pequeno escuro" data-acao="procurar-atualizacao">Procurar atualização agora</button>
    <p class="dica neg" id="erroAtualizacao"></p>
  </section>
  <section class="cartao">
    <h2>Cópia de segurança</h2>
    <div class="btns">
      <button class="btn pequeno escuro" data-acao="exportar">Baixar backup</button>
      <label class="btn pequeno escuro" style="margin:0">Restaurar backup<input type="file" accept="application/json" id="arqImport" hidden></label>
    </div>
  </section>`
  };
  if (secCasa && SEC[secCasa]) {
    const t = TILES_CASA.find(x => x[0] === secCasa);
    return `<div class="topo-sec"><button class="chip voltar-sec" data-sec-casa="">‹ Casa</button><h1>${t ? t[1] + ' ' + t[2] : ''}</h1></div>
    <div class="sec-casa">${SEC[secCasa]()}</div>`;
  }
  const g = G.progresso();
  const lemb = L.config();
  const info = {
    aparencia: (FE.TODOS.find(x => x[0] === FE.temaEfetivo()) || [, , 'Claro'])[2],
    lembretes: L.disponivel() ? (lemb.agua || lemb.refeicoes || lemb.treino || lemb.financas ? 'Ligados' : 'Desligados') : 'Só no celular',
    voces: `${e(D.nomeDe('a'))} e ${e(D.nomeDe('b'))}`,
    saldo: reais(saldo),
    reserva: 'Quanto vocês guardam',
    vale: V.resumoCasa(),
    metas: 'Dia a dia e objetivos',
    fatura: 'Importar CSV do Nubank',
    categorias: `${cats().length} categorias`,
    leitura: st.local.leituraAtiva ? 'Ligada' : 'Pix e compras sozinhos',
    sync: S.configurado() ? (s.ultimoErro ? 'Com erro' : 'Ligado') : 'Desligado',
    guia: g.feitos === g.total ? 'Tudo feito ✓' : `${g.feitos} de ${g.total} passos`,
    sobre: `Versão ${A.versaoAtual()}`,
  };
  const dot = { aparencia: NV.bolinha(['temas', 'temas-teste']), lembretes: NV.bolinha('lembretes'), vale: NV.bolinha('vale-casa') };
  const grupo = (titulo, ids) => `<p class="grupo-casa">${titulo}</p><div class="grade-casa">${ids.map(id => { const t = TILES_CASA.find(x => x[0] === id);
    const alvo = id === 'guia' ? 'data-acao="abrir-guia"' : id === 'fatura' ? 'data-ir="fatura"' : `data-sec-casa="${id}"`;
    return `<button class="tile-casa t-${id}" ${alvo}>${dot[id] || ''}<span class="ic">${t[1]}</span><b>${t[2]}</b><small>${info[id]}</small></button>`; }).join('')}</div>`;
  return `<div class="topo"><div><h1>Casa</h1></div></div>
  ${grupo('Dinheiro', ['saldo', 'fatura', 'vale', 'categorias', 'metas', 'reserva', 'leitura'])}
  ${grupo('Vocês e o app', ['voces', 'sync', 'lembretes', 'aparencia'])}
  ${grupo('Ajuda', ['guia', 'sobre'])}`;
}
const TILES_CASA = [['saldo', '💰', 'Saldo em conta'], ['fatura', '💳', 'Fatura do cartão'], ['categorias', '📊', 'Limites por categoria'], ['metas', '🎯', 'Metas'], ['reserva', '🛟', 'Reserva'], ['vale', '🛒', 'Vale alimentação'], ['leitura', '📲', 'Ler avisos do banco'],
  ['voces', '👫', 'Vocês'], ['sync', '🔄', 'Sincronizar'], ['lembretes', '🔔', 'Lembretes'], ['aparencia', '🎨', 'Aparência'], ['guia', '🧭', 'Passo a passo'], ['sobre', 'ℹ️', 'Versão e backup']];

async function atualizarStatusLeitura() {
  const el = document.getElementById('statusLeitura');
  if (!el) return;
  const s = await N.statusLeitura();
  if (!s.disponivel) {
    el.innerHTML = 'Isso funciona no app instalado no Android. No navegador, use o teste abaixo para ver como a leitura funciona.';
  } else if (s.ativo) {
    if (!D.get().local.leituraAtiva) D.salvarLocal({ leituraAtiva: true });
    el.innerHTML = `<span class="status pos">Ligado</span><br>Quando o banco avisar uma compra ou um Pix, aparece no Diário para você confirmar.
      <div class="btns" style="margin-top:8px"><button class="btn pequeno escuro" data-acao="bateria">Evitar que o celular desligue a leitura</button></div>`;
  } else {
    el.innerHTML = `<span class="status neg">Desligado</span><br>Toque no botão, procure “Plano a Dois” e ative.
      <div class="btns" style="margin-top:8px"><button class="btn pequeno" data-acao="permissao">Ativar leitura</button></div>
      <p class="dica">Se o Android disser que é uma “configuração restrita”: vá em Configurações › Aplicativos › Plano a Dois, toque nos três pontinhos no alto e escolha “Permitir configurações restritas”. Depois tente de novo.</p>`;
  }
}

// ---------- FOLHA de edição ----------
function abrirEdicao(id, dataOriginal) {
  const l = D.get().lancamentos[id];
  if (!l) return;
  const recorrente = l.repetir !== 'once';
  const aj = (l.ajustes || {})[dataOriginal] || {};
  const dataOcc = aj.data || dataOriginal || l.data;
  const valorOcc = aj.valor ?? (l.repetir === 'parcelas' ? Math.round(l.valor / l.parcelas) : l.valor);
  folha.innerHTML = `
    <h2>${e(l.descricao)}</h2>
    ${recorrente ? `<p class="sub" style="margin:-6px 0 12px">${l.repetir === 'mensal' ? 'Repete todo mês' : `Parcelado em ${l.parcelas}x`} desde ${dataBR(l.data)}. Esta ocorrência: ${dataBR(dataOcc)}.</p>` : ''}
    <form id="formEditar" method="dialog">
      <div class="alterna">
        <button type="button" class="${l.tipo === 'saida' ? 'ativo saiu' : ''}" data-etipo="saida">− Saiu</button>
        <button type="button" class="${l.tipo === 'entrada' ? 'ativo entrou' : ''}" data-etipo="entrada">+ Entrou</button>
      </div>
      <input type="hidden" name="tipo" value="${l.tipo}">
      <div class="linha l-valor">
        <div><label>O que foi</label><input name="descricao" value="${e(l.descricao)}"></div>
        <div class="campo-valor"><label>${l.repetir === 'parcelas' ? 'Valor da parcela' : 'Valor'}</label><input name="valor" inputmode="decimal" value="${(valorOcc / 100).toFixed(2).replace('.', ',')}"></div>
      </div>
      <div class="linha l-2">
        <div><label>Data</label><input type="date" name="data" value="${dataOcc}"></div>
        <div><label>Categoria</label><select name="categoria">${opcoesCategoria(l.categoria)}</select></div>
      </div>
      <div class="linha l-2"><div><label>De quem</label><select name="quem">${opcoesQuem(l.quem)}</select></div>
        <div><label>Como foi pago</label><select name="meio">${opcoesMeio(l.meio, l.tipo)}</select></div></div>
      <div class="btns">
        ${recorrente
          ? `<button class="btn" value="so-esta">Salvar só esta</button><button class="btn contorno" value="todas">Salvar para todas</button>`
          : `<button class="btn" value="salvar">Salvar</button>`}
        <button class="btn escuro" value="cancelar" formnovalidate>Fechar</button>
      </div>
      <div class="btns">
        ${recorrente ? `<button class="btn pequeno perigo" value="pular">Pular só esta</button><button class="btn pequeno perigo" value="encerrar">Parar a partir desta</button>` : ''}
        <button class="btn pequeno perigo" value="apagar">${recorrente ? 'Apagar tudo' : 'Apagar'}</button>
      </div>
    </form>`;
  folha.showModal();
  const f = folha.querySelector('form');
  f.querySelectorAll('[data-etipo]').forEach(b => b.onclick = () => {
    f.tipo.value = b.dataset.etipo;
    f.querySelectorAll('[data-etipo]').forEach(x => x.className = '');
    b.className = `ativo ${b.dataset.etipo === 'saida' ? 'saiu' : 'entrou'}`;
  });
  f.onsubmit = (ev) => {
    const acao = ev.submitter?.value;
    const v = Object.fromEntries(new FormData(f));
    const valor = paraCentavos(v.valor);
    if (acao === 'salvar') {
      D.salvarLancamento({ id, tipo: v.tipo, descricao: v.descricao.trim() || l.descricao, valor, data: v.data, categoria: v.categoria, quem: v.quem, meio: v.meio || '' });
      aposSalvar('Salvo');
    } else if (acao === 'so-esta') {
      D.ajustarOcorrencia(id, dataOriginal, { data: v.data, valor });
      aposSalvar('Só esta ocorrência foi alterada');
    } else if (acao === 'todas') {
      const base = { id, tipo: v.tipo, descricao: v.descricao.trim() || l.descricao, categoria: v.categoria, quem: v.quem, meio: v.meio || '' };
      base.valor = l.repetir === 'parcelas' ? valor * l.parcelas : valor;
      D.salvarLancamento(base);
      aposSalvar('Atualizado em todas as ocorrências');
    } else if (acao === 'pular') {
      D.ajustarOcorrencia(id, dataOriginal, { pulado: true });
      aposSalvar('Pulado neste mês');
    } else if (acao === 'encerrar') {
      D.salvarLancamento({ id, ate: somaDias(dataOriginal, -1) });
      aposSalvar('Não repete mais daqui para frente');
    } else if (acao === 'apagar') {
      if (!confirm(recorrente ? 'Apagar todas as ocorrências, passadas e futuras?' : 'Apagar este lançamento?')) { ev.preventDefault(); return; }
      D.apagarLancamento(id);
      aposSalvar('Apagado');
    }
  };
}

function abrirEdicaoCaixa(idCaixa) {
  const i = D.get().local.caixaEntrada.find(x => x.id === idCaixa);
  if (!i) return;
  folha.innerHTML = `
    <h2>Confirmar movimento</h2>
    <p class="sub" style="margin:-6px 0 12px">“${e(i.textoOriginal)}”</p>
    <form method="dialog">
      <div class="alterna">
        <button type="button" class="${i.tipo === 'saida' ? 'ativo saiu' : ''}" data-etipo="saida">− Saiu</button>
        <button type="button" class="${i.tipo === 'entrada' ? 'ativo entrou' : ''}" data-etipo="entrada">+ Entrou</button>
      </div>
      <input type="hidden" name="tipo" value="${i.tipo}">
      <div class="linha l-valor">
        <div><label>O que foi</label><input name="descricao" value="${e(i.descricao)}"></div>
        <div class="campo-valor"><label>Valor</label><input name="valor" inputmode="decimal" value="${(i.valor / 100).toFixed(2).replace('.', ',')}"></div>
      </div>
      <div class="linha l-2">
        <div><label>Data</label><input type="date" name="data" value="${i.data}"></div>
        <div><label>Categoria</label><select name="categoria">${opcoesCategoria(i.categoria)}</select></div>
      </div>
      <div class="linha l-2"><div><label>De quem</label><select name="quem">${opcoesQuem(D.get().local.eu)}</select></div>
        <div><label>Como foi pago</label><select name="meio">${opcoesMeio(i.meio, i.tipo)}</select></div></div>
      <div class="btns"><button class="btn" value="ok">Confirmar</button><button class="btn escuro" value="fechar">Fechar</button><button class="btn perigo" value="ignorar">Ignorar</button></div>
    </form>`;
  folha.showModal();
  const f = folha.querySelector('form');
  f.querySelectorAll('[data-etipo]').forEach(b => b.onclick = () => {
    f.tipo.value = b.dataset.etipo;
    f.querySelectorAll('[data-etipo]').forEach(x => x.className = '');
    b.className = `ativo ${b.dataset.etipo === 'saida' ? 'saiu' : 'entrou'}`;
  });
  f.onsubmit = (ev) => {
    const v = Object.fromEntries(new FormData(f));
    if (ev.submitter?.value === 'ok') {
      D.salvarLancamento({ tipo: v.tipo, descricao: v.descricao, valor: paraCentavos(v.valor), data: v.data, categoria: v.categoria, quem: v.quem, meio: v.tipo === 'entrada' && v.meio === 'credito' ? '' : v.meio, origem: 'notificacao' });
      D.tirarDaCaixa(idCaixa);
      aposSalvar('Anotado');
    } else if (ev.submitter?.value === 'ignorar') {
      D.tirarDaCaixa(idCaixa);
      render();
    }
  };
}

function confirmarDaCaixa(idCaixa) {
  const i = D.get().local.caixaEntrada.find(x => x.id === idCaixa);
  if (!i) return;
  D.salvarLancamento({ tipo: i.tipo, descricao: i.descricao, valor: i.valor, data: i.data, categoria: i.categoria, quem: D.get().local.eu, meio: i.meio || '', origem: 'notificacao' });
  D.tirarDaCaixa(idCaixa);
}

// ---------- notificações vindas do Android ----------
function dataDe(ms) { return ms ? hojeISO(new Date(ms)) : hoje(); }

async function puxarNotificacoes() {
  const itens = await N.pegarFila();
  let novos = 0;
  const permitidos = D.get().local.bancos || ['com.nu.production'];
  for (const it of itens) {
    if (!permitidos.includes(it.pacote)) continue; // só os bancos escolhidos em Casa
    const lido = lerNotificacao(it);
    if (!lido) continue;
    const ok = D.adicionarNaCaixa({ ...lido, pacote: it.pacote, data: dataDe(it.quando), marca: `${it.pacote}|${it.quando}|${lido.valor}` });
    if (ok) novos++;
  }
  if (novos) { aviso(novos === 1 ? 'Chegou 1 movimento do banco' : `Chegaram ${novos} movimentos do banco`); render(); }
}

// ---------- render e eventos ----------
function aplicarTema() {
  const tema = FE.temaEfetivo();
  document.documentElement.dataset.tema = tema;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', { escuro: '#121803', natal: '#a3172b', advento: '#4a1f73', anonovo: '#0b1026', carnaval: '#7b2cbf', herois: '#14182b', pascoa: '#f7f1df', namorados: '#c2185b', junina: '#e8590c', neon: '#0d0518', magia: '#0f1424', claro: '#f4f8e4' }[tema] || '#f4f8e4');
  FE.aplicar(tema);
}

// Animações suaves: a tela só "entra" quando muda de verdade (não a cada atualização)
let chaveTela = '', chaveFolha = '';
function animarEntrada() {
  const ag = aba === 'agenda' ? AG.estadoNav().split('|') : [];
  const k = [aba, VI.subAtual(), VI.internaAtual(), secCasa, ag[0], ag[1]].join('|');
  const kf = ag[2] || '';
  if (k !== chaveTela) {
    const primeira = !chaveTela; chaveTela = k;
    if (!primeira) { tela.classList.remove('entra'); void tela.offsetWidth; tela.classList.add('entra'); clearTimeout(animarEntrada.t); animarEntrada.t = setTimeout(() => tela.classList.remove('entra'), 700); }
  }
  tela.classList.toggle('folha-nova', !!kf && kf !== chaveFolha);
  chaveFolha = kf;
}
// Dados do widget de finanças e a cor escolhida para os widgets
function dadosWidget() {
  const st = D.get(); const tema = st.local.widgetTema || 'claro';
  if (!st.local.configurado) return { tema };
  const h = hoje(); const k = indicadores(st.cfg, M.comPrevisao(D.lista(), h), h);
  return { tema, saldo: reais(k.saldoHoje), fecha: `Fecha ${mesAno(k.fimMesQueVem.data).toLowerCase()} com ${reais(k.fimMesQueVem.saldo)}${k.diasNegativos ? ' · ⚠️ atenção' : ''}` };
}
function render() {
  aplicarTema();
  V.atualizarPrevisao();
  const telas = { diario: telaDiario, horizonte: telaHorizonte, mes: telaMes, simular: telaSimular, ajustes: telaCasa, guia: G.telaGuia, fatura: F.telaFatura, vida: VI.tela, agenda: AG.tela, tarefas: TF.tela };
  if (!telas[aba]) aba = 'diario';
  const nova = A.versaoPronta();
  tela.innerHTML = (nova ? `<div class="cartao-atualizar"><span>🚀</span><div><b>Atualização disponível</b><small>A versão ${nova} chegou com novidades.</small></div><button class="btn pequeno" data-acao="procurar-atualizacao">Atualizar agora</button></div>` : '') + telas[aba]();
  if (aba === 'vida') area = 'vida'; else if (aba === 'agenda') area = 'agenda'; else if (aba === 'tarefas') area = 'tarefas'; else if (aba !== 'ajustes') { area = 'fin'; ultimaFin = aba; }
  if (aba === 'agenda') requestAnimationFrame(AG.rolarParaAgora);
  animarEntrada();
  document.querySelectorAll('[data-barra]').forEach(n => { n.hidden = n.dataset.barra !== area || (n.dataset.barra === 'agenda' && (aba !== 'agenda' || AG.editandoAgora())); });
  document.querySelectorAll('[data-area]').forEach(b => b.classList.toggle('ativa', b.dataset.area === area && aba !== 'ajustes'));
  document.querySelector('.engrenagem').classList.toggle('ativa', aba === 'ajustes');
  lembrarNav();
  document.querySelectorAll('.abas button').forEach(b => b.classList.toggle('ativa', b.dataset.aba === aba && (aba !== 'vida' || b.dataset.sub === VI.subAtual()) && (aba !== 'agenda' || b.dataset.agv === AG.vistaAtual())));
  const n = D.get().local.caixaEntrada.length;
  const selo = document.getElementById('seloCaixa');
  selo.hidden = !n; selo.textContent = n;
  if (aba === 'ajustes' && secCasa === 'lembretes') NV.marcar('lembretes');
  if (aba === 'ajustes' && secCasa === 'vale') NV.marcar('vale-casa');
  if (aba === 'ajustes' && secCasa === 'aparencia') { NV.marcar('temas'); NV.marcar('temas-teste'); }
  NV.atualizarFixos();
  clearTimeout(render.wid); render.wid = setTimeout(() => { try { const w = AG.paraWidget(), dw = AG.diasParaWidget(), ex = dadosWidget(); const j = JSON.stringify([w, dw, ex, hojeISO()]); if (j !== render.widUlt) { render.widUlt = j; N.salvarWidget(w, dw, ex); } } catch {} }, 1500);
  clearTimeout(render.lemb); render.lemb = setTimeout(() => { L.agendar().catch(() => {}); L.avisarJogo(aviso).catch(() => {}); L.avisarAgenda(aviso).catch(() => {}); L.avisarRecados(aviso).catch(() => {}); }, 4000);
  if (aba === 'horizonte') ligarGrafico();
  if (aba === 'ajustes') atualizarStatusLeitura();
  const rep = document.getElementById('nRep');
  if (rep) rep.onchange = () => { document.getElementById('campoParcelas').hidden = rep.value !== 'parcelas'; };
}

function irPara(nova) {
  aba = nova;
  history.replaceState(null, '', `#${nova}`);
  window.scrollTo(0, 0);
  render();
  // Na tabela de saldos, já abre mostrando o dia de hoje.
  if (nova === 'horizonte') setTimeout(() => document.querySelector('.tab-saldos tr.hoje')?.scrollIntoView({ block: 'center' }), 50);
}

document.querySelectorAll('.abas, .areas').forEach(n => n.addEventListener('click', ev => {
  const ar = ev.target.closest('[data-area]');
  if (ar) { FX.aoEntrarArea(ar); if (ar.dataset.area === 'vida') VI.irSub(''); if (ar.dataset.area === 'agenda') AG.abrir(); if (ar.dataset.area === 'tarefas') { TF.abrir(); NV.marcar('tarefas'); } irPara(['vida', 'agenda', 'tarefas'].includes(ar.dataset.area) ? ar.dataset.area : ultimaFin); return; }
  const b = ev.target.closest('[data-aba]');
  if (!b) return;
  if (b.classList.contains('mais')) FX.tocar(b, 'fx-gira-mais', 600);
  if (b.classList.contains('engrenagem')) FX.tocar(b, 'fx-gira', 900);
  if (b.dataset.aba === 'novo') { abrirAnotar('saida'); return; }
  if (b.dataset.sub !== undefined) VI.irSub(b.dataset.sub);
  if (b.dataset.agv) AG.abrir(b.dataset.agv);
  if (b.dataset.aba === 'ajustes') secCasa = '';
  irPara(b.dataset.aba);
}));

const FT = F.ligar({ render, aviso, irPara });

tela.addEventListener('click', async ev => {
  const g = ev.target.closest('[data-guia-abrir],[data-guia-proximo],[data-guia-pular],[data-guia-fechar],[data-dica-ok],[data-sugestao],[data-guia-acao]');
  if (g && G.aoClicar(g, { render, aviso })) return;
  const fx = ev.target.closest('[data-fatura-outra],[data-fatura-escolher]');
  if (fx && FT.aoClicar(fx)) return;
  const sc = ev.target.closest('[data-sec-casa]');
  if (sc) { secCasa = sc.dataset.secCasa; if (aba !== 'ajustes') irPara('ajustes'); else { window.scrollTo(0, 0); render(); } if (secCasa === 'leitura') atualizarStatusLeitura(); return; }
  const tt = ev.target.closest('[data-testar-tema]');
  if (tt) { D.salvarLocal({ temaTeste: tt.dataset.testarTema || null }); NV.marcar('temas-teste'); aplicarTema(); render(); aviso(tt.dataset.testarTema ? 'Prévia do tema 👀' : 'Voltou ao normal'); return; }
  const tm = ev.target.closest('[data-escolher-tema]');
  if (tm) { D.salvarLocal({ tema: tm.dataset.escolherTema }); render(); return; }
  const an = ev.target.closest('[data-anotar]');
  if (an) { abrirAnotar(an.dataset.anotar); return; }
  const vmz = ev.target.closest('[data-visao-mes]');
  if (vmz) { D.salvarLocal({ visaoMes: vmz.dataset.visaoMes }); render(); return; }
  const vz = ev.target.closest('[data-visao]');
  if (vz) { D.salvarLocal({ visaoHorizonte: vz.dataset.visao }); render(); return; }
  const tb = ev.target.closest('[data-tmes],[data-coluna],[data-tdia]');
  if (tb && T.aoClicar(tb, { render })) return;
  const md = ev.target.closest('[data-modo]');
  if (md) { D.salvarLocal({ modoPrevisao: md.dataset.modo }); render(); return; }
  const rv = ev.target.closest('[data-reserva]');
  if (rv && R.aoClicar(rv, { render })) return;
  const ira = ev.target.closest('[data-ir-agenda]');
  if (ira) { AG.abrir('lista'); irPara('agenda'); return; }
  const tf = ev.target.closest(TF.SELETOR);
  if (tf && TF.aoClicar(tf, { render, aviso, irEvento: (id, d) => { AG.abrirEvento(id, d); irPara('agenda'); } })) return;
  const ag = ev.target.closest(AG.SELETOR);
  let desviou = false;
  if (ag && AG.aoClicar(ag, { render, aviso, irVirtual: d => { desviou = true; if (String(d).startsWith('tarefa:')) { TF.abrirTarefa(d.slice(7)); irPara('tarefas'); window.scrollTo(0, 0); return; } if (d === 'ciclo') { VI.irPara('ciclo', 'resumo'); irPara('vida'); } else irPara(d); } })) { if (!desviou && aba !== 'agenda') irPara('agenda'); return; }
  const fe = ev.target.closest(FE.SELETOR);
  if (fe && FE.aoClicar(fe, { render })) return;
  const vi = ev.target.closest(VI.SELETOR);
  if (vi && VI.aoClicar(vi, { render, aviso })) return;
  const cs = ev.target.closest('[data-casar]');
  if (cs) {
    const it = D.get().local.caixaEntrada.find(x => x.id === cs.dataset.casar);
    if (it) {
      D.ajustarOcorrencia(cs.dataset.lid, cs.dataset.occ, { valor: it.valor, data: it.data, fonte: 'confirmado' });
      D.tirarDaCaixa(it.id);
      aposSalvar(`Confirmado: ${D.get().lancamentos[cs.dataset.lid].descricao}`);
    }
    return;
  }
  const vl = ev.target.closest('[data-vale]');
  if (vl && V.aoClicar(vl, { render })) return;
  const t = ev.target.closest('[data-ir],[data-editar],[data-feito],[data-caixa-ok],[data-caixa-fora],[data-caixa-editar],[data-mes],[data-janela],[data-acao]');
  if (!t) return;
  const ds = t.dataset;
  if (ds.ir) irPara(ds.ir);
  else if (ds.editar) abrirEdicao(ds.editar, ds.occ);
  else if (ds.feito) {
    const l = D.get().lancamentos[ds.feito];
    if (l.repetir === 'once') D.salvarLancamento({ id: l.id, data: hoje() });
    else D.ajustarOcorrencia(l.id, ds.occ, { data: hoje() });
    aposSalvar('Marcado como feito hoje');
  }
  else if (ds.caixaOk) { confirmarDaCaixa(ds.caixaOk); aposSalvar('Anotado'); }
  else if (ds.caixaFora) { D.tirarDaCaixa(ds.caixaFora); render(); }
  else if (ds.caixaEditar) abrirEdicaoCaixa(ds.caixaEditar);
  else if (ds.mes) { mesVisto = somaMeses(mesVisto, Number(ds.mes), 1); render(); }
  else if (ds.janela) { janelaHorizonte = Number(ds.janela); render(); }
  else if (ds.acao) {
    ev.preventDefault();
    const a = ds.acao;
    if (a === 'exemplo') { D.salvarCfg({ pessoaA: D.get().cfg.pessoaA || 'Você', pessoaB: D.get().cfg.pessoaB || 'Ela' }); D.dadosDeExemplo(); D.salvarLocal({ configurado: true }); aposSalvar('Exemplo carregado. Apague à vontade.'); }
    else if (a === 'confirmar-todos') { for (const i of [...D.get().local.caixaEntrada]) confirmarDaCaixa(i.id); aposSalvar('Tudo anotado'); }
    else if (a === 'simulacao-virar') {
      const s = ultimaSimulacao.entrada;
      D.salvarLancamento({ tipo: 'saida', descricao: s.descricao || 'Compra', valor: s.valor, data: s.data, repetir: s.parcelas > 1 ? 'parcelas' : 'once', parcelas: s.parcelas, categoria: 'Compras', quem: 'casal' });
      ultimaSimulacao = null;
      aposSalvar('Compra anotada');
    }
    else if (a === 'permissao') { await N.abrirPermissao(); }
    else if (a === 'bateria') { await N.abrirBateria(); }
    else if (a === 'sync-agora') { aviso('Sincronizando…'); const r = await S.sincronizar(); aviso(r.ok ? 'Sincronizado' : `Não deu: ${r.erro || 'sem configuração'}`); render(); }
    else if (a === 'sync-sair') { if (confirm('Desligar a sincronização neste celular? Os dados continuam aqui.')) { S.sair(); render(); } }
    else if (a === 'procurar-atualizacao') {
      aviso('Procurando…');
      const r = await A.procurar({ avisar: aviso, aplicarJa: true });
      if (r.estado === 'navegador') { if (A.versaoPronta()) { aviso('Atualizando…'); location.replace(`${location.pathname}?r=${Date.now()}${location.hash}`); } else { aviso('Você já está na versão mais nova'); render(); } return; }
      if (r.estado === 'em-dia') aviso('Você já está na versão mais nova');
      else if (r.estado === 'navegador') aviso('Atualização automática só no app instalado');
      else if (r.estado === 'erro' || r.estado === 'sem-manifesto') { aviso('Não consegui atualizar agora'); const el = document.getElementById('erroAtualizacao'); if (el) el.textContent = `Motivo: ${r.erro || 'desconhecido'}`; }
    }
    else if (a === 'lemb-permitir') { aviso((await L.pedirPermissao()) ? 'Lembretes ligados 🔔' : 'O Android não deixou. Libere em Ajustes do celular › Apps › Plano a Dois › Notificações.'); }
    else if (a === 'lemb-testar') { if (await L.pedirPermissao()) { await L.testar(); aviso('Chega em 3 segundos'); } }
    else if (a === 'abrir-guia') { D.salvarLocal({ guiaFechado: false }); irPara('guia'); }
    else if (a === 'exportar') {
      const blob = new Blob([D.exportar()], { type: 'application/json' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `caixa-a-dois-${hoje()}.json`;
      link.click();
    }
  }
});

tela.addEventListener('submit', async ev => {
  const f = ev.target;
  ev.preventDefault();
  const v = Object.fromEntries(new FormData(f));
  if (G.aoEnviar(f, v, { aposSalvar, aviso })) return;
  if (R.aoEnviar(f, v, { aposSalvar, aviso })) return;
  if (V.aoEnviar(f, v, { aposSalvar })) return;
  if (VI.aoEnviar(f, v, { aposSalvar })) return;
  if (AG.aoEnviar(f, v, { aposSalvar })) return;
  if (TF.aoEnviar(f, v, { aposSalvar, render, aviso })) return;
  if (FT.aoEnviar(f, v)) return;
  if (M.aoEnviar(f, v, { aposSalvar })) return;
  if (f.id === 'formInicio') {
    D.salvarCfg({ pessoaA: v.pessoaA.trim(), pessoaB: v.pessoaB.trim() });
    definirSaldoHoje(paraCentavos(v.saldo));
    D.salvarLocal({ configurado: true, eu: 'a' });
    aposSalvar('Pronto! Agora siga o passo a passo logo abaixo.');
  }
  else if (f.id === 'formBancos') {
    const bancos = [...f.querySelectorAll('input[name=banco]:checked')].flatMap(i => i.value.split(','));
    D.salvarLocal({ bancos });
    N.definirBancos(bancos);
    // Tira da caixa de entrada o que veio de apps que não estão mais na lista
    const nomes = new Set(bancos.map(p => BANCOS[p]));
    D.salvarLocal({ caixaEntrada: D.get().local.caixaEntrada.filter(i => i.pacote ? bancos.includes(i.pacote) : (nomes.has(i.banco) || !i.banco || i.banco === 'App')) });
    aposSalvar(bancos.length ? 'Bancos salvos' : 'Leitura pausada: nenhum banco marcado');
  }
  else if (f.id === 'formNomes') {
    D.salvarCfg({ pessoaA: v.pessoaA.trim(), pessoaB: v.pessoaB.trim() });
    D.salvarLocal({ eu: v.eu });
    aposSalvar('Salvo');
  }
  else if (f.id === 'formSaldo') {
    if (!v.saldo.trim()) return;
    definirSaldoHoje(paraCentavos(v.saldo));
    aposSalvar('Saldo corrigido');
  }
  else if (f.id === 'formCats') {
    const novas = [];
    cats().forEach((_, i) => { const nome = (v[`nome${i}`] || '').trim(); if (nome) novas.push({ nome, orcamento: paraCentavos(v[`orc${i}`]) }); });
    if (v.nomeNova?.trim()) novas.push({ nome: v.nomeNova.trim(), orcamento: paraCentavos(v.orcNova) });
    D.salvarCfg({ categorias: novas });
    aposSalvar('Categorias salvas');
  }
  else if (f.id === 'formSim') {
    const entrada = { descricao: v.descricao.trim(), valor: paraCentavos(v.valor), data: v.data || hoje(), parcelas: Number(v.parcelas) || 1 };
    if (!entrada.valor) { aviso('Coloque um valor'); return; }
    ultimaSimulacao = { entrada, r: simularCompra(D.get().cfg, M.comPrevisao(D.lista(), hoje()), hoje(), entrada) };
    render();
  }
  else if (f.id === 'formTeste') {
    const r = lerNotificacao({ titulo: '', texto: v.texto });
    const out = document.getElementById('resultadoTeste');
    if (!r) { out.innerHTML = '<span class="neg">Não reconheci uma movimentação nesse texto.</span>'; return; }
    out.innerHTML = `Entendi: <b>${r.tipo === 'entrada' ? 'entrou' : 'saiu'} ${reais(r.valor)}</b>, “${e(r.descricao)}”, categoria ${e(r.categoria || 'nenhuma')}.
      <button class="btn pequeno" id="mandarCaixa" style="margin-top:6px">Mandar para o Diário</button>`;
    document.getElementById('mandarCaixa').onclick = () => { D.adicionarNaCaixa({ ...r, data: hoje() }); irPara('diario'); };
  }
  else if (f.id === 'formSync') {
    const msg = document.getElementById('syncMsg');
    msg.textContent = 'Conectando…';
    try {
      if (v.url !== undefined) D.salvarSync({ url: v.url.trim(), chave: v.chave.trim() });
      await S.entrar(v.email.trim(), v.senha, ev.submitter?.value === 'criar');
      await S.entrarNaCasa(v.casa);
      const r = await S.sincronizar();
      if (!r.ok) throw new Error(r.erro);
      S.ligarAutomatico();
      aposSalvar('Sincronização ligada');
    } catch (err) {
      msg.innerHTML = `<span class="neg">${e(err.message)}</span>`;
    }
  }
});

tela.addEventListener('change', async ev => {
  if (AG.aoMudar(ev.target, { aposSalvar, aviso })) return;
  if (TF.aoMudar(ev.target)) return;
  if (VI.aoMudar(ev.target, { render })) return;
  const lb = ev.target.dataset;
  if (ev.target.hasAttribute('data-tema-auto')) { D.salvarLocal({ temaAuto: ev.target.checked }); render(); aviso(ev.target.checked ? 'Temas das datas ligados 🗓️' : 'Temas das datas desligados'); return; }
  if (ev.target.hasAttribute('data-animacao')) { D.salvarLocal({ animacao: ev.target.checked }); render(); aviso(ev.target.checked ? 'Animação ligada ✨' : 'Animação desligada'); return; }
  if (lb.lemb) { L.salvarConfig({ [lb.lemb]: ev.target.checked }); L.agendar({ forcar: true }); aviso(ev.target.checked ? 'Lembrete ligado' : 'Lembrete desligado'); return; }
  if (lb.lembValor) { L.salvarConfig({ [lb.lembValor]: ev.target.value }); L.agendar({ forcar: true }); render(); return; }
  if (lb.lembHora) { L.salvarConfig({ horarios: { ...L.config().horarios, [lb.lembHora]: ev.target.value } }); L.agendar({ forcar: true }); return; }
  if (ev.target.id === 'arqImport') {
    const arq = ev.target.files[0];
    if (!arq) return;
    try { D.importar(await arq.text()); D.salvarLocal({ configurado: true }); aposSalvar('Backup restaurado'); }
    catch (err) { aviso(err.message); }
  }
});

const mexendo = () => !!tela.querySelector('form[data-mexido]');
tela.addEventListener('input', ev => { if (ev.target.form) ev.target.form.dataset.mexido = '1'; AG.aoDigitar(ev.target); TF.aoDigitar(ev.target); });
document.addEventListener('agenda:mudou', () => { if (aba === 'agenda') render(); });
tela.addEventListener('change', ev => { if (ev.target.form) ev.target.form.dataset.mexido = '1'; }, true);
// Quando a nuvem traz novidades, redesenha na hora (sem atrapalhar quem está digitando).
window.addEventListener('caixa:sincronizou', () => {
  const ativo = document.activeElement;
  if (ativo && tela.contains(ativo) && /INPUT|SELECT|TEXTAREA/.test(ativo.tagName)) return;
  if (folha.open || mexendo()) return;
  render();
});

// ---------- Arrastar o dedo entre as abas (como na barra nova do iPhone) ----------
// Segure numa aba e deslize: a aba embaixo do dedo vai sendo aberta na hora.
function ligarArrasto(barra, seletor) {
  let ativo = false, inicio = null, ultimo = null, mexeu = false;
  const alvo = (x, y) => { const el = document.elementFromPoint(x, barra.getBoundingClientRect().top + barra.offsetHeight / 2); const b = el?.closest(seletor); return b && barra.contains(b) ? b : null; };
  barra.addEventListener('pointerdown', ev => {
    const b = ev.target.closest(seletor); if (!b || !barra.contains(b)) return;
    ativo = true; mexeu = false; inicio = ev.clientX; ultimo = b; barra.classList.add('segurando'); b.classList.add('sob-dedo');
  });
  barra.addEventListener('pointermove', ev => {
    if (!ativo) return;
    if (!mexeu && Math.abs(ev.clientX - inicio) < 8) return;
    if (!mexeu) { mexeu = true; FX.definirArrasto(true); try { barra.setPointerCapture(ev.pointerId); } catch { /* sem captura */ } }
    const b = alvo(ev.clientX, ev.clientY);
    if (b && b !== ultimo) { ultimo?.classList.remove('sob-dedo'); b.classList.add('sob-dedo'); ultimo = b; b.click(); navigator.vibrate?.(8); }
  });
  const soltar = () => {
    if (!ativo) return; ativo = false; barra.classList.remove('segurando');
    barra.querySelectorAll('.sob-dedo').forEach(x => x.classList.remove('sob-dedo'));
    if (mexeu) {
      FX.definirArrasto(false);
      if (ultimo?.dataset.area) FX.aoEntrarArea(ultimo); else if (ultimo) FX.tocar(ultimo, 'fx-pulo', 500);
      // o navegador ainda dispara um clique no botão onde começou: ignora esse
      const ignora = e2 => { e2.stopPropagation(); e2.preventDefault(); };
      barra.addEventListener('click', ignora, { capture: true, once: true }); setTimeout(() => barra.removeEventListener('click', ignora, { capture: true }), 350);
    }
  };
  barra.addEventListener('pointerup', soltar); barra.addEventListener('pointercancel', soltar);
}
ligarArrasto(document.querySelector('.seg-area'), '[data-area]');
document.querySelectorAll('nav.abas:not(.so-mais)').forEach(n => ligarArrasto(n, 'button:not(.mais)'));

// ---------- partida ----------
A.confirmarQueAbriu();
N.definirBancos(D.get().local.bancos || ['com.nu.production']);
(() => { // limpa da caixa de entrada o que veio de apps fora da lista de bancos
  const bancos = D.get().local.bancos || ['com.nu.production'];
  const nomes = new Set(bancos.map(p => BANCOS[p]));
  const caixa = D.get().local.caixaEntrada;
  const fica = caixa.filter(i => i.pacote ? bancos.includes(i.pacote) : (nomes.has(i.banco) || i.banco === 'App'));
  if (fica.length !== caixa.length) D.salvarLocal({ caixaEntrada: fica });
})();
render();
A.quandoAcharNova(v => { L.avisarAtualizacao(v); if (!mexendo()) render(); });
setTimeout(() => A.procurar({ avisar: aviso }), 800);
setInterval(() => A.procurar({ avisar: aviso }), 30 * 60 * 1000); // confere a cada 30 min
document.addEventListener('visibilitychange', () => { if (!document.hidden) A.procurar({ avisar: aviso }); });
if (S.configurado()) S.ligarAutomatico();
L.iniciar({ aoAbrir: (dest, msg) => {
  const mapa = { evolucao: ['treino', 'evolucao'], corpo: ['treino', 'corpo'], treino: ['treino', 'planilha'], cardapio: ['alimentacao', 'cardapio'], compras: ['alimentacao', 'compras'], marmitas: ['alimentacao', 'marmitas'], ciclo: ['ciclo', 'resumo'], 'ciclo-dia': ['ciclo', 'dia'] };
  if (dest === 'tarefas') { TF.abrir('hoje'); irPara('tarefas'); if (msg) aviso(msg); return; }
  if (dest === 'chat') { TF.abrir(); irPara('tarefas'); setTimeout(() => document.getElementById('tf-chat')?.scrollIntoView({ block: 'start' }), 120); return; }
  if (dest === 'agenda') { AG.abrir('lista'); irPara('agenda'); if (msg) aviso(msg); return; }
  if (dest === 'atualizar') { A.procurar({ avisar: aviso, aplicarJa: true }); return; }
  if (mapa[dest]) { VI.irPara(...mapa[dest]); irPara('vida'); } else irPara(dest || 'diario');
  if (msg) aviso(msg);
} }).catch(() => {});
puxarNotificacoes();
N.aoChegar(() => puxarNotificacoes());
document.addEventListener('visibilitychange', () => { if (!document.hidden) { puxarNotificacoes(); if (!mexendo()) render(); } });
setInterval(() => { if (S.configurado()) { const a = document.activeElement; if (!(a && /INPUT|SELECT|TEXTAREA/.test(a.tagName)) && !folha.open && !mexendo()) render(); } }, 20000);

// Arrastar para baixo para atualizar (como nos apps): sincroniza e procura versão nova
(() => {
  const LIMITE = 75;
  let y0 = null, dy = 0, ocupado = false;
  const ind = document.createElement('div'); ind.id = 'puxar'; ind.innerHTML = '<span>↓</span>';
  document.body.appendChild(ind);
  const roladoAcima = el => { for (let n = el; n && n !== document.body; n = n.parentElement) { if (n.scrollTop > 0) return true; } return false; };
  addEventListener('touchstart', ev => {
    if (ocupado || window.scrollY > 0 || ev.touches.length > 1 || roladoAcima(ev.target) || ev.target.closest('input, textarea, select, dialog, .modal')) { y0 = null; return; }
    y0 = ev.touches[0].clientY; dy = 0;
  }, { passive: true });
  addEventListener('touchmove', ev => {
    if (y0 === null) return;
    dy = Math.max(0, ev.touches[0].clientY - y0);
    if (window.scrollY > 0) { y0 = null; dy = 0; }
    const d = Math.min(dy * 0.5, 110);
    ind.style.transform = `translate(-50%, ${d - 50}px)`; ind.style.opacity = Math.min(1, d / 50);
    ind.classList.toggle('pronto', dy * 0.5 >= LIMITE);
  }, { passive: true });
  addEventListener('touchend', async () => {
    if (y0 === null) return;
    y0 = null;
    if (dy * 0.5 < LIMITE) { ind.style.transform = ''; ind.style.opacity = 0; return; }
    ocupado = true; ind.classList.add('girando'); ind.style.transform = 'translate(-50%, 30px)'; ind.style.opacity = 1;
    try {
      await S.sincronizar().catch(() => {});
      const r = await A.procurar({ avisar: aviso, aplicarJa: true });
      if (r.estado === 'navegador') { location.replace(`${location.pathname}?r=${Date.now()}${location.hash}`); return; }
      if (r.estado !== 'aplicada') { render(); aviso(r.estado === 'baixada' ? 'Versão nova pronta' : 'Tudo atualizado ✨'); }
    } finally {
      ocupado = false; ind.classList.remove('girando', 'pronto'); ind.style.transform = ''; ind.style.opacity = 0;
    }
  });
})();

// Gesto/botão de voltar do Android: volta para a tela anterior do app em vez de sair
function lembrarNav() {
  if (restaurando) return;
  const at = { aba, sub: VI.subAtual(), int: VI.internaAtual(), sc: aba === 'ajustes' ? secCasa : '', ag: aba === 'agenda' ? AG.estadoNav() : '' };
  const ult = pilhaNav[pilhaNav.length - 1];
  if (ult && ult.aba === at.aba && ult.sub === at.sub && ult.int === at.int && ult.sc === at.sc && ult.ag === at.ag) return;
  pilhaNav.push(at); if (pilhaNav.length > 60) pilhaNav.shift();
}
window.caixaVoltar = () => voltar();
function voltar() {
  if (folha.open) { folha.close(); return true; }
  if (aba === 'agenda' && AG.voltar()) { pilhaNav.pop(); render(); return true; }
  if (aba === 'tarefas' && TF.voltar()) { render(); return true; }
  if (pilhaNav.length > 1) {
    pilhaNav.pop();
    const ant = pilhaNav[pilhaNav.length - 1];
    restaurando = true;
    try { aba = ant.aba; secCasa = ant.sc || ''; if (ant.aba === 'agenda') AG.restaurarNav(ant.ag); VI.irPara(ant.sub, ant.int); history.replaceState(null, '', `#${aba}`); window.scrollTo(0, 0); render(); } finally { restaurando = false; }
    return true;
  }
  if (aba !== 'diario') { pilhaNav.length = 0; irPara('diario'); return true; }
  return false;
}
(() => {
  const C = window.Capacitor;
  if (!C?.isNativePlatform?.()) return;
  const App = C.Plugins?.App || (C.registerPlugin ? C.registerPlugin('App') : null);
  // Toques no widget da agenda chegam como caixaadois://agenda/...
  const abrirLink = url => {
    const u = String(url || '');
    if (/^caixaadois:\/\/financas/.test(u)) { irPara('diario'); if (/gasto/.test(u)) setTimeout(() => abrirAnotar('saida'), 300); return; }
    const m = u.match(/^caixaadois:\/\/agenda(?:\/(novo|ver|dia|mes)(?:\/([^/]+))?(?:\/([\d-]+))?)?/); if (!m) return;
    if (m[1] === 'ver' && m[2]) AG.abrirEvento(decodeURIComponent(m[2]), m[3]);
    else if (m[1] === 'dia' || m[1] === 'mes') AG.abrirDia(m[2]);
    else AG.abrir(m[1] === 'novo' ? 'novo' : undefined);
    irPara('agenda');
  };
  App?.addListener?.('appUrlOpen', ev => abrirLink(ev?.url))?.catch?.(() => {});
  App?.getLaunchUrl?.().then(r => r?.url && abrirLink(r.url)).catch(() => {});
  App?.addListener?.('backButton', () => { if (!voltar()) App.minimizeApp?.().catch(() => App.exitApp?.()); })?.catch?.(() => {});
})();

// Toque nos botões do topo (Finanças, Vida, Agenda, ⚙️) com uma folha da agenda aberta:
// o véu escuro fecha a folha e o toque segue para o botão, em vez de ficar perdido.
document.addEventListener('click', ev => {
  if (!ev.target.classList || !ev.target.classList.contains('ag-veu')) return;
  const alvo = document.elementsFromPoint(ev.clientX, ev.clientY).map(e => e.closest('[data-area], .engrenagem')).find(Boolean);
  if (!alvo) return;
  const sel = alvo.dataset.area ? `[data-area="${alvo.dataset.area}"]` : '.engrenagem';
  setTimeout(() => document.querySelector(sel)?.click(), 0);
}, true);
