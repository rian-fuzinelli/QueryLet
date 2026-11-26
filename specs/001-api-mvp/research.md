# Pesquisa e decisões: Spec 001, MVP da Querylet API

Cada decisão traz a escolha, o motivo e as alternativas descartadas. As decisões de stack vêm da [constituição 1.1.1](../../.specify/memory/constitution.md); aqui ficam as escolhas que ela deixa em aberto.

## D-01. Um único banco e um único `DbContext`, com configurações por módulo

- **Escolha:** um `QueryletDbContext` em `Shared/Persistence`. Cada módulo registra as configurações EF Core das próprias entidades (`IEntityTypeConfiguration<T>` em `Modules/<M>/Persistence`), aplicadas via `ApplyConfigurationsFromAssembly`.
- **Motivo:** a exclusão de conta e de consulta precisa atravessar módulos numa transação só (US4, FR-034, FR-024). Um contexto só garante atomicidade sem transação distribuída.
- **Alternativas:** um `DbContext` por módulo (isolamento mais forte, mas exclusão de conta vira coordenação entre contextos e transações); um schema PostgreSQL por módulo (mesmo custo, sem ganho no MVP).

## D-02. Comunicação entre módulos: contratos públicos e eventos em processo

- **Escolha:** cada módulo expõe em `Modules/<M>/Contracts/` apenas interfaces e records públicos. Exemplos: `Queries` expõe `IQueryOwnership` (a consulta X pertence à conta Y?) e `ISharedQueryReader` (dados públicos de uma consulta); `Collections` expõe `ICollectionOwnership`. Efeitos colaterais usam eventos de domínio síncronos (`QueryDeleting`, `AccountDeleting`) despachados por um `IDomainEventDispatcher` em `Shared/`, dentro da mesma transação, antes do `SaveChangesAsync`.
- **Motivo:** cumpre o princípio III (sem tipos internos de outro módulo) sem trazer biblioteca nova.
- **Alternativas:** MediatR (tecnologia nova, exigiria emenda, e não é necessário); chamadas diretas a handlers de outro módulo (viola o princípio III); outbox com fila (eventual, desnecessário quando tudo é um banco só).
- **Registro:** [ADR-0009](../../docs/adr/0009-module-boundaries-in-one-database.md).

## D-03. Identificadores

- **Escolha:**
  - Consultas e coleções: `uuid` gerado com `Guid.NewGuid()` (UUID v4, 122 bits aleatórios), exposto na API.
  - Token de compartilhamento: 32 bytes de `RandomNumberGenerator` em Base64URL (43 caracteres, 256 bits).
  - Contas e identidades externas: `uuid` v4, nunca expostos fora do próprio usuário.
- **Motivo:** UUID v4 é padrão e suficiente porque todo acesso a consultas e coleções também verifica a dona (princípio VII); o token, que é a única proteção do link público, tem 256 bits.
- **Conflito com a constituição:** o princípio VII pede "no mínimo 128 bits aleatórios" para ids públicos. UUID v4 tem 122. **Resolvido pela emenda 1.1.1 (aprovada em 2026-11-26):** "ids de recursos com verificação de dona MUST ser UUID v4 ou mais fortes; tokens que sozinhos dão acesso MUST ter no mínimo 128 bits aleatórios". Ver "Complexidade justificada" no plano.
- **Alternativas:** UUID v7 (ordenável, mas com só 74 bits aleatórios e vaza o horário de criação); id interno + id público separado com 128 bits (cumpre o texto atual, mas duplica colunas e mapeamentos sem ganho real de segurança).

## D-04. Sessão e login

- **Escolha:** conforme [ADR-0008](../../docs/adr/0008-social-login-with-google-and-github.md): cookie de autenticação do ASP.NET Core como esquema padrão; Google e GitHub como esquemas de desafio. O cookie temporário do fluxo externo (`External`) só vive durante o login. No callback, `ExternalSignInHandler` (módulo `Users`) cria ou encontra a conta e emite o cookie principal só com o claim `account_id`.
  - Cookie: nome `__Host-querylet`, `HttpOnly`, `Secure`, `SameSite=Lax`, expiração deslizante de 14 dias.
  - `OnValidatePrincipal` confere se a conta ainda existe (sessão morre na exclusão da conta).
  - Respostas `401`/`403` em vez de redirect para rotas `/api` (`OnRedirectToLogin` sobrescrito).
  - `returnUrl` do login MUST começar com a origem configurada do app (`Querylet:App:Origin`); qualquer outro valor cai na raiz do app (evita open redirect).
- **Unificação por e-mail (FR-003, P-03):** só quando o provedor marca o e-mail como verificado. Google devolve `email_verified`. Para o GitHub, o handler pede o escopo `user:email` e consulta `/user/emails` no evento `OnCreatingTicket`, usando apenas o e-mail `primary && verified`.
- **Alternativas:** ver ADR-0008.

## D-05. Proteção contra CSRF

- **Escolha:** um endpoint filter global exige o header `X-Querylet-Client: web` em `POST`, `PUT`, `PATCH` e `DELETE`. Requisições sem ele recebem `400` com problema `csrf-header-missing`.
- **Motivo:** formulários HTML de outro site não conseguem enviar header customizado, e um `fetch` cross-origin com header customizado dispara preflight, que o CORS recusa. Somado ao `SameSite=Lax`, cobre o caso sem tokens antiforgery por formulário.
- **Alternativas:** antiforgery do ASP.NET Core com token por requisição (mais forte contra cenários raros, mas exige endpoint para obter token e estado no cliente); só `SameSite` (não cobre navegadores antigos nem subdomínios irmãos).

## D-06. Concorrência otimista

