// Utilitários compartilhados de dia da semana e ordenação das fichas de treino.
// O valor de `dia_semana` segue o banco: 'domingo' ... 'sabado', ou null (Livre / Rotativo).
export const DIAS = [
  { value: 'domingo', label: 'Domingo', curto: 'Domingo' },
  { value: 'segunda', label: 'Segunda-feira', curto: 'Segunda' },
  { value: 'terca', label: 'Terça-feira', curto: 'Terça' },
  { value: 'quarta', label: 'Quarta-feira', curto: 'Quarta' },
  { value: 'quinta', label: 'Quinta-feira', curto: 'Quinta' },
  { value: 'sexta', label: 'Sexta-feira', curto: 'Sexta' },
  { value: 'sabado', label: 'Sábado', curto: 'Sábado' }
];
export const LIVRE_LABEL = 'Livre / Rotativo';

const indiceDia = (dia) => {
  const indice = DIAS.findIndex((item) => item.value === dia);
  return indice === -1 ? DIAS.length : indice;
};
const valorOrdem = (ordem) => (ordem === null || ordem === undefined ? Number.MAX_SAFE_INTEGER : Number(ordem));

export const normalizarDia = (dia) => (DIAS.some((item) => item.value === dia) ? dia : null);
export const diaLabel = (dia) => DIAS.find((item) => item.value === dia)?.label ?? LIVRE_LABEL;

export function diaBadgeHtml(dia) {
  const item = DIAS.find((candidato) => candidato.value === dia);
  return item
    ? `<span class="dia-badge">${item.curto}</span>`
    : `<span class="dia-badge livre" title="${LIVRE_LABEL}">Livre</span>`;
}

export function diaOptionsHtml(selecionado = null) {
  const livre = `<option value=""${selecionado ? '' : ' selected'}>${LIVRE_LABEL}</option>`;
  return livre + DIAS.map((item) => `<option value="${item.value}"${item.value === selecionado ? ' selected' : ''}>${item.label}</option>`).join('');
}

// Ordena por `ordem` (nulos por último), depois por dia da semana (domingo a sábado, "Livre" por último) e por criação.
export function ordenarFichas(fichas) {
  return [...fichas].sort((a, b) =>
    valorOrdem(a.ordem) - valorOrdem(b.ordem)
    || indiceDia(a.dia_semana) - indiceDia(b.dia_semana)
    || String(a.criado_em || '').localeCompare(String(b.criado_em || ''))
  );
}

// Próxima ordem sugerida para um aluno (maior ordem existente + 1).
export function proximaOrdem(fichas, alunoId) {
  return fichas
    .filter((ficha) => ficha.aluno_id === alunoId)
    .reduce((maior, ficha) => Math.max(maior, Number(ficha.ordem) || 0), 0) + 1;
}
