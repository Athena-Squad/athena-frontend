import { supabase } from './supabase-client.js';
import { DIAS, diaBadgeHtml, diaLabel, diaOptionsHtml, normalizarDia, ordenarFichas, proximaOrdem } from './ficha-dia.js';

// Estimativa de duração: tempo médio de execução de uma série somado ao descanso informado em cada exercício.
const TEMPO_EXECUCAO_SEG = 40;

const $ = (selector, root = document) => root.querySelector(selector);
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const norm = (value) => String(value ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const icon = (id) => `<svg class="i"><use href="#${id}"></use></svg>`;
const state = { perfil: null, alunos: [], fichas: [], exercicios: [], selecionada: null };

function ensureModal() {
  let host = $('#athena-modal-host');
  if (!host) { host = document.createElement('div'); host.id = 'athena-modal-host'; document.body.append(host); }
  return host;
}
function modal(title, body, onSubmit) {
  const host = ensureModal();
  host.innerHTML = `<div class="athena-backdrop"><section class="athena-modal" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><h2>${esc(title)}</h2><button type="button" class="athena-close" aria-label="Fechar">×</button></header><div class="athena-modal-body">${body}</div></section></div>`;
  const onKey = (event) => { if (event.key === 'Escape') close(); };
  const close = () => { host.replaceChildren(); document.removeEventListener('keydown', onKey); };
  document.addEventListener('keydown', onKey);
  $('.athena-close', host).addEventListener('click', close);
  $('.athena-backdrop', host).addEventListener('click', (event) => { if (event.target.classList.contains('athena-backdrop')) close(); });
  $('.athena-modal', host).addEventListener('submit', async (event) => {
    if (!event.target.matches('form')) return;
    event.preventDefault();
    const submit = event.target.querySelector('[type=submit]');
    const submitLabel = submit?.textContent;
    if (submit) { submit.disabled = true; submit.textContent = 'Salvando…'; }
    try { await onSubmit(event.target, close); }
    catch (error) { console.error('Falha ao salvar:', error); alert(error.message || 'Não foi possível salvar.'); if (submit) { submit.disabled = false; submit.textContent = submitLabel || 'Salvar'; } }
  });
  return host;
}

const alunoNome = (alunoId) => state.alunos.find((aluno) => aluno.perfil_id === alunoId)?.perfis?.nome_completo || 'Aluno';
const exerciciosFicha = (fichaId) => state.exercicios.filter((item) => item.ficha_id === fichaId).sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));
const fichaSelecionada = () => state.fichas.find((ficha) => ficha.id === state.selecionada) || null;

function renderResumo() {
  const ativas = state.fichas.filter((ficha) => ficha.ativa);
  const alunosComFicha = new Set(ativas.map((ficha) => ficha.aluno_id)).size;
  $('#s-fichas').textContent = ativas.length;
  $('#s-alunos').textContent = `${alunosComFicha} ${alunosComFicha === 1 ? 'aluno com ficha ativa' : 'alunos com ficha ativa'}`;
}

function renderLista() {
  const geral = norm($('#busca-geral')?.value);
  const query = norm($('#q-fichas')?.value);
  const dia = $('#f-nivel')?.value || '';
  const items = ordenarFichas(state.fichas).filter((ficha) => {
    const texto = norm(`${ficha.titulo} ${alunoNome(ficha.aluno_id)} ${diaLabel(ficha.dia_semana)} ${exerciciosFicha(ficha.id).map((item) => item.nome).join(' ')}`);
    const diaOk = !dia || (dia === 'livre' ? !normalizarDia(ficha.dia_semana) : ficha.dia_semana === dia);
    return (!geral || texto.includes(geral)) && (!query || texto.includes(query)) && diaOk;
  });
  $('#fichas').innerHTML = items.length ? items.map((ficha) => {
    const n = exerciciosFicha(ficha.id).length;
    return `<li><button class="ficha" type="button" data-id="${esc(ficha.id)}" aria-pressed="${ficha.id === state.selecionada}"><span class="f-ic">${icon('i-dumbbell')}</span><span><span class="f-head"><span class="f-title">${esc(ficha.titulo)}</span>${diaBadgeHtml(ficha.dia_semana)}</span><span class="f-meta" style="display:block">${n} ${n === 1 ? 'exercício' : 'exercícios'}</span><span class="f-al">${icon('i-user')}${esc(alunoNome(ficha.aluno_id))}</span></span><span class="pill ${ficha.ativa ? 'ok' : ''}">${ficha.ativa ? 'Ativa' : 'Inativa'}</span></button></li>`;
  }).join('') : '<li class="none">Nenhuma ficha encontrada.</li>';
}

