// Lembretes: notificações do próprio celular (não precisam de internet).
// Cada celular avisa só o dono dele (local.eu): água, refeições do cardápio, treino, contas, ciclo e mercado.
// O app reagenda os próximos 7 dias sempre que abre ou quando algo muda.
import * as D from './dados.js?v=1.34.0';
import * as VI from './vida.js?v=1.34.0';
import * as RPG from './rpg.js?v=1.34.0';
import * as AG from './agenda.js?v=1.34.0';
import * as TF from './tarefas.js?v=1.34.0';
import { movimentos, saldoEm } from './previsao.js?v=1.34.0';
import { hojeISO, somaDias, reais, dataCurta } from './util.js?v=1.34.0';

import { HORARIOS_PADRAO } from './cardapios.js?v=1.34.0';
export function config() {
  const eu = D.get().local.eu || 'a';
  return {
    agua: true, aguaH1: '12:00', aguaH2: '16:30',
    refeicoes: true, horarios: HORARIOS_PADRAO[eu] || HORARIOS_PADRAO.a,
    treino: true, treinoHora: '18:00',
    financas: true, ciclo: eu === 'b', diario: eu === 'b', mercado: true, agenda: true, tarefas: true,
    ...(D.get().local.lembretes || {}),
  };
}
export const salvarConfig = mudanca => D.salvarLocal({ lembretes: { ...(D.get().local.lembretes || {}), ...mudanca } });

let cache = null;
function plugin() {
  const C = window.Capacitor;
  if (!C || !C.isNativePlatform?.()) return null;
  if (!cache) cache = C.Plugins?.LocalNotifications || (C.registerPlugin ? C.registerPlugin('LocalNotifications') : null);
  return cache;
}
export const disponivel = () => !!plugin();

const quando = (data, hhmm) => { const [h, m] = hhmm.split(':').map(Number); const d = new Date(`${data}T00:00:00`); d.setHours(h, m, 0, 0); return d; };
const NOMES_REF = Object.fromEntries(VI.REFEICOES);
const EMOJI_REF = { cafe: '☕', colacao: '🍎', almoco: '🍽️', lanche: '🍐', lanche2: '🥪', jantar: '🌙', ceia: '🥛' };

