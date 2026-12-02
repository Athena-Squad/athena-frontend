import { supabase } from './supabase-client.js';

const $ = (selector) => document.querySelector(selector);
const state = { perfil: null, alunos: [], alunoId: '', fichas: [], exercicios: [], execucoes: [] };
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const numeric = (value) => value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value);
const dateKey = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};
const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const emptyChart = (element, label = 'Sem registros') => {
  element.replaceChildren();
  const text = document.createElement('p');
  text.className = 'empty-state';
  text.textContent = label;
  element.append(text);
};

function renderMonth(days) {
  const now = new Date();
  const monthDays = days.filter((key) => {
    const [year, month] = key.split('-').map(Number);
    return year === now.getFullYear() && month === now.getMonth() + 1;
  });
  $('#monthly-count').textContent = String(monthDays.length);
  const byWeek = Array.from({ length: Math.ceil(new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() / 7) }, () => 0);
  monthDays.forEach((key) => { byWeek[Math.floor((Number(key.slice(-2)) - 1) / 7)] += 1; });
  const host = $('#monthly-chart');
  if (!monthDays.length) return emptyChart(host);
  const max = Math.max(...byWeek, 1);
  host.innerHTML = byWeek.map((count, index) => `<div class="month-bar"><span class="bar" style="height:${Math.max(count ? count / max * 100 : 0, 2)}%" title="${count} dias"></span><small>Sem ${index + 1}</small></div>`).join('');
}

function renderWeekly(days) {
  if (!days.length) return emptyChart($('#weekly-chart'));
  const now = startOfDay(new Date());
  const firstDay = new Date(now);
  firstDay.setDate(firstDay.getDate() - 27);
  const counts = [0, 0, 0, 0];
  days.forEach((key) => {
    const [year, month, day] = key.split('-').map(Number);
    const date = startOfDay(new Date(year, month - 1, day));
    const offset = Math.floor((date - firstDay) / 86400000);
    if (offset >= 0 && offset < 28) counts[Math.floor(offset / 7)] += 1;
  });
  const max = Math.max(...counts, 1);
  $('#weekly-chart').innerHTML = counts.map((count, index) => `<div class="week-bar"><div class="bar-track"><span class="bar" style="height:${count / max * 100}%" title="${count} dias treinados"></span></div><b>${count}</b><small>Sem ${index + 1}</small></div>`).join('');
}

function renderWorkouts() {
  const counts = new Map();
  const sessions = new Set();
  state.execucoes.forEach((execution) => {
    const day = dateKey(execution.data_execucao);
    if (!day) return;
    const sessionKey = `${execution.ficha_id}:${day}`;
    if (sessions.has(sessionKey)) return;
    sessions.add(sessionKey);
    counts.set(execution.ficha_id, (counts.get(execution.ficha_id) || 0) + 1);
  });
  const total = sessions.size;
  const ranked = [...counts].sort((a, b) => b[1] - a[1]);
  const titles = new Map(state.fichas.map((ficha) => [ficha.id, ficha.titulo]));
  $('#most-workout-title').textContent = ranked.length ? titles.get(ranked[0][0]) || 'Ficha sem título' : 'Sem registros';
  const host = $('#workout-distribution');
  if (!ranked.length) return emptyChart(host);
  host.innerHTML = ranked.map(([id, count]) => `<li><span>${esc(titles.get(id) || 'Ficha sem título')}</span><b>${Math.round(count / total * 100)}%</b><i class="distribution-track"><span style="width:${count / total * 100}%"></span></i></li>`).join('');
}

function cargaDaExecucao(execution, exerciseById) {
  return numeric(execution.carga_realizada) ?? numeric(exerciseById.get(execution.exercicio_id)?.carga_sugerida);
}

function renderLoads(exerciseId) {
  const host = $('#load-chart');
  const exerciseById = new Map(state.exercicios.map((exercise) => [exercise.id, exercise]));
  const points = state.execucoes.filter((execution) => execution.exercicio_id === exerciseId)
    .map((execution) => ({ date: new Date(execution.data_execucao), carga: cargaDaExecucao(execution, exerciseById) }))
    .filter((point) => !Number.isNaN(point.date.getTime()) && point.carga != null)
    .sort((a, b) => a.date - b.date);
  if (!points.length) return emptyChart(host);
  const min = Math.min(...points.map((point) => point.carga));
  const max = Math.max(...points.map((point) => point.carga));
  const spread = max - min || Math.max(max * 0.1, 1);
  const coords = points.map((point, index) => ({ x: points.length === 1 ? 50 : index / (points.length - 1) * 100, y: 90 - (point.carga - min) / spread * 75, point }));
  const path = coords.map((coord, index) => `${index ? 'L' : 'M'}${coord.x},${coord.y}`).join(' ');
  host.innerHTML = `<svg class="chart" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><line class="grid-l" x1="0" x2="100" y1="15" y2="15"/><line class="grid-l" x1="0" x2="100" y1="50" y2="50"/><line class="grid-l" x1="0" x2="100" y1="90" y2="90"/><path class="line" d="${path}"/></svg>${coords.map(({ x, y, point }) => `<span class="pt" tabindex="0" style="left:${x}%;top:${y}%" data-tip="${point.carga} kg · ${point.date.toLocaleDateString('pt-BR')}"></span>`).join('')}`;
}