- **Escolha:** coluna de sistema `xmin` do PostgreSQL mapeada como token de concorrência (`IsRowVersion()` no Npgsql). Respostas de consulta e coleção trazem `version`; `PUT` exige `version`. Divergência → `409` com problema `version-conflict`.
- **Motivo:** cumpre o edge case de alterações simultâneas sem coluna extra.
- **Alternativas:** `If-Match`/`ETag` com `412` (mais idiomático em HTTP, mas a spec pede "conflito" e o cliente web fica mais simples com o campo no corpo); last-write-wins (viola a spec).

## D-07. Um link ativo por consulta e tombstones

- **Escolha:** tabela `shares` com índice único parcial `(query_id) WHERE revoked_at IS NULL`. Criar link usa `INSERT ... ON CONFLICT DO NOTHING` e relê o ativo, então dois pedidos simultâneos recebem o mesmo token. Revogar, apagar a consulta ou excluir a conta **não apaga** a linha: grava `revoked_at` e `revocation_reason` e zera `query_id` e `account_id` (FK com `ON DELETE SET NULL`).
- **Motivo:** distinguir "nunca existiu" (`404`) de "não está mais disponível" (`410`) exige lembrar do token (FR-025). O tombstone guarda só o token e datas, sem dado pessoal nem SQL (NFR-003).
- **Alternativas:** apagar a linha (não distingue 404 de 410); guardar só o hash do token (impede devolver o link ativo de novo, FR-021/FR-026).

## D-08. Preferências de formatação

- **Escolha:** colunas próprias (owned type `FormattingPreferences`) em vez de `jsonb`: `keyword_case`, `indentation`, `lines_between_statements`, `logical_operator`, `case_data_types`, com `CHECK` constraints espelhando o validator.
- **Motivo:** o conjunto é pequeno e fixo, e precisa ser validado (FR-011); colunas permitem constraint no banco.
- **Alternativas:** `jsonb` (flexível, mas sem validação no banco e com evolução silenciosa).
- **Contrato com o front:** os valores aceitos são os mesmos de `src/features/sql-formatter/dialects.ts` e `preferences.ts`. Um teste da API lê esses dois arquivos e compara as listas (ver plano, "Contrato front ↔ API").

## D-09. Paginação

- **Escolha:** cursor opaco (Base64URL de `updated_at` + `id`), ordenação `updated_at DESC, id DESC`, `limit` padrão 50, máximo 100. Índice `(account_id, updated_at DESC, id DESC)`.
- **Motivo:** estável com inserções concorrentes e eficiente em qualquer página.
- **Alternativas:** `offset`/`limit` (pula ou repete itens quando a lista muda, e fica lento em páginas altas).

## D-10. Limites por conta

- **Escolha:** `Options` `QueryletLimits` (`MaxQueriesPerAccount = 1000`, `MaxCollectionsPerAccount = 100`, `MaxSqlLength = 200000`, `MaxTitleLength = 120`, `MaxCollectionNameLength = 80`), validados no início. A contagem é feita dentro da transação com `SELECT ... FOR UPDATE` na linha da conta, serializando criações concorrentes da mesma conta.
- **Motivo:** cumpre FR-040 sem estourar o limite em corridas; P-02 pede limites configuráveis.
- **Alternativas:** contagem sem trava (pode passar do limite por alguns itens); trigger no banco (lógica de domínio fora do código).

## D-11. Rate limiting sem Redis

- **Escolha:** `Microsoft.AspNetCore.RateLimiting` (parte do ASP.NET Core), janela fixa por IP: 60 req/min em `GET /api/shares/{token}` e 20 req/min em `/api/auth/*`. IP real via `ForwardedHeaders` com proxies conhecidos configurados.
- **Motivo:** cumpre NFR-006 com o que já está na stack. O MVP roda em uma instância.
- **Alternativas:** Redis (previsto na constituição, mas só necessário com várias instâncias; entra quando a implantação exigir).

## D-12. Nada de SQL nos logs

- **Escolha:** `EnableSensitiveDataLogging` desligado sempre; sem `HttpLogging` de corpo; handlers registram ids, tamanhos (`sqlLength`) e resultado; o handler de exceções devolve `ProblemDetails` sem a mensagem original em produção. Os testes de integração usam um `ILoggerProvider` que grava tudo em memória e um teste final verifica que nenhum SQL ou título enviado aparece (SC-005).
- **Alternativas:** filtrar/mascarar depois (frágil: basta um log novo para vazar).

## D-13. Testes sem provedores reais

- **Escolha:** a `QueryletApiFactory` substitui os esquemas Google e GitHub por um esquema `Test` que autentica pelo header `X-Test-Account`. O `ExternalSignInHandler` (criação e unificação de contas) é testado diretamente com `ExternalLoginInfo` montado no teste, contra PostgreSQL real.
- **Motivo:** provedores reais não podem ser chamados no CI, e a lógica que importa (provisionar e unificar) fica coberta.
- **Alternativas:** servidor OAuth falso em container (cobre o fluxo HTTP de redirect, mas custa muito para o MVP; fica como melhoria).

## D-14. Bibliotecas de teste

- **Escolha:** xUnit v3, `Microsoft.AspNetCore.Mvc.Testing`, `Testcontainers.PostgreSql`, asserções nativas do xUnit.
- **Motivo:** tudo dentro da constituição; FluentAssertions mudou de licença e Shouldly seria tecnologia nova.

## D-15. Nomes no banco

- **Escolha:** tabelas e colunas em `snake_case`, aplicadas por uma convenção própria em `OnModelCreating` (um laço sobre o modelo).
- **Alternativas:** pacote `EFCore.NamingConventions` (resolve em uma linha, mas é dependência nova que exigiria emenda).
