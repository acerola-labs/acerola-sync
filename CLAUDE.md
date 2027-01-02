# Acerola Sync — regras do projeto

Sincroniza o que você assiste e lê com o AniList: extensão (Svelte + WXT), servidor Rust e Postgres.

## Regra core: mensagem de tag 🔒

Vale para toda tag deste repositório, sem exceção e sem desvio.

- A mensagem é **exatamente** `Versão X.Y.Z: <o que muda, numa frase>`, em português, para quem usa:
  `git tag -a v1.4.2 -m "Versão 1.4.2: cards clicáveis e o logo de cada app"`.
- `X.Y.Z` é o número da tag, e nada entre ele e os dois pontos.
- Nunca `[tipo](local): …`: esse formato é do commit de merge (`[merge](local): Versão X.Y.Z`), não
  da tag.

## Regra core: fluxo git 🔒

Vale para todo commit, branch, push e PR deste repositório, sem exceção e sem desvio.

- **Worktree sempre**: nada é salvo na pasta principal do projeto. Todo trabalho nasce em
  `git worktree add ../<repo>-<nome> -b feature/<nome> origin/develop`.
- **100% via PR**: `main` e `develop` não recebem commit, merge nem push direto. Tudo entra por
  pull request com base `develop`; título no mesmo formato do commit, `[tipo](local): Mensagem`.
- **Depois do merge**: apague a worktree e a branch (`git worktree remove`, `git branch -d`).
- **Imposto por código**: `scripts/git/branch-guard.sh` e `scripts/git/commit-msg.mjs`, pelo
  lefthook, bloqueiam o que fugir disso. Nunca use `--no-verify`: se bloquear, corrija a causa.

## Padrão Acerola — REGRA OBRIGATÓRIA

Antes de mexer, carregue a skill certa e siga-a:

| Vai mexer em | Skill |
|---|---|
| tela, componente, cor, fonte, ícone, toast, aviso, peça de marca | `acerola-design` |
| nome, pasta, rota, banco, texto de tela, i18n, camada, licença | `acerola-project` |
| commit, branch, PR, issue, workflow, release | `acerola-git` |

- **Tudo que o usuário não vê é em inglês**: pastas, arquivos, rotas, identificadores, chaves,
  tabelas, colunas, modelos, logs e comentários de código.
- **i18n obrigatório**: nenhum texto de tela no código; chave em inglês e aninhada por assunto,
  sem `_`/`-` emendando contexto (`acerola-sync/extension/svelte/messages/{pt-br,en}.json`).
- Commit `[tipo](local): Mensagem`; locais em `acerola.config.json` (`commit.scopes`).
- **Só três branches vivas: `main`, `develop` e a de trabalho.** Juntou, apaga (local e remota).
  Outra branch só fica se quem administra pedir de forma específica.
- `node scripts/design/check-design.mjs` e `node scripts/i18n/check-i18n.mjs` precisam passar
  (hooks do Claude, `pre-commit` do lefthook e CI). Exceção de design só com
  `design-allow: <motivo>` na linha.
- Licença MPL-2.0.

## Deste projeto

- Arquitetura e decisões: `docs/architecture.md`. Extensão: `docs/extension.md`.
- Server (Rust): SQL só em `data/repositories`, cada repositório com o seu `mod tests`; `cmd/` não
  tem regra de negócio.
- Extensão: todo componente em `lib/components/acerola-<nome>/` tem `.svelte` + `.test.ts` +
  `.stories.svelte`.
- Nada de request desnecessário ao AniList: tela lê do espelho (Postgres); query leve na
  lista/busca; detalhe só uma vez por obra.
- Nada de consulta periódica ao Postgres: o worker decide em memória
  (`core/workers/scheduler_state.rs`) e só vai ao banco quando um sync vence ou há pendência.
  Quem muda agenda, intervalo, início de sync ou pendência atualiza o `state.scheduler`.
- Datas guardadas em UTC; a tela mostra no horário de Brasília.
- Cores do tema em `theme/colors/catppuccin.css`, cópia exata do acerola-reader (só claro/escuro);
  raio e sombra em `theme/tokens.css`. Fora do Tailwind (aviso em shadow DOM no site), injete o
  `catppuccin.css` e use `var(--success)` etc., como em `lib/tracking/toast.ts`.
- Animação com as actions de `lib/utils/motion.utils.ts` (GSAP): `staggerIn`, `revealIn`,
  `countUp`, `pop`, `spinWhile`.
- Componente que mede tamanho ou posição (indicador, rolagem, fade) precisa de um caso em
  `extension/tests/e2e/visual.spec.ts`: o jsdom dos unitários não mede layout.
- Lista com `{#each … (chave)}`: a chave nunca repete (dado do AniList repete).

## Desvios do padrão

- **Tags por app**: `extension/vX.Y.Z` e `server/vX.Y.Z` (pré-versão `-rc.N`), em vez de uma
  `vX.Y.Z` por repositório: os dois apps têm versões próprias. A tag continua sendo a única coisa
  que publica e precisa estar na `main`.
- **Versão por app, release do GitHub só da extensão**: a versão entra na `release/X.Y.Z` com
  `node scripts/release/bump.mjs <extension|server> X.Y.Z`, e nenhum workflow faz commit; cada tag
  confere a versão contra o manifesto. Só a extensão (que se baixa) tem release do GitHub, com o
  título `Versão X.Y.Z` e o texto da seção `## X.Y.Z · data` de `acerola-sync/extension/RELEASE.md`,
  com a instalação (`.github/release/extension.md`) embaixo. O server sai como imagem
  (`ghcr.io/acerola-labs/acerola-sync-server`, workflow `server-release.yml` na tag `server/vX.Y.Z`); o
  deploy é do repo `acerola-labs/acerola-gitops` (Argo CD no k3s).
- **Pastas**: os apps moram em `acerola-sync/extension/` e `acerola-sync/server/`; o local de
  commit do server é `backend`, não `server`, para manter o histórico.
- **Páginas sem roteador**: cada tela é uma pasta em `svelte/src/routes/<tela>/`, como no
  acerola-reader, mas o arquivo é `page.svelte` (e `layout.svelte` na raiz), sem o `+`: o WXT não
  tem o roteador do SvelteKit, e quem troca de tela é o `layout.svelte`. Teste em
  `__tests__/<tela>-page.test.ts`; componente só daquela tela em `components/acerola-<tela>-<nome>`,
  com `.svelte` + `.test.ts` + `.stories.svelte`. Import por `$lib/*` em vez de `#lib/*`.
- **Pasta no lugar de prefixo**: dois ou mais arquivos irmãos sobre o mesmo assunto viram uma pasta
  com o nome do assunto. Em Rust o arquivo perde o prefixo e o `mod.rs` só declara e reexporta;
  componente mantém o nome inteiro.
- **Migrations** (`server/src/infra/db/migrations/`) ficam com os comentários em português: mudar o
  arquivo muda o checksum e o sqlx recusa o banco que já aplicou a versão antiga.
- **`catppuccin.css`** fica com o comentário original: é cópia exata do acerola-reader.
- **Actions fixadas por SHA, só da GitHub**: a organização `acerola-labs` exige SHA e só libera
  actions da GitHub (`actions/*`). Escreva `uses: actions/x@<sha> # vN`; o Dependabot atualiza o
  SHA. Toolchain do Rust pelo `rustup` do runner, cache com `actions/cache`, Release com `gh`.
