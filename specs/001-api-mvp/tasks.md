# Tarefas: Spec 001, MVP da Querylet API

| | |
| --- | --- |
| **Spec** | [spec.md](spec.md) |
| **Plano** | [plan.md](plan.md) · [data-model.md](data-model.md) · [contracts/openapi.yaml](contracts/openapi.yaml) · [quickstart.md](quickstart.md) |
| **Constituição** | [1.1.1](../../.specify/memory/constitution.md) |
| **Data** | 2026-11-26 |

**Convenções**
- `A/` = `api/src/Querylet.Api/`, `U/` = `api/tests/Querylet.Api.UnitTests/`, `I/` = `api/tests/Querylet.Api.IntegrationTests/`.
- **Gate (toda tarefa):** em `api/`, `dotnet build` sem erros e sem warnings, e `dotnet test` verde (princípio IX). Pré-requisito: Docker rodando a partir da T017.
- `[P]`: pode rodar em paralelo com as outras `[P]` do mesmo bloco (arquivos distintos, sem dependência entre si).
- "Pronto quando" é o critério verificável além do gate.

## Fase 1: Setup

- [x] T001 Criar `api/global.json` (SDK 10.0.4xx), `api/Querylet.Api.slnx`, `api/Directory.Build.props` (`Nullable`, `TreatWarningsAsErrors`, `ImplicitUsings`, `LangVersion` 14) e `api/Directory.Packages.props` com as versões de todos os pacotes do plano — `api/*`. Pronto quando: `dotnet build` da solução vazia passa.
- [x] T002 Criar o projeto web com `Program.cs` mínimo e `GET /health` → `200` — `A/Querylet.Api.csproj`, `A/Program.cs`, `A/appsettings.json`, `A/appsettings.Development.json`. Pronto quando: `dotnet run` responde em `/health`.
- [x] T003 [P] Criar o projeto de testes unitários (xUnit v3, referência à API) com um teste de fumaça — `U/Querylet.Api.UnitTests.csproj`, `U/SmokeTests.cs`.
- [x] T004 [P] Criar o projeto de testes de integração (xUnit v3, `Microsoft.AspNetCore.Mvc.Testing`, `Testcontainers.PostgreSql`) — `I/Querylet.Api.IntegrationTests.csproj`.
- [x] T005 [P] Adicionar manifesto de ferramentas com `dotnet-ef` — `api/.config/dotnet-tools.json`. Pronto quando: `dotnet tool restore` e `dotnet ef --version` funcionam.
- [x] T006 Adicionar o job `api` no CI (`actions/setup-dotnet`, `dotnet build`, `dotnet test`) sem alterar o job do front — `.github/workflows/ci.yml`. Pronto quando: o YAML é válido e o job do front segue igual (`npm run check` verde).

## Fase 2: Fundação

