# SDD — integração e fluxos definidos até 10 de outubro de 2026

## Perfil implantado e recuperação de senha adiada — 2 de dezembro de 2026

Miguel confirmou que as correções de edição de perfil/e-mail já chegaram ao backend na nuvem; essa implantação deixa de ser pendência. O hash implantado não foi conferido pelo agente. A recuperação de senha permanece adiada por decisão do usuário, aguardando serviço de envio de e-mail/SMTP; manter o aviso de indisponibilidade atual.

## Validação compartilhada — 2 de dezembro de 2026

Prioridade confirmada por Miguel: validar a atualização automática da mesma lista com duas contas em dois aparelhos, incluindo alterações próximas, edição aberta, troca de tela e reconexão; conferir também a contagem de listas ativas nos cards de Home e Despensas. A implementação consulta revisões a cada seis segundos com a tela em foco e o app ativo e pausa durante edição/operações; não garante atualização instantânea ou fusão automática de gravações concorrentes. Investigar falhas relatadas antes de alterar código. A API roda na nuvem, sem confirmação do commit implantado.

Convite, entrada e visualização de produtos/listas já funcionaram no teste relatado. Cancelamento, saída e remoção seguem pendentes de validação individual. A ordenação de despensas por data foi adiada pelo usuário. Roteiro e resultados desta rodada em [Validação compartilhada](../reports/validacao-compartilhada-2026-12-02.md).

## Compartilhamento de despensas — 1º de dezembro de 2026

### Interface aprovada para continuidade

- **Home.** “Suas despensas” fica centralizado em relação à tela. O ícone verde de adicionar pessoa fica à direita, com tamanho 22 e área de toque 48 × 48. O leitor de tela anuncia “Usar convite”.
- **Despensas.** Avatar e título ficam centralizados. “Usar convite” é um atalho compacto alinhado à direita abaixo da busca, com ícone 20, texto 15 na escala padrão e altura mínima 48. O aumento de tamanho vale apenas para esses dois atalhos. “Criar” é a única ação flutuante.
- **Compartilhar despensa e Usar convite.** Os cabeçalhos seguem o padrão do app: título e ícone verde centralizados em conjunto, X padrão de cancelamento no canto superior direito, fora da rolagem. As orientações ficam centralizadas. Na entrada, o texto é “Cole o código que você recebeu.”, seguido do campo e da ação “Entrar”.
- **Editar despensa.** A mudança se limita ao painel Participantes. O formulário conserva o cabeçalho original, os campos, a exclusão e os botões Cancelar e Salvar juntos no rodapé. Quando só a conta atual participa, o painel mostra “Só você participa desta despensa.”. Com outras pessoas, mostra seus nomes, avatares e ações de remoção.
- **Sair da despensa.** Em Editar e Compartilhar, a ação fica no rodapé interno de Participantes, com texto vermelho discreto. Aparece quando há mais de um participante e pede confirmação.
- **Convite ativo.** O código selecionável, a validade e o botão secundário de contorno “Cancelar convite” ficam no mesmo bloco. Cancelar pede confirmação. “Compartilhar código” é a ação principal e abre o compartilhamento nativo.

Miguel aprovou a apresentação final. A verificação do fluxo de compartilhamento entre duas contas segue pendente. A validação geral da integração das listas de compras já foi relatada em etapa anterior.

Implementado diretamente no app, conforme escolha do usuário, seguindo os modais existentes do Figma. Referências lidas: Components, modal vazio `737:2234` e participantes/remoção `750:3434`. Foram mantidos o formulário atual e o endereço existente; o painel de participantes voltou ao modal de edição. Home e Despensas receberam a ação Entrar; o botão Compartilhar da despensa abre gestão de participantes e convite. Os estados de convite/entrada sem desenho próprio seguem os componentes e o padrão visual existentes. Nenhum arquivo do Figma foi alterado.

Skill `interaction-design`, de wshobson/agents, instalada globalmente em `C:/Users/Miguel Silva/.agents/skills/interaction-design` pelo CLI publicado no catálogo UI Skills. O instalador Python não estava disponível; usado `npx skills add ... --skill interaction-design --agent codex --global --yes`. A skill complementa a implementação de estados e feedback; Figma, React Native, tema e regras locais mantêm precedência. Não foi adicionada dependência de UI ao aplicativo. Os ícones de participantes e remoção seguem o padrão do app: componentes JavaScript em `src/assets/icons` (`UsersIcon` e `RemoveUserIcon`), com os traços do Figma e exportação via `export.js`.

Backend em `../sla`: novos GET `/pantries/{pantryId}/sharing`, POST/DELETE `.../invite` e DELETE `.../members/{userId}`. Entrada usa POST `/pantries-invites/join/{shareInvite}`; rotas antigas de criação e revogação foram coordenadas com o novo serviço. O fluxo compartilha um código UUID por meio do compartilhamento nativo; a outra pessoa informa esse código em Entrar. Não foram implementados links universais/deep links, envio automático de mensagens ou convite por e-mail. O convite vigente é reutilizado enquanto válido, com validade de 12 horas. Sem mudança de esquema/migration.

Mantida a decisão anterior de permissões iguais entre participantes, sem proprietário ou papéis por despensa. Operações de participação adquirem bloqueios na despensa e no usuário antes de modificar users_pantries. O último participante não pode sair deixando a despensa sem acesso: precisa convidar outra pessoa ou usar a exclusão existente. Remover alguém ou sair invalida o convite vigente; não representa banimento permanente, e uma nova entrada requer um novo convite válido. A revogação não remove os participantes atuais. Dados de membros não incluem e-mail. O app verifica a conta antes/depois das operações, impede envios simultâneos e exige atualização manual após resultado incerto, sem repetir gravações automaticamente.

Verificação: 54 scripts do mobile passaram sem falhas, incluindo os novos testes de contrato/autorização de conta, parsing de convite, leitura inválida, timeout sem retry, bloqueio de clique repetido, resposta tardia após troca de conta, estado incerto e correspondência dos SVGs locais com o original e dimensões 24x24. Os cenários antigos de formulário, agrupamento e pull-to-refresh passaram após ampliar os mocks para o novo componente. Os testes H2 de entrada/remoção/revogação, acesso, último participante e entrada concorrente foram preparados. A tentativa de executá-los no terminal parou antes dos testes por Java 17/release 25. Isso é uma limitação do terminal do agente, não um bloqueio da execução do servidor: o usuário confirmou que roda o backend pela própria IDE. Não presumir o JDK selecionado na IDE, sucesso dos testes H2 ou carregamento dos novos endpoints apenas dessa confirmação.

Próxima validação do usuário, com a versão nova carregada na IDE: gerar/compartilhar código com a conta A, entrar com B, consultar os mesmos produtos/listas, conferir participantes, remover B e confirmar perda de acesso/convite inválido, revogar convite e verificar que os atuais permanecem. Verificar layout no aparelho, nomes longos, lista de participantes extensa, erro/reconexão e entrada durante troca de sessão. A interface foi conferida contra o contexto/screenshot do Figma e por testes de árvore/estados; não foi renderizada ou testada fisicamente no Android/iOS pelo agente. Nenhum build, deploy, alteração automática de URL ou commit/push. Alterações humanas anteriores preservadas.


## Listas hospedadas — 1º de dezembro de 2026

O usuário autorizou excepcionalmente adicionar `grocery_lists.purchase_id` opcional e `completed_at`, com a migration correspondente. A restrição de não alterar o restante do esquema continua vigente. Também autorizou descartar listas locais de teste: uma leitura remota completa e validada substitui as listas somente daquela conta/despensa; falhas preservam o cache.

