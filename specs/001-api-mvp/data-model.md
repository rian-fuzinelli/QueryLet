# Modelo de dados: Spec 001, MVP da Querylet API

PostgreSQL 17, EF Core com Npgsql. Nomes em `snake_case` (research D-15). Datas em `timestamptz` (UTC), geradas por `TimeProvider`. Ids `uuid` v4 gerados na aplicação (D-03).

## Diagrama

```
accounts 1 ──< external_identities
accounts 1 ──< collections
accounts 1 ──< queries >── 0..1 collections
queries  1 ──< shares   (no máximo um ativo; tombstones ficam com query_id NULL)
```

## accounts (módulo Users)

| Coluna | Tipo | Regras |
| --- | --- | --- |
| `id` | `uuid` PK | |
| `display_name` | `varchar(100)` NOT NULL | Do provedor; se vier vazio, usa o login do GitHub ou "Querylet user" |
| `email` | `varchar(320)` NULL | E-mail verificado principal, se houver |
| `created_at` | `timestamptz` NOT NULL | |
| `last_sign_in_at` | `timestamptz` NOT NULL | |

- Linha usada como trava (`SELECT ... FOR UPDATE`) para contar limites por conta (D-10).
- Exclusão: `DELETE` em cascata para `external_identities`, `collections` e `queries`; `shares` recebe tombstone antes (ver "Exclusões").

## external_identities (módulo Users)

| Coluna | Tipo | Regras |
| --- | --- | --- |
| `id` | `uuid` PK | |
| `account_id` | `uuid` NOT NULL FK → `accounts.id` `ON DELETE CASCADE` | |
| `provider` | `varchar(20)` NOT NULL | `CHECK (provider IN ('google','github'))` |
| `provider_user_id` | `varchar(100)` NOT NULL | Id estável do provedor (`sub` no Google, id numérico no GitHub) |
| `email` | `varchar(320)` NULL | |
| `email_verified` | `boolean` NOT NULL | |
| `created_at` | `timestamptz` NOT NULL | |

Índices:
- `UNIQUE (provider, provider_user_id)`
- `(lower(email)) WHERE email_verified` para a unificação por e-mail (FR-003)
- `(account_id)`

## collections (módulo Collections)

| Coluna | Tipo | Regras |
| --- | --- | --- |
| `id` | `uuid` PK | |
| `account_id` | `uuid` NOT NULL FK → `accounts.id` `ON DELETE CASCADE` | |
| `name` | `varchar(80)` NOT NULL | Sem espaços nas pontas; 1 a 80 caracteres (FR-031) |
| `normalized_name` | `varchar(80)` NOT NULL | `name.Trim().ToUpperInvariant()`, mantido pela entidade |
| `created_at` | `timestamptz` NOT NULL | |
| `updated_at` | `timestamptz` NOT NULL | |
| `xmin` | `xid` (sistema) | Token de concorrência (D-06), exposto como `version` |

Índices:
- `UNIQUE (account_id, normalized_name)` (FR-031)
- `(account_id, updated_at DESC, id DESC)`

## queries (módulo Queries)

| Coluna | Tipo | Regras |
| --- | --- | --- |
| `id` | `uuid` PK | |
| `account_id` | `uuid` NOT NULL FK → `accounts.id` `ON DELETE CASCADE` | |
| `collection_id` | `uuid` NULL FK → `collections.id` `ON DELETE SET NULL` | FR-032, FR-034 |
| `title` | `varchar(120)` NOT NULL | Sem espaços nas pontas; 1 a 120 caracteres (FR-016) |
| `sql` | `text` NOT NULL | Até 200.000 caracteres; guardado exatamente como recebido (FR-012) |
| `dialect` | `varchar(20)` NOT NULL | `CHECK (dialect IN ('postgresql','mysql','mariadb','sqlite','tsql','oracle','db2'))` |
| `keyword_case` | `varchar(5)` NOT NULL | `CHECK IN ('upper','lower')` |
| `indentation` | `varchar(3)` NOT NULL | `CHECK IN ('2','4','tab')` |
| `lines_between_statements` | `smallint` NOT NULL | `CHECK IN (1,2)` |
| `logical_operator` | `varchar(6)` NOT NULL | `CHECK IN ('before','after')` |
| `case_data_types` | `boolean` NOT NULL | |
| `created_at` | `timestamptz` NOT NULL | FR-015 |
| `updated_at` | `timestamptz` NOT NULL | FR-015 |
| `xmin` | `xid` (sistema) | Token de concorrência, exposto como `version` |