- [x] T007 Escrever testes e implementar `Result`, `Result<T>`, `Error` e `ErrorType` (`Validation`, `NotFound`, `Conflict`, `Gone`, `Unauthorized`, `Forbidden`) — `A/Shared/Results/*.cs`, `U/Shared/ResultTests.cs`.
- [x] T008 Escrever testes e implementar `ResultMappings.ToHttp()` → `TypedResults` / `ProblemDetails` com `type = https://querylet.dev/problems/{code}` e extensão `code` — `A/Shared/Results/ResultMappings.cs`, `U/Shared/ResultMappingsTests.cs`. Pronto quando: cada `ErrorType` gera o status do contrato (400, 404, 409, 410, 401, 403).
- [x] T009 Escrever testes e implementar `ValidationFilter<T>` (FluentValidation, devolve `400 validation` com `errors` por campo) — `A/Shared/Validation/ValidationFilter.cs`, `U/Shared/ValidationFilterTests.cs`.
- [x] T010 [P] Escrever testes e implementar `Cursor` (Base64URL de `updated_at` + `id`, rejeita valor malformado) e `Page<T>` — `A/Shared/Paging/*.cs`, `U/Shared/CursorTests.cs`.
- [x] T011 [P] Escrever testes e implementar `TokenGenerator.NewShareToken()` (32 bytes, Base64URL, 43 caracteres) — `A/Shared/Security/TokenGenerator.cs`, `U/Shared/TokenGeneratorTests.cs` (NFR-005).
- [x] T012 [P] Escrever testes e implementar `QueryletOptions` (`App:Origin`, `PublicShareBaseUrl`) e `QueryletLimits` com `ValidateOnStart` — `A/Shared/Options/*.cs`, `U/Shared/OptionsValidationTests.cs`. Pronto quando: configuração inválida impede a inicialização.
- [x] T013 [P] Escrever testes e implementar `IDomainEvent`, `IDomainEventSubscriber<T>` (renomeado de `IDomainEventHandler` pela regra CA1711) e `DomainEventDispatcher` (ordem de registro, mesma transação) — `A/Shared/Events/*.cs`, `U/Shared/DomainEventDispatcherTests.cs`.
- [x] T014 Implementar `QueryletDbContext` (configurações por `ApplyConfigurationsFromAssembly`, `EnableSensitiveDataLogging` desligado) e `SnakeCaseConvention`, com testes da convenção — `A/Shared/Persistence/QueryletDbContext.cs`, `A/Shared/Persistence/SnakeCaseConvention.cs`, `U/Shared/SnakeCaseConventionTests.cs`.
- [x] T015 Configurar o pipeline em `Program.cs`: `ProblemDetails`, handler global de exceções sem mensagem interna fora de Development, OpenAPI em `/openapi/v1.json`, CORS só para `App:Origin` com credenciais, `ForwardedHeaders`, políticas de rate limiting (`shares`: 60/min por IP, `auth`: 20/min por IP) com `429 rate-limited`, grupo `/api` com `ClientHeaderFilter` e `CurrentAccount` — `A/Program.cs`, `A/Shared/Http/*.cs`.
- [x] T016 Criar a infraestrutura de integração: `QueryletApiFactory` (`PostgreSqlContainer` `postgres:17-alpine`, migrations no `InitializeAsync`, `TRUNCATE ... CASCADE` entre testes, `FakeTimeProvider`), `TestAuthHandler` (header `X-Test-Account`), `InMemoryLoggerProvider` e `ApiClient` (envia `X-Querylet-Client: web`) — `I/Infrastructure/*.cs`.
- [x] T017 Escrever testes de fundação: `/health` e `/openapi/v1.json` → `200` e reset do banco contra PostgreSQL real — `I/HealthTests.cs`; header anti-CSRF por teste unitário — `U/Shared/ClientHeaderFilterTests.cs`. *Ajuste na implementação:* os testes de integração de CSRF e de `500` sem detalhes foram para T032 e T033, porque ainda não havia endpoint em `/api`.

## Fase 3: Domínio

- [x] T018 [P] Escrever testes e implementar `Account`, `ExternalIdentity`, `Provider` (`google`, `github`) e `UserErrors` — `A/Modules/Users/Domain/*.cs`, `U/Users/AccountTests.cs`.
- [x] T019 [P] Escrever testes e implementar `Dialect` (7 valores), `FormattingPreferences`, `SavedQuery` (`Create`, `Update`, `MoveTo`; título aparado, SQL intocado, `updated_at` via `TimeProvider`) e `QueryErrors` — `A/Modules/Queries/Domain/*.cs`, `U/Queries/SavedQueryTests.cs` (FR-012, FR-015).
- [x] T020 [P] Escrever testes e implementar `Collection` (`Create`, `Rename`, `normalized_name`) e `CollectionErrors` — `A/Modules/Collections/Domain/*.cs`, `U/Collections/CollectionTests.cs`.
- [x] T021 [P] Escrever testes e implementar `Share` (`Create`, `Revoke(reason)`, tombstone zera `query_id` e `account_id`, sem expiração por tempo), `RevocationReason` e `ShareErrors` — `A/Modules/Shares/Domain/*.cs`, `U/Shares/ShareTests.cs` (FR-022, FR-024).

## Fase 4: Persistência

