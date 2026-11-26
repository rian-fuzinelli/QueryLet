# Constituição técnica da Querylet API

| | |
| --- | --- |
| **Versão** | 1.1.1 |
| **Ratificada em** | 2026-11-26 |
| **Última emenda** | 2026-11-26 (1.1.1) |
| **Escopo** | `api/` (backend .NET). O front-end em `src/` segue o [CONTRIBUTING.md](../../CONTRIBUTING.md) e os [ADRs](../../docs/adr/README.md), e os princípios I e IX abaixo |
| **Decisões de origem** | [ADR-0007](../../docs/adr/0007-optional-api-for-saving-and-sharing.md), [ADR-0008](../../docs/adr/0008-social-login-with-google-and-github.md) |

## Propósito

A Querylet API permite **salvar, organizar e compartilhar** consultas SQL. Ela é opcional: o formatador continua funcionando 100% no navegador, sem conta e sem rede. O SQL só chega ao servidor quando a pessoa pede explicitamente para salvar ou compartilhar.

A API **não formata SQL**. A formatação tem uma única implementação, no navegador ([ADR-0001](../../docs/adr/0001-format-in-the-browser.md), [ADR-0002](../../docs/adr/0002-use-sql-formatter-library.md)).

## Princípios

### I. Privacidade por opt-in (inegociável)

- O app MUST funcionar por completo sem a API. Nenhuma funcionalidade existente pode passar a depender dela.
- SQL MUST ser enviado ao servidor apenas por uma ação explícita do usuário (Salvar, Compartilhar). Nada é enviado automaticamente, nem rascunhos nem telemetria.
- O corpo do SQL MUST NOT aparecer em logs, traces, métricas ou mensagens de erro. Logs registram ids, tamanhos e resultados, nunca conteúdo.
- O usuário MUST poder apagar uma consulta, uma coleção ou a conta inteira, com remoção efetiva dos dados.

**Por quê:** a promessa central do produto é que o SQL é do usuário. A API amplia o produto sem quebrar essa promessa.

### II. Stack fixa

- .NET 10, C# 14, ASP.NET Core Minimal APIs.
- EF Core com PostgreSQL (Npgsql) para persistência.
- Redis para cache e filas leves (ex.: cache de leitura de links públicos, rate limiting).
- SignalR apenas quando uma spec exigir atualização em tempo real na UI.
- Autenticação: ASP.NET Core Authentication com cookie de sessão e os handlers OAuth de Google (`Microsoft.AspNetCore.Authentication.Google`) e GitHub (`AspNet.Security.OAuth.GitHub`), conforme o ADR-0008.
- Qualquer tecnologia fora desta lista MUST ser aprovada por emenda a esta constituição e registrada em um ADR.

**Por quê:** uma stack pequena e conhecida reduz custo de manutenção e decisões repetidas.

### III. Vertical Slice Architecture

- O código é organizado por módulos de negócio:

  | Módulo | Responsabilidade |
  | --- | --- |
  | `Queries` | Consultas salvas: SQL, dialeto, preferências de formatação, título |
  | `Collections` | Agrupamento de consultas do usuário |
  | `Shares` | Links públicos somente leitura, sem expiração por tempo; deixam de valer por revogação, exclusão da consulta ou exclusão da conta |
  | `Users` | Login apenas com Google ou GitHub (sem cadastro próprio nem senha), sessão, conta e exclusão de dados |

- Cada slice (um caso de uso) MUST conter seu endpoint, request/response, validator, handler e mapeamento, na mesma pasta.
- Módulos MUST NOT referenciar tipos internos de outro módulo. A comunicação é feita por contratos públicos do módulo ou eventos de domínio.
- Código compartilhado MUST ficar em `Shared/` e se limitar a infraestrutura, `Result`, erros e abstrações. Regras de negócio não entram em `Shared/`.
- Um novo módulo exige emenda a esta tabela.

**Por quê:** cada mudança fica num lugar só, e um módulo pode evoluir sem quebrar os outros.

### IV. Clean Code

- Nomes expressivos, métodos pequenos, sem código morto e sem comentários que repetem o código.
- Classes MUST ser `sealed` por padrão. DTOs MUST ser `record`.
- `Nullable` habilitado e `TreatWarningsAsErrors=true` em todos os projetos, via `Directory.Build.props`.
- Versões de pacotes centralizadas em `Directory.Packages.props`.

**Por quê:** o compilador pega o que a revisão deixaria passar.

### V. Result Pattern

- Erros de domínio MUST ser retornados como `Result` / `Result<T>` com um `Error` tipado: `Validation`, `NotFound`, `Conflict`, `Forbidden`, `Gone`, `Unauthorized`.
- Exceptions MUST ser usadas apenas para falhas realmente excepcionais (banco indisponível, bug), nunca para fluxo normal.
- Endpoints MUST mapear `Result` para `TypedResults`, e erros para `ProblemDetails` (RFC 9457), com um `type` estável por erro.
- Um link de compartilhamento revogado, de consulta apagada ou de conta excluída MUST responder `410 Gone`. Um link que nunca existiu responde `404`.

**Por quê:** o fluxo de erro fica explícito na assinatura e a API responde de forma previsível.

### VI. Validação com FluentValidation

- Toda entrada externa (body, rota, query) MUST ser validada por um validator FluentValidation aplicado via endpoint filter.
- Handlers MUST NOT fazer validação ad-hoc de entrada. Regras que dependem de estado (ex.: "nome já existe") retornam `Result` com erro `Conflict`.
- Limites MUST ser explícitos e testados: tamanho máximo do SQL, do título e do número de itens por coleção, valores aceitos de dialeto e preferências (os mesmos de `src/features/sql-formatter/`).

