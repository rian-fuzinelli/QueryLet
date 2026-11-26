# Spec 001: MVP da Querylet API (salvar, compartilhar e organizar consultas)

| | |
| --- | --- |
| **Número** | 001 |
| **Status** | Rascunho |
| **Data** | 2026-11-26 |
| **Constituição** | [v1.1.0](../../.specify/memory/constitution.md) |
| **Decisões relacionadas** | [ADR-0001](../../docs/adr/0001-format-in-the-browser.md), [ADR-0007](../../docs/adr/0007-optional-api-for-saving-and-sharing.md), [ADR-0008](../../docs/adr/0008-social-login-with-google-and-github.md) |

## Contexto

Hoje a Querylet formata SQL só no navegador. O rascunho fica no `localStorage`, então some ao trocar de computador ou limpar o navegador, e não há como mandar uma consulta formatada para um colega a não ser copiando e colando o texto.

Quem formata as mesmas consultas com frequência (desenvolvedores, analistas, revisores) quer guardá-las, acessá-las de qualquer lugar e compartilhá-las por um link.

Esta spec define a capacidade do servidor para isso. O formatador continua funcionando sem conta e sem rede: nada é enviado ao servidor sem uma ação explícita da pessoa (constituição, princípio I).

**Ator principal:** pessoa usuária da Querylet, por meio do app web (o cliente da API).
**Ator secundário:** quem recebe um link de compartilhamento, sem conta.

## User stories

### US1: Entrar e salvar consultas (P1)

Como pessoa que formata SQL com frequência, quero entrar com minha conta Google ou GitHub e salvar uma consulta, para reabri-la depois em qualquer dispositivo.

Entrega valor sozinha: com ela, já é possível guardar e recuperar consultas entre dispositivos.

| # | Given | When | Then |
| --- | --- | --- | --- |
| 1 | Uma pessoa sem sessão | ela entra com Google ou GitHub pela primeira vez | ela passa a ter acesso à API, sem preencher cadastro, e sua lista de consultas está vazia |
| 2 | Uma pessoa autenticada | ela salva uma consulta com título, SQL, dialeto e preferências de formatação | a consulta aparece na lista dela com esses dados exatamente como enviados |
| 3 | Uma consulta salva | a mesma pessoa entra em outro dispositivo e abre a consulta | o SQL, o dialeto e as preferências são idênticos aos salvos |
| 4 | Uma consulta salva | a dona altera o título ou o SQL | a lista mostra a versão nova e a data de atualização muda |
| 5 | Uma consulta salva | a dona a apaga | ela não aparece mais e não pode ser aberta |
| 6 | Uma consulta de outra pessoa | alguém tenta abrir, alterar ou apagar essa consulta | a resposta é "não encontrado", sem revelar que ela existe |
| 7 | Uma pessoa autenticada | ela sai da conta | os pedidos seguintes exigem entrar de novo |

### US2: Compartilhar uma consulta por link (P2)

Como dona de uma consulta, quero gerar um link público somente leitura, para que um colega veja a consulta sem precisar de conta.

| # | Given | When | Then |
| --- | --- | --- | --- |
| 1 | Uma consulta salva | a dona pede um link de compartilhamento | ela recebe um link público e imprevisível |
| 2 | Uma consulta que já tem link ativo | a dona pede o link de novo | recebe o mesmo link, sem criar outro |
| 3 | Um link ativo | qualquer pessoa, sem conta, abre o link | vê título, SQL, dialeto e preferências da versão salva mais recente, sem dados da dona além do nome de exibição |
| 4 | Um link ativo | a dona revoga o link | o link para de funcionar na próxima abertura e responde que não está mais disponível |
| 5 | Um link revogado | a dona pede um link de novo | recebe um link novo, diferente do anterior; o antigo continua indisponível |
| 6 | Uma consulta compartilhada | a dona apaga a consulta | o link passa a responder que não está mais disponível |
| 7 | Um link qualquer | alguém tenta alterar a consulta por ele | a operação é recusada; o link é somente leitura |

### US3: Organizar consultas em coleções (P3)