- [x] T022 [P] Configurar `accounts` e `external_identities` (índice único `(provider, provider_user_id)`, índice parcial por `lower(email)` verificado, `CHECK` de provider, cascata) — `A/Modules/Users/Persistence/*.cs`.
- [x] T023 [P] Configurar `queries` (owned type de preferências, `CHECK` de dialeto e preferências, `xmin` como versão, índices de lista, FK de coleção `SET NULL`) — `A/Modules/Queries/Persistence/SavedQueryConfiguration.cs`.
- [x] T024 [P] Configurar `collections` (índice único `(account_id, normalized_name)`, `xmin`, índice de lista) — `A/Modules/Collections/Persistence/CollectionConfiguration.cs`.
- [x] T025 [P] Configurar `shares` (`UNIQUE (token)`, índice único parcial `(query_id) WHERE revoked_at IS NULL`, os dois `CHECK`, FKs `SET NULL`) — `A/Modules/Shares/Persistence/ShareConfiguration.cs`.
- [x] T026 Gerar a migração `InitialSchema` (as FKs entre módulos e o índice por e-mail verificado foram escritos à mão na migração, sem navegação no modelo, para respeitar o princípio III; a versão usa a coluna de sistema `xmin`) e aplicá-la automaticamente só em Development e nos testes — `A/Shared/Persistence/Migrations/*`, `A/Program.cs`. Pronto quando: o SQL gerado (`dotnet ef migrations script`) contém todas as tabelas, índices e constraints de `data-model.md`.
- [x] T027 Escrever testes de persistência: ida e volta de cada entidade, constraints recusando valores inválidos, cascatas e `SET NULL`, índice parcial impedindo dois links ativos — `I/Persistence/SchemaTests.cs`.

## Fase 5: US1, entrar e salvar consultas (P1)

