# Plano técnico: Spec 002, integração do app web com a API

| | |
| --- | --- |
| **Spec** | [spec.md](spec.md) |
| **Contrato da API** | [openapi.yaml](../001-api-mvp/contracts/openapi.yaml) |
| **Gate** | `npm run check` (typecheck, lint, test, build). A API não muda nesta spec |

## Decisões

- **Sem biblioteca nova.** `fetch`, React 19 e os hooks do projeto. Sem React Query nem router: são duas ou três telas e estado simples (constituição do front: dependências mínimas, CONTRIBUTING).
- **Cliente HTTP único** em `src/features/api/` (sem React). Devolve `Result` simples (`{ ok: true, data } | { ok: false, error }`) e nunca lança por erro de domínio. Erros seguem o Problem Details da API (`code`, `detail`, `errors`).
- **Estado de sessão** em `src/features/account/` (`useAccount`), carregando `GET /api/me` uma vez ao abrir. Falha de rede = sem sessão (FR-101).
- **Código sob demanda** (NFR-104): "Minhas consultas", compartilhamento e exclusão de conta entram por `React.lazy` / `import()`; só o cabeçalho com "Entrar" e o botão "Salvar" ficam no pacote principal.
- **Página `/s/{token}`:** terceira entrada Vite (`s/index.html` + `src/share/`), sem login, sem CodeMirror de edição (leitura apenas, com o mesmo realce). "Abrir no formatador" grava o rascunho em `localStorage` (mesma chave do app) e navega para `/app/`.
- **Configuração:** `VITE_API_BASE_URL` (padrão `http://localhost:5080` em dev). Em produção, vazio significa mesma origem (`/api`).
- **Textos em inglês**, como o resto do app.

## Contrato interno (todos os pacotes dependem disto)

`src/features/api/types.ts`: tipos do contrato (`Account`, `Dialect`, `FormattingPreferences`, `Query`, `QuerySummary`, `QueryPage`, `Collection`, `ShareLink`, `SharedQuery`, `ApiError`).

`src/features/api/client.ts`:

```ts
type ApiResult<T> = { ok: true; data: T } | { ok: false; error: ApiError }
interface ApiError { status: number; code: string; message: string; fields?: Record<string, string[]>; network?: boolean }

getMe(): Promise<ApiResult<Account>>
signOut(): Promise<ApiResult<void>>
deleteAccount(confirmation: string): Promise<ApiResult<void>>
signInUrl(provider: 'google' | 'github', returnUrl?: string): string

saveQuery(input: SaveQueryInput): Promise<ApiResult<Query>>
getQuery(id: string): Promise<ApiResult<Query>>
updateQuery(id: string, input: SaveQueryInput & { version: number }): Promise<ApiResult<Query>>
deleteQuery(id: string): Promise<ApiResult<void>>
listQueries(opts: { collection?: string | 'none'; cursor?: string; limit?: number }): Promise<ApiResult<QueryPage>>
setQueryCollection(id: string, collectionId: string | null, version: number): Promise<ApiResult<Query>>

listCollections(): Promise<ApiResult<{ items: Collection[] }>>
createCollection(name: string): Promise<ApiResult<Collection>>
renameCollection(id: string, name: string, version: number): Promise<ApiResult<Collection>>
deleteCollection(id: string): Promise<ApiResult<void>>

createShare(queryId: string): Promise<ApiResult<ShareLink>>
getShare(queryId: string): Promise<ApiResult<ShareLink>>
revokeShare(queryId: string): Promise<ApiResult<void>>
getSharedQuery(token: string): Promise<ApiResult<SharedQuery>>   // public
```

`src/features/account/useAccount.tsx`: contexto `AccountProvider` + `useAccount()` → `{ status: 'loading' | 'signedOut' | 'signedIn' | 'unavailable'; account?: Account; signIn(provider); signOut(); refresh(); markSignedOut() }`.

## Pacotes de trabalho (dono dos arquivos)

| Pacote | Entrega | Arquivos que possui | Depende de |
| --- | --- | --- | --- |
| **A. Fundação** | Tipos, cliente, `AccountProvider`, menu "Entrar/conta" no cabeçalho, aviso `?signin=cancelled`, exclusão de conta | `src/features/api/**`, `src/features/account/**`, `src/components/layout/AccountMenu.tsx`, testes `tests/api-client.test.ts`, `tests/account.test.tsx` | nada |
| **B. Página compartilhada** | `/s/{token}` pública | `s/index.html`, `src/share/**`, `tests/share-page.test.tsx` | nada (usa `fetch` próprio só para `GET /api/shares/{token}`) |
| **C. Salvar e minhas consultas** | Botão Salvar, diálogo de título, gaveta "Minhas consultas" com paginação, abrir, apagar, conflito de versão | `src/features/saved-queries/**`, `tests/saved-queries.test.tsx` | A |
| **D. Compartilhar e coleções** | Painel de compartilhamento, filtros e gestão de coleções, mover consulta | `src/features/sharing/**`, `src/features/collections/**`, `tests/sharing.test.tsx`, `tests/collections.test.tsx` | A |
| **Integração (eu)** | Ligar tudo em `App.tsx`, `Header.tsx`, `Toolbar.tsx`, `vite.config.ts`, `.env.example`, README, CI | os arquivos compartilhados | A–D |

Regra: cada agente só edita os arquivos do seu pacote. Arquivos compartilhados (`App.tsx`, `Header.tsx`, `Toolbar.tsx`, `vite.config.ts`, `package.json`, `src/styles/index.css`) ficam para a integração; se um pacote precisar de uma mudança neles, descreve no relatório.

## Constitution check (front)

CONTRIBUTING: lógica fora dos componentes (`features/`), sem dependência nova, nunca perder o input, testes por mudança de comportamento, sistema visual existente, texto honesto. Todos cumpridos pelo plano. A constituição da API (`.specify/memory/constitution.md`) não rege `src/`.

## Riscos

- **Cookie entre portas em dev:** `localhost:5173` e `localhost:5080` são o mesmo site, então `SameSite=Lax` funciona; CORS da API só aceita `http://localhost:5173` (já configurado em `appsettings.Development.json`).
- **Cookie `__Host-` exige `Secure`:** navegadores tratam `localhost` como contexto seguro; se algum não tratar, usar `https` local (documentar no README).
- **Conflito de arquivos entre agentes:** mitigado pela tabela de donos acima.
