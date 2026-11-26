# Tarefas: Spec 002, integração do app web com a API

| | |
| --- | --- |
| **Spec** | [spec.md](spec.md) · **Plano** | [plan.md](plan.md) |
| **Gate** | `npm run check` (typecheck, lint, test, build) |

Execução em ondas, com agentes em paralelo. Cada agente edita só os arquivos do seu pacote (tabela do plano); a integração em arquivos compartilhados é feita depois, em uma etapa só.

## Onda 1 (paralela)

- [x] T201 [P] [US1] Pacote A: tipos e cliente HTTP em `src/features/api/**` com testes — FR-104, FR-107
- [x] T202 [P] [US1] Pacote A: `AccountProvider`, `useAccount`, aviso `?signin=cancelled` — FR-101, FR-103
- [x] T203 [P] [US1] Pacote A: `AccountMenu` (entrar, sair, excluir conta com `DELETE`) — FR-102, FR-112
- [x] T204 [P] [US3] Pacote B: entrada `s/index.html` e `src/share/**` (página pública somente leitura, estados 404/410/rede) — FR-109, FR-110

## Onda 2 (paralela, depende de A)

- [ ] T205 [P] [US2] Pacote C: botão Salvar, diálogo de título, atualizar consulta aberta, conflito de versão — FR-105, FR-107
- [ ] T206 [P] [US2] Pacote C: gaveta "Minhas consultas" (lista paginada, abrir, apagar) — FR-106
- [x] T207 [P] [US3] Pacote D: painel de compartilhamento (criar/copiar/revogar) — FR-108
- [x] T208 [P] [US4] Pacote D: coleções (criar, renomear, apagar, filtrar, mover) — FR-111

## Onda 3 (integração, em série)

- [x] T209 *(feito em `src/app/AccountActions.tsx`, com `loadQuery` no workspace e um slot `accountActions` na toolbar)* Ligar `AccountProvider`, `AccountMenu`, Salvar, gaveta e painel em `App.tsx`, `Header.tsx`, `Toolbar.tsx`; carregar sob demanda
- [x] T210 *(parcial: `vite.config.ts` e `.env.example` prontos; falta a reescrita `/s/*` na hospedagem de produção e uma nota no README)* `vite.config.ts` (entrada `s/`), rota `/s/{token}` em dev e em `preview`, `.env.example`, README
- [ ] T211 *(parcial: gate verde — typecheck, lint, 209 testes e build; navegador contra a API local confirmou o login oferecido, o convite ao salvar e a página `/s/{token}` com 200, 404 e 410; falta o fluxo logado, que precisa de OAuth real)* Gate final, revisão cruzada de acessibilidade e de privacidade (nenhuma chamada automática além de `GET /api/me`), verificação em navegador (desktop e 375 px) contra a API local
- [ ] T212 Atualizar SRS (FR-50 a FR-54 viram atendidos), README e este arquivo

## Rastreabilidade

| Requisito | Tarefas |
| --- | --- |
| FR-101 | T202, T209 |
| FR-102, FR-103 | T202, T203 |
| FR-104 | T201 |
| FR-105, FR-106 | T205, T206 |
| FR-107 | T201, T205 |
| FR-108 | T207 |
| FR-109, FR-110 | T204 |
| FR-111 | T208 |
| FR-112 | T203 |
| FR-113 | T202, T205 (revisão em T211) |
| NFR-101 | T211 |
| NFR-102, NFR-103 | T203, T204, T206, T207, T208, T211 |
| NFR-104 | T209 |