Implementação preparada no checkout `../sla` e no mobile: documentos de lista com itens e revisão calculada, criação/edição/remoção transacionais e conclusão com compra, estoque, vínculo e estado da lista na mesma transação. A conclusão manual sem selecionados não cria compra; NFC-e sem produtos registra identidade fiscal e total. Listas vazias são rejeitadas. Histórico recebe vínculo, data da compra, total e timestamp de conclusão do servidor. Linhas históricas anteriores à migration ficam sem vínculo/data, sem associação inferida por nome/data. Sem compra, a data do histórico usa o timestamp da conclusão. Listas concluídas não podem ser alteradas/excluídas; compras vinculadas não mudam de despensa.

Novos contratos: GET/POST `/pantries/{pantry}/grocery-documents`; PUT/DELETE `.../{listId}`; POST `/pantries/{pantryId}/grocery-lists/{listId}/complete`. Escritas em listas existentes exigem a revisão consultada; divergência retorna 409. Essa revisão não é versão monotônica nem idempotência. Resultado incerto exige atualizar antes de tentar novamente; não há repetição automática de gravações. Rotas antigas de listas coordenam gravações pelo bloqueio da despensa. Cache continua técnico, sem modo offline.

A migration `V4__link_grocery_list_purchase.sql` foi escrita, não aplicada pelo agente. Iniciar o backend com Flyway habilitado poderá aplicá-la ao banco configurado: conferir o ambiente antes de iniciar. O `.env` do backend já continha alteração humana e foi preservado; o ZIP não foi alterado. Nenhum deploy, troca de URL, commit/push ou build foi executado.

Os testes H2 preparados incluem conclusão, preço total, ausência de compra, autorização/conflito e rollback. A tentativa de executá-los parou antes dos testes com `release version 25 not supported`: a máquina tem Java 17 e o projeto exige JDK 25. Executar com JDK 25, depois validar HTTP/MySQL e Android: duas sessões, edição concorrente, NFC-e repetida, conclusão sem produtos, histórico em outro aparelho, rollback e resultado incerto. Não atribuir sucesso aos testes do backend ainda não executados. iOS físico não testado.


## Reaproveitamento da confirmação de inventário — 1º de dezembro de 2026

A leitura de inventário retorna cards e ocorrências da mesma projeção. Abrir a despensa e puxar para atualizar consultam o servidor. Após adicionar, editar, excluir ou ajustar saldo com confirmação remota e projeção local bem-sucedidas, atualizar a interface a partir dessa projeção, sem repetir a consulta completa. Alterar somente o agrupamento de marcas também usa os registros já confirmados. Validar a sessão na leitura da projeção e preservar a verificação de acesso à despensa.

Carregar metadados de despensas sem contagens de produtos quando o consumidor não utiliza essas contagens. Iniciar a atualização de notificações após carregar os produtos e executá-la sem prolongar a espera dos botões de gravação. Para a despensa recém-confirmada, reutilizar o inventário disponível; manter a leitura remota das demais e das atualizações normais de notificações. Essas medidas não estabelecem cache temporizado nem deduplicação de gravações e não substituem medições de desempenho no aparelho.

## Atualização manual dos produtos — 1º de dezembro de 2026

Na tela de produtos da despensa, puxar a lista para baixo consulta novamente produtos e saldos da API, incluindo mudanças de outros participantes. Manter busca, categorias e ordenação; permitir o gesto com lista vazia, curta ou sem resultados nos filtros. Mostrar o indicador durante a consulta e compartilhar a requisição entre gestos repetidos. Uma resposta de um foco anterior ou ultrapassada por uma leitura mais recente não deve substituir o estado confirmado. Falhas usam o aviso e a tentativa manual existentes, preservando o cache na camada de integração.

## Implementação do front e novo catálogo — 1º de dezembro de 2026

Por orientação do usuário, incorporado o redesenho de `origin/feature/Category` (`2e09c2e`): 11 categorias e respectivas cores, traduções, sugestões fiscais e gráficos. O domínio `categories.js` contém os nomes exatos do catálogo; não presumir IDs de API a partir da ordem local. A branch atualiza o catálogo/cache local para versão 14 com migração dos dados de versão 13, sem alterar o banco real.

Compras/produtos passam a ser consultados e gravados na API pessoal pelo front. O usuário autorizou descartar os registros locais de teste: uma leitura remota completa e válida substitui a projeção de compras/produtos daquela despensa/conta; falhas e respostas inválidas não apagam o cache. Dashboard, estimativas e notificações usam essa projeção. Compra manual e NFC-e usam a rota composta, com mercado opcional resolvido para ID via `/locations`, totais exatos e IDs retornados pelo servidor. Edição preserva quantidade comprada, usa saldo esperado e deriva o total unitário da quantidade comprada original.

O ajuste agregado foi implementado no backend pessoal e conectado ao contador: `PATCH /pantries/{pantryId}/products/stock`, corpo `{productIds, delta}`, resposta `{currentQuantity, items}`. Os IDs representam explicitamente o agrupamento escolhido no aparelho; o backend valida apresentação, participação e disponibilidade. Operação transacional com consumo por data crescente, reposição na data mais recente e sem regra especial de empate. Não há deduplicação persistida do delta.

Listas planejadas e seu histórico permanecem locais. A conclusão envia a compra ao servidor e, após confirmação, marca a lista localmente com o ID remoto; não há transação distribuída nem garantia de deduplicar uma nova tentativa após resultado incerto. Falha após confirmação exige consultar a despensa, sem repetição automática. Integração hospedada das listas e recuperação completa desse vínculo continuam pendentes. A disponibilidade real dos contratos depende de execução/validação da API pelo usuário; não foi alterada a URL nem feito deploy.

## Compras na mesma data sem tratamento especial — 1º de dezembro de 2026

Por decisão do usuário, não haverá tratamento especial de desempate entre compras do mesmo dia. Continuar priorizando a data da compra no consumo/reposição agregados; entre ocorrências com data igual, qualquer uma pode ser escolhida, sem garantir ordem de inserção. Essa regra substitui a exigência anterior de desempate e não impede implementar o ajuste agregado com o esquema existente.

## Compra composta e saldo na cópia pessoal atual — 1º de dezembro de 2026

Implementada nesta cópia a rota `POST /pantries/{pantryId}/purchases/with-items`: criação transacional, `items[].totalPrice` como total exato, localização opcional e, para NFC-e, `qrCodeId` mais `fiscalTotal`. A nota pode ser registrada sem produtos selecionados. A identidade e o total fiscal são preservados nas edições; duplicidade é verificada por despensa, com bloqueio pessimista da linha existente nas gravações desta API. Edições de produto só recalculam total em compra manual com uma ocorrência. Exclusão lógica não altera total e a exclusão de compras é bloqueada.

`PATCH /products/{id}/stock` aplica `delta` à ocorrência sob o mesmo bloqueio, sem alterar quantidade comprada/preço. Zero marca esgotamento; saldo positivo reativa o indicador e limpa a data. A edição absoluta exige `expectedCurrentQuantity`, retorna 409 se o saldo mudou e não permite mover a ocorrência para outra compra. Não há deduplicação de compra manual/delta nem mudança no esquema. O ajuste agregado ainda não foi implementado, mas não exige tratamento especial entre compras do mesmo dia, conforme decisão posterior do usuário. A API oficial, o banco implantado e a integração mobile não foram alterados; validação HTTP/MySQL e física permanece pendente.

