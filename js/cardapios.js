// Cardápios sugeridos que mudam toda semana, para não enjoar.
// Kamila: só recombina as refeições que a própria nutricionista montou (mesmas porções), nada inventado.
// Lucas: sugestão geral para ganhar massa, sem nutricionista. O app avisa isso na tela.
import { somaDias } from './util.js?v=1.13.0';

const semanaN = seg => Math.round(new Date(`${seg}T12:00:00Z`).getTime() / (7 * 864e5));

export const MASSA = {
  cafe: [
    'Pão francês (2) com ovos mexidos (3) e queijo (1 fatia); café com leite integral (1 copo); banana (1)',
    'Tapioca (2 médias) com frango desfiado e queijo; café com leite integral (1 copo); mamão (1 fatia)',
    'Cuscuz (1 prato raso) com ovos (3); café com leite integral (1 copo); laranja (1)',
    'Vitamina (leite integral 300 ml, banana, aveia 3 colheres, pasta de amendoim 1 colher); pão integral (2 fatias) com queijo',
    'Panqueca de banana (2 ovos, 1 banana, aveia 3 colheres) com mel; iogurte natural (1 pote); café com leite',
    'Pão integral (3 fatias) com ovos (2) e peito de peru; café com leite integral (1 copo); maçã (1)',
  ],
  colacao: [
    'Iogurte natural (1 pote) com granola (3 colheres) e mel',
    'Pão integral (2 fatias) com pasta de amendoim (1 colher) e banana',
    'Castanhas (1 punhado); fruta (1)',
    'Queijo minas (2 fatias); fruta (1)',
    'Iogurte natural (1 pote) com aveia (2 colheres) e morangos',
  ],
  almoco: [
    'Arroz (4 colheres cheias); feijão (1 concha); frango grelhado (150 g); salada à vontade com azeite; legumes refogados',
    'Arroz (4 colheres cheias); feijão (1 concha); carne moída magra (150 g); batata doce (1 média); salada com azeite',
    'Macarrão (1 prato) à bolonhesa com carne moída (150 g); salada com azeite',
    'Arroz (4 colheres cheias); feijão (1 concha); bife de patinho (150 g); purê de batata (3 colheres); salada',
    'Arroz (4 colheres cheias); lentilha (1 concha); tilápia (180 g); legumes; salada com azeite',
    'Arroz (4 colheres cheias); feijão (1 concha); sobrecoxa assada sem pele (2); farofa (2 colheres); salada',
  ],
  lanche: [
    'Pão francês (2) com frango desfiado e requeijão; suco natural (1 copo)',
    'Batata doce (1 média) com ovos cozidos (2)',
    'Tapioca (1 grande) com queijo e ovo; banana (1)',
    'Pão integral (2 fatias) com atum e tomate; fruta (1)',
    'Cuscuz (1 prato raso) com frango desfiado; fruta (1)',
  ],
  lanche2: [
    'Vitamina de banana (leite integral 300 ml, banana, aveia 2 colheres)',
    'Iogurte natural (1 pote) com banana e mel',
    'Leite integral (1 copo) com achocolatado; pão (1) com queijo',
    'Whey (1 dose, se usar) com leite; banana (1)',
    'Sanduíche de pão integral (2 fatias) com ovo e queijo',
  ],
  jantar: [
    'Arroz (3 colheres cheias); feijão (1 concha); frango (150 g); legumes no vapor',
    'Omelete (3 ovos) com queijo e tomate; arroz (3 colheres cheias); salada com azeite',
    'Escondidinho de carne moída com batata (1 prato); salada',
    'Wrap integral (2) com frango, queijo e salada',
    'Arroz (3 colheres cheias); feijão (1 concha); carne de panela (150 g); legumes',
    'Peixe assado (180 g); batata (2 médias); salada com azeite',
  ],
  ceia: [
    'Leite integral (1 copo) com cacau',
    'Iogurte natural (1 pote) com aveia (2 colheres)',
    'Queijo cottage (3 colheres) com fruta',
    'Pão integral (1 fatia) com pasta de amendoim (1 colher)',
  ],
};

// anterior: cardápio da semana anterior, para não repetir nenhuma refeição
export function sugerir(q, seg, { exemplos = {}, anterior = {} } = {}) {
  const n = semanaN(seg);
  const out = {};
  if (q === 'b') {
    const dias = Object.keys(exemplos).sort();
    if (!dias.length) return null;
    ['cafe', 'colacao', 'almoco', 'lanche', 'lanche2', 'jantar', 'ceia'].forEach((k, j) => {
      const op = [...new Set(dias.map(d => exemplos[d][k]).filter(Boolean))];
      if (!op.length) return;
      let i = (n + j * 2) % op.length;
      if (op.length > 1 && op[i] === anterior[k]) i = (i + 1) % op.length;
      out[k] = op[i];
    });
    return out;
  }
  if (q === 'a') {
    Object.entries(MASSA).forEach(([k, op], j) => {
      let i = (n + j) % op.length;
      if (op[i] === anterior[k]) i = (i + 1) % op.length;
      out[k] = op[i];
    });
    return out;
  }
  return null;
}

// Metas gerais para ganhar massa (ISSN: 1,6 a 2,2 g de proteína por kg; superávit leve)
export function metasMassa(peso) {
  const p = Number(peso) || 72;
  return {
    peso: p,
    protMin: Math.round(p * 1.6), protMax: Math.round(p * 2.2),
    ganhoSemMin: Math.round(p * 0.0025 * 10) / 10, ganhoSemMax: Math.round(p * 0.005 * 10) / 10,
  };
}
export const proximaSeg = seg => somaDias(seg, 7);