Como pessoa com muitas consultas salvas, quero agrupá-las em coleções, para encontrá-las mais rápido.

| # | Given | When | Then |
| --- | --- | --- | --- |
| 1 | Uma pessoa autenticada | ela cria uma coleção com um nome | a coleção aparece na lista dela, vazia |
| 2 | Uma coleção e uma consulta da mesma pessoa | ela coloca a consulta na coleção | a consulta aparece ao listar a coleção |
| 3 | Uma consulta numa coleção | a dona a move para outra coleção ou a tira da coleção | a consulta passa a aparecer só no novo lugar |
| 4 | Uma coleção com consultas | a dona renomeia a coleção | as consultas continuam nela |
| 5 | Uma coleção com consultas | a dona apaga a coleção | as consultas **não** são apagadas; ficam sem coleção |
| 6 | Uma coleção de outra pessoa | alguém tenta listar, alterar ou usá-la | a resposta é "não encontrado" |

### US4: Excluir a conta e todos os dados (P4)

Como pessoa usuária, quero excluir minha conta, para que nada do que salvei continue no servidor.

| # | Given | When | Then |
| --- | --- | --- | --- |
| 1 | Uma pessoa com consultas, coleções e links | ela confirma a exclusão da conta | consultas, coleções, links e dados de identidade são removidos |
| 2 | Uma conta excluída | alguém abre um link que ela tinha compartilhado | o link responde que não está mais disponível |
| 3 | Uma conta excluída | a pessoa entra de novo com o mesmo Google ou GitHub | ela começa do zero, sem nenhum dado anterior |

## Requisitos funcionais

### Identidade (módulo Users)

- **FR-001:** O sistema MUST permitir entrar apenas com contas Google ou GitHub (login social). Não há cadastro próprio, senha nem confirmação de e-mail.
- **FR-002:** No primeiro login, o sistema MUST criar a conta automaticamente a partir dos dados do provedor (identificador do provedor, nome de exibição e e-mail), sem formulário.
- **FR-003:** Uma mesma pessoa MAY entrar pelos dois provedores; se os e-mails verificados coincidirem, o sistema SHOULD tratá-los como a mesma conta. *(Ver premissa P-03.)*
- **FR-004:** O sistema MUST permitir sair da sessão, invalidando-a.
- **FR-005:** Toda operação, exceto abrir um link de compartilhamento, MUST exigir uma sessão válida.
- **FR-006:** A pessoa MUST poder excluir a própria conta, com confirmação explícita, removendo todos os seus dados (US4).

### Consultas salvas (módulo Queries)

- **FR-010:** Uma pessoa autenticada MUST poder salvar uma consulta com título, SQL, dialeto e preferências de formatação.
- **FR-011:** Dialeto e preferências MUST aceitar exatamente os mesmos valores do formatador web (sete dialetos; caixa de palavras-chave, indentação, linhas entre instruções, posição de AND/OR, caixa de tipos de dados). Valores desconhecidos MUST ser recusados.
- **FR-012:** O SQL MUST ser armazenado e devolvido byte a byte como enviado. O servidor não formata nem altera o texto.
- **FR-013:** A pessoa MUST poder listar suas consultas, da atualização mais recente para a mais antiga, em páginas.
- **FR-014:** A pessoa MUST poder abrir, alterar (título, SQL, dialeto, preferências) e apagar uma consulta sua.
- **FR-015:** Cada consulta MUST registrar data de criação e data da última alteração.
- **FR-016:** Título MUST ser obrigatório, com 1 a 120 caracteres sem contar espaços nas pontas.
- **FR-017:** O SQL MUST ser obrigatório, não pode ser só espaços, e tem no máximo 200.000 caracteres.

### Compartilhamento (módulo Shares)