- [x] T028 [US1] Implementar `AuthenticationSetup`: cookie `__Host-querylet` (`HttpOnly`, `Secure`, `SameSite=Lax`, 14 dias deslizantes), esquema `External`, Google (`openid email profile`) e GitHub (`read:user user:email`), `SaveTokens = false`, `401`/`403` em vez de redirect, `OnValidatePrincipal` rejeitando conta inexistente — `A/Modules/Users/Authentication/AuthenticationSetup.cs`, `A/Modules/Users/UsersModule.cs`.
- [x] T029 [US1] Implementar `GitHubVerifiedEmail` (lê `/user/emails` no `OnCreatingTicket`, usa só `primary && verified`) com testes sobre respostas JSON de exemplo — `A/Modules/Users/Authentication/GitHubVerifiedEmail.cs`, `U/Users/GitHubVerifiedEmailTests.cs`.
- [x] T030 [US1] Escrever testes e implementar `ExternalSignInHandler` (entra por identidade; unifica por e-mail verificado nos dois lados; cria conta; atualiza nome, e-mail e `last_sign_in_at`; principal só com `account_id`) — `A/Modules/Users/Authentication/ExternalSignInHandler.cs`, `I/Users/ExternalSignInHandlerTests.cs`. Pronto quando: cobre primeira entrada sem formulário, unificação, e-mail não verificado que nunca unifica, provedor sem e-mail, e que só id, nome e e-mail são guardados (FR-002, FR-003, NFR-008).
- [x] T031 [US1] Implementar `SignIn` (`provider` válido; `returnUrl` só da origem do app, senão raiz; login cancelado redireciona com `?signin=cancelled`), com rate limit `auth` — `A/Modules/Users/Features/SignIn/*.cs`, `I/Users/SignInTests.cs` (FR-001).
- [x] T032 [P] [US1] Implementar `SignOut` com teste de sessão recusada depois e teste de integração de `POST` sem `X-Querylet-Client` → `400 csrf-header-missing` — `A/Modules/Users/Features/SignOut/*.cs`, `I/Users/SignOutTests.cs` (FR-004).
- [x] T033 [P] [US1] Implementar `GetMe` (nome, e-mail, provedores, criação) com testes `200` e `401`, e teste de erro inesperado → `500` sem detalhes internos — `A/Modules/Users/Features/GetMe/*.cs`, `I/Users/GetMeTests.cs`.
- [x] T034 [US1] Publicar `IActiveShareLookup` com implementação sobre `shares` (sem slices de compartilhamento ainda) e `IAccountDisplayName` — `A/Modules/Shares/Contracts/IActiveShareLookup.cs`, `A/Modules/Shares/SharesModule.cs`, `A/Modules/Users/Contracts/IAccountDisplayName.cs`.
- [x] T035 [US1] Escrever testes e implementar o validator de salvar/alterar consulta (limites exatos 120/121 e 200.000/200.001, só espaços, dialeto e preferências inválidos) — `A/Modules/Queries/Features/SaveQuery/SaveQueryValidator.cs`, `U/Queries/SaveQueryValidatorTests.cs` (FR-011, FR-016, FR-017).
- [x] T036 [US1] Implementar `SaveQuery` (trava a conta, `409 query-limit-reached`, `201` com `Location` e `version`) com testes: todos os campos, SQL byte a byte (acentos, emoji, `\r\n`, tamanho máximo) e limite com Options reduzido — `A/Modules/Queries/Features/SaveQuery/*.cs`, `A/Modules/Queries/QueriesModule.cs`, `I/Queries/SaveQueryTests.cs` (FR-010, FR-012, FR-040, SC-001).
- [x] T037 [P] [US1] Implementar `GetQuery` (inclui `hasActiveShare`) com testes `200`, `404` e conta alheia — `A/Modules/Queries/Features/GetQuery/*.cs`, `I/Queries/GetQueryTests.cs` (FR-014).
- [x] T038 [P] [US1] Implementar `ListQueries` (keyset, `limit` 1–100, cursor inválido `400`, `QuerySummary` sem SQL) com testes de ordem e paginação — `A/Modules/Queries/Features/ListQueries/*.cs`, `I/Queries/ListQueriesTests.cs` (FR-013).
- [x] T039 [US1] Implementar `UpdateQuery` (`version` obrigatório, `409 version-conflict`, `updated_at` muda) com testes de alteração e de concorrência — `A/Modules/Queries/Features/UpdateQuery/*.cs`, `I/Queries/UpdateQueryTests.cs` (FR-014, edge case de concorrência).
- [x] T040 [US1] Implementar `DeleteQuery` com evento `QueryDeleting` publicado em `Contracts/` e testes — `A/Modules/Queries/Features/DeleteQuery/*.cs`, `A/Modules/Queries/Contracts/QueryDeleting.cs`, `I/Queries/DeleteQueryTests.cs` (FR-014).
- [x] T041 [US1] Escrever `OwnershipTests` (teoria: conta B em cada rota de consulta da conta A → `404`, nada alterado) e `AuthorizationTests` (varre o mapa de endpoints: tudo exige sessão, exceto `GET /api/shares/{token}`, `GET /api/auth/sign-in/{provider}` e `/health`) — `I/Security/OwnershipTests.cs`, `I/Security/AuthorizationTests.cs` (FR-005, NFR-004).
- [ ] T042 [US1] *(parcial: gate verde com 175 testes; falta a verificação manual com login real, que precisa de credenciais OAuth)* **Checkpoint US1:** gate completo; seguir os passos 1, 2 e 6-parcial (`/api/me`) do `quickstart.md` com login real em um provedor. Pronto quando: uma consulta salva é reaberta idêntica em outra sessão.

## Fase 6: US2, compartilhar por link (P2)

