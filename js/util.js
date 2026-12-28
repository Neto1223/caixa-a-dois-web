// Utilidades de data e dinheiro. Datas sempre como 'AAAA-MM-DD'; dinheiro sempre em centavos (inteiro).

export function hojeISO(agora = new Date()) {
  const y = agora.getFullYear();
  const m = String(agora.getMonth() + 1).padStart(2, '0');
  const d = String(agora.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function partes(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return { y, m, d };
}

export function iso(y, m, d) {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function diasNoMes(y, m) {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function somaDias(isoData, n) {
  const { y, m, d } = partes(isoData);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return iso(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}

// Soma meses mantendo o dia "âncora" (31 vira 28/29/30 quando o mês é menor).
export function somaMeses(isoData, n, diaAncora) {
  const { y, m, d } = partes(isoData);
  const total = (y * 12 + (m - 1)) + n;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  const dia = Math.min(diaAncora ?? d, diasNoMes(ny, nm));
  return iso(ny, nm, dia);
}

export function fimDoMes(isoData) {
  const { y, m } = partes(isoData);
  return iso(y, m, diasNoMes(y, m));
}

export function inicioDoMes(isoData) {
  const { y, m } = partes(isoData);
  return iso(y, m, 1);
}

export function diffDias(a, b) {
  const pa = partes(a), pb = partes(b);
  return Math.round((Date.UTC(pb.y, pb.m - 1, pb.d) - Date.UTC(pa.y, pa.m - 1, pa.d)) / 86400000);
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export function dataCurta(isoData) {
  const { m, d } = partes(isoData);
  return `${d} de ${MESES[m - 1]}`;
}

export function dataBR(isoData) {
  const { y, m, d } = partes(isoData);
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
}

export function mesAno(isoData) {
  const { y, m } = partes(isoData);
  return `${MESES[m - 1].toUpperCase()}/${String(y).slice(2)}`;
}

export function mesLongo(isoData) {
  const { y, m } = partes(isoData);
  return `${MESES_LONGOS[m - 1]} de ${y}`;
}

const fmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function reais(centavos, { sinal = false } = {}) {
  const txt = fmt.format(Math.abs(centavos) / 100).replace(/\u00a0/g, ' ');
  if (centavos < 0) return `-${txt}`;
  if (sinal && centavos > 0) return `+${txt}`;
  return txt;
}

// Aceita "1.234,56", "1234,56", "1234.56", "R$ 52,9", "52"
export function paraCentavos(texto) {
  if (typeof texto === 'number') return Math.round(texto * 100);
  let t = String(texto || '').replace(/[^\d,.-]/g, '');
  if (!t) return 0;
  const temVirgula = t.includes(',');
  if (temVirgula) {
    t = t.replace(/\./g, '').replace(',', '.');
  } else {
    const pontos = t.split('.').length - 1;
    const ultimo = t.split('.').pop();
    // "1.234" com 3 dígitos depois do ponto é milhar, não decimal
    if (pontos > 1 || (pontos === 1 && ultimo.length === 3)) t = t.replace(/\./g, '');
  }
  const n = Number(t);
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

export function uid() {
  const a = crypto.getRandomValues(new Uint8Array(10));
  return Date.now().toString(36) + Array.from(a, b => b.toString(36).padStart(2, '0')).join('').slice(0, 12);
}

export function escapar(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
