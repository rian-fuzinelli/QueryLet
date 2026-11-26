# Plano técnico: Spec 001, MVP da Querylet API

| | |
| --- | --- |
| **Spec** | [spec.md](spec.md) |
| **Constituição** | [1.1.1](../../.specify/memory/constitution.md) |
| **Status** | Aprovado |
| **Data** | 2026-11-26 |
| **Artefatos** | [research.md](research.md) · [data-model.md](data-model.md) · [contracts/openapi.yaml](contracts/openapi.yaml) · [quickstart.md](quickstart.md) |

## Resumo

Criar em `api/` uma API ASP.NET Core Minimal APIs, organizada em quatro módulos de Vertical Slices (`Users`, `Queries`, `Collections`, `Shares`), sobre um PostgreSQL. Login só com Google e GitHub em sessão por cookie (ADR-0008). A API guarda e devolve SQL sem tocá-lo; nada é formatado no servidor. O front-end não muda nesta spec; ele consumirá a API na spec 002.

## Contexto técnico

| Item | Escolha |
| --- | --- |
| Runtime | .NET 10 (SDK 10.0.4xx), C# 14 |
| Web | ASP.NET Core Minimal APIs, `TypedResults`, `ProblemDetails`, OpenAPI nativo (`Microsoft.AspNetCore.OpenApi`) |
| Persistência | EF Core 10 + Npgsql, PostgreSQL 17 |
| Autenticação | Cookie do ASP.NET Core + `Microsoft.AspNetCore.Authentication.Google` + `AspNet.Security.OAuth.GitHub` |
| Validação | FluentValidation por endpoint filter |
| Rate limiting | `Microsoft.AspNetCore.RateLimiting` (em memória, D-11) |
| Testes | xUnit v3, `Microsoft.AspNetCore.Mvc.Testing`, `Testcontainers.PostgreSql` |
| Não usado no MVP | Redis, SignalR (a spec não exige; ver D-11) |
| Estrutura | Solução `api/Querylet.Api.slnx`, `Directory.Build.props` (nullable, `TreatWarningsAsErrors`), `Directory.Packages.props` |

## Constitution Check (antes do design)

| Princípio | Como o plano cumpre |
| --- | --- |
| I. Privacidade por opt-in | Nenhum endpoint é chamado pelo formatador; só ações de salvar/compartilhar. Sem log de SQL ou título (D-12), teste dedicado (SC-005). Exclusão real de dados com tombstone sem conteúdo (D-07) |
| II. Stack fixa | Apenas itens da constituição 1.1.0. Pacotes de autenticação já aprovados. Nada de MediatR, Redis ou `EFCore.NamingConventions` (D-02, D-11, D-15) |
| III. Vertical Slices | Uma pasta por caso de uso; módulos só se falam por `Contracts/` e eventos (D-02, ADR-0009) |
| IV. Clean Code | `sealed`, `record` para DTOs, nullable e warnings como erros via `Directory.Build.props` |
| V. Result Pattern | Handlers retornam `Result<T>`; `ResultMappings` converte para `TypedResults`/`ProblemDetails` com `code` estável; `410` para link revogado |
| VI. FluentValidation | Validator por request, `ValidationFilter<T>` em cada endpoint; limites vindos de `QueryletLimits` |
| VII. Segurança | Todo endpoint exige sessão, exceto `GET /api/shares/{token}` e o início do login. Dona verificada em toda operação (`404` para recurso alheio). Ids UUID v4 e token de 256 bits (emenda 1.1.1). Rate limiting. Header anti-CSRF (D-05) |
| VIII. Testes | Integração com PostgreSQL real; unitários para domínio; cada slice com caminho feliz, entrada inválida e acesso de outra conta |
| IX. Gate | `dotnet build` e `dotnet test` em `api/` a cada tarefa; `npm run check` não se aplica (front intocado) |

## Estrutura de pastas

