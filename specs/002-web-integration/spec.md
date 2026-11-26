# Spec 002: Integração do app web com a Querylet API

| | |
| --- | --- |
| **Número** | 002 |
| **Status** | Rascunho (decisões de produto tomadas por padrão, ver "Premissas") |
| **Data** | 2026-11-26 |
| **Depende de** | [Spec 001](../001-api-mvp/spec.md) (API implementada), [contrato OpenAPI](../001-api-mvp/contracts/openapi.yaml) |
| **Decisões** | [ADR-0001](../../docs/adr/0001-format-in-the-browser.md), [ADR-0007](../../docs/adr/0007-optional-api-for-saving-and-sharing.md), [ADR-0008](../../docs/adr/0008-social-login-with-google-and-github.md) |

## Contexto

A API de salvar, compartilhar e organizar consultas existe, mas nenhuma tela a usa. Esta spec define o que a pessoa vê e faz no app web. O formatador continua funcionando por completo sem conta e sem rede: tudo aqui é opcional e só envia SQL ao servidor quando a pessoa pede.

## User stories

### US1: Entrar com Google ou GitHub (P1)

| # | Given | When | Then |
| --- | --- | --- | --- |
| 1 | Pessoa sem sessão no formatador | olha o cabeçalho | vê "Entrar" com opções Google e GitHub; o formatador funciona normalmente |
| 2 | Pessoa clica em um provedor | conclui o login no provedor | volta ao formatador logada; o cabeçalho mostra o nome e o menu da conta; o texto que estava no editor continua lá |
| 3 | Pessoa logada | abre o menu da conta | vê "Sair" e "Excluir conta" |
| 4 | Pessoa cancela o login no provedor | volta ao app (`?signin=cancelled`) | vê um aviso curto e continua sem sessão |
| 5 | Sessão expirada | tenta salvar | vê "Sua sessão expirou. Entre de novo." e o texto não é perdido |
| 6 | API fora do ar | abre o app | o formatador funciona; o cabeçalho mostra "Entrar" desabilitado com dica de que o serviço está indisponível |

### US2: Salvar e reabrir consultas (P1)

| # | Given | When | Then |
| --- | --- | --- | --- |
| 1 | Pessoa logada com SQL no editor | clica em "Salvar" e dá um título | a consulta é salva com o dialeto e as preferências atuais; aparece um aviso "Salvo" |
| 2 | Consulta aberta de "Minhas consultas" | altera o texto e clica em "Salvar" | a consulta é atualizada (sem criar outra) |
| 3 | Pessoa logada | abre "Minhas consultas" | vê a lista, da mais recente à mais antiga, com título, dialeto e data; carrega mais ao chegar ao fim |
| 4 | Lista aberta | clica em uma consulta | o SQL, o dialeto e as preferências vão para o editor |
| 5 | Edição de uma consulta já alterada em outro lugar | salva | vê "Esta consulta mudou em outro lugar. Recarregue para ver a versão nova." com as opções Recarregar e Salvar como nova |
| 6 | Consulta na lista | clica em "Apagar" e confirma | some da lista |
| 7 | Pessoa sem sessão | clica em "Salvar" | vê o convite a entrar; o texto não é perdido |
| 8 | Limite de 1.000 consultas | tenta salvar | vê a mensagem da API dizendo qual limite foi atingido |

### US3: Compartilhar por link (P2)

| # | Given | When | Then |
| --- | --- | --- | --- |
| 1 | Consulta salva | clica em "Compartilhar" | o link é gerado e copiado; aparece "Link copiado" |
| 2 | Consulta já compartilhada | abre o painel de compartilhamento | vê o link ativo, com "Copiar" e "Parar de compartilhar" |
| 3 | Link ativo | clica em "Parar de compartilhar" | o link é revogado e a consulta volta a "não compartilhada" |
| 4 | Qualquer pessoa, sem conta | abre `/s/{token}` | vê título, SQL formatado em modo leitura, dialeto e o nome de quem compartilhou, com "Abrir no formatador" |
| 5 | Link revogado, de consulta apagada ou de conta excluída | abre `/s/{token}` | vê "Este link não está mais disponível." |
| 6 | Link que nunca existiu | abre `/s/{token}` | vê "Link não encontrado." |
| 7 | Página `/s/{token}` | clica em "Abrir no formatador" | o texto vai para o editor do formatador, **sem salvar nada** (cópia local) |

### US4: Organizar em coleções (P3)

| # | Given | When | Then |
| --- | --- | --- | --- |
| 1 | "Minhas consultas" | cria uma coleção com um nome | a coleção aparece na barra lateral da lista |
| 2 | Coleção selecionada | olha a lista | vê só as consultas dela; "Sem coleção" mostra as soltas |
| 3 | Consulta na lista | escolhe outra coleção (ou "Sem coleção") | a consulta muda de lugar |
| 4 | Coleção | renomeia ou apaga | renomear mantém as consultas; apagar mantém as consultas sem coleção |
| 5 | Nome repetido | cria | vê "Você já tem uma coleção com esse nome." |

### US5: Excluir a conta (P3)

