import { supabase } from './supabase-client.js';
import { diaLabel, ordenarFichas } from './ficha-dia.js';

const $ = (selector) => document.querySelector(selector);
const state = { perfil: null, alunoId: null, fichas: [], exercicios: [], concluidos: new Set(), fichaId: null, timer: null, segundos: 0 };
const dias = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const exerciciosDaFicha = (fichaId) => state.exercicios.filter((item) => item.ficha_id === fichaId).sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));

function treinoSugerido(fichas) {
  const hoje = dias[new Date().getDay()];
  const deHoje = fichas.find((ficha) => ficha.dia_semana === hoje);
  if (deHoje) return deHoje;
  const proximos = fichas.map((ficha) => ({ ficha, distancia: (dias.indexOf(ficha.dia_semana) - new Date().getDay() + 7) % 7 }))
    .filter(({ ficha, distancia }) => ficha.dia_semana && distancia > 0)
    .sort((a, b) => a.distancia - b.distancia || (a.ficha.ordem ?? Infinity) - (b.ficha.ordem ?? Infinity));
  return proximos[0]?.ficha || fichas[0] || null;
}

function renderFichas() {
  const host = $('#l-fichas');
  host.innerHTML = state.fichas.length ? state.fichas.map((ficha) => {
    const selected = ficha.id === state.fichaId;
    return `<li><button class="card ficha-option${selected ? ' selected' : ''}" type="button" data-ficha-id="${esc(ficha.id)}" aria-pressed="${selected}"><span><b>${esc(ficha.titulo)}</b><small>${esc(diaLabel(ficha.dia_semana))}</small></span><svg class="i"><use href="#i-play"/></svg></button></li>`;
  }).join('') : '<li class="empty-state">Nenhuma ficha ativa disponível.</li>';
}

function renderTreino() {
  const ficha = state.fichas.find((item) => item.id === state.fichaId);
  const exercicios = ficha ? exerciciosDaFicha(ficha.id) : [];
  const done = exercicios.filter((item) => state.concluidos.has(item.id)).length;
  const total = exercicios.length;
  const pct = total ? Math.round(done / total * 100) : 0;
  const sets = exercicios.reduce((sum, item) => sum + (Number(item.series) || 0), 0);

  $('#suggested-title').textContent = ficha?.titulo || 'Nenhum treino disponível';
  $('#suggested-day').textContent = ficha ? diaLabel(ficha.dia_semana) : 'Cadastre uma ficha para começar.';
  $('.when').textContent = ficha ? `${ficha.titulo} · ${diaLabel(ficha.dia_semana)}` : 'Nenhuma ficha ativa';
  $('#s-count').textContent = `${done} de ${total} exercícios`;
  $('#s-pct').textContent = `${pct}%`;
  $('#s-bar').style.width = `${pct}%`;
  $('#s-track').setAttribute('aria-valuenow', String(pct));
  $('#k-ex').textContent = String(total);
  $('#k-sets').textContent = String(sets);
  $('#c-warm').textContent = 'Aquecimento opcional';
  $('#c-main').textContent = ficha ? `${done}/${total} · ${ficha.titulo}` : 'Selecione uma ficha';
  $('#l-warm').replaceChildren();
  $('#l-main').innerHTML = exercicios.length ? exercicios.map((item) => {
    const isDone = state.concluidos.has(item.id);
    const carga = item.carga_sugerida == null ? '' : ` · <b>${esc(item.carga_sugerida)} kg</b>`;
    const descanso = item.tempo_descanso_seg == null ? '' : ` · descanso ${esc(item.tempo_descanso_seg)}s`;
    return `<li class="card ex${isDone ? ' done' : ''}"><div><span class="tag">${esc(item.series)} séries</span><h3>${esc(item.nome)}</h3><div class="meta">${esc(item.repeticoes)} repetições${carga}${descanso}</div></div><button class="check" type="button" data-exercicio-id="${esc(item.id)}" aria-pressed="${isDone}" aria-label="${isDone ? 'Concluído' : 'Concluir'} ${esc(item.nome)}">${isDone ? '<svg class="i"><use href="#i-check"/></svg>' : esc(item.series)}</button></li>`;
  }).join('') : '<li class="empty-state">Esta ficha não possui exercícios.</li>';
  $('#start').disabled = !ficha;
  renderFichas();
}