```
api/
  Querylet.Api.slnx
  Directory.Build.props
  Directory.Packages.props
  global.json
  src/Querylet.Api/
    Program.cs
    appsettings.json
    appsettings.Development.json
    Shared/
      Results/            Result.cs, Error.cs, ErrorType.cs, ResultMappings.cs
      Validation/         ValidationFilter.cs
      Http/               ClientHeaderFilter.cs, CurrentAccount.cs, EndpointExtensions.cs
      Persistence/        QueryletDbContext.cs, SnakeCaseConvention.cs, Migrations/
      Events/             IDomainEvent.cs, IDomainEventHandler.cs, DomainEventDispatcher.cs
      Paging/             Cursor.cs, Page.cs
      Options/            QueryletOptions.cs (App:Origin, PublicShareBaseUrl), QueryletLimits.cs
      Security/           TokenGenerator.cs
    Modules/
      Users/
        Domain/           Account.cs, ExternalIdentity.cs, Provider.cs, UserErrors.cs
        Persistence/      AccountConfiguration.cs, ExternalIdentityConfiguration.cs
        Authentication/   AuthenticationSetup.cs, ExternalSignInHandler.cs, GitHubVerifiedEmail.cs
        Contracts/        AccountDeleting.cs (evento), IAccountDisplayName.cs
        Features/
          SignIn/         SignInEndpoint.cs (challenge + returnUrl)
          SignOut/        SignOutEndpoint.cs
          GetMe/          Endpoint, Response, Handler
          DeleteAccount/  Endpoint, Request, Validator, Handler
        UsersModule.cs
      Queries/
        Domain/           SavedQuery.cs, FormattingPreferences.cs, Dialect.cs, QueryErrors.cs
        Persistence/      SavedQueryConfiguration.cs
        Contracts/        IQueryOwnership.cs, ISharedQueryReader.cs, QueryDeleting.cs
        Features/
          SaveQuery/      Endpoint, Request, Response, Validator, Handler
          ListQueries/
          GetQuery/
          UpdateQuery/
          DeleteQuery/
          SetQueryCollection/
        Events/           DeleteQueriesOnAccountDeleting.cs
        QueriesModule.cs
      Collections/
        Domain/           Collection.cs, CollectionErrors.cs
        Persistence/      CollectionConfiguration.cs
        Contracts/        ICollectionOwnership.cs
        Features/
          CreateCollection/
          ListCollections/
          RenameCollection/
          DeleteCollection/
        CollectionsModule.cs
      Shares/
        Domain/           Share.cs, RevocationReason.cs, ShareErrors.cs
        Persistence/      ShareConfiguration.cs
        Contracts/        IActiveShareLookup.cs
        Features/
          CreateShare/
          GetShare/
          RevokeShare/
          OpenSharedQuery/
        Events/           TombstoneOnQueryDeleting.cs, TombstoneOnAccountDeleting.cs
        SharesModule.cs
  tests/
    Querylet.Api.UnitTests/
      Queries/ Collections/ Shares/ Users/ Shared/
    Querylet.Api.IntegrationTests/
      Infrastructure/     QueryletApiFactory.cs, TestAuthHandler.cs, InMemoryLoggerProvider.cs, ApiClient.cs
      Users/ Queries/ Collections/ Shares/
      Privacy/            NoSqlInLogsTests.cs
      Contracts/          FrontendContractTests.cs
```

Cada módulo expõe `Add<Modulo>Module(IServiceCollection)` e `Map<Modulo>Module(IEndpointRouteBuilder)`; `Program.cs` só os chama.

## Decisões por componente

### Shared
- `Result<T>` / `Error(ErrorType, Code, Message)`; `ErrorType` = `Validation`, `NotFound`, `Conflict`, `Gone`, `Unauthorized`, `Forbidden`.
- `ResultMappings.ToHttp()` → `TypedResults` de sucesso ou `ProblemDetails` com `type = https://querylet.dev/problems/{code}` e extensão `code`.
- `ClientHeaderFilter` aplicado ao grupo `/api` para métodos que alteram dados (D-05).
- `CurrentAccount` lê o claim `account_id`; endpoints autenticados recebem o id por parâmetro injetado.
- `DomainEventDispatcher` chama, em ordem de registro e na mesma transação, todos os `IDomainEventHandler<T>` (D-02).
- `SnakeCaseConvention` renomeia tabelas, colunas, chaves e índices (D-15).
- `TokenGenerator.NewShareToken()` = 32 bytes `RandomNumberGenerator` em Base64URL.
- Handler global de exceções: `ProblemDetails` 500 genérico, sem mensagem interna fora de `Development`.

### Users
- `AuthenticationSetup`: cookie padrão (`__Host-querylet`, D-04), esquema `External` temporário, Google (`openid email profile`) e GitHub (`read:user user:email`). `SaveTokens = false`. `OnRedirectToLogin`/`OnRedirectToAccessDenied` → `401`/`403`. `OnValidatePrincipal` rejeita sessão de conta inexistente.
- `ExternalSignInHandler.SignInAsync(ExternalLoginInfo)`:
  1. Busca identidade por `(provider, provider_user_id)` → entra.
  2. Senão, se o e-mail vier verificado, busca outra identidade verificada com o mesmo e-mail (case-insensitive) → vincula à conta dela.
  3. Senão, cria conta + identidade.
  4. Atualiza `display_name`, `email`, `last_sign_in_at`. Emite cookie só com `account_id`.