As cinco colunas de preferências formam o owned type `FormattingPreferences` (D-08).

Índices:
- `(account_id, updated_at DESC, id DESC)` para a lista paginada (FR-013)
- `(account_id, collection_id, updated_at DESC, id DESC)` para listar por coleção e "sem coleção" (FR-035)

Regra de domínio: `collection_id`, quando definido, MUST pertencer à mesma conta. Verificado no handler pelo contrato `ICollectionOwnership`; uma coleção de outra conta resulta em `404` (FR-033, edge case).

## shares (módulo Shares)

| Coluna | Tipo | Regras |
| --- | --- | --- |
| `id` | `uuid` PK | Interno, nunca exposto |
| `token` | `varchar(64)` NOT NULL | Base64URL de 32 bytes aleatórios (D-03) |
| `query_id` | `uuid` NULL FK → `queries.id` `ON DELETE SET NULL` | `NULL` só em tombstone |
| `account_id` | `uuid` NULL FK → `accounts.id` `ON DELETE SET NULL` | Dona; `NULL` só em tombstone |
| `created_at` | `timestamptz` NOT NULL | |
| `revoked_at` | `timestamptz` NULL | |
| `revocation_reason` | `varchar(20)` NULL | `CHECK IN ('revoked','query_deleted','account_deleted')` |

Restrições:
- `UNIQUE (token)`
- `UNIQUE (query_id) WHERE revoked_at IS NULL` (FR-021, D-07)
- `CHECK ((revoked_at IS NULL) = (revocation_reason IS NULL))`
- `CHECK (revoked_at IS NOT NULL OR (query_id IS NOT NULL AND account_id IS NOT NULL))`: link ativo sempre tem consulta e dona.

### Estados de um link

```
           criar
  (nenhum) ─────▶ ATIVO ──── revogar / apagar consulta / excluir conta ───▶ REVOGADO (tombstone)
                                                                             │
                                                    nunca volta a ATIVO ◀────┘
```

| Estado | `GET /api/shares/{token}` |
| --- | --- |
| Token não existe | `404 share-not-found` |
| ATIVO | `200` com a versão atual da consulta |
| REVOGADO (qualquer motivo) | `410 share-gone` |

## Exclusões e cascatas (tudo numa transação)

| Ação | Efeito |
| --- | --- |
| Apagar consulta (FR-014) | Evento `QueryDeleting`: Shares grava tombstone (`query_deleted`) no link ativo; depois a consulta é apagada |
| Apagar coleção (FR-034) | `ON DELETE SET NULL` em `queries.collection_id`; consultas ficam sem coleção |
| Revogar link (FR-024) | `revoked_at`, `revocation_reason = 'revoked'`, `query_id` e `account_id` zerados |
| Excluir conta (FR-006) | Evento `AccountDeleting`: Shares grava tombstones (`account_deleted`) em todos os links ativos da conta; depois `DELETE accounts` apaga identidades, coleções e consultas em cascata |

Depois de qualquer exclusão, nenhum título, SQL, nome ou e-mail permanece no banco (NFR-003). O tombstone guarda só token e datas.

## Validação (FluentValidation, espelhada em `CHECK` constraints)

| Campo | Regra | Erro |
| --- | --- | --- |
| `title` | obrigatório; após `Trim`, 1 a `MaxTitleLength` (120) | `400 validation` |
| `sql` | obrigatório; não só espaços; até `MaxSqlLength` (200.000) caracteres (contagem de `string.Length`) | `400 validation` |
| `dialect` | um dos 7 valores | `400 validation` |
| `preferences.*` | valores da tabela de `queries` | `400 validation` |
| `name` (coleção) | após `Trim`, 1 a 80 | `400 validation` |
| `version` em `PUT` | obrigatório | `400 validation` |
| `limit` | 1 a 100 | `400 validation` |
| `cursor` | Base64URL válido no formato esperado | `400 validation` |

O título e o nome são gravados já sem espaços nas pontas. O SQL nunca é alterado.

## Migrações

| Migração | Conteúdo |
| --- | --- |
| `0001_InitialSchema` | Todas as tabelas, índices e constraints acima |

Gerada com `dotnet ef migrations add InitialSchema` em `api/src/Querylet.Api`. Aplicada automaticamente só em `Development` e nos testes; em produção, por script gerado com `dotnet ef migrations script --idempotent` antes do deploy.