- **FR-020:** A dona MUST poder gerar um link público somente leitura para uma consulta sua.
- **FR-021:** Cada consulta MUST ter no máximo um link ativo; pedir o link de novo devolve o ativo.
- **FR-022:** Links MUST NOT expirar por tempo. Um link deixa de funcionar apenas quando é revogado, quando a consulta é apagada ou quando a conta é excluída.
- **FR-023:** O link MUST mostrar a versão salva mais recente da consulta: título, SQL, dialeto, preferências e o nome de exibição da dona. MUST NOT expor e-mail, identificadores internos nem outras consultas.
- **FR-024:** A dona MUST poder revogar o link. Um link revogado nunca volta a funcionar; um novo compartilhamento gera um link diferente.
- **FR-025:** Abrir um link revogado ou de consulta apagada MUST responder que o recurso não está mais disponível, de forma distinta de um link que nunca existiu.
- **FR-026:** A dona MUST poder saber se uma consulta sua tem link ativo, e qual é.

### Coleções (módulo Collections)

- **FR-030:** A pessoa MUST poder criar, renomear, listar e apagar coleções suas.
- **FR-031:** Nome de coleção MUST ter 1 a 80 caracteres sem contar espaços nas pontas, e MUST ser único entre as coleções da mesma pessoa, sem diferenciar maiúsculas e minúsculas.
- **FR-032:** Uma consulta MUST pertencer a no máximo uma coleção, ou a nenhuma.
- **FR-033:** A pessoa MUST poder colocar, mover e tirar uma consulta sua de uma coleção sua.
- **FR-034:** Apagar uma coleção MUST NOT apagar as consultas dela; elas ficam sem coleção.
- **FR-035:** A pessoa MUST poder listar as consultas de uma coleção, e as consultas sem coleção.

### Limites

- **FR-040:** Cada conta MUST ter no máximo 1.000 consultas e 100 coleções. Ao atingir o limite, a operação MUST ser recusada com uma mensagem que diga qual limite foi atingido.

## Requisitos não funcionais

| ID | Requisito | Princípio |
| --- | --- | --- |
| NFR-001 | O SQL só chega ao servidor por uma ação explícita de salvar. O formatador continua funcionando por completo sem sessão e sem rede. | I |
| NFR-002 | O texto do SQL e o título MUST NOT aparecer em logs, traces, métricas ou mensagens de erro. | I |
| NFR-003 | A exclusão de conta, consulta ou coleção MUST remover os dados de fato, sem cópia recuperável pela aplicação. | I |
| NFR-004 | Recurso de outra pessoa MUST responder como inexistente, em toda operação. | VII |
| NFR-005 | Links e identificadores expostos MUST ser imprevisíveis (no mínimo 128 bits aleatórios). | VII |
| NFR-006 | A abertura de links públicos e o login MUST ter limite de requisições por origem. | VII |
| NFR-007 | Erros MUST seguir um formato único e legível por máquina, com um tipo estável por erro e mensagem que diga o que corrigir. | V |
| NFR-008 | Do servidor, o sistema guarda da identidade apenas o necessário: identificador do provedor, nome de exibição e e-mail. Tokens de acesso do provedor MUST NOT ser guardados além do login. | I, VII |

## Entidades-chave

| Entidade | Significado | Relações |
| --- | --- | --- |
| **Conta** | Uma pessoa usuária. Tem nome de exibição e e-mail vindos do provedor. | Tem uma ou mais Identidades externas; tem Consultas e Coleções |
| **Identidade externa** | O vínculo com um provedor (Google ou GitHub) e o identificador da pessoa nele. | Pertence a uma Conta |
| **Consulta salva** | Título, SQL, dialeto, preferências de formatação e datas. | Pertence a uma Conta; está em zero ou uma Coleção; tem zero ou um Link ativo |
| **Coleção** | Agrupamento nomeado de consultas. | Pertence a uma Conta; contém Consultas |
| **Link de compartilhamento** | Acesso público somente leitura a uma consulta. Estados: ativo ou revogado. | Aponta para uma Consulta |

## Critérios de sucesso