function renderDetalhe() {
  const ficha = fichaSelecionada();
  const exercises = ficha ? exerciciosFicha(ficha.id) : [];
  const sets = exercises.reduce((total, item) => total + (Number(item.series) || 0), 0);
  const segundos = exercises.reduce((total, item) => total + (Number(item.series) || 0) * (TEMPO_EXECUCAO_SEG + (Number(item.tempo_descanso_seg) || 0)), 0);
  const duracao = `${Math.round(segundos / 60)} min`;
  $('#t-det').textContent = ficha ? ficha.titulo : 'Selecione uma ficha';
  $('#d-sub').textContent = ficha ? `${alunoNome(ficha.aluno_id)} · ${diaLabel(ficha.dia_semana)} · Ordem ${ficha.ordem ?? '—'}` : '';
  ['#duplicar', '#editar', '#excluir', '#add'].forEach((selector) => { $(selector).disabled = !ficha; });
  $('#m-ex').textContent = ficha ? exercises.length : '—';
  $('#m-sets').textContent = ficha ? sets : '—';
  $('#m-dur').textContent = ficha ? duracao : '—';
  $('#s-ex').textContent = ficha ? exercises.length : '—';
  $('#s-ex-n').textContent = ficha ? ficha.titulo : '—';
  $('#s-sets').textContent = ficha ? sets : '—';
  $('#s-dur').textContent = ficha ? duracao : '—';
  $('#s-dur-n').textContent = ficha ? `${ficha.titulo} · ${diaLabel(ficha.dia_semana)}` : '—';
  $('#tbody').innerHTML = exercises.length
    ? exercises.map((item, i) => `<tr><td class="n">${String(i + 1).padStart(2, '0')}</td><td class="nm">${esc(item.nome)}</td><td>${esc(item.series)}</td><td>${esc(item.repeticoes)}</td><td class="kg">${item.carga_sugerida ? `<b>${esc(item.carga_sugerida)} kg</b>` : '—'}</td><td>${item.tempo_descanso_seg == null ? '—' : `${esc(item.tempo_descanso_seg)}s`}</td></tr>`).join('')
    : `<tr><td colspan="6" class="none">${ficha ? 'Esta ficha ainda não possui exercícios.' : 'Nenhuma ficha selecionada.'}</td></tr>`;
}

function renderTudo() { renderResumo(); renderLista(); renderDetalhe(); }

async function loadData() {
  const { data: alunos, error: alunosError } = await supabase.from('alunos').select('perfil_id, objetivo, perfis (nome_completo)').eq('professor_id', state.perfil.id);
  if (alunosError) throw alunosError;
  state.alunos = alunos || [];
  const { data: fichas, error: fichasError } = await supabase.from('fichas_treino').select('id, aluno_id, professor_id, titulo, ativa, criado_em, dia_semana, ordem').eq('professor_id', state.perfil.id);
  if (fichasError) throw fichasError;
  state.fichas = fichas || [];
  const fichaIds = state.fichas.map((row) => row.id);
  state.exercicios = [];
  if (fichaIds.length) {
    const { data, error } = await supabase.from('exercicios').select('id, ficha_id, nome, series, repeticoes, ordem, tempo_descanso_seg, carga_sugerida').in('ficha_id', fichaIds);
    if (error) throw error;
    state.exercicios = data || [];
  }
  if (!state.fichas.some((ficha) => ficha.id === state.selecionada)) state.selecionada = ordenarFichas(state.fichas)[0]?.id ?? null;
  renderTudo();
}