- [x] T043 [US2] Publicar `IQueryOwnership` e `ISharedQueryReader` com implementação no módulo Queries — `A/Modules/Queries/Contracts/*.cs`.
- [x] T044 [US2] Implementar `CreateShare` (dona via contrato, `INSERT ... ON CONFLICT DO NOTHING` e releitura; `201` novo, `200` existente; `url` de `PublicShareBaseUrl`) com testes, incluindo dois pedidos simultâneos recebendo o mesmo token — `A/Modules/Shares/Features/CreateShare/*.cs`, `I/Shares/CreateShareTests.cs` (FR-020, FR-021).
- [x] T045 [P] [US2] Implementar `GetShare` (link ativo ou `404 share-not-found`) com testes; confirmar `hasActiveShare` em `GetQuery` e `ListQueries` — `A/Modules/Shares/Features/GetShare/*.cs`, `I/Shares/GetShareTests.cs` (FR-026).
- [x] T046 [US2] Implementar `RevokeShare` (tombstone `revoked`; novo compartilhamento gera token diferente) com testes — `A/Modules/Shares/Features/RevokeShare/*.cs`, `I/Shares/RevokeShareTests.cs` (FR-024, SC-003).
- [x] T047 [US2] Implementar `OpenSharedQuery` público com rate limit `shares`: `404` token desconhecido, `410 share-gone` tombstone, `200` com versão mais recente e só os campos públicos; teste que nenhum id, e-mail ou outra consulta aparece, e teste de `429` — `A/Modules/Shares/Features/OpenSharedQuery/*.cs`, `I/Shares/OpenSharedQueryTests.cs`, `I/Shares/RateLimitTests.cs` (FR-023, FR-025, NFR-006, edge case: link somente leitura).
- [x] T048 [US2] *(o teste revelou que o EF apagava a consulta antes de gravar o tombstone; `DeleteQuery` agora grava as reações dos assinantes antes do `DELETE`, na mesma transação)* Implementar `TombstoneOnQueryDeleting` com teste: apagar consulta compartilhada → link `410` — `A/Modules/Shares/Events/TombstoneOnQueryDeleting.cs`, `I/Shares/QueryDeletionTests.cs` (US2 cenário 6).
- [x] T049 [US2] Estender `OwnershipTests` às rotas `/api/queries/{id}/share` — `I/Security/OwnershipTests.cs`.
- [ ] T050 [US2] *(parcial: gate verde com 191 testes; passos manuais do quickstart dependem do login real)* **Checkpoint US2:** gate completo; passos 3 a 5 do `quickstart.md`.

## Fase 7: US3, coleções (P3)

- [x] T051 [US3] *(feita junto com a US1, porque salvar consulta já valida `collectionId`)* Publicar `ICollectionOwnership` com implementação no módulo Collections e registrar `CollectionsModule` — `A/Modules/Collections/Contracts/ICollectionOwnership.cs`, `A/Modules/Collections/CollectionsModule.cs`.
- [x] T052 [US3] Escrever testes e implementar os validators de coleção (1–80 após `Trim`) — `A/Modules/Collections/Features/*/…Validator.cs`, `U/Collections/CollectionValidatorTests.cs` (FR-031).
- [x] T053 [US3] Implementar `CreateCollection` (trava a conta, `409 collection-limit-reached`, `409 collection-name-taken` ignorando caixa) com testes — `A/Modules/Collections/Features/CreateCollection/*.cs`, `I/Collections/CreateCollectionTests.cs` (FR-030, FR-031, FR-040).
- [x] T054 [P] [US3] Implementar `ListCollections` (por nome, com `queryCount` via o contrato novo `IQueryCounts` do módulo Queries, para não ler a tabela de outro módulo) com testes — `A/Modules/Collections/Features/ListCollections/*.cs`, `I/Collections/ListCollectionsTests.cs` (FR-030).
- [x] T055 [US3] Implementar `RenameCollection` (`version`, nome repetido `409`, consultas continuam) com testes — `A/Modules/Collections/Features/RenameCollection/*.cs`, `I/Collections/RenameCollectionTests.cs` (FR-030).
- [x] T056 [US3] Implementar `DeleteCollection` com teste de que as consultas ficam sem coleção — `A/Modules/Collections/Features/DeleteCollection/*.cs`, `I/Collections/DeleteCollectionTests.cs` (FR-034).
- [x] T057 [US3] Implementar `SetQueryCollection` (colocar, mover, tirar; coleção alheia `404`; `version`) com testes — `A/Modules/Queries/Features/SetQueryCollection/*.cs`, `I/Queries/SetQueryCollectionTests.cs` (FR-032, FR-033).
- [x] T058 [US3] *(feita na US1)* Aceitar `collectionId` em `SaveQuery` e o filtro `collection` (id ou `none`) em `ListQueries`, com testes — `A/Modules/Queries/Features/SaveQuery/*.cs`, `A/Modules/Queries/Features/ListQueries/*.cs`, `I/Queries/SaveQueryTests.cs`, `I/Queries/ListQueriesTests.cs` (FR-035).
- [x] T059 [US3] Estender `OwnershipTests` às rotas de coleção e ao filtro por coleção alheia; **checkpoint US3:** gate completo — `I/Security/OwnershipTests.cs`.

