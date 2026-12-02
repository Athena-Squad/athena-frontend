# CLAUDE.md — Athena Fitness Platform (athena-frontend)

## 1. Visão Geral & Stack
Plataforma web de gestão de treinos para Personal Trainers e Alunos.
- **Front-end:** HTML5, CSS3 modular (`css/`), JavaScript ES6+ Modules (`js/`), sem frameworks ou bundlers.
- **Backend / BaaS:** Supabase (`@supabase/supabase-js` v2 via CDN), PostgreSQL, Supabase Auth e Row Level Security (RLS).
- **Ambiente:** Windows 11 + Live Server (`http://127.0.0.1:5500`).

## 2. Arquitetura de Arquivos
- `index.html`: Login com validação de papel (`Professor` vs `Aluno`).
- `cadastro.html`: Cadastro público exclusivo para alunos (`tipo_perfil = 'aluno'`).
- `pages/base-alunos.html`: Dashboard do Personal Trainer (KPIs, Base de Alunos, Fichas, Modais).
- `pages/painel-aluno.html`: Área do aluno autenticado.
- `pages/fichas-treino.html` / `pages/progresso.html`: Gestão de fichas e evolução.
- `js/supabase-client.js`: Instância única do cliente Supabase.
- `js/profile-menu.js`: Proteção de sessão e redirecionamento por `tipo_perfil`.
- `js/profile-menu.js`: Saudação dinâmica, badge de cargo (`Personal Trainer` / `Aluno`), sino de notificações e logout.
- `js/base-alunos.js`: CRUD, KPIs reais, busca global com debounce e modais do professor.

## 3. Esquema do Banco (Supabase / PostgreSQL)
- `perfis` (`id`, `auth_id`, `nome_completo`, `email`, `telefone`, `tipo_perfil`: `'professor' | 'aluno'`)
- `professores` (`id`, `perfil_id`, `especialidade`, `cref`)
- `alunos` (`id`, `perfil_id`, `professor_id` nullable, `tipo_perfil`, `objetivo`, `nivel`, `ativo`)
- `fichas_treino` (`id`, `aluno_id`, `professor_id`, `titulo`, `descricao`, `ativa`, `criado_em`)
- `exercicios` (`id`, `ficha_id`, `nome`, `series`, `repeticoes`, `carga_sugerida`, `tempo_descanso_seg`, `ordem`)
- `historico_execucoes` (`id`, `aluno_id`, `ficha_id`, `exercicio_id`, `data_execucao`, `concluido`)

## 4. Invariantes de Segurança & Banco (NUNCA VIOLAR)
1. **Zero Recursão em RLS:** Policies em `public.perfis` NUNCA devem consultar `alunos` ou `professores` diretamente. Usar sempre funções `SECURITY DEFINER` com `SET row_security = off` (`meu_perfil_id()`, `sou_professor()`, `ids_perfis_visiveis_professor()`).
2. **Privilégios Explícitos:** Toda nova tabela ou coluna exposta ao front-end exige `GRANT SELECT, INSERT, UPDATE` explícito para `authenticated` além da policy RLS.
3. **Provisionamento via Trigger:** O `signUp` envia `nome_completo` e `tipo_perfil` em `options.data`; a trigger `provision_auth_user` cria `public.perfis`. Nunca confiar em `localStorage` para autorização.
4. **Joins PostgREST:** Desambiguar chaves estrangeiras explicitamente nas queries `.select()` quando houver múltiplas relações com `perfis`.

## 5. Regras de Código, UI & Encoding
- **Encoding:** Salvar TODOS os arquivos `.html`, `.css` e `.js` estritamente em **UTF-8 sem BOM**. Garantir `<meta charset="UTF-8">` como primeira tag dentro de `<head>`. Nunca introduzir caracteres corrompidos (*mojibake*).
- **Escopo Cirúrgico:** Alterar apenas os arquivos e funções estritamente necessários. Não renomear IDs/classes HTML nem refatorar CSS global sem solicitação.
- **Idioma & Git:** UI em Português (Brasil) com acentuação correta; commits seguindo Conventional Commits (`feat:`, `fix:`, `refactor:`, `chore:`).

## 6. Protocolo de Orquestração (Claude Code + Codex + Skills)
- **Skills Ativas:** Aplicar `supabase` e `supabase-postgres-best-practices` em tarefas de banco/Auth/RLS; `karpathy-guidelines` em toda edição de código; `webapp-testing` para validação ponta a ponta da interface.
- **Claude Code (Arquiteto & Auditor):** Projeta arquitetura, escreve SQL/RLS, audita segurança e revisa diffs antes do commit.
- **Codex (Executor Cirúrgico):** Implementa alterações pontuais de HTML/CSS/JS seguindo o plano aprovado.
- **Hand-off Seguro:** Sempre conferir `git status` e `git diff` antes de alternar entre agentes.