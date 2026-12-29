// Bolinhas de novidade: cada coisa nova fica marcada até ser aberta pela primeira vez (em cada celular).
import * as D from './dados.js?v=1.31.1';

export const NOVIDADES = {
  'treino-sugestoes': 'Planilhas sugeridas com perguntas',
  'treino-imagens': 'Exercícios com imagem e vídeo',
  'treino-corpo': 'Água, peso e notas no Treino',
  'comida-confirmar': 'Confirmar cardápio e montar a lista',
  'lembretes': 'Lembretes no celular',
  'treino-rpg': 'Modo jogo: nível, XP e desafios',
  'treino-medidas': 'Medidas corporais',
  'comida-faixas': 'Cardápio por faixa de preço',
  'comida-marmitas': 'Marmitas da semana',
  'temas': 'Temas de Natal e Advento',
  'temas-teste': 'Experimentar todos os temas, Carnaval e Heróis',
  'agenda': 'Agenda do casal',
  'agenda-mapa': 'Endereço abre no Google Maps ou Waze',
  'agenda-tamanho': 'Escolha o tamanho do calendário',
  'tarefas': 'Nova aba de Tarefas',
  'vale-casa': 'Vale alimentação agora fica na Casa',
};
const GRUPOS = {
  vida: ['comida-marmitas', 'comida-faixas', 'treino-medidas', 'treino-rpg', 'treino-sugestoes', 'treino-imagens', 'treino-corpo', 'comida-confirmar'],
  treino: ['treino-medidas', 'treino-rpg', 'treino-sugestoes', 'treino-imagens', 'treino-corpo'],
  alimentacao: ['comida-marmitas', 'comida-faixas'],
  ajustes: ['lembretes', 'temas', 'temas-teste'],
  agenda: ['agenda'],
};
const vistos = () => new Set(D.get().local.novidadesVistas || []);
export const temNovo = ids => { const v = vistos(); return [].concat(ids).some(id => NOVIDADES[id] && !v.has(id)); };
export const bolinha = ids => (temNovo(ids) ? '<b class="novo-dot" aria-label="novidade"></b>' : '');
export function marcar(id) {
  if (!id || !NOVIDADES[id] || vistos().has(id)) return;
  D.salvarLocal({ novidadesVistas: [...vistos(), id] });
}
// Coloca ou tira as bolinhas dos botões fixos (barra, áreas e engrenagem)
export function atualizarFixos() {
  const alvos = [['[data-area="vida"]', GRUPOS.vida], ['[data-sub="treino"]', GRUPOS.treino], ['[data-sub="alimentacao"]', GRUPOS.alimentacao], ['.engrenagem', GRUPOS.ajustes], ['[data-area="agenda"]', GRUPOS.agenda], ['[data-area="tarefas"]', ['tarefas']]];
  for (const [sel, ids] of alvos) for (const el of document.querySelectorAll(sel)) {
    let dot = el.querySelector(':scope > .novo-dot');
    if (temNovo(ids) && !dot) { dot = document.createElement('b'); dot.className = 'novo-dot'; el.appendChild(dot); }
    if (!temNovo(ids) && dot) dot.remove();
  }
}