**Por quê:** uma entrada inválida nunca chega ao domínio, e os limites protegem o serviço.

### VII. Segurança e propriedade dos dados

- Todo endpoint MUST exigir autenticação, exceto a leitura de um link público de compartilhamento.
- Todo acesso a um recurso MUST verificar se ele pertence ao usuário autenticado. Recurso de outro usuário responde `404`, para não revelar sua existência.
- Ids de recursos que também exigem verificação de dona MUST ser UUID v4 (122 bits aleatórios) ou mais fortes. Tokens que sozinhos dão acesso (ex.: link de compartilhamento) MUST ter no mínimo 128 bits aleatórios. Ids sequenciais MUST NOT ser expostos.
- Endpoints públicos MUST ter rate limiting.
- A identidade segue o [ADR-0008](../../docs/adr/0008-social-login-with-google-and-github.md): login social com Google ou GitHub e sessão em cookie `HttpOnly`. Tokens dos provedores MUST NOT ser persistidos. Outro provedor ou cadastro com senha exige emenda.

**Por quê:** o maior risco de uma API de dados pessoais é um usuário ler os dados de outro.

### VIII. Testes automatizados

- Testes de integração MUST usar xUnit, `WebApplicationFactory` e Testcontainers (PostgreSQL e Redis reais, sem banco em memória).
- Regras de domínio MUST ter testes unitários.
- Cada slice MUST ter ao menos: caminho feliz, validação inválida e acesso de outro usuário (quando houver dono).
- Nenhuma funcionalidade é considerada pronta sem teste.

**Por quê:** a integração com banco real pega o que mocks escondem, e o teste de "outro usuário" protege o princípio VII.

### IX. Gate de validação

- Ao final de CADA implementação o agente MUST executar `dotnet build` e `dotnet test` em `api/` e só avançar ou concluir com ambos verdes.
- Se a mudança tocar `src/` ou `tests/` do front-end, o agente MUST executar também `npm run check`.
- Falhas MUST ser corrigidas. Testes MUST NOT ser pulados, desativados ou apagados para passar o gate.

**Por quê:** "pronto" significa verificado, não só escrito.

## Restrições técnicas

- Async de ponta a ponta. `CancellationToken` MUST ser propagado em todo I/O.
- Configuração via Options pattern, com validação na inicialização (`ValidateOnStart`).
- Logs estruturados, sem conteúdo de SQL (princípio I).
- Tempo MUST vir de `TimeProvider`, nunca de `DateTime.Now` / `DateTime.UtcNow`, para que datas e expiração de sessão sejam testáveis.
- Migrations EF Core versionadas no repositório e revisadas antes do merge; nenhuma migration destrutiva sem plano de reversão na spec.
- A API MUST expor documento OpenAPI gerado a partir dos endpoints.
- Contratos compartilhados com o front-end (dialetos, preferências) MUST aceitar exatamente os mesmos valores de `src/features/sql-formatter/`. Uma mudança de um lado exige a mudança do outro na mesma entrega.

## Estrutura do repositório

```
api/
  Querylet.Api.slnx
  Directory.Build.props
  Directory.Packages.props
  src/Querylet.Api/
    Modules/
      Queries/        <slice>/ endpoint, request, response, validator, handler
      Collections/
      Shares/
      Users/
    Shared/           Result, Error, infraestrutura, abstrações
  tests/
    Querylet.Api.UnitTests/
    Querylet.Api.IntegrationTests/
src/                  Front-end (inalterado)
.specify/             Constituição, specs, planos e tarefas
```

## Fluxo de desenvolvimento

`constitution` → `specify` → `plan` → `tasks` → `implement`

1. **specify:** o quê e por quê, sem detalhes de implementação.
2. **plan:** como, verificado contra esta constituição. Cada violação precisa de justificativa explícita ou é rejeitada.
3. **tasks:** passos pequenos, sequenciais e testáveis.
4. **implement:** uma tarefa por vez, com o gate (princípio IX) a cada tarefa.

## Governança

- Esta constituição prevalece sobre specs, planos e tarefas. Em conflito, a spec ou o plano é que muda.
- Emendas MUST ser versionadas (SemVer) e registradas no histórico abaixo:
  - **MAJOR:** remove ou redefine um princípio de forma incompatível.
  - **MINOR:** adiciona um princípio, módulo ou seção.
  - **PATCH:** esclarecimento de texto, sem mudança de regra.
- Decisões de arquitetura que derivam de uma emenda MUST ter um ADR em `docs/adr/`.
- Revisões de PR na `api/` MUST verificar conformidade com esta constituição.

## Histórico de emendas

| Versão | Data | Mudança |
| --- | --- | --- |
| 1.0.0 | 2026-11-26 | Ratificação: API opcional para salvar e compartilhar consultas, módulos `Queries`, `Collections`, `Shares`, `Users`, princípios I a IX |
| 1.1.0 | 2026-11-26 | Spec 001: login apenas com Google e GitHub (ADR-0008) e pacotes de autenticação na stack; links sem expiração por tempo, `410` para link revogado, de consulta apagada ou de conta excluída |
| 1.1.1 | 2026-11-26 | Esclarece o tamanho de ids no princípio VII: UUID v4 para recursos com verificação de dona; no mínimo 128 bits para tokens que sozinhos dão acesso (plano da spec 001, research D-03) |