## Retomada na versão pessoal — 1º de dezembro de 2026

O usuário confirmou que os ajustes da revisão do backend da equipe serão aplicados em sua API pessoal `../faltaoque.API`. Essa confirmação substitui o alvo separado descrito abaixo. Na cópia atual, sem metadados Git e sem a rota composta do handoff histórico, foi implementada a autorização por participação na criação e na mudança de despensa de uma compra; edição com mercado ausente também passa a ser aceita no serviço. Ainda não há criação conjunta transacional, preço total exato, preservação fiscal ou controle de concorrência confirmados nesta cópia. Não ativar escrita remota do mobile com base nos registros históricos de outra cópia. Nenhuma mudança de esquema ou implantação faz parte desta retomada.

## Próxima implementação: backend da equipe — 1º de dezembro de 2026

O usuário autorizou corrigir o backend recebido em `faltaoque.API-develop.zip` e retomar em outro chat. O servidor informado é `http://10.105.80.138:8080/`. Os registros abaixo sobre a API pessoal não comprovam implementações nesse backend. Antes de ativar a escrita remota no mobile, corrigir autorização de criação/mudança de despensa, gravação conjunta transacional, total exato sem perda de centavos e preservação do total fiscal, duplicidade de NFC-e por despensa, reposição e consistência de saldo concorrente. Manter o esquema existente; não criar migrations ou campos. A forma técnica deverá ser conferida no checkout da equipe, sem portar automaticamente as soluções da API pessoal. Evidências estáticas em `../reports/backend-equipe-develop-2026-12-01.md` e handoff prioritário em `../project/current-state.md`. As correções ainda não foram implementadas nem publicadas no backend da equipe.

## Ambiente das alterações e retomada — 1º de dezembro de 2026

O checkout `../faltaoque.API` é a **API pessoal, local e de teste do Miguel**, com somente dados de teste, conforme confirmação do usuário. Todas as implementações de 1º de dezembro registradas neste SDD referem-se a esse ambiente. Não considerar esses contratos publicados na API oficial da equipe ou disponíveis na hospedagem. O mobile ainda não foi conectado às rotas remotas de compras/produtos.

O trabalho continua usando exclusivamente o esquema existente, sem novas colunas, tabelas, constraints ou migrations. A criação composta oferece transação, sem deduplicação persistente de reenvios manuais. O contrato vigente recebe `items[].totalPrice` e mantém `price` como total da ocorrência. As referências anteriores a `unitPrice` no DTO composto são históricas e foram substituídas.

O handoff para outra máquina está consolidado no início de `../project/current-state.md` e requer obter as branches dos dois repositórios. O usuário sincronizou o código da API em `60aedbf` e autorizou commit/push da documentação posterior. Isso não significa publicação da API oficial ou teste físico. Compilação/build ficam com o usuário.

## Contrato de preços alinhado ao mobile — 1º de dezembro de 2026

O backend local passa a cumprir a semântica do SDD usando os campos existentes: price é o total da ocorrência e total_price é o total da compra. A criação composta recebe items[].totalPrice, preserva esse valor em price e soma os totais na compra. Três unidades por R$ 10 mantêm total de R$ 10; não dividir/arredondar antes de persistir. O unitário é derivado pela quantidade comprada, nunca pelo saldo. As rotas legadas de produto mantêm o nome price, agora total.

O usuário confirmou que o banco possui somente dados de teste. Registros anteriores e mocks com a convenção unitária não foram convertidos nem apagados; validar novas compras. A integração do mobile continua desativada nesta etapa. Nenhuma alteração de esquema/migration, acesso ao banco real ou publicação. Esta entrada substitui a convenção unitária temporária descrita nas etapas anteriores; não resolve por si só as pendências de edição de estoque ou preservação do total fiscal.


## Backend local: rota composta com o esquema existente — 1º de dezembro de 2026

O usuário determinou que todo trabalho utilize o banco existente, sem alterações de esquema ou novas migrations. Foram retiradas as colunas de identificação/hash de operação e as migrations propostas pelo agente; não foram aplicadas ao banco real.

Implementados no checkout local GET /pantries/{pantryId}/purchases, GET /pantries/{pantryId}/products e POST /pantries/{pantryId}/purchases/manual, com autorização por participação. A criação recebe título, data, localização opcional e itens e grava compra e produtos numa transação. A transação protege contra gravação parcial, mas requisições repetidas podem criar compras distintas; não há deduplicação persistente nem repetição automática após resultado incerto.

O DTO usa unitPrice explicitamente, mantendo a convenção unitária existente na API. Isso não substitui a regra de preço total exato do mobile nem autoriza perda de centavos. O suporte a mercado ausente depende da nulabilidade efetiva da coluna existente, ainda não conferida. Não criar mercado fictício para contornar incompatibilidade. A integração mobile permanece desativada até resolver essas compatibilidades. Ver docs/manual-purchase.md no backend.

## Perfil integrado com e-mail bloqueado — 30 de novembro de 2026

- O usuário autorizou integrar a edição após o ajuste de senha opcional e confirmou que mudar o e-mail ainda quebra o JWT; a correção permanece pendente no backend. O mobile libera Perfil na Home e permite editar nome, cor e senha, mantendo o e-mail visível e sem edição. Por solicitação posterior do usuário, o formulário não exibe mensagem sobre a indisponibilidade da alteração de e-mail. O serviço também impede enviar um e-mail diferente.
- PUT /users envia o ID de cor resolvido pelo catálogo e omite password quando vazio. A resposta confirmada atualiza a conta ativa e o SecureStore; senha não é persistida. Renovação de JWT preserva os dados mais recentes do perfil. Não há repetição automática de gravações nem alteração da URL do ambiente.
- Teste real na API local com conta de teste: cadastro 201, edição de nome sem password 200, novo login com a senha original 200 e nome atualizado confirmado; conta de teste excluída com 204. O Swagger ainda marca password como obrigatório, divergindo do comportamento observado. Não testada alteração real de e-mail. Disponibilidade dessas alterações na hospedagem não confirmada.
- Testes automatizados passaram para omissão/envio de senha, catálogo, persistência, conta divergente, bloqueio de e-mail, 401/403 e resposta atrasada após logout, além dos testes de autenticação, sessão segura, restauração e API de despensas. Sem build/bundle ou validação física Android/iOS nesta etapa. Próxima verificação: nome/cor e senha opcional no aparelho; liberar e-mail somente após conferir a correção do JWT.


## Edição de perfil: contrato acordado — 30 de novembro de 2026

- O usuário confirmou que o backend será alterado para tornar a senha opcional em PUT /users. O mobile deve omitir password quando os campos de nova senha e confirmação estiverem vazios, mantendo a senha atual; quando preenchidos e válidos, enviar a nova senha.
- O usuário confirmou que atualmente mudar o e-mail invalida o JWT e que esse comportamento também será corrigido no backend. O resultado esperado é permitir a alteração do e-mail sem interromper a sessão. O mecanismo e eventual retorno de um token substituto ainda precisam ser conferidos no contrato atualizado; não presumir uma implementação específica.
- Essas alterações são planejadas, não confirmadas como disponíveis na API local ou na hospedagem. O Swagger local consultado ainda exigia password em UserRequest. A edição remota de perfil e a liberação do atalho permanecem pendentes de verificar os contratos corrigidos e implementar/testar o mobile. Esta decisão atualiza a pendência histórica de 27 de novembro.


## Restauração e renovação do JWT — 30 de novembro de 2026