function htmlExerciseRow(exercise = {}, index = 0) {
  const id = exercise.id ? `data-id="${esc(exercise.id)}"` : '';
  return `<fieldset class="exercise-row" ${id}>
    <legend>Exercício ${index + 1}</legend>
    <label>Nome<input name="nome" required maxlength="100" value="${esc(exercise.nome || '')}"></label>
    <label>Séries<input name="series" type="number" min="1" step="1" value="${esc(exercise.series ?? 3)}" required></label>
    <label>Repetições<input name="repeticoes" value="${esc(exercise.repeticoes ?? 10)}" required></label>
    <label>Carga sugerida (kg)<input name="carga_sugerida" type="number" min="0" step="0.5" value="${exercise.carga_sugerida == null ? '' : esc(exercise.carga_sugerida)}"></label>
    <label>Descanso (segundos)<input name="tempo_descanso_seg" type="number" min="0" step="1" value="${esc(exercise.tempo_descanso_seg ?? 60)}" required></label>
    <button type="button" class="btn-out exercise-remove" data-remove-exercise>Remover exercício</button>
  </fieldset>`;
}

function abrirFormFicha(ficha = null) {
  const editando = Boolean(ficha);
  if (!editando && !state.alunos.length) {
    modal('Nova ficha', '<p>Você ainda não possui alunos vinculados. Vincule um aluno na Base de Alunos para criar fichas.</p>', () => {});
    return;
  }

  const opcoes = state.alunos.map((aluno) => `<option value="${esc(aluno.perfil_id)}">${esc(aluno.perfis?.nome_completo || 'Aluno')}</option>`).join('');
  const exerciciosIniciais = editando ? exerciciosFicha(ficha.id) : [];
  const host = modal(editando ? 'Editar ficha' : 'Nova ficha', `<form id="ficha-form">
    <label>Aluno<select name="aluno_id" required>${opcoes}</select></label>
    <label>Título da ficha<input name="titulo" required maxlength="100" placeholder="Ex.: Treino A - Peito e Tríceps"></label>
    <label>Dia da semana (opcional)<select name="dia_semana">${diaOptionsHtml(ficha?.dia_semana ?? null)}</select></label>
    <label>Ordem<input name="ordem" type="number" min="0" max="32767" step="1" required></label>
    <label class="athena-check"><input type="checkbox" name="ativa" checked> Ficha ativa</label>
    <h3>Exercícios</h3>
    <div class="exercise-rows">${exerciciosIniciais.map((item, index) => htmlExerciseRow(item, index)).join('')}</div>
    <button type="button" class="btn-out" data-add-exercise>+ Adicionar exercício</button>
    <button class="btn" type="submit">${editando ? 'Salvar alterações' : 'Criar ficha'}</button>
  </form>`, async (form, close) => {
    const campos = {
      titulo: form.elements.titulo.value.trim(),
      ativa: form.elements.ativa.checked,
      dia_semana: normalizarDia(form.elements.dia_semana.value),
      ordem: Number(form.elements.ordem.value)
    };
    const rows = [...form.querySelectorAll('.exercise-row')];
    const exerciciosEnviados = rows.map((row, index) => {
      const exercise = {
        ficha_id: editando ? ficha.id : null,
        nome: row.querySelector('[name="nome"]').value.trim(),
        series: Number(row.querySelector('[name="series"]').value),
        repeticoes: row.querySelector('[name="repeticoes"]').value.trim(),
        carga_sugerida: row.querySelector('[name="carga_sugerida"]').value === '' ? null : Number(row.querySelector('[name="carga_sugerida"]').value),
        tempo_descanso_seg: Number(row.querySelector('[name="tempo_descanso_seg"]').value),
        ordem: index + 1
      };
      if (row.dataset.id) exercise.id = row.dataset.id;
      return exercise;
    });

    let fichaId = ficha?.id;
    if (editando) {
      const { data, error } = await supabase.from('fichas_treino').update(campos).eq('id', ficha.id).eq('professor_id', state.perfil.id).select('id');
      if (error) throw error;
      if (!data?.length) throw new Error('Não foi possível alterar a ficha (sem permissão ou ficha inexistente).');
    } else {
      const { data, error } = await supabase.from('fichas_treino').insert({ ...campos, aluno_id: form.elements.aluno_id.value, professor_id: state.perfil.id }).select('id').single();
      if (error) throw error;
      fichaId = data.id;
    }

    try {
      const exerciciosNovos = [];
      for (const exercise of exerciciosEnviados) {
        const { id, ...camposExercicio } = exercise;
        if (id) {
          const { data, error } = await supabase.from('exercicios').update(camposExercicio)
            .eq('id', id).eq('ficha_id', fichaId).select('id');
          if (error) throw error;
          if (!data?.length) throw new Error(`Não foi possível atualizar o exercício "${exercise.nome}".`);
        } else {
          exerciciosNovos.push({ ...camposExercicio, ficha_id: fichaId });
        }
      }

      if (exerciciosNovos.length) {
        const { error } = await supabase.from('exercicios').insert(exerciciosNovos);
        if (error) throw error;
      }

      if (editando) {
        const idsMantidos = new Set(exerciciosEnviados.filter((item) => item.id).map((item) => item.id));
        const idsRemovidos = exerciciosIniciais.filter((item) => !idsMantidos.has(item.id)).map((item) => item.id);
        if (idsRemovidos.length) {
          const { error } = await supabase.from('exercicios').delete().in('id', idsRemovidos).eq('ficha_id', fichaId);
          if (error) {
            const motivo = error.code === '23503' ? 'Há registros de histórico vinculados a este exercício.' : error.message;
            throw new Error(`A ficha foi atualizada, mas não foi possível remover um ou mais exercícios. ${motivo}`);
          }
        }
      }
    } catch (error) {
      // Mantém a interface sincronizada mesmo se uma etapa secundária falhar após o UPDATE da ficha.
      await loadData().catch((loadError) => console.error('Falha ao atualizar a tela após erro na edição:', loadError));
      throw error;
    }

    state.selecionada = fichaId;
    close();
    await loadData();
  });

  const form = $('#ficha-form', host);
  if (editando) {
    form.elements.aluno_id.value = ficha.aluno_id;
    form.elements.aluno_id.disabled = true;
    form.elements.titulo.value = ficha.titulo;
    form.elements.ordem.value = String(ficha.ordem ?? proximaOrdem(state.fichas, ficha.aluno_id));
    form.elements.ativa.checked = Boolean(ficha.ativa);
  } else {
    const sincronizarOrdem = () => { form.elements.ordem.value = String(proximaOrdem(state.fichas, form.elements.aluno_id.value)); };
    form.elements.aluno_id.addEventListener('change', sincronizarOrdem);
    sincronizarOrdem();
  }

  const exerciseRows = $('.exercise-rows', host);
  host.addEventListener('click', (event) => {
    if (event.target.closest('[data-add-exercise]')) {
      exerciseRows.insertAdjacentHTML('beforeend', htmlExerciseRow({}, exerciseRows.children.length));
    }
    if (event.target.closest('[data-remove-exercise]')) {
      event.target.closest('.exercise-row')?.remove();
      [...exerciseRows.children].forEach((row, index) => { row.querySelector('legend').textContent = `Exercício ${index + 1}`; });
    }
  });
}