- `SignIn`: valida `provider` e `returnUrl` (origem igual a `Querylet:App:Origin`); faz `Challenge`.
- `DeleteAccount`: exige `confirmation == "DELETE"`; despacha `AccountDeleting`; apaga a conta; faz `SignOut`.

### Queries
- `SavedQuery` encapsula invariantes: `Create(...)`, `Update(...)`, `MoveTo(collectionId)`; título já aparado; SQL intocado.
- `SaveQuery`: trava a linha da conta, confere `MaxQueriesPerAccount` (`409 query-limit-reached`), confere coleção via `ICollectionOwnership` se informada.
- `ListQueries`: keyset por `(updated_at, id)`; filtro `collection` = id ou `none`; coleção alheia → `404`.
- `UpdateQuery` e `SetQueryCollection`: `version` obrigatório; `DbUpdateConcurrencyException` → `409 version-conflict`.
- `DeleteQuery`: despacha `QueryDeleting` e apaga.
- `hasActiveShare` vem do contrato `IActiveShareLookup` publicado por `Shares/Contracts` (uma consulta por página, com a lista de ids), injetado nos handlers de leitura. `Queries` não acessa a tabela `shares` diretamente.
- `DeleteQueriesOnAccountDeleting`: apaga as consultas da conta (as `shares` já viraram tombstone antes, pela ordem de registro).
- Contratos publicados: `IQueryOwnership.IsOwnedBy(queryId, accountId)` e `ISharedQueryReader.Read(queryId)`.

### Collections
- `Collection.Create/Rename` mantém `normalized_name`.
- `CreateCollection`: trava a conta, confere `MaxCollectionsPerAccount` (`409 collection-limit-reached`); nome repetido → `409 collection-name-taken` (violação do índice único traduzida pelo handler).
- `ListCollections`: ordenada por nome, com `queryCount`.
- `DeleteCollection`: `ON DELETE SET NULL` cuida das consultas.
- Contrato publicado: `ICollectionOwnership.IsOwnedBy(collectionId, accountId)`.

### Shares
- `CreateShare`: confere dona via `IQueryOwnership`; `INSERT ... ON CONFLICT DO NOTHING` + releitura do ativo; `201` se criou, `200` se já existia.
- `GetShare` / `RevokeShare`: sobre o link ativo da consulta; sem link ativo → `404 share-not-found`.
- `OpenSharedQuery` (público, rate limited): token inexistente → `404`; tombstone → `410 share-gone`; ativo → dados via `ISharedQueryReader` e nome de exibição via contrato de `Users` (`IAccountDisplayName`).
- `TombstoneOnQueryDeleting` e `TombstoneOnAccountDeleting` (handlers de eventos).
- Contrato publicado: `IActiveShareLookup`.
- URL pública: `{Querylet:PublicShareBaseUrl}/{token}` (ex.: `https://querylet.dev/s/`), rota de tela da spec 002.

## Rastreabilidade: requisitos → componentes → testes

