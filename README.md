# Athena — Plataforma de acompanhamento de treinos

Aplicação web para personal trainers gerenciarem alunos e fichas de treino e para alunos consultarem seus treinos, registrarem execuções e acompanharem a evolução.

## Visão geral

O Athena é um front-end estático construído com HTML, CSS e JavaScript nativo. As páginas usam módulos ES e se conectam diretamente ao Supabase, que fornece autenticação e acesso aos dados em PostgreSQL. Não há framework, bundler ou servidor de API próprio neste repositório.

## Funcionalidades disponíveis

- Login com validação do perfil selecionado (professor ou aluno) e redirecionamento para a área correspondente.
- Cadastro de alunos, incluindo objetivo principal.
- Área do personal trainer para consultar e gerenciar alunos e fichas de treino.
- Organização de fichas por dia, com exercícios, séries, repetições, carga sugerida e descanso.
- Painel do aluno para consultar fichas e registrar execuções.
- Visão de progresso baseada nos dados de treino registrados.
- Menu de perfil, verificação de sessão e saída da conta.

## Arquitetura

```text
Páginas HTML
  ├── CSS por tela e componentes compartilhados
  └── Módulos JavaScript por fluxo
        ├── api.js                 Operações compartilhadas de autenticação e dados
        ├── supabase-client.js     Cliente Supabase
        ├── ficha-dia.js           Regras compartilhadas de ordenação e dias
        └── módulos de cada tela   Consultas e interações específicas
                    │
                    ▼
          Supabase Auth + PostgreSQL
          Acesso aos dados via RLS
```

As páginas e seus módulos são:

| Caminho | Responsabilidade |
| --- | --- |
| `index.html` | Login e seleção do tipo de perfil |
| `cadastro.html` | Cadastro público de alunos |
| `pages/base-alunos.html` | Área do personal trainer e base de alunos |
| `pages/fichas-treino.html` | Criação e gestão de fichas e exercícios |
| `pages/painel-aluno.html` | Área do aluno e registro de execução |
| `pages/progresso.html` | Consulta da evolução de treinos |

### Organização do repositório

```text
.
├── assets/                 Imagens e recursos da aplicação
├── css/                    Folhas de estilo por página e componente
├── interface/              Referências visuais das telas
├── js/                     Módulos ES da aplicação
├── pages/                  Páginas autenticadas
├── cadastro.html           Cadastro de aluno
├── index.html              Login
└── README.md
```

### Integração com o Supabase

`js/supabase-client.js` cria a instância compartilhada do Supabase JS v2, carregado como módulo ES via CDN. `js/api.js` concentra operações reutilizadas, enquanto os módulos de tela consultam o banco para os fluxos específicos.

O front-end utiliza as tabelas `perfis`, `professores`, `alunos`, `fichas_treino`, `exercicios` e `historico_execucoes`. A autenticação é feita pelo Supabase Auth; o isolamento de acesso aos registros depende das políticas RLS configuradas no projeto Supabase.

O cliente usa uma chave pública `anon` no navegador. Ela não deve ser tratada como segredo: a proteção dos dados precisa ser feita com RLS. Nunca coloque uma chave `service_role` ou outro segredo privilegiado no front-end.

## Requisitos

- Git, para clonar o repositório.
- Um servidor HTTP local que sirva os arquivos estáticos. O projeto não possui `package.json` nem etapa de compilação.
- Acesso ao projeto Supabase configurado em `js/supabase-client.js`.

Não abra `index.html` diretamente pelo sistema de arquivos (`file://`): os módulos ES e as chamadas remotas precisam ser servidos por HTTP.

## Executar localmente

Clone o repositório e entre na pasta:

```bash
git clone https://github.com/athena-squad/athena-frontend.git
cd athena-frontend
```

Inicie um servidor estático na raiz do projeto. Por exemplo, com Python:

```bash
python -m http.server 5500
```

Abra [http://localhost:5500](http://localhost:5500). Também é possível usar a extensão Live Server do VS Code.

Para conectar outro projeto Supabase, atualize a URL e a chave pública `anon` em `js/supabase-client.js`. O banco precisa ter as tabelas e políticas de acesso esperadas pelo front-end. As migrações e a configuração do banco não estão versionadas neste repositório.

## Desenvolvimento

- Preserve a estrutura de módulos ES e sirva o projeto por HTTP durante o desenvolvimento.
- Mantenha textos da interface em português do Brasil e arquivos em UTF-8.
- Ao alterar consultas ou fluxos que acessam o Supabase, confira os nomes de tabelas, colunas e relacionamentos usados pelo front-end e as políticas RLS correspondentes.
- Não exponha credenciais privilegiadas no código entregue ao navegador.

## Contribuições

Contribuições podem ser feitas por meio de branches e pull requests. Descreva o objetivo da mudança, as páginas afetadas e as verificações realizadas. Para mudanças de banco, inclua também a migração e as políticas necessárias no repositório responsável pela configuração do Supabase.