function confirmarExclusaoFicha(ficha) {
  if (!ficha) return;
  const host = modal('Excluir ficha de treino', `<form id="confirm-delete-form">
    <p>Tem certeza de que deseja excluir a ficha <strong>${esc(ficha.titulo)}</strong> de ${esc(alunoNome(ficha.aluno_id))}?</p>
    <p>Esta ação não poderá ser desfeita.</p>
    <button class="btn danger" type="submit">Excluir ficha</button>
  </form>`, async (_form, close) => {
    const { data, error } = await supabase.from('fichas_treino').delete()
      .eq('id', ficha.id)
      .eq('professor_id', state.perfil.id)
      .select('id');
    if (error) {
      if (error.code === '23503') throw new Error('Não foi possível excluir esta ficha porque existem registros vinculados no banco de dados.');
      throw error;
    }
    if (!data?.length) throw new Error('Não foi possível excluir a ficha (sem permissão ou ficha inexistente).');
    state.selecionada = null;
    close();
    await loadData();
  });
  const submit = $('#confirm-delete-form [type="submit"]', host);
  if (submit) submit.textContent = 'Excluir ficha';
}

function abrirFormExercicio() {
  const ficha = fichaSelecionada();
  if (!ficha) return;
  modal('Adicionar exercício', `<form><label>Nome<input name="nome" required maxlength="100"></label><label>Séries<input name="series" type="number" min="1" value="3" required></label><label>Repetições<input name="repeticoes" value="10" required></label><label>Carga sugerida (kg)<input name="carga_sugerida" type="number" min="0" step="0.5"></label><label>Descanso (segundos)<input name="tempo_descanso_seg" type="number" min="0" value="60" required></label><button class="btn" type="submit">Salvar</button></form>`, async (form, close) => {
    const ordem = exerciciosFicha(ficha.id).reduce((maior, item) => Math.max(maior, Number(item.ordem) || 0), 0) + 1;
    const { error } = await supabase.from('exercicios').insert({ ficha_id: ficha.id, nome: form.elements.nome.value.trim(), series: Number(form.elements.series.value), repeticoes: form.elements.repeticoes.value.trim(), carga_sugerida: form.elements.carga_sugerida.value === '' ? null : Number(form.elements.carga_sugerida.value), tempo_descanso_seg: Number(form.elements.tempo_descanso_seg.value), ordem });
    if (error) throw error;
    close(); await loadData();
  });
}