- Integrado o contrato consultado em http://10.105.81.88:8080/v3/api-docs: GET /users/me retorna UserResponse e GET /auth/refresh recebe Bearer e retorna TokenResponse. O usuário informou que essas correções ainda não foram publicadas na hospedagem.
- A restauração consulta o próprio perfil, resolve a cor no catálogo e atualiza os dados da conta no SecureStore. Não usa mais GET /users/{id}.
- O JWT é renovado quando faltam até cinco minutos para expirar: verificação a cada 30 segundos somente com o app ativo, no retorno ao primeiro plano, após reconexão e antes das operações de despensa. Renovações simultâneas do mesmo token compartilham uma chamada; a gravação condicional impede que respostas antigas ressuscitem logout ou substituam outro login. Não há repetição automática das gravações de despensa.
- Token já vencido ou rejeição 401 exige novo login. Não foi presumida renovação com JWT expirado. Falhas de transporte, armazenamento, resposta inválida e 403 preservam a sessão para nova tentativa; o bloqueio global de conectividade continua vigente.
- Testes locais de autenticação, restauração, SecureStore, API de despensas e renovação passaram, incluindo concorrência, logout/login durante refresh, isolamento e falhas. Sem build/bundle ou validação física nesta etapa; iOS não testado fisicamente. A configuração local de URL não foi alterada. Para teste real, apontar o ambiente para o servidor local acessível pelo aparelho com uma build que permita HTTP, ou aguardar a publicação HTTPS dos endpoints.


## Atualização de 27 de novembro — autenticação pela API

- Cadastro usa `POST /auth/sign-up`, com nome, e-mail, senha e o ID obtido em `GET /colors` para a cor selecionada; não envia o cadastro sem correspondência única. A paleta usa os mesmos códigos do catálogo, inclusive `#00DD00`. No login e na restauração, a cor exibida corresponde ao ID retornado pela API.
- Login usa `POST /auth/login`; o token retornado é mantido na sessão local em SecureStore por solicitação posterior do usuário. Sessões anteriores no AsyncStorage são transferidas ao armazenamento seguro e removidas da chave anterior. A sessão é restaurada consultando `GET /users/{id}` com Bearer token e não é restaurada quando o token expira ou é rejeitado.
- A rejeição de `/colors` não invalida o token. Falhas transitórias na restauração mostram uma opção para tentar novamente e preservam a sessão; resposta 404 da rota de login é comunicada como indisponibilidade do serviço. Essas correções têm testes locais, mas ainda precisam de validação no aparelho.
- A tabela local `users` foi retirada. O usuário autorizou descartar os dados locais antigos na mudança para o esquema 12; as outras funcionalidades continuam locais usando o ID da conta da API. Não há sincronização ou migração de dados antigos.
- O contrato de atualização de usuário exige senha mesmo quando o usuário deseja alterá-la. A edição de perfil fica indisponível até definir esse fluxo, que deve preservar a possibilidade de mudar outros campos sem trocar a senha.
- A URL HTTP fornecida é provisória para testes locais. A configuração de acesso fica no ambiente; senhas e tokens não são variáveis de ambiente. Uma build Android de desenvolvimento precisa incorporar a permissão de HTTP; uso real requer HTTPS.

Status: especificação funcional atualizada até 10 de outubro de 2026. Não confirma API implementada nem migração
aplicada no banco hospedado.

## Fontes e precedência

- O marco de 14 de setembro em `milestone-2026-09-14.md` descreve o MVP local e permanece como referência histórica de
  sua implementação.
- Este SDD e as decisões datadas em `../project/decisions.md` descrevem os fluxos posteriores discutidos com o grupo.
  Decisões posteriores do usuário prevalecem quando divergem do marco antigo.
- `../architecture/hosted-database-model-2026-10-05.json` é o retrato inicial da modelagem MySQL recebido em 5 de
  outubro. `../architecture/hosted-database.sql` é o último script SQL recebido, de 1º de outubro, e já não representa
  as mudanças dos retratos posteriores.
- O modelo oficial fechado recebido em 8 de outubro está preservado em
  `../architecture/hosted-database-model-2026-10-08.json`; ele atualiza a referência recebida em 6 de outubro. Ainda não
  confirma o esquema implantado nem o contrato da API.
- As decisões de 9 de outubro em `../project/decisions.md` atualizam os fluxos de finalização, revisão fiscal,
  normalização e comportamento da página de listas descritos anteriormente neste documento.
- As decisões de 10 de outubro em `../project/decisions.md` registram a edição local do perfil e da despensa e o respiro
  do ícone adaptável Android; elas não confirmam nem alteram o contrato do backend.
- O backend e o banco são mantidos por outra parte da equipe. Este documento especifica comportamento do mobile e
  contratos a confirmar; não autoriza presumir que campos ou rotas já estejam disponíveis.

## Compras, produtos e estoque

- Decisão de 1º de novembro: na edição do preço unitário de uma ocorrência, calcular o total usando a quantidade
  comprada original, sem usar o saldo. Quando a compra é manual e contém apenas uma ocorrência, atualizar também o total
  da compra. Em NFC-e ou compras com vários produtos, preservar o total original da compra. O contrato hospedado
  permanece a confirmar.

- Todo produto hospedado pertence a uma compra, e toda compra pertence a uma despensa. A adição manual de um produto
  deverá consumir a rota de compras e criar uma compra com esse produto.
- `purchases` representa compras operacionais; seus registros também alimentam histórico e dashboards. Compras não devem
  ser apagadas. Produtos novos iniciam com `pantry_products.is_deleted = false`; ao removê-los da visualização, o campo
  passa a `true`, sem apagar o registro. Saldo zero, por si só, não altera `is_deleted`. Um saldo zerado poderá voltar a
  receber unidades.
- Cada ocorrência do produto em uma compra mantém ID próprio. O modelo de 5 de outubro separa `pantry_products.quantity`
  (quantidade comprada) de `current_quantity` (saldo). O histórico e o cálculo do preço unitário devem usar a quantidade
  comprada, nunca o saldo restante. `pantry_products.price` representa o preço total daquele item na compra;
  `purchases.total_price` representa o total da compra.
- O front soma o saldo dos registros equivalentes da despensa. Ao reduzir o saldo agregado, o backend consome primeiro o
  registro da compra mais antiga que ainda tenha saldo; ao aumentar pelo controle de estoque, acrescenta ao registro da
  compra mais recente. Compras na mesma data não têm tratamento especial de desempate: qualquer ocorrência dessa data
  pode ser escolhida, sem garantia por ordem de inserção. Alterações simultâneas de participantes devem ser
  aplicadas de forma consistente pelo backend, e o front exibe o saldo confirmado pela API.
- Produtos em embalagens ou apresentações diferentes não são somados. Marcas diferentes são registros distintos. A
  preferência local por despensa pode juntá-las ou separá-las visualmente sem fundir registros. Separadas, cada
  marca/apresentação tem saldo e aviso de esgotamento próprios, inclusive quando outra marca equivalente ainda tem
  estoque; agrupadas, o aviso ocorre quando o saldo combinado chega a zero.
- A medida fracionada de um produto vendido por peso ou volume, como 0,750 kg de carne, será guardada em `content_value`
  com `unit_of_measure`. `quantity` e `current_quantity` aparecem como inteiros no retrato recebido. A unidade de medida
  será um enum; os valores finais e a regra para consumo parcial da medida ainda precisam ser confirmados.

## NFC-e e identificação da compra

