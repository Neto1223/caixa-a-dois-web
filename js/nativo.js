// Ponte com o Android. No navegador (sem o app instalado) tudo aqui simplesmente fica desligado.

let cache = null;
function plugin() {
  const C = window.Capacitor;
  if (!C || !C.isNativePlatform?.()) return null;
  if (!cache) cache = C.registerPlugin ? C.registerPlugin('Notificacoes') : C.Plugins?.Notificacoes;
  return cache || null;
}

export function ehApp() { return !!plugin(); }

export async function statusLeitura() {
  const p = plugin();
  if (!p) return { disponivel: false, ativo: false };
  try {
    const r = await p.status();
    return { disponivel: true, ativo: !!r.ativo };
  } catch {
    return { disponivel: true, ativo: false };
  }
}

export async function abrirPermissao() {
  const p = plugin();
  if (p) await p.abrirConfiguracoes();
}

export async function abrirBateria() {
  const p = plugin();
  if (p) await p.abrirBateria();
}

// Pega as notificações que o serviço guardou enquanto o app estava fechado.
export async function pegarFila() {
  const p = plugin();
  if (!p) return [];
  try {
    const r = await p.pegarFila();
    return Array.isArray(r.itens) ? r.itens : [];
  } catch {
    return [];
  }
}

export function aoChegar(f) {
  const p = plugin();
  if (p?.addListener) p.addListener('nova', () => f());
}

// Diz ao Android de quais apps guardar notificações (o resto nem é guardado).
export async function definirBancos(pacotes) {
  const p = plugin();
  if (!p?.definirBancos) return;
  try { await p.definirBancos({ bancos: pacotes }); } catch { /* APK antigo sem esse recurso */ }
}

// Widget da agenda: manda os próximos eventos para a tela inicial do celular
export async function salvarWidget(eventos, dias = {}, extra = {}) {
  const p = plugin();
  if (!p?.salvarWidget) return;
  try { await p.salvarWidget({ eventos: JSON.stringify(eventos), dias: JSON.stringify(dias), ...extra }); } catch { /* APK antigo sem widget */ }
}