// Monta a lista do que avisar nos próximos dias
export function planejar(agora = new Date(), dias = 7) {
  const c = config(); const eu = D.get().local.eu || 'a'; const st = D.get();
  const h = hojeISO(agora); const lista = [];
  const add = (id, data, hhmm, title, body, extra = {}, tipo) => {
    const at = quando(data, hhmm);
    if (at > agora) lista.push({ id, title, body, schedule: { at, allowWhileIdle: true }, extra, ...(tipo ? { actionTypeId: tipo } : {}), smallIcon: 'ic_stat_caixa', iconColor: '#8FB61F', channelId: 'lembretes' });
  };
  for (let i = 0; i < dias; i++) {
    const d = somaDias(h, i); const base = (i + 1) * 100;
    // Água
    // Água: só 2 conferidas por dia, comparando com a meta de cada um
    if (c.agua) {
      const mt = VI.metaAgua(eu); const g = mt.garrafas; const un = n => `${n} ${n === 1 ? 'garrafa' : 'garrafas'}`;
      [c.aguaH1, c.aguaH2].filter(Boolean).forEach((hh, k) => {
        const [hr, mi] = hh.split(':').map(Number); const parte = Math.min(1, Math.max(0.1, ((hr + mi / 60) - 7) / 15)); // dia de água: 7h às 22h
        const ideal = Math.max(1, Math.round(g * parte));
        add(10000 + base + k, d, hh, k === 0 ? '💧 Como está a água?' : '💧 Conferida da água',
          `Meta de hoje: ${un(g)} (${mt.litros.toLocaleString('pt-BR')} L). Até agora o ideal é umas ${un(ideal)}. Toque em quantas já foram.`, { ir: 'corpo' }, 'agua');
      });
    }
    // Refeições do cardápio da semana
    if (c.refeicoes) {
      const card = VI.cardapioDaSemana(eu, VI.segundaDe(d))?.ref || VI.cardapioDaSemana('casal', VI.segundaDe(d))?.ref || {};
      VI.REFEICOES.forEach(([k], j) => { if (card[k] && c.horarios[k]) add(20000 + base + j, d, c.horarios[k], `${EMOJI_REF[k]} ${NOMES_REF[k]}`, VI.resumoRefeicao(card[k]), { ir: 'cardapio' }); });
    }
    // Treino
    if (c.treino) {
      const ts = VI.treinosDoDia(eu, d);
      if (ts.length) {
        const t = ts[0]; const n = (t.exercicios || '').split('\n').filter(x => x.trim()).length;
        add(30000 + base, d, c.treinoHora, `🏋️ Hoje tem ${t.nome}`, `${n} exercícios${t.quem === 'casal' ? ', juntos' : ''}. Toque para começar.`, { ir: 'treino' }, 'treino');
        if (eu === 'b') { const [th, tm] = c.treinoHora.split(':').map(Number); add(30050 + base, d, `${String(Math.max(6, th - 2)).padStart(2, '0')}:${String(tm).padStart(2, '0')}`, '💧 Treino em 2 horas', 'Tome 500 ml de água agora, como a nutricionista orientou.', { ir: 'corpo' }, 'agua'); }
      }
    }
    // Finanças (as mesmas para os dois)
    if (c.financas) {
      movimentos(D.lista(), d, d).filter(m => m.repetir !== 'diario').forEach((m, j) => {
        if (j > 8) return;
        if (m.valor < 0) {
          add(40000 + base + j, somaDias(d, -1), '19:00', '💸 Amanhã tem conta', `${m.descricao}: ${reais(-m.valor)}`, { ir: 'diario' }, 'conta');
          add(40020 + base + j, d, '09:00', '💸 Vence hoje', `${m.descricao}: ${reais(-m.valor)}`, { ir: 'diario' }, 'conta');
        } else add(40040 + base + j, d, '09:00', '💰 Hoje entra dinheiro', `${m.descricao}: ${reais(m.valor)}`, { ir: 'diario' });
      });
      try {
        if (i > 0 && saldoEm(st.cfg, D.lista(), d) < 0 && saldoEm(st.cfg, D.lista(), somaDias(d, -1)) >= 0)
          add(45000 + base, somaDias(d, -2), '10:00', '⚠️ Atenção ao saldo', `Pela previsão, a conta fica no negativo em ${dataCurta(d)}. Dá uma olhada no app.`, { ir: 'horizonte' });
      } catch { /* sem saldo configurado */ }
    }
    // Ciclo (só no celular da Kamila)
    if (eu === 'b' && c.diario) add(50000 + base, d, '21:30', '📝 Como você está hoje?', 'Humor, sintomas, libido: leva 10 segundos.', { ir: 'ciclo-dia' });
  }
  if (eu === 'b' && c.ciclo) {
    const cc = VI.ciclo(h);
    const alvo = cc ? (cc.irregular ? cc.faixaDe : cc.proxima) : null;
    if (alvo) {
      const dia = somaDias(alvo, -2);
      if (dia >= h) add(51000, dia, '09:00', '🌸 Menstruação pode chegar', cc.irregular ? `Pelo histórico, a partir de ${dataCurta(alvo)}. Bom ter absorvente na bolsa.` : `Previsão para ${dataCurta(alvo)}.`, { ir: 'ciclo' });
    }
  }
  // Agenda: eventos da família e do dono deste celular
  if (c.agenda !== false) AG.avisosDoCelular(eu, h, somaDias(h, dias + 7)).filter(x => x.at > agora).slice(0, 60).forEach((x, k) =>
    lista.push({ id: 70000 + k, title: x.title, body: x.body, schedule: { at: x.at, allowWhileIdle: true }, extra: { ir: 'agenda' }, smallIcon: 'ic_stat_caixa', iconColor: '#8FB61F', channelId: 'lembretes' }));
  // Tarefas: no horário marcado, ou às 9h para as que só têm data
  if (c.tarefas !== false) TF.paraLembretes(eu, dias).slice(0, 40).forEach((t, k) => add(80000 + k, t.data, t.hora || '09:00', t.hora ? '✅ Hora da tarefa' : '✅ Tarefa para hoje', t.titulo, { ir: 'tarefas' }));
  // Mercado: domingo lembra de confirmar o cardápio; sábado lembra da lista
  if (c.mercado) for (let i = 0; i < dias; i++) {
    const d = somaDias(h, i); const ds = new Date(`${d}T12:00:00`).getDay();
    if (ds === 5 && !VI.cardapioConfirmado(eu, somaDias(d, 3))) add(60000 + i, d, '18:00', '🛒 Cardápio da próxima semana', 'Confirme no app: a lista de compras sai pronta para o mercado de sábado e as marmitas de domingo.', { ir: 'cardapio' });
    if (ds === 0) add(60200 + i, d, '10:00', '🍱 Dia de marmita', 'Hoje é dia de cozinhar a semana. A lista do que preparar está no app.', { ir: 'marmitas' });
    if (ds === 3) add(60300 + i, d, '21:00', '❄️ Marmitas de quinta e sexta', 'Passe do congelador para a geladeira, para descongelarem até amanhã.', { ir: 'marmitas' });
    if (ds === 4) add(60400 + i, d, '21:00', '❄️ Marmitas do fim de semana', 'Passe as de sábado e domingo para a geladeira.', { ir: 'marmitas' });
    if (ds === 6) { const n = VI.comprasPendentes(); if (n) add(60100 + i, d, '10:00', '🛒 Dia de mercado?', `${n} ${n === 1 ? 'item' : 'itens'} na lista de compras.`, { ir: 'compras' }); }
  }
  return lista;
}