- A mesma NFC-e não poderá ser importada duas vezes na mesma despensa, mas poderá ser usada em despensas diferentes. O
  identificador será o código único no início do parâmetro `p` do link do QR Code: extrair o trecho após `p=` e antes do
  primeiro `|`, descartando os demais segmentos do parâmetro. O modelo final recebido em 6 de outubro nomeia o campo
  `purchases.qr_code_id`; rota, formato aceito e validação do contrato da API ainda precisam ser confirmados.
- A decisão inicial de não criar tabela de mercados foi substituída pela decisão de 8 de outubro registrada abaixo. Na
  importação, o CNPJ ainda pode vir da nota, mas não substitui o vínculo ao mercado escolhido.
- O modelo recebido usa `purchases.is_finished` e `finish_date` opcional. Esses campos substituem, no retrato da
  modelagem, o antigo `finish_products NOT NULL` do script SQL de 1º de outubro. A API e a migração efetiva precisam ser
  verificadas antes de integrar.

## Listas de compras hospedadas

- Decisão de 1º de novembro: uma lista sem itens cadastrados não pode ser finalizada; orientar a adicionar um produto ou
  excluir a lista. Para lista com itens, na finalização manual sem produtos selecionados, confirmar com aviso e concluir
  apenas a lista, sem criar compra nem estoque. Na NFC-e, registrar a compra mesmo sem produtos selecionados,
  preservando a proteção contra importação duplicada. O contrato hospedado permanece a confirmar.

- As listas deste fluxo serão persistidas no banco hospedado em `grocery_lists` e `grocery_list_products`; itens
  planejados não são `pantry_products` e não usam `grocery_lists_pantry_products`. Compras realizadas por NFC-e ou
  adição manual também serão enviadas ao banco hospedado. A API e o esquema implantado ainda precisam ser confirmados.
- Quando um produto chegar a zero, o app pergunta se o usuário quer incluí-lo numa lista. Se não houver lista, sugere
  criar uma com nome; a data planejada da compra é opcional. A inclusão depende de escolha explícita do usuário.
- Uma despensa pode ter várias listas, para compras previstas em locais ou períodos diferentes. O usuário escolhe a
  lista de destino. Cada item ainda planejado fica em `grocery_list_products` com seu próprio ID e `grocery_list_id`;
  nomes repetidos em listas diferentes não implicam entidade compartilhada nem fusão automática. Após a compra, os
  produtos de estoque são registrados em `pantry_products` e ligados à compra.
- Neste fluxo, o item da lista apresenta somente o nome do produto, sem marca ou demais atributos. O sistema deverá
  lembrar as listas usadas anteriormente e sugeri-las quando o produto voltar a acabar, sem impedir a escolha de outra
  lista. A relação necessária para essa sugestão e o gatilho para produtos agregados ainda precisam ser definidos com o
  backend.
- Atualização de 6 e 8 de outubro: a estimativa usa compras da mesma despensa e busca itens pelo nome normalizado;
  unidade e conteúdo priorizam apresentações iguais quando disponíveis. O preço por ocorrência comprada é
  `price / quantity`, e o estimador-base usa a mediana das até três observações mais recentes. Quando
  `grocery_lists.location` contém o CEP do mercado escolhido, a soma de `grocery_lists.estimated_price` deve usar apenas
  o histórico de compras (`purchases.location`) daquele CEP. Itens sem histórico nesse mercado não entram na soma; o app
  informa quais faltam para aproximar a estimativa. CEP e valor estimado permanecem na lista para o histórico, e o CEP
  também é gravado em `purchases.location` ao concluir a lista. Sem CEP na lista ativa, as sugestões controlam o cartão
  e cada opção pode exibir a estimativa para o mercado sugerido. Remover o CEP da lista ativa reabre as opções de
  sugestão; os CEPs de compras já concluídas permanecem no histórico. A sugestão de custo-benefício compara o total
  estimado por CEP; proximidade usa os CEPs distintos do histórico e o CEP da despensa via Maps; marcas são inferidas de
  `pantry_products.brand` no histórico por mercado, sem coluna de marca em `grocery_list_products`. Listas concluídas
  preservam seu total estimado e CEP. O contrato da API e a implantação ainda precisam ser verificados.
- Listas concluídas podem deixar a tela ativa e continuar no histórico hospedado. Repetir uma lista cria uma nova versão
  editável; a versão histórica fica intacta. O modelo final já explicita despensa e data, mas não estado
  ativo/concluído; a representação do histórico e a sincronização entre participantes precisam constar do contrato do
  backend.
- A data planejada da lista é opcional ao criar, editar ou repetir uma lista. A data efetiva obrigatória em
  `purchases.purchase_date` representa o dia da compra realizada e é registrada ao concluir a lista, não no formulário
  de planejamento.
- A entrada em listas de compras pela Navbar abre primeiro uma seleção da despensa. A página da despensa exibe apenas
  listas ativas; o histórico de listas concluídas é aberto por um botão próprio em modal. A retirada de itens de uma
  lista usa um modo de seleção com confirmação, separado da marcação de itens comprados.
- O modelo final separa itens planejados (`grocery_list_products`) de produtos comprados (`pantry_products`, com
  `purchase_id` obrigatório), sem exigir compra fictícia para uma lista. O contrato da API ainda precisa definir como a
  conclusão converte os itens planejados em compra e estoque.
- Status informado pelo usuário em 9 de outubro: a página de listas e as sugestões de mercado estão concluídas e
  validadas no Android. A fixture de demonstração permanece desligada. O fluxo de finalização manual/NFC-e e a
  normalização foram implementados no simulador local; a validação física Android desse fluxo permanece registrada como
  próxima verificação em `../project/current-state.md`.
- Direção definida em 9 de outubro para a próxima finalização: oferecer entrada manual ou leitura de NFC-e por QR Code.
  Ambos os caminhos coletam a data efetiva da compra (hoje ou data anterior) e mercado opcional selecionado pelo Places.
  Na leitura, tentar vincular linhas da nota aos itens genéricos da lista e preencher quantidade, preço e marca
  encontrados. A lista não armazena marca; a marca só é aplicada quando a compra finalizada cria `pantry_products`.
  Itens sem vínculo devem ser destacados e revisados antes de qualquer gravação; o usuário escolhe explicitamente
  adicionar ou ignorar cada um, podendo vincular e completar dados manualmente. Normalizar descrições fiscais para nome
  legível e marca separada (ex.: `CAIXA DE CHOCOLATE PRESTIGIO NESTLE` → `Caixa de Chocolate Prestígio`, marca
  `Nestlé`). Cada ocorrência comprada mantém ID, vínculo à compra, quantidade original e saldo próprio. O front soma
  `current_quantity` de ocorrências equivalentes da mesma apresentação/tamanho/unidade; tamanhos diferentes ficam
  separados. A visualização pode agrupar ou separar marcas, incluindo itens sem marca, sem fundir registros. Ao reduzir
  o agregado, o serviço de estoque consome primeiro a ocorrência mais antiga com saldo; ao aumentar, acrescenta à mais
  recente. O simulador local deve espelhar esse contrato sem alterar o esquema hospedado.
