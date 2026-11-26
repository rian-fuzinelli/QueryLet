# Quickstart: Spec 001, MVP da Querylet API

Como rodar e verificar a API de ponta a ponta. Os comandos assumem a raiz do repositório.

## Pré-requisitos

| Ferramenta | Verificação | Esperado |
| --- | --- | --- |
| .NET SDK 10 | `dotnet --list-sdks` | uma linha `10.0.4xx` |
| Docker | `docker version --format '{{.Server.Version}}'` | uma versão (o daemon precisa estar rodando) |
| Ferramenta EF Core | `dotnet tool restore` (manifesto em `api/.config/dotnet-tools.json`) | `dotnet-ef` restaurado |

## 1. Gate de validação

```bash
cd api
dotnet build
dotnet test
```

Esperado: build sem erros **e sem warnings**; todos os testes passam. Os testes de integração sobem um PostgreSQL em container sozinhos.

## 2. Rodar localmente

Suba o banco:

```bash
docker run -d --name querylet-db -p 5432:5432 -e POSTGRES_PASSWORD=querylet -e POSTGRES_DB=querylet postgres:17-alpine
```

Configure os segredos (apps OAuth criados no Google Cloud Console e em GitHub → Settings → Developer settings, com callbacks `http://localhost:5080/api/auth/callback/google` e `.../github`):

```bash
cd api/src/Querylet.Api
dotnet user-secrets set "ConnectionStrings:Querylet" "Host=localhost;Database=querylet;Username=postgres;Password=querylet"
dotnet user-secrets set "Authentication:Google:ClientId" "<id>"
dotnet user-secrets set "Authentication:Google:ClientSecret" "<secret>"
dotnet user-secrets set "Authentication:GitHub:ClientId" "<id>"
dotnet user-secrets set "Authentication:GitHub:ClientSecret" "<secret>"
dotnet run
```

Esperado: a API ouve em `http://localhost:5080`, aplica a migração `InitialSchema` (só em Development) e publica o documento OpenAPI em `/openapi/v1.json`.

> Cookies `__Host-` exigem HTTPS fora de `localhost`. Em produção, o app e a API MUST ficar no mesmo site (ADR-0008).

## 3. Verificação de ponta a ponta (manual)

1. Abra `http://localhost:5080/api/auth/sign-in/github?returnUrl=http://localhost:5173/app/` no navegador e entre. **Esperado:** volta para o app com o cookie `__Host-querylet` definido; nenhum formulário de cadastro.
2. No console do navegador, na origem do app:

   ```js
   const api = (p, o = {}) => fetch('http://localhost:5080' + p, { credentials: 'include', headers: { 'Content-Type': 'application/json', 'X-Querylet-Client': 'web' }, ...o }).then(async r => [r.status, await r.text()])
   await api('/api/me')
   await api('/api/queries', { method: 'POST', body: JSON.stringify({ title: 'Pedidos', sql: 'select * from pedidos', dialect: 'postgresql', preferences: { keywordCase: 'upper', indentation: '2', linesBetweenStatements: 1, logicalOperator: 'before', caseDataTypes: true } }) })
   ```

   **Esperado:** `200` com a conta; depois `201` com a consulta e `version`.
3. Compartilhe: `await api('/api/queries/<id>/share', { method: 'POST' })` → `201` com `url`. Repita → `200` com o mesmo token.
4. Numa janela anônima, abra `http://localhost:5080/api/shares/<token>`. **Esperado:** `200` com título, SQL, dialeto, preferências e nome de exibição, sem e-mail nem ids.
5. Revogue: `await api('/api/queries/<id>/share', { method: 'DELETE' })` → `204`. Reabra o link → `410`.
6. Exclua a conta: `await api('/api/me', { method: 'DELETE', body: JSON.stringify({ confirmation: 'DELETE' }) })` → `204`. `await api('/api/me')` → `401`.
7. Confira os logs do processo: nenhuma ocorrência de `select * from pedidos` nem de `Pedidos` (SC-005).

## 4. Desempenho (SC-007)

Com 1.000 consultas na conta (o teste `LimitsTests` tem um gerador), meça `GET /api/queries` e `GET /api/queries/{id}`:

```bash
curl -s -o /dev/null -w "%{time_total}\n" --cookie "__Host-querylet=<valor>" http://localhost:5080/api/queries
```

Esperado: abaixo de 1 segundo em 95% das medições locais.

## 5. Limpeza

```bash
docker rm -f querylet-db
```