| # | Given | When | Then |
| --- | --- | --- | --- |
| 1 | Menu da conta | clica em "Excluir conta" | vê o aviso do que será apagado e um campo para digitar `DELETE` |
| 2 | Texto digitado exatamente | confirma | a conta é excluída, a sessão termina e o app volta ao estado sem conta; o rascunho local continua |

## Requisitos funcionais

- **FR-101:** O app MUST funcionar por completo sem sessão e sem a API (NFR-101).
- **FR-102:** O cabeçalho MUST mostrar "Entrar" (Google, GitHub) sem sessão e o nome da pessoa com menu (Sair, Excluir conta) com sessão.
- **FR-103:** O login MUST usar redirecionamento para `/api/auth/sign-in/{provider}?returnUrl=…` e voltar ao app; o texto do editor MUST sobreviver ao redirecionamento (o rascunho local já faz isso).
- **FR-104:** Toda requisição que altera dados MUST enviar `X-Querylet-Client: web` e usar cookies (`credentials: include`).
- **FR-105:** "Salvar" MUST enviar título, SQL, dialeto e preferências atuais, e atualizar a consulta aberta quando houver uma (com `version`).
- **FR-106:** "Minhas consultas" MUST listar com paginação por cursor e permitir abrir, apagar e filtrar por coleção.
- **FR-107:** Erros da API MUST ser mostrados com a mensagem do campo `detail` do Problem Details, e conflitos de versão MUST oferecer "Recarregar" e "Salvar como nova".
- **FR-108:** "Compartilhar" MUST criar ou reaproveitar o link, copiar a URL e permitir revogar.
- **FR-109:** A rota `/s/{token}` MUST existir como página própria, pública, somente leitura, e MUST tratar `404` e `410` com as mensagens da US3.
- **FR-110:** "Abrir no formatador" MUST copiar o conteúdo para o editor local sem chamar nenhum endpoint que altere dados.
- **FR-111:** Coleções MUST poder ser criadas, renomeadas, apagadas e usadas como filtro; mover uma consulta MUST usar `version`.
- **FR-112:** Excluir a conta MUST exigir digitar `DELETE` e limpar o estado de sessão do app.
- **FR-113:** Rascunho, preferências e tema continuam em `localStorage`; nada novo de conta MUST ser guardado em `localStorage` (a sessão é um cookie `HttpOnly`).

## Requisitos não funcionais

- **NFR-101 (privacidade):** nenhuma chamada à API acontece sem uma ação da pessoa, exceto `GET /api/me` ao abrir o app para saber se há sessão. O SQL nunca é enviado em chamadas automáticas.
- **NFR-102 (acessibilidade):** todos os controles novos alcançáveis por teclado, com nome acessível, foco visível; mudanças de estado anunciadas (`role="status"`); diálogos com foco preso e `Esc` fecha.
- **NFR-103 (layout):** funciona de 375 px para cima sem rolagem horizontal da página; "Minhas consultas" vira tela cheia no celular.
- **NFR-104 (desempenho):** o formatador não carrega mais código por causa da conta: o código de conta e de lista é carregado sob demanda.
- **NFR-105 (visual):** segue o sistema visual atual (azul-marinho escuro, botão principal com gradiente só em "Format SQL"; ações novas usam o estilo padrão).
- **NFR-106 (texto):** voz ativa, frases curtas, mesmo nome da ação em botão e aviso ("Salvar" → "Salvo").

## Edge cases

| Caso | Comportamento |
| --- | --- |
| `GET /api/me` falha por rede | Tratado como sem sessão; sem aviso intrusivo |
| `401` em qualquer ação | O app vira "sem sessão", mostra o convite a entrar e mantém o texto |
| `409 version-conflict` | Oferece Recarregar e Salvar como nova |
| `409 query-limit-reached` / `collection-limit-reached` / `collection-name-taken` | Mostra o `detail` da API |
| `429` | "Muitas tentativas. Espere um minuto." |
| Título vazio ao salvar | O botão fica desabilitado até haver título |
| Link `/s/{token}` com formato inválido | "Link não encontrado." |
| Duas abas abertas | Cada uma busca seu estado; sem sincronização em tempo real |

## Fora de escopo

- Login por e-mail e senha, outros provedores, mudar o nome ou a foto.
- Sincronização em tempo real entre abas ou dispositivos.
- Histórico de versões, busca por texto, compartilhar coleções, editar pelo link.
- Salvar automaticamente.
- Offline com fila de envio.

## Premissas (decisões tomadas por padrão; revise)

- **P-101:** Salvar é sempre manual; o título é pedido na primeira vez e pode ser editado.
- **P-102:** "Minhas consultas" é um painel lateral (gaveta) aberto por um botão no cabeçalho, e não uma página nova, para não sair do formatador.
- **P-103:** Em desenvolvimento, o app em `http://localhost:5173` chama a API em `http://localhost:5080` (mesmo site, portas diferentes), configurada por `VITE_API_BASE_URL`. Em produção, o app e a API ficam no mesmo site (ADR-0008).
- **P-104:** A página `/s/{token}` é uma terceira entrada Vite (`s/index.html`), servida pela hospedagem com reescrita de `/s/*` para ela.
- **P-105:** Textos da interface em inglês, como no resto do app. Os textos desta spec estão em português só para revisão.