function renderMetrics() {
  const daySet = new Set(state.execucoes.map((entry) => dateKey(entry.data_execucao)).filter(Boolean));
  renderMonth([...daySet]);
  renderWeekly([...daySet]);

  const exerciseById = new Map(state.exercicios.map((exercise) => [exercise.id, exercise]));
  const volume = state.execucoes.reduce((sum, execution) => {
    const exercise = exerciseById.get(execution.exercicio_id);
    if (!exercise) return sum;
    const series = numeric(execution.series_concluidas) ?? numeric(exercise.series) ?? 0;
    const reps = Number(String(exercise.repeticoes ?? '').match(/\d+(?:[.,]\d+)?/)?.[0]?.replace(',', '.')) || 0;
    const load = cargaDaExecucao(execution, exerciseById) ?? 0;
    return sum + series * reps * load;
  }, 0);
  $('#volume-total').textContent = `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(volume)} kg`;

  const fatigue = { leve: 60, moderado: 80, intenso: 95 };
  const intensities = state.execucoes.map((entry) => fatigue[String(entry.feedback_fadiga || '').trim().toLocaleLowerCase('pt-BR')]).filter((value) => value != null);
  $('#average-intensity').textContent = `${intensities.length ? Math.round(intensities.reduce((sum, value) => sum + value, 0) / intensities.length) : 0}%`;

  const cutoff = startOfDay(new Date());
  cutoff.setDate(cutoff.getDate() - 27);
  const recentDays = [...daySet].filter((key) => {
    const [year, month, day] = key.split('-').map(Number);
    return startOfDay(new Date(year, month - 1, day)) >= cutoff;
  }).length;
  const activeSheets = state.fichas.filter((ficha) => ficha.aluno_id === state.alunoId && ficha.ativa).length;
  const consistency = activeSheets ? Math.min(recentDays / (activeSheets * 4) * 100, 100) : 0;
  $('#monthly-consistency').textContent = `${Math.round(consistency)}%`;
  renderWorkouts();

  const exerciseFilter = $('#exercise-filter');
  const loggedIds = new Set(state.execucoes.map((entry) => entry.exercicio_id));
  const exercises = state.exercicios.filter((exercise) => loggedIds.has(exercise.id))
    .sort((a, b) => String(a.nome).localeCompare(String(b.nome), 'pt-BR'));
  exerciseFilter.innerHTML = exercises.length ? exercises.map((exercise) => `<option value="${esc(exercise.id)}">${esc(exercise.nome)}</option>`).join('') : '<option value="">Sem registros</option>';
  exerciseFilter.disabled = !exercises.length;
  if (exercises.length) renderLoads(exercises[0].id);
  else emptyChart($('#load-chart'));
}

async function loadAluno(alunoId) {
  state.alunoId = alunoId;
  const alunoFichas = state.fichas.filter((ficha) => ficha.aluno_id === alunoId);
  const fichaIds = alunoFichas.map((ficha) => ficha.id);
  state.exercicios = [];
  state.execucoes = [];
  if (fichaIds.length) {
    const { data: exercicios, error: exercisesError } = await supabase.from('exercicios')
      .select('id, ficha_id, nome, series, repeticoes, carga_sugerida').in('ficha_id', fichaIds);
    if (exercisesError) throw exercisesError;
    state.exercicios = exercicios || [];
  }
  const { data: execucoes, error: historyError } = await supabase.from('historico_execucoes')
    .select('id, aluno_id, ficha_id, exercicio_id, data_execucao, carga_realizada, series_concluidas, feedback_fadiga')
    .eq('aluno_id', alunoId).order('data_execucao', { ascending: true });
  if (historyError) throw historyError;
  state.execucoes = execucoes || [];
  renderMetrics();
}

$('#aluno').addEventListener('change', async (event) => {
  try { await loadAluno(event.currentTarget.value); }
  catch (error) { console.error('Não foi possível carregar o progresso do aluno:', error); resetProgress('Não foi possível carregar os dados'); }
});
$('#exercise-filter').addEventListener('change', (event) => renderLoads(event.currentTarget.value));

function resetProgress(message = 'Sem registros') {
  $('#monthly-count').textContent = '0';
  $('#volume-total').textContent = '0 kg';
  $('#average-intensity').textContent = '0%';
  $('#monthly-consistency').textContent = '0%';
  $('#most-workout-title').textContent = message;
  emptyChart($('#monthly-chart'), message);
  emptyChart($('#weekly-chart'), message);
  emptyChart($('#workout-distribution'), message);
  emptyChart($('#load-chart'), message);
}

document.addEventListener('athena:profile-ready', async (event) => {
  state.perfil = event.detail.perfil;
  if (state.perfil.tipo_perfil !== 'professor') return;
  const studentSelect = $('#aluno');
  try {
    const { data: alunos, error: studentsError } = await supabase.from('alunos')
      .select('perfil_id, perfis (nome_completo)').eq('professor_id', state.perfil.id);
    if (studentsError) throw studentsError;
    state.alunos = alunos || [];
    studentSelect.innerHTML = state.alunos.length
      ? state.alunos.map((aluno) => `<option value="${esc(aluno.perfil_id)}">${esc(aluno.perfis?.nome_completo || 'Aluno')}</option>`).join('')
      : '<option value="">Nenhum aluno vinculado</option>';
    studentSelect.disabled = !state.alunos.length;
    if (!state.alunos.length) { resetProgress(); return; }

    const { data: fichas, error: sheetsError } = await supabase.from('fichas_treino')
      .select('id, aluno_id, professor_id, titulo, ativa').eq('professor_id', state.perfil.id)
      .in('aluno_id', state.alunos.map((aluno) => aluno.perfil_id));
    if (sheetsError) throw sheetsError;
    state.fichas = fichas || [];
    await loadAluno(studentSelect.value);
  } catch (error) {
    console.error('Não foi possível carregar o progresso:', error);
    resetProgress('Não foi possível carregar os dados');
    studentSelect.disabled = true;
    studentSelect.innerHTML = '<option value="">Erro ao carregar alunos</option>';
  }
});