| Requisito | Componente | Teste principal |
| --- | --- | --- |
| FR-001 | `AuthenticationSetup`, `SignIn` | `SignInTests.Only_google_and_github_are_accepted` |
| FR-002 | `ExternalSignInHandler` | `ExternalSignInHandlerTests.First_sign_in_creates_account_without_form` |
| FR-003 | `ExternalSignInHandler`, `GitHubVerifiedEmail` | `ExternalSignInHandlerTests.Verified_same_email_links_providers`, `...Unverified_email_never_links` |
| FR-004 | `SignOut` | `SignOutTests.Session_is_rejected_after_sign_out` |
| FR-005 | Grupo `/api` com `RequireAuthorization` | `AuthorizationTests.Every_endpoint_except_share_requires_session` (varre o mapa de endpoints) |
| FR-006 | `DeleteAccount` + handlers de eventos | `DeleteAccountTests.Removes_everything_and_links_answer_410` |
| FR-010, FR-011 | `SaveQuery` + validator | `SaveQueryTests.Saves_all_fields`, `...Rejects_unknown_dialect_and_preferences` |
| FR-012 | `SavedQuery` | `SaveQueryTests.Sql_round_trips_byte_for_byte` (acentos, emoji, `\r\n`, tamanho máximo) |
| FR-013 | `ListQueries` | `ListQueriesTests.Orders_by_update_and_pages_with_cursor` |
| FR-014 | `GetQuery`, `UpdateQuery`, `DeleteQuery` | `GetQueryTests`, `UpdateQueryTests`, `DeleteQueryTests` |
| FR-015 | `SavedQuery` + `TimeProvider` | `SavedQueryTests.Update_changes_updated_at_only` (unitário, `FakeTimeProvider`) |
| FR-016, FR-017 | Validators | `SaveQueryValidatorTests` (limites exatos: 120/121, 200.000/200.001, só espaços) |
| FR-020, FR-021 | `CreateShare` | `CreateShareTests.Returns_same_link_when_active`, `...Concurrent_requests_get_one_link` |
| FR-022 | `Share` (sem expiração) | `ShareTests.Active_share_has_no_expiry` |
| FR-023 | `OpenSharedQuery` | `OpenSharedQueryTests.Shows_latest_version_without_private_data` |
| FR-024 | `RevokeShare` | `RevokeShareTests.Revoked_link_answers_410_and_new_link_differs` |
| FR-025 | `OpenSharedQuery` | `OpenSharedQueryTests.Unknown_404_revoked_410` |
| FR-026 | `GetShare`, `hasActiveShare` | `GetShareTests`, `GetQueryTests.Reports_active_share` |
| FR-030 | Slices de Collections | `CreateCollectionTests`, `RenameCollectionTests`, `ListCollectionsTests`, `DeleteCollectionTests` |
| FR-031 | Validator + índice único | `CreateCollectionTests.Name_is_unique_ignoring_case` |
| FR-032, FR-033 | `SetQueryCollection` | `SetQueryCollectionTests.Moves_and_removes`, `...Other_account_collection_is_404` |
| FR-034 | FK `SET NULL` | `DeleteCollectionTests.Keeps_queries_without_collection` |
| FR-035 | `ListQueries` com filtro | `ListQueriesTests.Filters_by_collection_and_none` |
| FR-040 | `SaveQuery`, `CreateCollection` | `LimitsTests.Query_and_collection_limits_with_clear_message` (limites baixos via Options no teste) |
| NFR-001 | Arquitetura (front intocado) | Revisão; `npm run check` continua verde |
| NFR-002 / SC-005 | D-12 | `NoSqlInLogsTests.Suite_never_logs_sql_or_titles` |
| NFR-003 / SC-004 | Exclusões e tombstones | `DeleteAccountTests.No_personal_data_left` (consulta direta ao banco) |
| NFR-004 / SC-002 | Verificação de dona | `OwnershipTests` (teoria sobre todas as rotas com id, conta B tentando recurso da conta A) |
| NFR-005 | `TokenGenerator` | `TokenGeneratorTests.Has_256_bits_and_is_url_safe` |
| NFR-006 | Rate limiter | `RateLimitTests.Share_endpoint_answers_429_after_limit` |
| NFR-007 | `ResultMappings` | `ProblemDetailsTests.Every_error_has_stable_code` |
| NFR-008 | `AuthenticationSetup` (`SaveTokens = false`) | `ExternalSignInHandlerTests.Stores_only_id_name_email` |
| SC-001 | — | `SaveQueryTests.Sql_round_trips_byte_for_byte` |
| SC-003 | `RevokeShare` | `RevokeShareTests` |
| SC-006, SC-007 | — | Verificação manual no quickstart (login real) e medição local com 1.000 consultas |

## Edge cases → resposta

| Caso | Resposta |
| --- | --- |
| SQL vazio, só espaços, > 200.000 | `400 validation` |
| Título vazio, só espaços, > 120 | `400 validation` |
| Dialeto ou preferência inválidos | `400 validation` com o campo em `errors` |
| Consulta ou coleção inexistente ou alheia | `404 query-not-found` / `collection-not-found` |
| Link que nunca existiu | `404 share-not-found` |
| Link revogado, de consulta apagada, de conta excluída | `410 share-gone` |
| Nome de coleção repetido | `409 collection-name-taken` |
| Coleção alheia ao mover consulta | `404 collection-not-found` |
| Alteração concorrente | `409 version-conflict` |
| Pedidos simultâneos de link | O mesmo link para os dois (`201` e `200`) |
| Limites atingidos | `409 query-limit-reached` / `collection-limit-reached` |
| Sem sessão | `401 unauthorized` |
| Sem header anti-CSRF | `400 csrf-header-missing` |
| Login cancelado ou negado | Redirect para o app com `?signin=cancelled`; nenhuma conta criada |
| Provedor sem e-mail | Conta criada sem e-mail; sem unificação |
| Excesso de requisições | `429 rate-limited` |