let ultimo = '';
export async function agendar({ forcar = false } = {}) {
  const p = plugin(); if (!p) return { ok: false, motivo: 'sem-app' };
  const perm = await p.checkPermissions().catch(() => ({}));
  if (perm.display !== 'granted') return { ok: false, motivo: 'sem-permissao' };
  const lista = planejar();
  const assinatura = JSON.stringify(lista.map(n => [n.id, n.title, n.body, +n.schedule.at]));
  if (!forcar && assinatura === ultimo) return { ok: true, total: lista.length };
  ultimo = assinatura;
  const pend = await p.getPending().catch(() => ({ notifications: [] }));
  if (pend.notifications?.length) await p.cancel({ notifications: pend.notifications.map(n => ({ id: n.id })) });
  if (lista.length) await p.schedule({ notifications: lista });
  return { ok: true, total: lista.length };
}

let ligado = false;
export async function iniciar({ aoAbrir }) {
  const p = plugin(); if (!p || ligado) return;
  ligado = true;
  await p.createChannel?.({ id: 'lembretes', name: 'Lembretes', description: 'Água, refeições, treino e contas', importance: 4, vibration: true }).catch(() => {});
  await p.registerActionTypes({ types: [
    { id: 'agua', actions: [{ id: 'g1', title: '1 garrafa' }, { id: 'g2', title: '2 garrafas' }, { id: 'g3', title: '3 ou mais' }] },
    { id: 'treino', actions: [{ id: 'comecar', title: 'Começar treino' }] },
    { id: 'conta', actions: [{ id: 'ver', title: 'Ver no app' }] },
  ] }).catch(() => {});
  p.addListener('localNotificationActionPerformed', ev => {
    const eu = D.get().local.eu || 'a';
    if (/^g\d$/.test(ev.actionId || '')) { const n = Number(ev.actionId[1]); VI.definirGarrafas(eu, n); aoAbrir('corpo', `Anotado: ${n} ${n === 1 ? 'garrafa' : 'garrafas'} de água 💧`); return; }
    if (ev.actionId === 'depois') return;
    aoAbrir(ev.notification?.extra?.ir || 'diario');
  });
  await agendar();
}

export async function pedirPermissao() {
  const p = plugin(); if (!p) return false;
  const r = await p.requestPermissions().catch(() => ({}));
  if (r.display === 'granted') { await agendar({ forcar: true }); return true; }
  return false;
}

export async function testar() {
  const p = plugin(); if (!p) return false;
  const eu = D.get().local.eu || 'a';
  await p.schedule({ notifications: [{ id: 99999, title: '💧 Assim ficam os lembretes', body: `Oi, ${D.nomeDe(eu)}! Toque em quantas garrafas de água já foram e o app anota para você.`, schedule: { at: new Date(Date.now() + 3000) }, actionTypeId: 'agua', smallIcon: 'ic_stat_caixa', iconColor: '#8FB61F', channelId: 'lembretes', extra: { ir: 'corpo' } }] });
  return true;
}