- Requisito de segurança dos dados e clareza: antes da confirmação, mostrar para cada linha a descrição fiscal original,
  os campos extraídos e o resultado exato na despensa (nome, marca, tamanho/unidade, vínculo e agrupamento visual).
  Permitir corrigir esses campos. Correspondências ambíguas exigem decisão manual; nenhum nome, vínculo, marca ou saldo
  pode ser alterado silenciosamente. A nuvem mantém apenas o modelo atual: ocorrência `pantry_products` por compra, sem
  ID canônico ou nova coluna para a linha fiscal original. Metadados e preferências necessários ao front podem ficar
  somente no aparelho, fora do contrato remoto. Calcular no front o saldo agregado somando `current_quantity` das
  ocorrências equivalentes por nome normalizado e tamanho/unidade; não usar correspondência difusa para somar. As
  ocorrências e `quantity` original não são fundidas. A preferência de agrupar marcas, inclusive itens sem marca, só
  muda a apresentação; reduzir o total consome o registro mais antigo e aumentar acrescenta ao mais recente. Na tela da
  despensa, perguntar a exibição quando houver duas ocorrências de nome normalizado e tamanho equivalente, mesmo que
  tenham marcas diferentes; vincular a preferência à apresentação específica e repetir o aviso a cada nova ocorrência.
  Não exibir essa opção no modal de filtros. O simulador local deve seguir essas regras sem alterar o esquema hospedado.
- Na NFC-e, usar a data extraída como `purchases.purchase_date`, exibir preenchida e sem edição. Na entrada manual, a
  data pode ser escolhida pelo usuário; o front converte preço unitário ou total do item para os campos atuais
  `pantry_products.price` (total da ocorrência) e `purchases.total_price` (total da compra). O item planejado não
  armazena marca; a marca reconhecida ou informada é aplicada ao `pantry_products` criado ao finalizar. Para categoria,
  usar a da lista no novo registro; se o vínculo apontar para produto já existente com categoria diferente, mostrar o
  conflito e deixar o usuário escolher qual manter. A escolha muda somente a nova ocorrência. O app sempre tenta o
  vínculo automático e solicita ação manual quando não houver correspondência segura. A preferência de agrupar/separar
  marcas fica no aparelho e será solicitada novamente após reinstalação; seu escopo é por despensa. Se itens da lista
  não forem localizados, avisar e oferecer registro manual dos dados ou a opção de não adicioná-los. Exibir linhas
  fiscais sem vínculo separadamente para que o usuário possa associá-las manualmente, adicioná-las como novos produtos
  com dados manuais ou ignorá-las. Cada linha fiscal pode ser associada a, no máximo, um item genérico da lista, e cada
  item genérico pode ser usado por um único produto revisado da nota; cada ocorrência conserva seu próprio ID, compra,
  marca e preço. Linhas com a mesma descrição fiscal normalizada e unidade de venda são exibidas como um produto com
  quantidade e preço somados, com aviso do número de linhas agrupadas; o vínculo e a gravação criam uma ocorrência. Os
  dados das linhas originais são preservados em `sourceItems`. Como o portal fiscal pode separar linhas consolidadas no
  comprovante impresso, o app soma linhas idênticas sem mostrar aviso de duplicidade nem exigir revisão adicional por
  causa do agrupamento. Ambiguidades reais de extração continuam exigindo revisão. A lista vai ao histórico mesmo se
  alguns itens não forem comprados.

Decisões finais confirmadas em 9 de outubro: a lista sempre é concluída e mantida no histórico, mesmo se itens não forem
comprados; esses itens não entram no estoque. A categoria escolhida após um conflito aplica-se apenas à nova ocorrência.
A preferência de agrupar marcas fica salva localmente por despensa e é solicitada novamente após reinstalação.

## Atualização do modelo recebida em 8 de outubro

O JSON oficial fechado recebido em 8 de outubro, preservado em
`docs/architecture/hosted-database-model-2026-10-08.json`, define `grocery_lists.pantry_id`, `date`, `location`,
`suggestion`, `estimated_price` e `is_active`. `grocery_lists.is_active` é `true` para lista ativa e `false` para
concluída; isso não remove nem substitui o campo distinto `purchases.is_finished` presente no retrato recebido. Cada
item planejado fica em `grocery_list_products`, com nome, quantidade, medida, marcação de retirada, `category_id` (chave
para `categories.id`) e chave da lista. `pantry_products` mantém `is_in_pantry` e também `is_deleted`; a remoção lógica
usa `is_deleted`, conforme a decisão de 6 de outubro. `purchases.qr_code_id` é a coluna disponível para guardar o código
da NFC-e extraído do parâmetro `p`.

## Decisão posterior de 8 de outubro: mercado como entidade

O usuário aprovou uma entidade `markets` com `id` interno, CEP, latitude e longitude. O CEP não é único; as coordenadas
permitem distinguir unidades no mesmo CEP. `grocery_lists` e `purchases` passam a referenciar o mercado escolhido por
`market_id` opcional. O nome escolhido pelo usuário permanece local no aparelho. O `place_id` do Google não será chave
primária. A modelagem está detalhada em `../architecture/markets-model-addendum-2026-10-08.md`.

Esta decisão substitui as regras anteriores de comparação e associação de histórico exclusivamente por CEP. As
estimativas e sugestões devem agrupar compras e listas por `market_id`; CEP segue disponível no registro relacionado
`markets`. O usuário informou em 9 de outubro que a entidade, os vínculos e o tratamento do histórico legado serão
ajustados no banco hospedado pela equipe responsável; isso não é uma pendência atual do mobile. O JSON oficial recebido
em 8 de outubro continua sendo a fotografia do modelo anterior, não a confirmação da implantação.

### Regra posterior de embalagem para a estimativa — 8 de outubro de 2026

Peso/volume de um item planejado é opcional; a categoria é obrigatória, conforme `grocery_list_products.category_id`.
Sem peso/volume, o estimador escolhe a apresentação histórica mais recorrente dentro da categoria no mercado
considerado, usando recência para desempatar, e calcula o preço do pacote pelas até três ocorrências mais recentes dessa
apresentação. Se não houver histórico nessa categoria, o estimador usa as ocorrências compatíveis pelo nome em outras
categorias. Com peso/volume informado, a apresentação exata tem prioridade; sem uma correspondência exata, o valor é
normalizado por g/ml dentro da mesma unidade de medida para estimar o tamanho solicitado.

### Sugestões de mercado e fixture local de desenvolvimento — 8 de outubro de 2026

- Quando a lista ativa não tem mercado definido, o cartão oferece três tipos: **Mais perto**, **Melhor custo-benefício**
  e **Marcas mais compradas**. O usuário pode trocar o tipo de sugestão e ver o mercado e a estimativa correspondente.
  Se escolher um CEP/mercado na lista, esse mercado determina a estimativa e o histórico da compra; remover o mercado
  volta a habilitar as sugestões.
- As candidatas vêm dos mercados vinculados a compras do histórico da mesma despensa (`purchases.market_id`). A
  proximidade compara a localização da despensa geocodificada pelo Google Maps com latitude/longitude dos mercados.
  Custo-benefício compara cobertura e total estimado por mercado. A preferência de marca é inferida de
  `pantry_products.brand` e da disponibilidade dessa marca no histórico de cada mercado; não se adiciona coluna de marca
  aos itens planejados.
- Toda quantia calculada para uma lista ou sugestão é rotulada visivelmente como estimada; ao abrir as opções de
  mercado, a interface explica que o valor se baseia no histórico e pode variar. O preço informado pelo usuário no fluxo
  de conclusão continua representando o valor pago e não recebe esse rótulo.
- Em desenvolvimento, a fixture usa três estabelecimentos reais da zona sul de São Paulo e produtos/marcas reais para
  uma lista com categoria obrigatória e embalagens definidas. Ela cria compras anteriores sintéticas para que as opções
  possam ser exercitadas sem recibos do usuário. Os preços são referências demonstrativas, não preços transacionais,
  ofertas válidas ou cotações ao vivo. A fixture não pode ser criada em produção nem sobrescrever compras/listas reais;
  sua limpeza fica limitada aos marcadores exatos de demonstração.