## Fase 8: US4, excluir conta (P4)

- [x] T060 [US4] Publicar o evento `AccountDeleting` e implementar `DeleteAccount` (`confirmation == "DELETE"`, despacha evento, apaga conta, encerra sessão) com teste de validação — `A/Modules/Users/Contracts/AccountDeleting.cs`, `A/Modules/Users/Features/DeleteAccount/*.cs`, `I/Users/DeleteAccountTests.cs` (FR-006).
- [x] T061 [US4] Implementar `TombstoneOnAccountDeleting` *(o `DeleteQueriesOnAccountDeleting` ficou de fora: o `ON DELETE CASCADE` do banco já apaga consultas e coleções; o tombstone é gravado antes do `DELETE`, na mesma transação)* — `A/Modules/Shares/Events/TombstoneOnAccountDeleting.cs`, `A/Modules/Queries/Events/DeleteQueriesOnAccountDeleting.cs`.
- [x] T062 [US4] *(gate verde com 215 testes; passo 6 do quickstart depende do login real)* Completar `DeleteAccountTests`: tudo removido (consulta direta ao banco sem título, SQL, nome ou e-mail restantes), links `410`, `/api/me` `401`, novo login com o mesmo provedor começa do zero; **checkpoint US4:** gate completo e passo 6 do quickstart — `I/Users/DeleteAccountTests.cs` (US4, NFR-003, SC-004).

## Fase 9: Integração e polish

- [x] T063 [P] Escrever `NoSqlInLogsTests`: executa o fluxo completo e verifica que nenhum log contém SQL ou título enviados — `I/Privacy/NoSqlInLogsTests.cs` (NFR-002, SC-005).
- [x] T064 [P] Escrever `FrontendContractTests` comparando dialetos e preferências da API com `src/features/sql-formatter/dialects.ts` e `preferences.ts` — `I/Contracts/FrontendContractTests.cs`.
- [x] T065 [P] Escrever `ProblemDetailsTests`: cada `code` do contrato aparece com o status certo e `type` estável — `I/Contracts/ProblemDetailsTests.cs` (NFR-007).
- [x] T066 [P] *(o teste revelou que `QueryErrors` e `CollectionErrors` eram usados por outros módulos a partir de `Domain/`; foram movidos para `Contracts/`)* Escrever teste de arquitetura: nenhum tipo fora de `Modules/<M>/Contracts/` é referenciado por outro módulo — `U/Architecture/ModuleBoundaryTests.cs` (ADR-0009).
- [x] T067 Persistir as chaves de Data Protection em diretório configurável (`PersistKeysToFileSystem`) e validar a configuração de produção — `A/Program.cs`, `A/Shared/Options/QueryletOptions.cs`.
- [x] T068 Documentar a API: `api/README.md` (rodar, configurar, testar) e seção "Development" do `README.md` raiz com o gate da API — `api/README.md`, `README.md`.
- [ ] T069 *(parcial: gate final verde — `dotnet build` sem warnings, 230 testes .NET, `npm run check` com 101 testes; API rodando em Development com PostgreSQL real respondeu health, OpenAPI, 401, 404, 400 e redirect ao GitHub; faltam login real e medição de SC-006/SC-007)* Validar o `quickstart.md` inteiro com login real, medir SC-006 e SC-007 com 1.000 consultas, corrigir o quickstart se algo divergir; gate final completo (`dotnet build`, `dotnet test` e `npm run check`) — `specs/001-api-mvp/quickstart.md`.