async function loadAluno(perfil) {
  state.perfil = perfil;
  const { data: aluno, error: alunoError } = await supabase.from('alunos').select('perfil_id').eq('perfil_id', perfil.id).maybeSingle();
  if (alunoError) throw alunoError;
  if (!aluno) throw new Error('Não foi possível encontrar o cadastro do aluno.');
  state.alunoId = aluno.perfil_id;

  const { data: fichas, error: fichasError } = await supabase.from('fichas_treino')
    .select('id, aluno_id, titulo, ativa, dia_semana, ordem, criado_em')
    .eq('aluno_id', state.alunoId).eq('ativa', true).order('ordem', { ascending: true });
  if (fichasError) throw fichasError;
  state.fichas = ordenarFichas(fichas || []);
  const ids = state.fichas.map((ficha) => ficha.id);
  state.exercicios = [];
  if (ids.length) {
    const { data, error } = await supabase.from('exercicios').select('id, ficha_id, nome, series, repeticoes, carga_sugerida, tempo_descanso_seg, ordem').in('ficha_id', ids).order('ordem', { ascending: true });
    if (error) throw error;
    state.exercicios = data || [];
  }
  state.fichaId = treinoSugerido(state.fichas)?.id || null;
  state.concluidos.clear();
  renderTreino();
}

function openExerciseDialog(exercicio) {
  const ficha = state.fichas.find((item) => item.id === state.fichaId);
  const dialog = $('#exercise-log-dialog');
  const form = dialog.querySelector('form');
  form.elements.exercicio_id.value = exercicio.id;
  form.elements.nome_exercicio.value = exercicio.nome;
  form.elements.carga_realizada.value = exercicio.carga_sugerida ?? '';
  form.elements.series_concluidas.value = exercicio.series ?? 1;
  form.elements.series_concluidas.max = exercicio.series ?? 99;
  form.elements.feedback_fadiga.value = '';
  $('#exercise-log-title').textContent = `Concluir ${exercicio.nome}`;
  dialog.dataset.fichaId = ficha.id;
  dialog.showModal();
}

$('#l-fichas').addEventListener('click', (event) => {
  const button = event.target.closest('[data-ficha-id]');
  if (!button) return;
  state.fichaId = button.dataset.fichaId;
  renderTreino();
});

$('#l-main').addEventListener('click', (event) => {
  const button = event.target.closest('[data-exercicio-id]');
  if (!button) return;
  const id = button.dataset.exercicioId;
  if (state.concluidos.has(id)) return;
  const exercicio = state.exercicios.find((item) => item.id === id);
  if (exercicio) openExerciseDialog(exercicio);
});

$('#exercise-log-dialog form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const submit = form.querySelector('[type="submit"]');
  const exercicio = state.exercicios.find((item) => item.id === form.elements.exercicio_id.value);
  if (!exercicio) return;
  submit.disabled = true;
  try {
    const carga = form.elements.carga_realizada.value;
    const { error } = await supabase.from('historico_execucoes').insert({
      aluno_id: state.alunoId,
      ficha_id: $('#exercise-log-dialog').dataset.fichaId,
      exercicio_id: exercicio.id,
      nome_exercicio: exercicio.nome,
      data_execucao: new Date().toISOString(),
      feedback_fadiga: form.elements.feedback_fadiga.value || null,
      carga_realizada: carga === '' ? null : Number(carga),
      series_concluidas: Number(form.elements.series_concluidas.value)
    });
    if (error) throw error;
    state.concluidos.add(exercicio.id);
    $('#exercise-log-dialog').close();
    renderTreino();
  } catch (error) {
    console.error('Não foi possível salvar a execução:', error);
    $('#exercise-log-error').textContent = error.message || 'Não foi possível salvar a execução.';
  } finally {
    submit.disabled = false;
  }
});

$('#exercise-log-dialog [data-dialog-cancel]').addEventListener('click', () => $('#exercise-log-dialog').close());

const formatTime = (seconds) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
$('#start').addEventListener('click', () => {
  const button = $('#start');
  if (state.timer) {
    clearInterval(state.timer);
    state.timer = null;
    button.classList.remove('on');
    button.querySelector('use').setAttribute('href', '#i-play');
    $('#start-txt').textContent = state.segundos ? `Retomar treino · ${formatTime(state.segundos)}` : 'Iniciar treino';
  } else {
    button.classList.add('on');
    button.querySelector('use').setAttribute('href', '#i-pause');
    const tick = () => { $('#start-txt').textContent = `Pausar · ${formatTime(state.segundos)}`; };
    tick();
    state.timer = setInterval(() => { state.segundos += 1; tick(); }, 1000);
  }
});

document.addEventListener('athena:profile-ready', (event) => {
  if (event.detail.perfil.tipo_perfil !== 'aluno') return;
  loadAluno(event.detail.perfil).catch((error) => {
    console.error('Não foi possível carregar as fichas de treino:', error);
    $('#c-main').textContent = 'Não foi possível carregar as fichas.';
    $('#l-main').innerHTML = '<li class="empty-state">Ocorreu um erro ao carregar seus treinos. Atualize a página para tentar novamente.</li>';
  });
});

const hora = new Date().getHours();
$('#saudacao').textContent = hora < 12 ? 'Bom dia!' : hora < 18 ? 'Boa tarde!' : 'Boa noite!';