- Na fixture de 8 de outubro, use a Estação São Judas, Av. Jabaquara, 2438, como endereço de teste da despensa. Em 9 de
  outubro, o usuário confirmou como validado no Android o fluxo atual de endereço, nomes de mercados e estimativas. A
  fixture de demonstração segue desativada por solicitação do usuário.

## Despensas e contas

- A despensa receberá um indicador para deixar de ser exibida sem apagar compras e histórico. Todos os participantes
  convidados terão as mesmas ações na despensa; não haverá papéis individuais por participante neste escopo.
- O indicador do usuário é `users.is_active`. O modelo final de 6 de outubro contém tanto `pantry_products.is_in_pantry`
  quanto `pantry_products.is_deleted`; a remoção lógica usa `is_deleted`, iniciado em `false` e alterado para `true`.
  Confirmar a implantação do JSON antes da integração.

## Atualização de 10 de outubro — edição local do perfil concluída

- O atalho Perfil alterna o componente da parte inferior da Home; o cabeçalho e a navegação permanecem na Home. A
  interface permite editar nome, e-mail e cor do avatar.
- A alteração de senha é opcional. Para alterá-la, o usuário preenche nova senha e confirmação; ambas devem coincidir e
  respeitar o limite de 8 a 20 caracteres. Deixar os dois campos vazios mantém a senha atual. Cada campo tem seu próprio
  controle para mostrar ou ocultar o texto.
- O e-mail é validado e não pode pertencer a outra conta local. A gravação atualizada do perfil permanece no
  armazenamento local, acompanha a conta ativa e não pressupõe rota nem contrato de perfil hospedado. A senha continua
  persistida como hash, nunca em texto simples.
- A funcionalidade foi implementada, o bundle Android exportado e o usuário informou que testou o fluxo no aparelho e
  que aparentemente está tudo correto.

## Atualização de 10 de outubro — edição local da despensa concluída

- O ícone de configuração nos cards da Home e da página `Despensas` abre o mesmo modal de edição. Nome e cor são
  obrigatórios; a localização é opcional e continua no modal. A localização atual é preservada ao salvar os outros
  campos, pode ser removida e, para substituí-la, o usuário seleciona uma sugestão válida do Places.
- O modal segue o Figma `750:3139`. O seletor de cores aberto segue `775:2517`: o controle mostra o rótulo e a seta; ao
  abrir, exibe as doze opções sem uma amostra circular ao lado do rótulo. A seção de participantes foi retirada enquanto
  compartilhar despensas permanecer desativado.
- A exclusão da despensa apresenta confirmação explícita, avisando que os dados vinculados serão removidos deste
  dispositivo. A gravação local remove atomicamente a despensa, associações de conta, compras, produtos vinculados,
  listas e itens; remove também mercados sem referências restantes e o convite se órfão. Após a exclusão, o serviço
  tenta remover as preferências locais de visualização da despensa.
- O botão de exclusão usa o componente comum `DangerActionButton`, com raio de 20 px, altura mínima de 45 px,
  espaçamento interno e estilo de perigo. Produto, lista e despensa passam o texto por propriedade ao mesmo componente.
- Critérios concluídos no simulador local: editar nome/cor/localização em ambas as telas; preservar ou limpar
  localização; validar os campos obrigatórios; confirmar ou cancelar exclusão; atualizar imediatamente a listagem e
  remover vínculos locais sem deixar registros dependentes órfãos. O bundle Android foi exportado com sucesso em 10 de
  outubro. Validação em aparelho permanece pendente.
- O comportamento de exclusão acima é do adaptador local. Não determina exclusão física ou lógica, retenção histórica,
  sincronização de participantes ou cascatas no banco hospedado; esses pontos dependem do contrato de backend e não
  devem ser inferidos desta implementação.

## Tela de Configurações — finalizada em 11 de outubro de 2026

- Feature encerrada por confirmação do usuário, após validação inicial no front. Disponível na Home, com título fixo
  `Configurações do Aplicativo`, marcador na cor do avatar e conteúdo rolável abaixo, seguindo o padrão das demais abas.
- Idiomas: português brasileiro, inglês e espanhol. Idioma e tamanho de fonte são preferências locais persistentes;
  Salvar aplica as alterações e Cancelar restaura os valores salvos. A fonte oferece escalas de 90%, 100% e 110%. Os
  controles ficam bloqueados durante o salvamento. As ações reutilizam o componente do perfil.
- Notificações: o controle mostra a permissão atual e abre os ajustes do sistema para alterá-la; o estado é consultado
  novamente ao retornar ao app. Quando a permissão muda de negada para concedida, os avisos são sincronizados
  imediatamente, sem exigir alteração ou salvamento das outras preferências. Não é uma preferência pendente do botão
  Salvar.
- A lista de notificações é ordenada de cima para baixo, da mais recente para a mais antiga. O app registra localmente
  quando cada aviso fica ativo; para avisos de validade, usa a data de vencimento como referência temporal.
- A ausência de metadados locais de notificação inicia o estado vazio. Falha de leitura, JSON inválido ou estrutura
  inválida deve interromper a operação e nunca sobrescrever o histórico com valores vazios.
- Ao salvar, os avisos do dispositivo são sincronizados no idioma escolhido. Se a sincronização falhar, o app informa
  que as preferências foram salvas e oferece nova tentativa. Falhas ao abrir os ajustes do sistema ou o projeto mostram
  mensagens nos três idiomas.
- Sobre apresenta a versão do app sem o prefixo “Beta”, equipe em ordem alfabética e link
  `https://github.com/falta-o-que`. Sair da conta exige confirmação.
- Guia e o documento combinado de Política de Privacidade e Termos de Uso abrem modais internos roláveis com o mesmo
  botão circular vermelho de fechamento. O texto pt-BR de “Como usar” foi aplicado sem alterações de redação e traduzido
  para inglês e espanhol; o cabeçalho fornece o título e o corpo não o repete. Em 12 de novembro, o documento combinado
  “Políticas de Privacidade e Termos de Uso” enviado pelo usuário também foi aplicado e traduzido para inglês e espanhol.
  Configurações e cadastro abrem o mesmo documento combinado. O aceite no cadastro mantém a frase familiar com o nome
  do documento como link; os @ dos alunos abrem seus perfis no GitHub e instituição e orientadora aparecem em linhas
  separadas. As senhas são armazenadas como hash no fluxo local atual, embora o texto
  pt-BR recebido descreva a proteção como criptografia; essa divergência precisa ser revisada antes da divulgação.
- Modo claro/escuro ficou fora desta feature por decisão do usuário.
- A revisão de traduções corrigiu os 13 problemas apontados, incluindo chaves ausentes, notificações, sugestões, revisão
  de compra, erros específicos e callbacks. A validação inicial no front foi confirmada pelo usuário; os últimos
  caminhos de falha e as permissões nativas ainda não tiveram validação específica relatada.

## Dashboard local — 9 de novembro de 2026

- A aba Dashboard reúne compras das despensas pertencentes à conta autenticada. Filtros de período: 30 dias, 3 meses e 6
  meses (30 dias por padrão); filtro de mercado pode mostrar todos ou um mercado específico e afeta todos os valores e
  gráficos.