async function duplicarFicha() {
  const ficha = fichaSelecionada();
  if (!ficha) return;
  const botao = $('#duplicar');
  botao.disabled = true;
  try {
    const { data: nova, error } = await supabase.from('fichas_treino').insert({ aluno_id: ficha.aluno_id, professor_id: state.perfil.id, titulo: `${ficha.titulo} (cópia)`, ativa: false, dia_semana: ficha.dia_semana ?? null, ordem: proximaOrdem(state.fichas, ficha.aluno_id) }).select('id').single();
    if (error) throw error;
    const copias = exerciciosFicha(ficha.id).map(({ nome, series, repeticoes, ordem, tempo_descanso_seg, carga_sugerida }) => ({ ficha_id: nova.id, nome, series, repeticoes, ordem, tempo_descanso_seg, carga_sugerida }));
    if (copias.length) { const { error: exercicioError } = await supabase.from('exercicios').insert(copias); if (exercicioError) throw exercicioError; }
    state.selecionada = nova.id;
    await loadData();
  } catch (error) {
    console.error('Falha ao duplicar ficha:', error);
    alert(error.message || 'Não foi possível duplicar a ficha.');
  } finally {
    botao.disabled = !fichaSelecionada();
  }
}

$('#f-nivel').innerHTML = '<option value="">Todos os dias</option><option value="livre">Livre / Rotativo</option>' + DIAS.map((dia) => `<option value="${dia.value}">${dia.label}</option>`).join('');
$('#fichas').addEventListener('click', (event) => {
  const botao = event.target.closest('.ficha');
  if (!botao) return;
  state.selecionada = botao.dataset.id;
  renderTudo();
});
$('#nova').addEventListener('click', () => abrirFormFicha());
$('#editar').addEventListener('click', () => abrirFormFicha(fichaSelecionada()));
$('#excluir').addEventListener('click', () => confirmarExclusaoFicha(fichaSelecionada()));
$('#duplicar').addEventListener('click', duplicarFicha);
$('#add').addEventListener('click', abrirFormExercicio);
['busca-geral', 'q-fichas'].forEach((id) => $(`#${id}`).addEventListener('input', renderLista));
$('#f-nivel').addEventListener('change', renderLista);
renderDetalhe();

document.addEventListener('athena:profile-ready', async (event) => {
  state.perfil = event.detail.perfil;
  if (state.perfil.tipo_perfil !== 'professor') return;
  try { await loadData(); }
  catch (error) {
    console.error('Erro detalhado ao carregar fichas de treino:', { message: error.message, code: error.code, details: error.details, hint: error.hint, error });
    $('#fichas').innerHTML = `<li class="none">Erro ao carregar as fichas: ${esc(error.message || 'falha no banco de dados')}</li>`;
  }
});