## Totais e paralelismo

| Fase | Tarefas | Paralelizáveis |
| --- | --- | --- |
| 1. Setup | 6 (T001–T006) | T003, T004, T005 |
| 2. Fundação | 11 (T007–T017) | T010, T011, T012, T013 |
| 3. Domínio | 4 (T018–T021) | todas |
| 4. Persistência | 6 (T022–T027) | T022–T025 |
| 5. US1 | 15 (T028–T042) | T032, T033; T037, T038 |
| 6. US2 | 8 (T043–T050) | T045 |
| 7. US3 | 9 (T051–T059) | T054 |
| 8. US4 | 3 (T060–T062) | — |
| 9. Polish | 7 (T063–T069) | T063–T066 |
| **Total** | **69** | |

Depois do checkpoint US1, as fases US2 e US3 podem ser feitas em paralelo por pessoas diferentes, exceto `OwnershipTests` (T049, T059) e `SaveQuery`/`ListQueries` (T058), que tocam arquivos comuns e devem ser feitos em sequência.

## Rastreabilidade

| Requisito | Tarefas |
| --- | --- |
| FR-001 | T028, T031 |
| FR-002 | T030 |
| FR-003 | T029, T030 |
| FR-004 | T032 |
| FR-005 | T015, T041 |
| FR-006 | T060, T061, T062 |
| FR-010 | T036 |
| FR-011 | T019, T035, T064 |
| FR-012 | T019, T036 |
| FR-013 | T010, T038 |
| FR-014 | T037, T039, T040 |
| FR-015 | T019, T039 |
| FR-016, FR-017 | T035 |
| FR-020, FR-021 | T044 |
| FR-022 | T021 |
| FR-023 | T047 |
| FR-024 | T021, T046 |
| FR-025 | T047, T048 |
| FR-026 | T045 |
| FR-030 | T053, T054, T055, T056 |
| FR-031 | T020, T052, T053 |
| FR-032, FR-033 | T057 |
| FR-034 | T056 |
| FR-035 | T058 |
| FR-040 | T012, T036, T053 |
| NFR-001 | T006, T069 (front intocado, `npm run check` verde) |
| NFR-002 | T014, T063 |
| NFR-003 | T021, T062 |
| NFR-004 | T041, T049, T059 |
| NFR-005 | T011 |
| NFR-006 | T015, T031, T047 |
| NFR-007 | T008, T065 |
| NFR-008 | T028, T030 |
| SC-001 | T036 |
| SC-002 | T041, T049, T059 |
| SC-003 | T046 |
| SC-004 | T062 |
| SC-005 | T063 |
| SC-006, SC-007 | T069 (manual) |

### Edge cases

| Caso | Tarefa |
| --- | --- |
| SQL vazio, só espaços, 200.000 / 200.001 | T035 |
| Título vazio, só espaços, > 120 | T035 |
| Dialeto ou preferência fora da lista | T035 |
| Recurso inexistente ou alheio | T037, T041, T059 |
| Link que nunca existiu / revogado / consulta apagada / conta excluída | T047, T046, T048, T062 |
| Nome de coleção repetido | T053, T055 |
| Coleção alheia ao mover consulta | T057 |
| Alterações simultâneas | T039 |
| Pedidos simultâneos de link | T044 |
| Limites de 1.000 / 100 | T036, T053 |
| Sessão ausente ou expirada | T028, T041 |
| Login cancelado | T031 |
| Provedor sem e-mail | T030 |
| Link somente leitura | T047 (só `GET` existe na rota pública; outros métodos `405`) |

### Lacunas

- **Fluxo OAuth real** (redirect do Google e do GitHub) não tem teste automatizado: fica coberto pelo teste do `ExternalSignInHandler` e pela verificação manual em T042 e T069 (research D-13).
- **SC-006 e SC-007** são verificados manualmente (T069), não no CI.
- Nenhum requisito ou edge case da spec ficou sem tarefa.