// Força e nível: avisa quando o outro mandou força ou quando você sobe de nível
export async function avisarJogo(aviso) {
  const st = D.get(); const eu = st.local.eu || 'a';
  const p = plugin(); const pode = p && (await p.checkPermissions().catch(() => ({}))).display === 'granted';
  const notificar = (id, title, body) => pode ? p.schedule({ notifications: [{ id, title, body, schedule: { at: new Date(Date.now() + 1000) }, smallIcon: 'ic_stat_caixa', iconColor: '#8FB61F', channelId: 'lembretes', extra: { ir: 'evolucao' } }] }).catch(() => {}) : aviso?.(`${title}: ${body}`);
  const forcas = RPG.forcasRecebidas(eu);
  if (st.local.forcaVista === undefined) D.salvarLocal({ forcaVista: forcas[0]?.quando || 0 });
  else {
    const novas = forcas.filter(x => (x.quando || 0) > st.local.forcaVista);
    if (novas.length) { D.salvarLocal({ forcaVista: novas[0].quando }); notificar(98001, `💌 ${D.nomeDe(novas[0].de)} mandou força`, novas[0].msg); }
  }
  const f = RPG.ficha(eu);
  const visto = st.local.nivelVisto;
  if (visto === undefined) D.salvarLocal({ nivelVisto: f.nivel });
  else if (f.nivel > visto) { D.salvarLocal({ nivelVisto: f.nivel }); notificar(98002, `🎉 Nível ${f.nivel}!`, `Agora você é ${f.titulo}. Continua assim!`); }
}

// Aviso no celular quando chega versão nova do app
export async function avisarAtualizacao(versao) {
  const p = plugin(); if (!p) return;
  if ((await p.checkPermissions().catch(() => ({}))).display !== 'granted') return;
  await p.schedule({ notifications: [{ id: 98100, title: '🚀 Atualização pronta', body: `A versão ${versao} do Plano a Dois chegou. Toque para ver as novidades.`, schedule: { at: new Date(Date.now() + 1000) }, smallIcon: 'ic_stat_caixa', iconColor: '#8FB61F', channelId: 'lembretes', extra: { ir: 'atualizar' } }] }).catch(() => {});
}

// Quando o outro escreve na conversa das Tarefas, avisa neste celular
export async function avisarRecados(aviso) {
  const st = D.get();
  if (st.local.recadoAvisadoEm === undefined) { D.salvarLocal({ recadoAvisadoEm: Date.now() }); return; }
  const novas = TF.novasDoOutro(Math.max(st.local.recadoAvisadoEm, st.local.chatVistoEm || 0));
  if (!novas.length) return;
  D.salvarLocal({ recadoAvisadoEm: novas[0].em });
  const title = `💬 ${D.nomeDe(novas[0].por)} escreveu`, body = `${novas[0].txt.slice(0, 120)}${novas.length > 1 ? ` (e mais ${novas.length - 1})` : ''}`;
  const p = plugin(); const pode = p && (await p.checkPermissions().catch(() => ({}))).display === 'granted';
  if (config().tarefas === false) return;
  if (pode) p.schedule({ notifications: [{ id: 98300, title, body, schedule: { at: new Date(Date.now() + 1000) }, smallIcon: 'ic_stat_caixa', iconColor: '#8FB61F', channelId: 'lembretes', extra: { ir: 'chat' } }] }).catch(() => {});
  else aviso?.(`${title}: ${body}`);
}

// Quando o outro cria um evento na agenda, avisa neste celular
export async function avisarAgenda(aviso) {
  const st = D.get(); const eu = st.local.eu || 'a';
  if (st.local.agendaVistoEm === undefined) { D.salvarLocal({ agendaVistoEm: Date.now() }); return; }
  const novos = AG.novosDoOutro(eu, st.local.agendaVistoEm);
  if (!novos.length) return;
  D.salvarLocal({ agendaVistoEm: novos[0].criadoEm });
  const ev = novos[0]; const quem = D.nomeDe(ev.criadoPor);
  const title = `📅 ${quem} marcou na agenda`, body = `${ev.emoji || ''} ${ev.titulo}${novos.length > 1 ? ` e mais ${novos.length - 1}` : ''}`;
  const p = plugin(); const pode = p && (await p.checkPermissions().catch(() => ({}))).display === 'granted';
  if (pode) p.schedule({ notifications: [{ id: 98200, title, body, schedule: { at: new Date(Date.now() + 1000) }, smallIcon: 'ic_stat_caixa', iconColor: '#8FB61F', channelId: 'lembretes', extra: { ir: 'agenda' } }] }).catch(() => {});
  else aviso?.(`${title}: ${body}`);
}