- **SC-001:** Uma consulta salva e reaberta em outro dispositivo tem SQL, dialeto e preferências idênticos aos enviados, em 100% dos casos de teste (incluindo SQL com acentos, emoji, quebras de linha mistas e o tamanho máximo).
- **SC-002:** Em todas as operações sobre consultas, coleções e links, nenhuma pessoa consegue ler, alterar ou descobrir dados de outra (verificado por teste em cada operação).
- **SC-003:** Um link revogado deixa de mostrar a consulta já na primeira abertura após a revogação.
- **SC-004:** Após excluir a conta, nenhuma consulta, coleção ou link dela pode ser obtido por qualquer operação.
- **SC-005:** Durante toda a suíte de testes, nenhum log contém o texto de um SQL ou título enviado.
- **SC-006:** Uma pessoa nova consegue entrar e salvar a primeira consulta em menos de 30 segundos, sem preencher nenhum formulário.
- **SC-007:** Com carga normal, 95% das operações de salvar, listar e abrir terminam em menos de 1 segundo.

## Edge cases

| Caso | Comportamento esperado |
| --- | --- |
| SQL vazio ou só espaços | Recusado como entrada inválida |
| SQL com exatamente 200.000 caracteres / com 200.001 | Aceito / recusado como entrada inválida |
| Título vazio, só espaços ou acima de 120 caracteres | Recusado como entrada inválida |
| Dialeto ou preferência fora da lista | Recusado como entrada inválida, indicando o campo |
| Consulta ou coleção inexistente, ou de outra pessoa | "Não encontrado" |
| Link que nunca existiu | "Não encontrado" |
| Link revogado, de consulta apagada ou de conta excluída | "Não está mais disponível" |
| Nome de coleção repetido (inclusive só com caixa diferente) | Recusado como conflito |
| Colocar consulta em coleção de outra pessoa | "Não encontrado" |
| Duas alterações simultâneas na mesma consulta | A segunda é recusada como conflito, sem sobrescrever a primeira em silêncio |
| Dois pedidos simultâneos de link para a mesma consulta | Os dois recebem o mesmo link |
| Limite de 1.000 consultas ou 100 coleções atingido | Recusado, com mensagem dizendo qual limite |
| Sessão expirada ou ausente | "Não autenticado"; nenhum dado é alterado |
| Login cancelado ou negado no provedor | Nenhuma conta é criada |
| Provedor não devolve e-mail (ex.: e-mail privado no GitHub) | A conta é criada mesmo assim, sem e-mail; não é unificada com outra |

## Fora de escopo

- Formatar SQL no servidor (ADR-0007).
- Telas do app web para entrar, salvar, listar e compartilhar. Ficam para uma spec própria (002), que consome esta API.
- Cadastro com e-mail e senha, ou outros provedores além de Google e GitHub.
- Expiração de links por tempo, links com senha, links editáveis.
- Histórico de versões de uma consulta.
- Compartilhar coleções inteiras, times, permissões entre contas.
- Busca por texto dentro do SQL.
- Exportação e importação em massa.

## Dependências e premissas

- **P-01:** O login com Google e GitHub e a sessão seguem o [ADR-0008](../../docs/adr/0008-social-login-with-google-and-github.md).
- **P-02:** Os limites de tamanho (120 / 80 / 200.000 caracteres) e de quantidade (1.000 consultas, 100 coleções) são valores iniciais, ajustáveis por configuração sem mudar esta spec.
- **P-03:** A unificação de contas pelo e-mail (FR-003) só vale para e-mails marcados como verificados pelo provedor.
- **P-04:** O link mostra sempre a versão mais recente da consulta; a dona é responsável pelo que altera depois de compartilhar.
- **P-05:** O app web segue funcionando por completo sem a API; a indisponibilidade da API afeta só salvar, listar e compartilhar.

## Documentos atualizados com esta spec

| Documento | Mudança |
| --- | --- |
| `.specify/memory/constitution.md` | 1.1.0: login apenas com Google e GitHub, pacotes de autenticação na stack, links sem expiração por tempo |
| `docs/adr/0008-social-login-with-google-and-github.md` | Nova decisão de identidade e sessão |
| `docs/srs.md` | NFR-01 reescrito; contas e links passam a requisitos planejados |
| `README.md` | Seção sobre o que envia dados ao servidor e o que não envia |