## Contrato front ↔ API

`FrontendContractTests` lê `src/features/sql-formatter/dialects.ts` e `preferences.ts` do repositório e compara, por expressão regular sobre as uniões de tipos e chaves do registro, com os valores aceitos pela API (`Dialect`, `FormattingPreferences`). Se alguém adicionar um dialeto só de um lado, o teste falha (constituição, restrições técnicas).

## Estratégia de testes

- **Unitários** (`Querylet.Api.UnitTests`): entidades (`SavedQuery`, `Collection`, `Share`, `Account`), validators, `Cursor`, `TokenGenerator`, `ResultMappings`, com `FakeTimeProvider`.
- **Integração** (`Querylet.Api.IntegrationTests`): `QueryletApiFactory : WebApplicationFactory<Program>, IAsyncLifetime` com `PostgreSqlContainer` (imagem `postgres:17-alpine`), migrations aplicadas em `InitializeAsync`, banco limpo entre testes por `TRUNCATE ... CASCADE`. Autenticação pelo esquema `Test` (header `X-Test-Account`), D-13. `InMemoryLoggerProvider` coleta logs de toda a execução.
- **Mínimo por slice:** caminho feliz, entrada inválida e acesso por outra conta (constituição VIII).
- **Gate:** `dotnet build` (zero warnings) e `dotnet test` em `api/`. Pré-requisito: Docker em execução.
- **CI:** novo job `api` em `.github/workflows/ci.yml` com `actions/setup-dotnet` e os mesmos comandos; o job do front continua igual.

## Configuração

| Chave | Exemplo | Validação |
| --- | --- | --- |
| `ConnectionStrings:Querylet` | `Host=localhost;Database=querylet;...` | obrigatório |
| `Querylet:App:Origin` | `https://querylet.dev` | URL absoluta |
| `Querylet:PublicShareBaseUrl` | `https://querylet.dev/s/` | URL absoluta terminando em `/` |
| `Querylet:Limits:*` | ver D-10 | positivos |
| `Authentication:Google:ClientId/ClientSecret` | user-secrets | obrigatórios fora de testes |
| `Authentication:GitHub:ClientId/ClientSecret` | user-secrets | obrigatórios fora de testes |

Segredos só por `dotnet user-secrets` em desenvolvimento e variáveis de ambiente em produção; nunca em `appsettings*.json`.

## Riscos

| Risco | Mitigação |
| --- | --- |
| Docker ausente na máquina de desenvolvimento quebra o gate | Quickstart verifica Docker antes; o agente para e avisa |
| Chaves de Data Protection em memória invalidam sessões a cada deploy e não funcionam com várias instâncias | MVP com uma instância e chaves persistidas em volume (`PersistKeysToFileSystem`); várias instâncias pedem emenda (ex.: chaves no PostgreSQL) |
| Cookie não funciona se app e API ficarem em sites diferentes | Restrição do ADR-0008, registrada no quickstart e na configuração de CORS |
| Unificação por e-mail permitir tomada de conta | Só e-mails verificados nos dois lados (D-04); testes negativos |
| `xmin` muda com `VACUUM FULL` | Só gera conflito falso raro; cliente relê e tenta de novo |
| Teste do contrato com o front por regex quebrar com refatoração do TS | Falha alta e clara; ajustar o teste junto com a mudança |

## Complexidade justificada

| Desvio | Por quê | Alternativa mais simples rejeitada |
| --- | --- | --- |
| `Shares` publica `IActiveShareLookup` lido por `Queries` | `hasActiveShare` na lista evita uma chamada por item no front | Juntar dados no front (N chamadas) |

## Constitution Check (depois do design)

| Princípio | Resultado |
| --- | --- |
| I | ✅ Sem SQL em logs, exclusão real, opt-in preservado |
| II | ✅ Sem tecnologia fora da 1.1.0 |
| III | ✅ Comunicação só por `Contracts/` e eventos; `Shared/` sem regra de negócio |
| IV | ✅ |
| V | ✅ Todos os erros da spec têm `code` e status |
| VI | ✅ Todos os requests têm validator |
| VII | ✅ Com a emenda 1.1.1 (ids UUID v4, token de 256 bits) |
| VIII | ✅ Todos os FR e NFR têm teste; SC-006/007 verificados manualmente |
| IX | ✅ Gate definido; CI ganha o job `api` |

Sem pendências: emenda 1.1.1 aprovada em 2026-11-26.