- O cartão principal usa `purchases.total_price` do mês atual e compara com o mês anterior. Os gráficos obedecem ao
  período selecionado. A página também mostra a data e o total da compra mais recente e a quantidade de compras no
  período. Sem registros, valores e gráficos exibem estados vazios.
- Gastos por categoria somam os valores em `pantry_products.price` das compras filtradas. A variação de preço usa
  `price / quantity` para manter comparações no mesmo produto e embalagem, exibindo a série histórica somente quando há
  pelo menos duas observações no período. Produtos com variação absoluta de 5% ou mais aparecem entre os destaques.
- O Dashboard opera com os dados locais existentes e permanece independente do repositório de persistência na tela. Em 9
  de novembro, os geradores de amostras do Dashboard foram removidos por solicitação do usuário. Os registros legados
  foram apagados do aparelho Android via ADB e a rotina temporária de limpeza também foi removida. Economia não é
  apresentada porque o modelo atual não registra economia realizada.

## Fora do escopo atual e validações pendentes

- Automações recorrentes de listas não serão implementadas agora.
- Validar com notas reais a extração do código do parâmetro `p` e o mapeamento de quantidades fiscais fracionadas.
- Testar saldos agregados, consumo por antiguidade, atualizações simultâneas e o vínculo das listas hospedadas à
  despensa e aos participantes quando esses fluxos forem implementados.

## Atualização de 9 de outubro — revisão fiscal em etapas

- A NFC-e usa até quatro etapas: correspondências automáticas; vínculo manual das linhas fiscais restantes; itens
  planejados que não apareceram na nota; e linhas fiscais ainda sem vínculo, que podem ser incluídas como produtos novos
  ou ignoradas. Cada etapa só aparece se tiver itens pendentes, e tratativas concluídas removem etapas vazias. A tela
  deve deixar explícita a separação entre os itens da lista e as linhas da nota.
- O vínculo é um para um nos dois sentidos entre cada produto revisado da nota e cada item planejado. Linhas idênticas
  pela descrição fiscal normalizada e unidade de venda formam um produto revisado com quantidade somada antes do
  vínculo; os dados originais permanecem em `sourceItems`. Correspondências automáticas e manuais obedecem à mesma
  restrição; a tela desabilita itens já usados e o serviço valida novamente antes de salvar.
- A normalização de descrições reconhece abreviações fiscais comuns, como `Bic.` e `Bisc.` para biscoito, e `Rech.` para
  recheio; remove os pontos do nome normalizado e preserva a descrição original visível para revisão. Correspondências
  aproximadas só são automáticas quando há um candidato claramente seguro.
- A revisão da lista e a entrada direta por QR na despensa reutilizam o mesmo card e editor de produto, com os mesmos
  campos e ordem: nome, marca, quantidade, preço unitário/total, embalagem, unidade e categoria. Informações específicas
  da lista, como vínculo e conflito de categoria, aparecem no card recolhido e não alteram esse editor. A etapa atualiza
  apenas a interface mobile e o simulador local; não altera o esquema hospedado.

## Atualização de 10 de outubro — área segura na finalização da compra

- O modal em tela cheia de revisão/finalização da lista deve respeitar as áreas seguras superior, inferior e laterais em
  Android edge-to-edge. Cabeçalho, conteúdo e ações não podem ficar sob a barra de status ou a navegação do sistema.
- A implementação aplica os insets ao contêiner do modal; a alteração é apenas de interface mobile e não muda o contrato
  de compras nem o esquema local ou hospedado. Ela foi incluída no APK de produção
  `e0cca5a0-3cb9-4398-bfd9-12be32a5b79b`; a validação física no Android continua registrada em
  `../project/current-state.md`.

## Atualização de 10 de outubro — solicitação da permissão de notificações

- O app solicita a permissão uma vez quando a Home autenticada abre pela primeira vez na sessão. Abrir a tela pelo sino
  não solicita permissão novamente; essa tela apenas sincroniza o estado local e os avisos do aparelho. A sincronização
  inicial respeita o resultado do sistema e segue a API de permissões do `expo-notifications` no SDK 57.
## Atualização de 28 de novembro — despensas pela API

O mobile consulta as despensas da conta autenticada por `GET /users/pantries` e cria, altera e exclui por `/pantries`. A cor é traduzida pelo catálogo `/colors`. O ID remoto identifica o cache técnico usado pelas funcionalidades ainda locais; o nome do endereço é cacheado no aparelho e não é fornecido pela API. Uma falha remota não deve apagar o banco local. O usuário autorizou o descarte das despensas locais antigas e de listas, compras e produtos associados, mantendo o cache técnico enquanto necessário. O usuário informou que a exclusão deve apagar os vínculos no servidor, mas essa cascata permanece sem confirmação no contrato e deve ser validada.

## Atualização de 28 de novembro — sessão durante o uso e HTTPS

A validade da sessão é verificada periodicamente na área autenticada, ao retornar ao primeiro plano e antes de consultar a API de despensas. Expiração ou resposta 401 encerra a sessão e pede novo login com o aviso existente. Resposta 403 não comprova token inválido e preserva a sessão, inclusive na restauração. Falhas de rede não apagam a sessão. Uma resposta atrasada de um token anterior não pode encerrar um novo login.

O usuário confirmou HTTPS com a URL atualizada no ambiente e a cascata de exclusão de despensas no backend. Removida a configuração exclusiva de HTTP e sua dependência expo-build-properties; a mudança nativa depende de nova build. Essas confirmações substituem as pendências anteriores correspondentes.

## Atualização de 28 de novembro — conexão obrigatória

O app inteiro exige conexão, incluindo funcionalidades temporariamente locais. Ao perder a rede ou falhar a comunicação da API por transporte, timeout ou erro 5xx, apresentar uma tela global de bloqueio com Tentar novamente, preservando sessão e dados. Erros de permissão, autenticação e validação não são classificados como falta de conexão. Mudanças de rede e retorno ao primeiro plano verificam novamente a comunicação; respostas antigas não podem sobrepor falhas mais recentes. A recuperação consulta somente um endpoint público de leitura e atualiza as listagens de despensas. Nunca repetir automaticamente uma gravação cujo resultado é incerto. Cards ficam ocultos durante erro de carregamento sem descartar seus dados.

## Atualização de 29 de novembro — contrato de compras recebido

O ZIP faltaoque.API-test e o Swagger foram comparados com os requisitos atuais. A integração de compras/produtos ainda não foi ativada: o contrato recebido não separa alteração de saldo e quantidade comprada, exige localização, calcula totais com price multiplicado por quantity e bloqueia NFC-e globalmente. Também faltam autorização por despensa nos serviços analisados e protocolo confirmado para gravar compra/itens e preservar total fiscal. Evidências e ajustes necessários estão em `../reports/integracao-compras-api-2026-11-29.md`. Essas divergências precisam ser resolvidas antes da substituição dos adaptadores locais e não revogam as decisões existentes. A restauração de perfil foi adiada pelo usuário nesta etapa.

## Atualização de 29 de novembro — indicadores de produto

O usuário confirmou os campos de produto: `is_in_pantry` inicia como `true` e passa a `false` quando `current_quantity` chega a zero; `expiration_date` é a data de validade; `finish_date` é a data em que o saldo chegou a zero; `is_deleted` passa a `true` quando o usuário exclui o produto. Saldo zero não implica exclusão lógica. Essa definição de `finish_date` é do produto e não esclarece, por si só, `purchases.is_finished` ou `purchases.finish_date`. A regra para atualizar/limpar `finish_date` e reativar `is_in_pantry` após repor um produto zerado ainda não foi explicitada nesta confirmação.
