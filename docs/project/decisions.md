# Decisões do projeto

## 2026-12-02 — Recuperação de senha adiada e perfil implantado

Miguel decidiu deixar a recuperação de senha pendente por enquanto, aguardando um serviço de envio de e-mail/SMTP. Preservar o aviso de indisponibilidade existente, sem iniciar o fluxo agora. Confirmou também que o backend na nuvem já recebeu as correções de edição de perfil/e-mail; não manter essa implantação como pendência. Essa confirmação não identifica por si só o hash implantado nem comprova todos os cenários funcionais.

## 2026-12-02 — Prioridade de validação e ordenação adiada

Miguel decidiu continuar pela validação da lista compartilhada em dois aparelhos, incluindo atualização automática, concorrência, edição aberta, navegação e reconexão, além da contagem de listas nos cards. Registrar os relatos e investigar qualquer falha antes de alterar código. Cancelamento de convite, saída e remoção de participante exigem validação individual; convite, entrada e visualização já funcionaram no teste relatado. A ordenação de despensas por data fica para depois e não deve ser retomada nesta etapa. A API roda na nuvem, mas o commit do checkout não comprova a implantação. Não fazer commit, push ou deploy sem pedido explícito.

## 2026-12-02 — Identidade da sessão e edição de e-mail

Miguel autorizou a desconexão de usuários que tenham tokens antigos. Novos tokens identificam a conta pelo ID estável e o backend resolve o e-mail atual a cada requisição. A edição de e-mail deve manter a sessão ativa; o mobile só a envia quando a sessão indica suporte do backend ao novo contrato. Tokens antigos exigem novo login após a atualização do servidor. Não há mudança de esquema. O servidor precisa ser atualizado antes da validação no app.

## Compartilhamento de despensas — 1º de dezembro de 2026

Miguel aprovou a apresentação final das ações de compartilhamento. “Sair da despensa” pertence ao painel Participantes em Editar e Compartilhar. “Cancelar convite” pertence ao bloco do código ativo. O X superior é exclusivo de Compartilhar e Usar convite neste fluxo. O detalhamento dos cabeçalhos, atalhos e mensagens está em **Interface aprovada para continuidade** no [SDD de integração](../specs/integracao-e-fluxos-2026-10-05.md).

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


## Front remoto, descarte de testes e branch de categorias — 1º de dezembro de 2026

- Na primeira otimização de desempenho, a abertura/atualização manual dos produtos continua remota. A interface pode reaproveitar a projeção após uma confirmação remota bem-sucedida ou uma alteração apenas visual; não introduzir prazo global de cache que esconda mudanças de outros participantes. Notificações não devem prolongar a espera de uma gravação já confirmada e podem reutilizar o inventário recém-confirmado da mesma despensa, preservando sessão e isolamento.
- O usuário pediu uma atualização manual dos produtos para consultar alterações feitas por outros participantes. A lista de produtos da despensa deve aceitar puxar para atualizar, inclusive vazia ou sem resultados nos filtros, preservando busca, categorias e ordenação.
- O usuário pediu avançar para o front e autorizou descartar os dados locais de teste do aparelho. A API pessoal passa a ser a fonte de compras/produtos; o cache dessas entidades é substituído por uma leitura remota completa e validada para a despensa/conta. Respostas inválidas ou falhas de leitura não apagam o cache, e outras contas/despensas são preservadas. Listas planejadas permanecem locais durante esta integração.
- O usuário informou que o redesenho de categorias e cores estava em uma branch ainda não incorporada. Localizada e trazida `origin/feature/Category`, commit `2e09c2e`, sem criar commit de merge. As categorias vigentes são Laticínios, Grãos e Cereais, Limpeza, Bebidas, Hortifruti, Carnes e Aves, Padaria, Enlatados, Doces e Snacks, Higiene Pessoal e Outros. Cores/traduções/componentes vêm dessa branch. IDs remotos são resolvidos por nome a partir do catálogo, nunca por sua posição. A atualização do catálogo local para versão 14 vem da mesma branch; não é uma migration do banco real.
- O saldo agregado passa a usar `PATCH /pantries/{pantryId}/products/stock` com `productIds` e `delta`. O cliente calcula o delta a partir do saldo mostrado, não de uma leitura posterior que perderia a intenção do clique. O servidor distribui consumo por data crescente e reposição pela mais recente, sem regra especial em datas iguais.
- Finalização de lista envia a compra/itens pela rota composta e só depois marca a lista no histórico local. Não existe transação distribuída entre API e estado local da lista. Se o servidor confirmou mas a atualização local falha, avisar para conferir a despensa e não repetir o envio. A integração hospedada de listas e sua recuperação de conclusão ainda são etapas posteriores.

## Sem tratamento especial para compras no mesmo dia — 1º de dezembro de 2026

O usuário dispensou o tratamento de desempate entre compras do mesmo dia. Para consumo/reposição agregados, manter a prioridade pela data da compra; entre ocorrências com a mesma data, qualquer uma pode ser escolhida, sem garantia por ordem de inserção. Esta decisão substitui a exigência de 1º de novembro e retira esse caso das pendências e bloqueios da integração. Não exige campo novo nem alteração do esquema. O ajuste agregado continua pendente de implementação; a dispensa do desempate não significa que já foi implementado.

## Contratos implementados na continuação pessoal — 1º de dezembro de 2026

Na cópia pessoal atual, a rota composta adotada é `POST /pantries/{pantryId}/purchases/with-items`, com `items[].totalPrice`; NFC-e envia `qrCodeId` e `fiscalTotal` juntos. Os nomes de rotas do handoff antigo não comprovam disponibilidade nesta cópia. O `price` legado também passa a significar total da ocorrência, sem conversão/apagamento dos registros existentes. A edição preserva total fiscal e total de compras com múltiplas ocorrências; somente compra manual de ocorrência única é recalculada. Exclusão de compras é bloqueada para preservar histórico.

O ajuste de saldo implementado é por ocorrência, via `PATCH /products/{id}/stock` com `delta`. O formulário legado exige saldo esperado para detectar conflito e mantém a compra original. Reposição positiva limpa a data de esgotamento e reativa o indicador; exclusão lógica permanece independente. A garantia de concorrência depende dos escritores seguirem o bloqueio da despensa. Não prometer idempotência de compra manual/delta nem ordem de inserção entre compras do mesmo dia: essa ordem não é recuperável pelo esquema observado. Sem mudança de esquema, implantação ou troca de ambiente do mobile.

## Alvo confirmado na retomada: API pessoal — 1º de dezembro de 2026

O usuário confirmou expressamente que devemos continuar em sua API pessoal `C:\Users\49799078814\Documents\tccsolas\faltaoque.API`, aplicando nela os ajustes identificados na revisão do backend da equipe. Esta orientação substitui a escolha anterior de preparar uma cópia separada do ZIP. Não representa autorização de implantação, mudança de ambiente do mobile, alteração do esquema ou commit/push. A cópia local atual não tem metadados Git nem as implementações de compra composta documentadas no handoff antigo; verificar o código efetivamente presente antes de atribuir-lhe aqueles contratos.

## Autorização para corrigir o backend da equipe em outro chat — 1º de dezembro de 2026

Após receber a revisão do ZIP `faltaoque.API-develop.zip`, o usuário decidiu fazer alterações nesse backend e continuar em outro chat. O alvo passa a ser o código da equipe recebido nesse arquivo, associado ao servidor informado `http://10.105.80.138:8080/`, sem presumir identidade de implantação. O checkout irmão da API pessoal não é o alvo automático. A autorização abrange corrigir código e executar testes pertinentes, mantendo o banco existente sem mudanças de esquema. Não autoriza implantação, alteração automática de ambiente do mobile nem commit/push. Pendências e fonte para retomada estão no início de `current-state.md` e no relatório `../reports/backend-equipe-develop-2026-12-01.md`. Esta é a direção mais recente e prevalece sobre os handoffs anteriores da API pessoal.

## API pessoal de teste e handoff — 1º de dezembro de 2026

- O usuário esclareceu expressamente que a API alterada no checkout irmão `../faltaoque.API` é sua API pessoal, local e de teste. Ela contém apenas dados de teste. As implementações e contratos observados nesse checkout não comprovam atualização da API oficial da equipe, da hospedagem ou do banco implantado.
- O trabalho nessa API pessoal é autorizado para viabilizar a integração do front, mantendo a proibição de mudanças no esquema. Não alterar automaticamente o ambiente do mobile, publicar mudanças ou tratar o servidor oficial como atualizado.
- O usuário continuará em outra máquina. O handoff exige levar as alterações do mobile e da API pessoal, que são repositórios separados. Após informar que já havia enviado o código anterior, o usuário autorizou expressamente commit/push da documentação de retomada nos dois repositórios. Não incluir arquivos de ambiente ou segredos. Ponto de parada, branches, testes e próxima validação em `current-state.md`.

## Preço total usando os campos existentes — 1º de dezembro de 2026

O usuário confirmou que o banco utilizado tem somente dados de teste. Para cumprir o SDD sem alterações no esquema, o backend foi alinhado ao preço total por ocorrência: pantry_products.price é o total pago pelo item na compra; purchases.total_price soma esses totais. Quantidade comprada serve para derivar o unitário; saldo não entra no cálculo do total histórico. Na rota composta, o DTO usa totalPrice explicitamente. O nome price das rotas legadas permanece, com a mesma semântica de total. Dados antigos de teste não foram convertidos ou apagados e não devem ser presumidos compatíveis. Essa definição substitui a convenção unitária temporária da implementação anterior.


## Integração com o backend da equipe — 1º de dezembro de 2026

O usuário determinou retomar o contexto do mobile sem seguir com seu backend próprio, para tentar usar o backend da equipe. O endereço recebido nesta retomada é `http://10.105.80.138:8080/`, acompanhado de `faltaoque.API-develop.zip`. Usar os contratos efetivamente verificados nesse código/servidor; não presumir disponíveis as rotas compostas implementadas no checkout irmão. Permanecem os requisitos do mobile e a restrição de não alterar o esquema existente. Esta decisão não altera automaticamente a URL configurada no aplicativo.

## Banco existente e validação de compilação — 1º de dezembro de 2026

- O usuário determinou que os ajustes no backend e no mobile utilizem exclusivamente o banco existente. Não adicionar ou alterar tabelas, colunas, índices, constraints ou migrations. As colunas de operação/hash e migrations criadas pelo agente foram retiradas sem aplicação no banco real; alterações humanas anteriores foram preservadas.
- A compra composta mantém a transação usando as entidades existentes. Sem mecanismo persistido adequado no modelo atual, não prometer deduplicação de reenvios manuais nem repetir gravações após timeout. Conferir o resultado por leitura antes de uma nova ação.
- O usuário assume a compilação/build; não executar verificações separadas dessa natureza. Manter os testes automatizados relevantes às alterações.


## Perfil integrado com e-mail bloqueado — 30 de novembro de 2026

- O usuário autorizou integrar a edição após o ajuste de senha opcional e confirmou que mudar o e-mail ainda quebra o JWT; a correção permanece pendente no backend. O mobile libera Perfil na Home e permite editar nome, cor e senha, mantendo o e-mail visível e sem edição. Por solicitação posterior do usuário, o formulário não exibe mensagem sobre a indisponibilidade da alteração de e-mail. O serviço também impede enviar um e-mail diferente.
- PUT /users envia o ID de cor resolvido pelo catálogo e omite password quando vazio. A resposta confirmada atualiza a conta ativa e o SecureStore; senha não é persistida. Renovação de JWT preserva os dados mais recentes do perfil. Não há repetição automática de gravações nem alteração da URL do ambiente.
- Teste real na API local com conta de teste: cadastro 201, edição de nome sem password 200, novo login com a senha original 200 e nome atualizado confirmado; conta de teste excluída com 204. O Swagger ainda marca password como obrigatório, divergindo do comportamento observado. Não testada alteração real de e-mail. Disponibilidade dessas alterações na hospedagem não confirmada.
- Testes automatizados passaram para omissão/envio de senha, catálogo, persistência, conta divergente, bloqueio de e-mail, 401/403 e resposta atrasada após logout, além dos testes de autenticação, sessão segura, restauração e API de despensas. Sem build/bundle ou validação física Android/iOS nesta etapa. Próxima verificação: nome/cor e senha opcional no aparelho; liberar e-mail somente após conferir a correção do JWT.


## 2026-11-30 — Senha opcional e continuidade da sessão na edição de perfil

O usuário informou que a equipe alterará o backend para permitir editar o perfil sem informar senha: omitir password mantém a senha atual; informar nova senha altera a senha, respeitando a validação e confirmação do formulário. Também confirmou que mudar o e-mail atualmente quebra o JWT e que o backend será ajustado para preservar a continuidade da sessão. Ainda não foi confirmado o mecanismo dessa correção nem se haverá retorno de token substituto. São definições acordadas para implementação futura, não correções já disponíveis ou validadas. Conferir o contrato atualizado antes de concluir a integração de PUT /users.


## Restauração e renovação do JWT — 30 de novembro de 2026

- Integrado o contrato consultado em http://10.105.81.88:8080/v3/api-docs: GET /users/me retorna UserResponse e GET /auth/refresh recebe Bearer e retorna TokenResponse. O usuário informou que essas correções ainda não foram publicadas na hospedagem.
- A restauração consulta o próprio perfil, resolve a cor no catálogo e atualiza os dados da conta no SecureStore. Não usa mais GET /users/{id}.
- O JWT é renovado quando faltam até cinco minutos para expirar: verificação a cada 30 segundos somente com o app ativo, no retorno ao primeiro plano, após reconexão e antes das operações de despensa. Renovações simultâneas do mesmo token compartilham uma chamada; a gravação condicional impede que respostas antigas ressuscitem logout ou substituam outro login. Não há repetição automática das gravações de despensa.
- Token já vencido ou rejeição 401 exige novo login. Não foi presumida renovação com JWT expirado. Falhas de transporte, armazenamento, resposta inválida e 403 preservam a sessão para nova tentativa; o bloqueio global de conectividade continua vigente.
- Testes locais de autenticação, restauração, SecureStore, API de despensas e renovação passaram, incluindo concorrência, logout/login durante refresh, isolamento e falhas. Sem build/bundle ou validação física nesta etapa; iOS não testado fisicamente. A configuração local de URL não foi alterada. Para teste real, apontar o ambiente para o servidor local acessível pelo aparelho com uma build que permita HTTP, ou aguardar a publicação HTTPS dos endpoints.


## 2026-11-29 — Semântica dos indicadores de produto

O usuário confirmou os campos de produto: `is_in_pantry` inicia como `true` e passa a `false` quando `current_quantity` chega a zero; `expiration_date` é a data de validade; `finish_date` é a data em que o saldo chegou a zero; `is_deleted` passa a `true` quando o usuário exclui o produto. Saldo zero não implica exclusão lógica. Essa definição de `finish_date` é do produto e não esclarece, por si só, `purchases.is_finished` ou `purchases.finish_date`. A regra para atualizar/limpar `finish_date` e reativar `is_in_pantry` após repor um produto zerado ainda não foi explicitada nesta confirmação.


## 2026-11-29 — Prioridade para compras e produtos

O usuário escolheu avançar para a integração de compras e produtos, visando concluir a parte principal da despensa, e adiou o trabalho na rota privada usada pela restauração de sessão. Essa pendência permanece registrada, mas não deve ser retomada nesta etapa sem novo direcionamento. A análise do contrato recebido está em `../reports/integracao-compras-api-2026-11-29.md`; divergências não alteram automaticamente os requisitos aprovados do mobile.


## 2026-11-28 — Aplicativo bloqueado sem conexão

Por solicitação do usuário, todo o aplicativo fica bloqueado quando o aparelho perde conexão ou as requisições da API falham por transporte, timeout ou indisponibilidade do servidor. Isso inclui as funcionalidades que ainda usam dados locais, pois serão integradas ao backend. Não existe modo offline para uso nesta etapa.

O bloqueio preserva sessão, dados e componentes montados, oferece Tentar novamente e verifica novamente em mudanças da rede e retorno ao primeiro plano. A confirmação de conectividade usa somente consulta pública de leitura; nunca repete automaticamente criação, edição ou exclusão. Respostas de autenticação, permissão ou validação não são tratadas como ausência de conexão. Cards de despensas ficam ocultos enquanto houver erro de carregamento, sem apagar o cache.


## 2026-11-28 — Sessão durante o uso, HTTPS e cascata

O usuário confirmou que a API já usa HTTPS e que atualizou a URL no ambiente local. Autorizou remover a dependência e a configuração usadas exclusivamente para liberar HTTP. A remoção da configuração nativa exige nova build para alcançar instalações existentes.

O usuário confirmou a cascata de exclusão de despensas no backend; deixa de ser uma confirmação pendente. Essa confirmação não representa um novo teste físico realizado pelo agente.

Durante o uso, expiração da validade conhecida ou resposta 401 das operações autenticadas de despensa encerra a sessão e mostra o aviso existente no login. Respostas 403 indicam falta de permissão e não removem a sessão, inclusive na restauração. Falhas de rede e de armazenamento preservam a sessão para nova tentativa. Respostas atrasadas de tokens antigos não encerram um novo login.


## 2026-11-28 — Trabalho direto no chat

Por preferência do usuário, o agente trabalha diretamente no chat por padrão. Subagentes ficam reservados a situações de necessidade concreta e, quando usados, herdam o modelo e o raciocínio ativos no chat, sujeitos às instruções e à disponibilidade do ambiente.

## 2026-11-28 — Descarte do banco local anterior de despensas

O usuário autorizou descartar as despensas locais existentes e seus dados associados, incluindo listas, compras e produtos. Durante a integração gradual, aprovou manter um cache técnico das despensas da API para vincular e isolar as funcionalidades ainda locais. Esse cache não é a fonte de verdade das despensas; sua remoção completa fica para a integração das funcionalidades dependentes.

## 2026-11-28 — Integração das despensas com a API

O usuário autorizou descartar os dados locais existentes na transição para despensas hospedadas. As despensas exibidas passam a vir da API; listas, compras e produtos continuam locais por enquanto. O usuário informou que, em teoria, excluir uma despensa apaga os dados vinculados no backend; a cascata ainda precisa ser confirmada pela equipe e validada na API. O nome do endereço continua apenas no aparelho.

## 2026-11-27 — Cor do avatar conforme a API

Por solicitação do usuário, o ID de avatar retornado pela API determina a cor exibida no login e na restauração da sessão, por consulta ao catálogo de cores. A paleta do app usa os mesmos códigos do backend, inclusive `#00DD00`; a conversão anterior para `#168A62` foi revertida. Para despensas locais existentes, o verde anteriormente salvo como `#168A62` é exibido como `#00DD00`, preservando o registro. A marca e os demais elementos verdes do tema não foram alterados.

## 2026-11-27 — Cor selecionada no cadastro pela API

O cadastro consulta o catálogo público de cores da API e envia o ID cujo código hexadecimal corresponde à cor escolhida. Não presume IDs nem envia um avatar padrão. Se a rota falhar ou a cor não tiver correspondência única, o cadastro não é enviado. A decisão posterior determina a cor exibida conforme o ID da API e reverte a conversão do verde.

## 2026-11-27 — Sessão em armazenamento seguro

Após conhecer a diferença entre AsyncStorage e SecureStore, o usuário solicitou guardar a sessão no SecureStore. Sessões previamente gravadas no AsyncStorage são migradas para o SecureStore e removidas da chave anterior. A cor do avatar segue o ID e catálogo da API, conforme decisão posterior.

## 2026-11-27 — Autenticação pela API e descarte do banco local antigo

Login e cadastro passam a usar a API. O token da sessão fica no armazenamento local do aparelho, sem colocá-lo no `.env`; a decisão posterior determina o uso de SecureStore. A URL provisória é configuração de ambiente. A decisão posterior substitui o avatar provisório fixo pela consulta ao catálogo e determina a cor conforme a API. O usuário autorizou descartar os dados locais antigos ao retirar as contas do banco local. O esquema 12 não contém `users`; dados das outras funcionalidades continuam locais e usam o ID remoto da conta. O HTTP informado destina-se a testes na rede local.

## 2026-11-13 — Valor do saldo em estoque

O campo “Preço do lote” no detalhe do produto mostra o preço unitário da compra multiplicado pelo saldo atual do lote. O valor varia com os controles de quantidade e é arredondado para centavos na apresentação. O valor originalmente pago permanece no histórico. Quando houver compras agrupadas, o detalhe continua mostrando o lote selecionado pelo fluxo existente.

## 2026-11-12 — Texto do guia “Como usar”

O texto fornecido pelo usuário para o guia deve ser aplicado integralmente, sem revisar as afirmações sobre convites,
participantes ou atualização compartilhada. O modal preserva a redação pt-BR e disponibiliza traduções em inglês e
espanhol. O cabeçalho do modal é o único título “Como usar”; o texto do corpo começa pela seção “Despensa”. O valor da
versão é exibido sem o prefixo “Beta”.

## 2026-11-12 — Política de Privacidade e Termos em documento único

Política de Privacidade e Termos de Uso usam um único documento e um único modal, em português, inglês e espanhol. O
mesmo conteúdo é aberto em Configurações e no cadastro. A redação pt-BR fornecida pelo usuário deve ser preservada.
O título do modal é “Políticas de Privacidade e Termos de Uso”. No cadastro, o aceite mantém a frase “Concordo com os
Termos de Uso e a Política de Privacidade”, com o nome do documento como link para o modal. Os identificadores dos
alunos no documento apontam para seus perfis no GitHub, e instituição e orientadora aparecem em linhas separadas.

## 2026-11-09 — Atualizações OTA com EAS Update

O app mobile usa EAS Update para distribuir alterações compatíveis de JavaScript e assets. O `runtimeVersion` segue a
política `appVersion`; mudanças nativas devem receber nova versão do app e uma nova build. Os perfis `development`,
`preview` e `production` publicam nos canais de mesmo nome. A primeira build com `expo-updates` é necessária para
habilitar OTA nas instalações; builds anteriores não recebem essas atualizações.

## 2026-11-09 — Remoção de dados demonstrativos locais

O usuário pediu remover dados mockados e as formas de criá-los no aplicativo. Foram removidos os geradores do Dashboard
e da fixture de estimativas de mercado, os botões de criação/carga e os módulos de geração. Uma rotina temporária apagou
em todas as contas locais somente registros identificados pelos marcadores exatos das antigas fixtures, incluindo a
despensa de apresentação. A conferência via ADB confirmou a remoção dos dados do aparelho; depois, a rotina de limpeza
também foi removida do código.

## 2026-11-07 — Métricas do Dashboard local

O Dashboard resume o histórico das compras locais da conta autenticada. Os períodos disponíveis são 30 dias, 3 meses e 6
meses, com 30 dias selecionado inicialmente. O filtro de mercado se aplica às métricas e aos gráficos. O cartão
principal soma `purchases.total_price` do mês atual e compara com os mesmos dias do mês anterior, limitado ao último dia
do mês anterior quando necessário; não havendo gastos nesse intervalo anterior, a interface informa que não há
comparação. Os gráficos usam o período selecionado. A distribuição por categoria soma os valores registrados em
`pantry_products.price`. A variação de preço compara o valor por unidade comprada (`price / quantity`) somente para o
mesmo nome e embalagem, dentro do período e mercado selecionados. Produtos com variação absoluta de pelo menos 5% são
apresentados em uma lista de destaques. A interface não estima economia, pois não existe registro confiável de economia
no modelo local.

## 2026-11-06 — Agrupar linhas fiscais do mesmo produto

Linhas da NFC-e com a mesma descrição fiscal normalizada e a mesma unidade de venda representam um produto com várias
unidades, mesmo que o caixa as tenha lançado em linhas separadas. A revisão exibe um item com quantidade e preço
somados, acompanhado do aviso de linhas repetidas. O grupo recebe um único vínculo e cria uma ocorrência de estoque;
`sourceItems` preserva os dados originais das linhas. Descrições ou unidades diferentes continuam como itens distintos.

## 2026-11-07 — Revisão de linhas fiscais agrupadas

Como o portal da SEFAZ pode dividir em várias linhas um produto que aparece consolidado no comprovante impresso, o app
não consegue determinar a diagramação original usando somente a leitura do portal. Linhas idênticas continuam sendo
somadas automaticamente, sem aviso de duplicidade nem revisão adicional causada pelo agrupamento. Uma quantidade maior
em uma única linha também não gera aviso. Revisões exigidas por ambiguidades reais continuam aplicáveis.

## 2026-11-07 — Ordenação da despensa por menor quantidade

O filtro da despensa oferece “Menor quantidade” em ordem crescente do saldo atual, mantendo “Maior quantidade” em ordem
decrescente. A ordenação só reorganiza a lista visível e segue o fluxo existente de aplicar filtros.

## 2026-11-07 — Ordenação da lista de compras por menor quantidade

O filtro dos itens da lista de compras também oferece “Menor quantidade” em ordem crescente da quantidade planejada,
junto à ordenação existente por maior quantidade. A opção altera somente a ordem visível e segue o modal atual de
aplicar o filtro.

## 2026-11-01 — Falha ao ler metadados de notificação

Somente a ausência da chave local inicia metadados vazios. Erros de leitura, JSON inválido ou campos existentes com
formato inválido devem interromper a leitura/gravação; nunca substituir o histórico por uma base vazia. A recuperação do
conteúdo inválido deve ser explícita e não pode apagar estados de leitura, dispensa, tratamento ou anúncio.

## 2026-11-01 — Desempate da ocorrência mais recente

Registro histórico: a exigência de desempate por inserção foi substituída pela decisão de 1º de dezembro de 2026, que dispensa tratamento especial para compras do mesmo dia.

Ao exibir um grupo zerado ou aumentar o saldo agregado, escolher a ocorrência da compra mais recente. Como
`purchase_date`
guarda somente o dia, compras na mesma data são desempatadas pela ordem de inserção na despensa: a compra adicionada por
último é a mais recente. Ao reduzir, consumir primeiro a compra mais antiga, usando a mesma ordem crescente como
desempate.

## 2026-11-01 — Ordem da lista de notificações

Exibir as notificações da mais recente para a mais antiga, de cima para baixo. Registrar localmente quando cada aviso
passa a estar ativo; para avisos de validade, usar a data de vencimento como referência temporal. A ordenação não muda
os critérios de leitura, tratamento ou remoção dos avisos.

## 2026-11-01 — Marca e apresentação com saldo zerado

Quando um card agrupado tiver duas ou mais compras com saldo, não exibir marca no nome do card. Quando restar uma compra
com saldo, exibir sua marca ou “Sem marca”. Quando todas as ocorrências da mesma apresentação estiverem zeradas e não
houver uma escolha explícita de separar marcas, manter um único card usando os dados da ocorrência mais recente; as
compras permanecem no histórico. A escolha explícita de separar marcas mantém um card zerado por marca.

## 2026-11-01 — Ocorrências zeradas na apresentação da despensa

Para exibir dados de produto e decidir avisos de múltiplas compras e agrupamento de marcas, considerar apenas
ocorrências com saldo positivo. Uma ocorrência zerada permanece na compra/histórico e não causa card separado nem aviso
enquanto outra ocorrência da mesma marca/apresentação tem saldo. Com preferência explícita de separar marcas, cada
marca/apresentação é um produto independente: ao zerar o saldo agregado daquela marca, manter seu card e emitir seu
aviso mesmo que outra marca da apresentação ainda tenha saldo; se todas as marcas zerarem, manter um card e aviso por
marca. No modo agrupado, o saldo é combinado entre marcas e o aviso só ocorre quando esse total chega a zero. Sem
preferência explícita de separação, quando toda a apresentação estiver zerada, manter um card com os dados da ocorrência
mais recente. A redução continua consumindo a compra mais antiga com saldo e o aumento é aplicado à ocorrência mais
recente do grupo.

## 2026-11-01 — Pergunta de agrupamento apenas para marcas distintas

Após relato do usuário, ocorrências da mesma apresentação e mesma marca, inclusive duas sem marca, são agrupadas sem
perguntar sobre marcas diferentes. Quando a apresentação tiver marcas distintas, inclusive uma sem marca e outra
identificada, o app oferece a escolha de juntá-las ou separá-las. Esta regra substitui a decisão anterior de perguntar a
cada segunda ocorrência mesmo quando as marcas são iguais.

## 2026-11-01 — Correção de preço histórico de produto

Ao editar o preço unitário de uma ocorrência, o total do item usa a quantidade originalmente comprada, não o saldo
atual. O preço total informado diretamente continua sendo o total da ocorrência. Em compra manual com uma única
ocorrência de produto, corrigir o preço também atualiza o total da compra; em NFC-e ou compra com vários produtos, o
total original da compra é preservado. Essa regra foi aprovada pelo usuário e não altera o modelo hospedado.

## 2026-11-01 — Banco local sem compatibilidade com versões antigas

O usuário autorizou descartar dados locais legados: o app usa somente o esquema local atual (versão 11), recriando
bancos das versões anteriores sem migrá-los. Bancos da versão atual inválidos, versões futuras ou metadados de versão
ausentes/inválidos não são apagados automaticamente. Esta decisão substitui as regras anteriores de migração
preservadora e não altera nem confirma o esquema hospedado.

Para evitar gravação parcial entre dados e versão, ambos são gravados no mesmo registro. Instalações que já usam as
tabelas da versão 11 com a versão em chave separada são aceitas e passam ao formato de registro único na próxima
gravação; isso não recupera nem migra dados de esquemas anteriores.

Cada gravação usa identificador no registro local e marcador temporário persistido antes da escrita. Quando a
confirmação de escrita é ambígua, uma releitura identifica a operação; se indisponível, novas gravações aguardam
resolução, inclusive depois de reiniciar. Esses metadados não integram tabelas nem definem contrato para o backend.

## 2026-11-01 — Finalização manual sem produtos

Se nenhum produto for selecionado na finalização manual, a lista vai para o histórico sem criar compra ou estoque. Antes
de confirmar, o app informa que não haverá registro de compra. No fluxo por NFC-e, a nota continua registrada mesmo sem
produtos no estoque, para preservar a compra e o bloqueio de duplicidade.

Uma lista sem nenhum item cadastrado não pode ser finalizada, seja manualmente ou por NFC-e. O app orienta a adicionar
um produto ou excluir a lista. A regra anterior de concluir sem compra aplica-se apenas a listas com itens, quando
nenhum deles foi selecionado.

## 2026-11-01 — Cache local de NFC-e por conta

Uma NFC-e extraída com sucesso pode ser reutilizada sem nova consulta em outras despensas da mesma conta, usando cache
local versionado por conta e código da nota. O cache não altera o bloqueio de duplicidade por despensa nem armazena a
URL completa ou o HTML. A leitura de outra conta não acessa esse cache; erros de cache não impedem a consulta normal.

## 2026-10-31 — Indicação visual dos campos

Os formulários indicam campos obrigatórios com `*`, exceto na tela de login, que não exibe asteriscos. Campos opcionais
não exibem `*` nem a palavra “opcional” no placeholder; descrições de acessibilidade podem informar que o preenchimento
é opcional. As validações existentes continuam definindo a obrigatoriedade.

## 2026-10-11 — Configurações finalizadas

O usuário encerrou a feature após validação inicial no front e correções de tradução e tratamento de falhas. Esta
decisão substitui o escopo provisório de 5 de outubro: idiomas português brasileiro, inglês e espanhol; fonte em 90%,
100% e 110%; permissões de notificações controladas nos ajustes do sistema; Sobre com Beta 0.9, equipe em ordem
alfabética e `https://github.com/falta-o-que`; saída da conta com confirmação. Modo claro/escuro fica fora desta
entrega.

Guia, Política de Privacidade e Termos são modais internos com estrutura concluída e textos definitivos pendentes de
envio/aprovação. O título fixo reutiliza o padrão das abas e a cor do avatar; o conteúdo abaixo é rolável. Salvar e
Cancelar reutilizam as ações do perfil. Preferências de idioma/fonte são locais e persistentes; falha na atualização das
notificações não desfaz o salvamento e oferece nova tentativa.

## 2026-10-11 — Tradução de erros e permissões

Mensagens de erro aprovadas são mapeadas para chaves estáveis e traduzidas na interface, preservando a causa específica.
Erros desconhecidos usam o fallback contextual, sem expor detalhes internos. Sugestões de mercados retornam chaves,
evitando guardar mensagens no idioma anterior.

O texto nativo de câmera no iOS possui traduções em português, inglês e espanhol por meio de `expo.locales`. Seu idioma
segue a configuração do sistema para o app; a preferência interna traduz a interface JavaScript. Alterações nesses
textos exigem nova build nativa. No Android, o diálogo de permissão é fornecido e traduzido pelo sistema.

As decisões mais recentes prevalecem quando uma proposta ou anotação anterior descreve outro fluxo. O SDD
`../specs/integracao-e-fluxos-2026-10-05.md` reúne os fluxos posteriores ao MVP, com atualizações datadas até 10 de
outubro de 2026. Ele descreve requisitos e decisões, sem afirmar que a API ou o banco hospedado estejam implementados.

## 2026-10-10 - Permissão de notificações ao abrir o app

A solicitação de permissão de notificações ocorre na primeira abertura da área autenticada (Home) durante a sessão do
app. Tocar no sino e abrir a tela de notificações apenas consulta/sincroniza o estado; não deve iniciar um pedido de
permissão. Se o sistema não permitir nova solicitação, o app respeita esse estado. Quando a pessoa concede a permissão
pelos ajustes do sistema e retorna ao app, a mudança de negada para concedida inicia a sincronização dos avisos sem
exigir alteração ou salvamento de outras preferências.

## 2026-10-10 - Edição local do perfil concluída

O atalho Perfil troca o componente exibido na parte inferior da Home, mantendo a navegação na própria Home. O formulário
permite alterar nome, e-mail e cor do avatar; a alteração de senha é opcional e exige preencher nova senha e confirmação
com valores iguais. Deixar ambos os campos vazios preserva a senha atual. E-mails duplicados são rejeitados. As
alterações usam o armazenamento local e não definem contrato de perfil para o backend. O usuário testou o fluxo no
aparelho e informou que aparentemente está tudo correto.

## 2026-10-10 - Edição local completa da despensa

O modal acionado pela engrenagem da despensa permite editar nome, cor e localização opcional na mesma operação. A
interface segue o modal `750:3139` e o estado aberto do seletor de cores `775:2517`; a grade contém as opções de cor e
não exibe uma amostra circular junto ao rótulo. O painel de participantes não faz parte do modal enquanto o
compartilhamento estiver desativado. A gravação local preserva a localização existente se ela não for alterada; uma
localização nova precisa ser escolhida entre as sugestões, e o campo pode ser limpo.

A exclusão pede confirmação explícita e, no armazenamento local, remove despensa, associação de conta, compras, produtos
vinculados, listas e itens das listas em uma única atualização; mercados sem referências restantes e convite órfão
também são removidos, e o serviço tenta limpar as preferências locais da despensa. A exclusão é local e não define
política de retenção do banco hospedado. O botão usa o componente destrutivo arredondado compartilhado com as exclusões
de produto e lista; somente o texto varia.

## 2026-10-10 - Respiro da marca no ícone adaptável Android

O foreground do ícone adaptável usa `src/assets/branding/adaptive-icon-foreground.png`, que mantém a marca centralizada
e com margem transparente dentro da zona segura do launcher, sobre fundo branco. O ícone geral do app e a logo exibida
na interface permanecem sem alteração. O APK de produção com o ajuste foi gerado; a aparência no launcher deve ser
conferida após instalação no aparelho.

## 2026-10-09 - Identidade do APK de produção

O nome público do app é `FaltaOquê?`; o identificador Android escolhido é `com.faltaoque.app`. O perfil EAS `production`
gera APK para instalação direta. A equipe quer incluir o nome do projeto e os cinco créditos em uma futura tela
Sobre/Créditos e nos materiais do projeto. Nenhuma razão social foi informada; `Projeto FaltaOquê?` é o nome do projeto
e não deve ser apresentado como empresa registrada. Detalhes e ativos ficam em [`app-identity.md`](app-identity.md).

## 2026-10-09 - Data planejada da lista é opcional

A data informada ao criar, editar ou repetir uma lista é apenas uma previsão e pode ficar em branco. Se preenchida, deve
ser uma data real igual ou posterior ao dia atual do aparelho. A data efetiva da compra (`purchases.purchase_date`) é
obrigatória no registro da compra e deve ser definida no momento em que a lista é concluída; ela não é a data planejada
do formulário.

## 2026-10-09 - Status das sugestões por mercado

O usuário considera validado no Android o fluxo atual de endereço da despensa, identificação dos mercados e estimativas
exibidas. A fixture demonstrativa permanece desativada. A entidade `markets`, seus vínculos com compras/listas e o
tratamento do histórico antigo serão ajustados no banco hospedado pela equipe responsável; não são pendências atuais do
mobile. A revisão da proteção da chave do Maps para produção também não faz parte das pendências desta etapa.

## 2026-10-09 - Encerramento atual da página de listas

O usuário considera a página de listas de compras concluída e validada no Android. A fixture demonstrativa continua
desativada. Os próximos trabalhos relacionados a essa página são refazer o fluxo de finalização de lista e revisar a
normalização de produtos; o escopo dessas alterações será detalhado quando forem iniciadas.

## 2026-10-09 - Revisão de compra consistente com a entrada por QR da despensa

Os cards da revisão da lista e da revisão direta por QR Code na despensa compartilham a mesma estrutura visual, o mesmo
editor (nome, marca, quantidade, preços, embalagem, unidade e categoria) e os mesmos controles de categoria. Informações
próprias da lista, como vínculo e conflito de categoria, aparecem no card recolhido, sem alterar o editor compartilhado.
As etapas da revisão fiscal são dinâmicas: uma etapa só aparece enquanto houver itens pendentes nela; vínculos
resolvidos e linhas fiscais já confirmadas como produto novo ou ignoradas não mantêm etapas vazias no fluxo.

## 2026-10-09 - Direção para finalizar listas e normalizar produtos

Ao finalizar uma lista, o usuário poderá escolher entre informar os dados manualmente ou ler o QR Code de uma NFC-e.
Ambos os caminhos terão data da compra limitada ao dia atual ou a datas anteriores e seleção opcional do mercado pelo
Google Places. Na leitura fiscal, o app tentará relacionar os itens reconhecidos com os itens da lista e preencher
quantidade, preço e marca quando disponíveis. Qualquer item da nota que não puder ser vinculado deverá ser destacado
para revisão; antes de adicionar à despensa, o usuário decide explicitamente se será incluído ou ignorado, podendo
corrigir o vínculo e completar os dados manualmente.

O nome fiscal deve ser normalizado para um nome de produto legível, separando a marca quando reconhecível. Exemplo:
`CAIXA DE CHOCOLATE PRESTIGIO NESTLE` resulta em `Caixa de Chocolate Prestígio`, com marca `Nestlé`. O item de
`grocery_list_products` é genérico e não recebe marca; ao finalizar, a compra cria ocorrências em `pantry_products`,
onde a marca identificada ou informada é registrada. Compras futuras do mesmo produto permanecem ocorrências separadas,
cada uma ligada à sua `purchases` e com seu próprio ID, preço, `quantity` comprada e `current_quantity` disponível. O
front soma `current_quantity` para exibir o saldo de ocorrências equivalentes com mesma apresentação/tamanho/unidade;
tamanhos diferentes ficam separados. Marcas, inclusive a ausência de marca, continuam distinguíveis, com opção de exibir
saldos juntos ou separados por marca sem fundir ocorrências. Ao reduzir saldo agregado, consome-se primeiro o registro
mais antigo com saldo; ao aumentar, acrescenta-se ao registro mais recente. O adaptador local deve espelhar esse
comportamento para o modelo hospedado, sem alterar o esquema remoto.

Antes de confirmar, a revisão deve mostrar a descrição original da nota, os dados reconhecidos e exatamente como cada
produto será nomeado, marcado, dimensionado, vinculado e exibido na despensa. O usuário pode corrigir esses campos;
reconhecimento ou vínculo ambíguo não pode alterar o produto silenciosamente. O esquema hospedado não tem campo próprio
para descrição original de cada linha fiscal nem identificador canônico de produto. Não acrescentar tabela ou coluna à
nuvem. Quando necessário à experiência do front, metadados auxiliares e preferências podem ser mantidos apenas no
armazenamento local do aparelho, fora do contrato remoto. Após confirmar, o produto comprado usa os campos existentes,
com nome normalizado em `pantry_products.name` e marca em `pantry_products.brand`. O saldo exibido é a soma
determinística de `current_quantity` das ocorrências equivalentes de mesmo nome normalizado e tamanho/unidade; cada
ID/compra permanece separado, `quantity` continua representando o que foi originalmente comprado e a soma não usa
correspondência difusa. A visualização agrupada por marca calcula o total do grupo sem fundir ocorrências. Redução do
saldo agregado consome primeiro o registro mais antigo com saldo; aumento acrescenta ao mais recente. O adaptador local
deve reproduzir essas regras do fluxo hospedado.

Na finalização por NFC-e, `purchases.purchase_date` vem da data extraída da nota, é mostrada preenchida e não pode ser
editada. Na finalização manual, a data pode ser escolhida pelo usuário dentro das regras já definidas; para preço, a
interface pode receber preço unitário ou total do item e o front converte para `pantry_products.price` (total da
ocorrência) e `purchases.total_price` (total da compra), sem mudar o modelo. Itens novos usam a categoria da lista. Se o
item vinculado já existir na despensa com outra categoria, o app mostra o conflito e o usuário escolhe qual categoria
manter; ainda falta definir se essa escolha atualiza só a nova ocorrência ou também ocorrências históricas equivalentes.
O sistema sempre tenta vincular automaticamente; quando não conseguir determinar vínculo seguro, pede a resolução
manual. A preferência de exibição das marcas é local por conta e despensa, por nome e tamanho, e é solicitada novamente
após reinstalação. A pergunta aparece quando houver duas ocorrências com mesmo nome normalizado e tamanho equivalente,
mesmo que as marcas sejam diferentes; reaparece a cada nova ocorrência e não faz parte do modal de filtros.

Ao comparar lista e nota, avisar quando houver itens da lista não localizados e exibir separadamente as linhas fiscais
que ficaram sem vínculo. O usuário pode vincular uma linha manualmente; uma linha fiscal sem correspondência pode ser
adicionada como produto novo com dados preenchidos manualmente ou ignorada. Para um item da lista ausente da nota, o
usuário decide entre registrá-lo manualmente com os dados da compra ou não adicioná-lo à despensa. O vínculo é um para
um: cada linha fiscal pode ser associada a no máximo um item genérico da lista, e cada item genérico pode ser usado por
no máximo uma linha fiscal. Cada linha fiscal confirmada cria sua própria ocorrência em `pantry_products`, preservando
marca, compra e preço. O usuário escolhe se ocorrências de marcas diferentes aparecem juntas ou separadas na despensa; a
escolha só altera a visualização e não funde registros.

Pendências de planejamento: definir se a lista vai ao histórico/concluída quando alguns itens não forem comprados e se a
escolha de categoria em conflito altera apenas a nova ocorrência ou também as antigas.

## 2026-10-09 - Fechamento do fluxo de finalização da lista

Ao concluir uma lista, ela vai para o histórico mesmo quando alguns itens não forem comprados; os itens não comprados
não são adicionados ao estoque. Quando houver conflito de categoria entre o produto planejado e uma ocorrência
existente, a escolha do usuário vale somente para a nova ocorrência, preservando as históricas. A escolha de agrupar ou
separar marcas é solicitada quando houver duas ocorrências com o mesmo nome normalizado e tamanho equivalente, mesmo
quando as marcas forem diferentes; aplica-se à apresentação daquele nome e tamanho, fica salva localmente por conta e
despensa, e é perguntada novamente a cada nova ocorrência. Antes de salvar, o usuário confirma que compreendeu que a
decisão não poderá ser desfeita; ao voltar, retorna às opções de juntar ou separar. A opção não aparece no modal de
filtros. Após reinstalar o aplicativo, a preferência local é solicitada novamente.

## 2026-10-09 - Revisão da compra em etapas e vínculos únicos

A revisão da NFC-e deve separar o fluxo em etapas: mostrar primeiro os vínculos automáticos encontrados; depois permitir
relacionar manualmente as linhas fiscais restantes aos itens da lista; em seguida apresentar os itens da lista que não
apareceram na nota; por fim, mostrar as linhas fiscais ainda sem vínculo para o usuário incluir como produtos novos ou
ignorar. Itens da lista ausentes da nota podem ser adicionados manualmente ou descartados. Uma linha fiscal só pode se
relacionar com um item da lista, e cada item da lista só pode ser usado por uma linha fiscal. A mesma regra vale para
vínculos automáticos e manuais; opções já usadas ficam indisponíveis. Os cards da revisão devem reutilizar o componente
de item de lista existente. A comparação deve entender abreviações fiscais comuns, incluindo `Bic.` e `Bisc.` como
Biscoito e `Rech.` como Recheio, removendo os pontos do nome normalizado e preservando a descrição original da nota para
conferência. A decisão de vínculo continua conservadora em caso de ambiguidade.

## 2026-10-09 - Tratamento padronizado de erros no mobile

Erros mostrados ao usuário passam por um catálogo central que traduz códigos conhecidos e só preserva mensagens de
domínio explicitamente aprovadas. Detalhes técnicos inesperados não aparecem na tela; a interface usa uma mensagem curta
e contextual. Validações aparecem junto ao campo; falhas de carregamento mantêm uma ação visível de tentar novamente;
falhas de operação preservam os dados preenchidos e explicam o próximo passo quando conhecido. Erros inline e estados de
falha anunciam a mensagem a tecnologias assistivas. Mensagens específicas de configuração das APIs Places e Geocoding
continuam distinguindo chave, API desabilitada e faturamento.

## 2026-10-09 - Seleção obrigatória de endereço sugerido

Campos de endereço e mercado aceitam somente uma sugestão selecionada do Google Places. Texto digitado sem seleção não
pode ser salvo; ao não haver resultados, a busca explica que é necessário selecionar um endereço sugerido ou limpar o
campo opcional. A seleção continua dependendo de Place Details válido, com CEP e coordenadas disponíveis.

## 2026-10-09 - Identificação visual de preços estimados

Valores calculados para listas de compras devem ser identificados claramente como estimativas, em especial nos cartões e
opções das sugestões de mercado. A interface informa que são calculados a partir do histórico de compras e podem variar.
Preços que o usuário informa ao concluir uma lista continuam sendo valores reais pagos e não devem receber o rótulo de
estimativa.

## 2026-10-08 - Persistência da expansão das listas

O estado aberta/recolhida de cada lista ativa deve ser restaurado quando o usuário voltar à página de listas. O app
guarda localmente os IDs das listas recolhidas, isolados por conta e despensa; essa preferência de interface não faz
parte dos dados da lista nem do backend. IDs de listas que já não estão ativas são ignorados ao restaurar o estado.

## 2026-10-08 - Mercados como entidade relacionada

Para sugestões e histórico, o mercado passa a ser uma entidade própria, pois CEP não identifica uma unidade de mercado
de forma única. A tabela `markets` terá `id` interno, `cep`, `latitude` e `longitude`; CEP pode se repetir, e as
coordenadas distinguem unidades no mesmo CEP. `grocery_lists` e `purchases` terão `market_id` opcional como chave
estrangeira para `markets.id`. Ao selecionar um estabelecimento no Maps, o mobile obtém CEP, coordenadas e nome
retornado pelo Google Places; o nome fica em `markets.local_name`, somente no armazenamento local do aparelho. Digitar
apenas o CEP não identifica com segurança qual estabelecimento foi visitado, então o fluxo deve selecionar o resultado
do Places. O `place_id` do Google não será a chave primária do domínio nem persistido.

O banco hospedado é externo a este repositório. A alteração acima é a decisão de modelagem para o contrato/migração do
backend; o JSON oficial de 8 de outubro permanece preservado como fotografia do modelo anterior e não confirma
implantação. Durante a transição, manter os campos `location` existentes até que o backend defina o backfill e publique
o contrato novo. Dados históricos que contêm apenas CEP não permitem distinguir mercados diferentes com o mesmo CEP;
esse histórico só poderá ser associado com segurança a um mercado quando houver informação adicional. O simulador local
implementa a tabela no esquema versão 11 e preserva dados das versões 8, 9 e 10 nas migrações; o Places API está ligado
aos campos de mercado no mobile.

Na despensa, o CEP continua sendo o dado enviado ao modelo, mas a interface mostra somente o nome principal retornado
pelo Places. Esse nome é cacheado no aparelho em `pantries.location_name`, campo local que não pertence ao esquema
hospedado. Mercados usam `markets.local_name` com somente o nome principal do resultado Places selecionado; nenhum CEP
nem endereço detalhado deve ser exposto como nome do local. Um registro antigo que tenha somente CEP não contém
informação suficiente para recuperar com segurança o estabelecimento; o usuário precisa selecionar o local novamente
para preencher o cache.

## 2026-10-08 - Estimativa e sugestões por mercado na lista

Quando uma lista ativa está vinculada por `grocery_lists.market_id`, `grocery_lists.estimated_price` representa a
estimativa daquela lista para o mercado escolhido, usando o histórico da mesma despensa e o mesmo `purchases.market_id`.
O CEP continua no registro relacionado `markets` e pode ser exibido no histórico. Ao concluir a compra da lista, a
compra recebe o mesmo `market_id`. Quando um item não tiver histórico nesse mercado, ele fica fora da soma e a interface
avisa quais produtos faltam para aproximar a estimativa. Sem mercado selecionado na lista ativa, as sugestões controlam
o cartão: cada sugestão identifica um mercado e pode exibir a estimativa da lista naquele mercado. Remover o mercado da
lista ativa reabre as opções de sugestão; isso não altera os mercados das compras já concluídas. Registros locais
antigos sem um vínculo confiável continuam usando `location` como dado legado.

As sugestões de mercado usam três opções: “Mais perto”, “Melhor custo-benefício” e “Marcas mais compradas”. “Mais perto”
ordena mercados pelas coordenadas de `markets` e da despensa, consultando a API do Maps quando necessário. “Melhor
custo-benefício” compara a estimativa da lista por `market_id`. “Marcas mais compradas” deriva as marcas do histórico em
`pantry_products.brand`, associadas ao mercado pela compra; itens planejados não precisam de coluna `brand`. O nome
retornado pelo Places para cada estabelecimento selecionado fica armazenado apenas localmente no celular; o banco
armazena o ID interno, CEP e coordenadas. A interface abre as opções a partir do próprio cartão de estimativa e atualiza
o conteúdo do mesmo cartão ao escolher uma opção. A chave de Maps será usada em configuração local restrita, não escrita
no código versionado.

Na implementação local de 8 de outubro, o cálculo de proximidade geocodifica o CEP da despensa e compara coordenadas em
linha reta com os mercados históricos; a distância de rota fica fora desta etapa. A comparação de custo-benefício
prioriza mercados com maior cobertura de itens e, entre coberturas iguais, o menor total estimado, para não favorecer um
subtotal baixo que omita itens sem histórico. A opção de marcas conta, para cada item planejado, se o mercado tem a
marca mais recorrente nas compras da despensa. A escolha atualiza o cartão e permanece somente no estado da tela.

A Geocoding API também exige faturamento ativo no projeto Google Cloud associado à chave. O erro retornado por uma
chamada real deve ser exibido separadamente da API desabilitada, para orientar a configuração correta.

## 2026-10-08 - Embalagem histórica na estimativa

Categoria do item planejado é obrigatória, conforme `grocery_list_products.category_id`; peso/volume continua opcional.
Sem peso/volume, o estimador escolhe uma apresentação histórica representativa dentro da categoria selecionada:
prevalece a mais recorrente no histórico do mercado e, em empate, a compra mais recente; calcula o preço do pacote
escolhido pela mediana das até três ocorrências mais recentes dessa apresentação. Se não houver histórico nessa
categoria, usa ocorrências compatíveis pelo nome em outras categorias. Com peso/volume informado, prioriza a mesma
apresentação; quando o histórico não tem aquele tamanho, estima pelo preço histórico por g/ml convertido para a unidade
solicitada.

## 2026-10-06 - Acesso, histórico e retirada em listas de compras

Ao tocar em Lista de compras na Navbar, o usuário escolhe primeiro a despensa, mesmo que tenha apenas uma. A página da
despensa exibe somente listas ativas; as concluídas ficam em um modal de histórico aberto por botão redondo verde com
ícone de histórico. O modal de filtros trata apenas da ordenação, sem controle de histórico nem ícones de ticket nas
opções. Para retirar produtos de uma lista, o usuário entra em um modo de seleção próprio e confirma a remoção; essa
seleção não altera as marcações de itens comprados. Repetir uma lista histórica cria uma nova lista ativa e preserva a
original.

## 2026-10-06 - Exclusão lógica de produto com `is_deleted`

O campo do produto para exclusão lógica será `pantry_products.is_deleted`, iniciado como booleano `false`. Quando o
usuário remover o produto, o campo passará a `true`; o registro permanecerá no banco para preservar sua compra e o
histórico, mas deixará de aparecer entre os produtos ativos da despensa. Estoque zerado não altera `is_deleted`. O
modelo final enviado em 6 de outubro inclui `is_deleted` junto de `is_in_pantry`; o segundo não deve substituir a
exclusão lógica. A implantação desse modelo ainda não foi verificada.

## 2026-10-06 - Identificador da NFC-e no parâmetro `p`

O QR Code da NFC-e contém um link cujo parâmetro `p` começa com o código único da nota, seguido por `|` e outros dados.
O aplicativo extrai o trecho entre `p=` e o primeiro `|` e o modelo final recebido em 6 de outubro o nomeia
`purchases.qr_code_id`. A duplicidade é verificada por código e despensa: a mesma nota não pode ser importada duas vezes
na mesma despensa, mas pode ser usada em despensas diferentes. O contrato da API e a implantação ainda precisam ser
confirmados.

## 2026-10-06 - Listas de compras no banco hospedado

As listas de compras do fluxo atual serão persistidas no banco hospedado, usando `grocery_lists` e
`grocery_list_products`; não ficarão apenas no armazenamento local do aplicativo. Mantêm-se as regras funcionais de
escolha explícita, múltiplas listas e histórico. O modelo oficial fechado recebido em 8 de outubro define
`grocery_lists.is_active` e `grocery_list_products.category_id`; `is_active` é `true` para listas ativas e `false` para
concluídas. O contrato da API e a implantação ainda precisam ser verificados antes da integração. Esta decisão substitui
a persistência local indicada na entrada de 5 de outubro abaixo e o aditivo de 6 de outubro.

## 2026-10-08 - Modelo oficial fechado do banco

O arquivo `Downloads/FaltaOque.json` recebido em 6 de outubro está preservado em
`docs/architecture/hosted-database-model-2026-10-06.json`. O JSON oficial fechado recebido em 8 de outubro e preservado
em `docs/architecture/hosted-database-model-2026-10-08.json` passa a ser a referência mais recente. Ele define
`grocery_lists.is_active` no lugar de `is_finished` e inclui `grocery_list_products.category_id`. A estrutura também
inclui `colors`, `users_pantries`, `purchases.qr_code_id`, `pantry_products.is_deleted`, `grocery_lists.pantry_id` e
itens planejados independentes em `grocery_list_products`; não usa a junção antiga `grocery_lists_pantry_products`.

Decisão inicial de 8 de outubro, posteriormente substituída: naquela proposta, dados anteriores seriam descartados ao
migrar para o esquema v8. O estado atual documentado em `current-state.md` e no aditivo de mercados registra o esquema
local v11 e migrações que preservam dados. Essa decisão de descarte não deve orientar novas migrações.
`grocery_lists.is_active` guarda o estado ativo/concluído; `purchases.is_finished` continua sendo um campo distinto do
modelo recebido. O JSON descreve a modelagem oficial desejada, mas não confirma que ela esteja implantada no banco
hospedado.

## 2026-10-06 - Simulador local da API de listas

Enquanto a API não estiver disponível, o app deve simular suas operações de listas com persistência local durável,
isolada por conta e despensa. O adaptador mantém coleções locais para listas e itens planejados, sem criar compras ou
produtos fictícios só para satisfazer `pantry_products.purchase_id`. A interface continua chamando `groceryListService`,
cuja implementação poderá ser trocada pelo adaptador hospedado quando o contrato for confirmado. Essa persistência local
é temporária e não substitui o destino hospedado definido acima.

## 2026-10-06 - Estimativa de preço da lista

`grocery_lists.estimated_price` guarda a soma das estimativas disponíveis para uma lista ativa, usando compras da mesma
despensa. A busca do histórico é pelo nome normalizado; unidade e conteúdo, quando informados, ajudam a priorizar
observações da mesma apresentação, mas não são obrigatórios. Categoria não é chave de correspondência. O preço unitário
de cada observação usa `pantry_products.price / quantity`; a estimativa do item usa a mediana das até três observações
mais recentes, e o total soma os itens cobertos. Itens sem histórico ficam fora dessa soma e a tela indica quantos
entraram no total; se nenhum tiver histórico, o total permanece nulo. A estimativa ativa é recalculada ao alterar a
lista e ao recarregar as listas, incluindo após mudanças no histórico; listas concluídas preservam o valor final.

Para permitir validar a interface antes de haver histórico real, em desenvolvimento o app inclui três compras históricas
sintéticas na despensa caso ainda não existam fixtures demonstrativas. Se ela não tiver listas, também cria uma lista
demonstrativa. Os itens dessas compras ficam excluídos do estoque visível. Esses mocks existem apenas em
desenvolvimento; sugestão por proximidade de mercados permanece fora deste escopo.

## 2026-10-06 - Ocorrências distintas do mesmo produto em listas diferentes

O registro comprado em estoque permanece distinto por compra em `pantry_products`. No modelo final recebido em 6 de
outubro, cada item ainda planejado em uma lista tem seu próprio registro em `grocery_list_products`, mesmo que o nome se
repita em outras listas. Esses itens não são `pantry_products` até uma compra ser realizada e não compartilham
identidade por coincidência de nome.

## 2026-10-05 - Listas de compras sugeridas ao zerar estoque (persistência substituída em 6/10)

No fluxo descrito pelo usuário, uma NFC-e pode ser a primeira compra de uma despensa sem listas. Quando um produto
chegar a zero no estoque, o aplicativo perguntará se o usuário deseja colocá-lo em uma lista; não fará a inclusão sem
essa escolha. Se ainda não houver lista, sugerirá criar uma com nome e data planejada opcional para a compra. Uma
despensa poderá ter várias listas, organizadas conforme onde ou quando o usuário pretende comprar. O usuário escolherá a
lista de destino e poderá incluir o mesmo produto em mais de uma lista.

Nesse fluxo, o item exibido na lista terá somente o nome do produto, sem marca ou demais atributos de compra. O
aplicativo deverá lembrar a associação entre produto e lista anterior para sugerir essa lista quando o produto voltar a
acabar, sem impedir que o usuário escolha outra. A lista estimará valores com base no histórico de preços e locais das
compras realizadas. A definição original de persistência apenas local foi substituída pela decisão de 6 de outubro
acima.

## 2026-10-05 - Escopo da tela de Configurações

A tela de Configurações deverá oferecer seleção de idioma, ajuste para aumentar ou diminuir o tamanho da fonte, controle
para habilitar ou desabilitar notificações, acesso a um guia de uso do aplicativo, seção Sobre com versão, nomes da
equipe e link do projeto, e acesso à Política de Privacidade e aos Termos de Uso. A opção de modo claro/escuro também é
desejada, condicionada ao tempo disponível. A organização sugerida para a página é: preferências de leitura e idioma;
notificações; ajuda; Sobre; documentos legais. Essa ordem é de apresentação, não de prioridade de implementação.
Permanecem para definição os idiomas disponíveis, o alcance do ajuste de fonte, o comportamento das notificações e os
conteúdos ou endereços dos links.

## 2026-10-05 - Mercado identificado na compra sem tabela própria (superada em 08/10)

O grupo decidiu não criar uma tabela de mercados neste momento. Na importação fiscal, o CNPJ virá dos dados da nota e o
usuário poderá alterar o nome do mercado exibido. Na adição manual, o front oferecerá sugestões de nomes de mercados. O
contrato da API ainda deverá esclarecer onde ficam salvos o CNPJ, o nome escolhido e as sugestões, pois a modelagem
compartilhada até esta data não explicita esses campos.

## 2026-10-05 - Automações adiadas

A funcionalidade de automações de listas de compras não será implementada agora. A proposta de regras recorrentes e
registro de execuções fica fora do escopo atual.

## 2026-10-05 - Quantidade comprada e saldo atual separados

O modelo de banco compartilhado em 5 de outubro inclui `pantry_products.quantity` para a quantidade comprada e
`pantry_products.current_quantity` para o saldo atual. Essa separação preserva a quantidade original da compra quando o
estoque é consumido e permite calcular o preço unitário a partir do total pago e da quantidade comprada. Conforme
esclarecimento do usuário, valores fracionados de produtos comprados por peso, como carne, serão armazenados em
`pantry_products.content_value` (`DOUBLE`) junto de `unit_of_measure`. `quantity` e `current_quantity` permanecem
`INTEGER` no modelo recebido e representam contagens. A forma de reduzir parcialmente uma medida fracionada no estoque
ainda não foi definida.

## 2026-10-05 - Atualização concorrente do estoque no backend

O grupo informou que o backend será ajustado para aplicar as alterações de estoque de forma consistente quando
participantes da mesma despensa agirem simultaneamente. O front exibirá o saldo retornado pela API após a operação.

## 2026-10-05 - Desativação lógica de usuários e produtos

O grupo confirmou que haverá um indicador de atividade para usuários e exclusão lógica para produtos da despensa. No
produto, ele será usado quando o usuário escolher “deletar”: o registro permanecerá no banco para preservar sua ligação
com a compra e o histórico, mas deixará de aparecer como produto ativo no front. O modelo recebido em 5 de outubro usava
`pantry_products.is_in_pantry`; a decisão posterior de 6 de outubro define `pantry_products.is_deleted`.
`users.is_active` refere-se ao usuário e não foi alterado por essa correção.

## 2026-10-05 - Unidade de medida como enum

O grupo confirmou que a unidade de medida do produto será representada por um enum no banco hospedado. A lista exata de
valores e o mapeamento com as unidades usadas pelo aplicativo deverão constar do contrato atualizado.

## 2026-10-01 - Compra obrigatória para produto no banco hospedado

Após discussão com o grupo, todo produto no banco hospedado deve estar vinculado a uma compra. A hierarquia funcional
definida é compra vinculada à despensa e produto vinculado à compra. No fluxo de adição manual, o aplicativo consumirá a
rota de compras; cada produto adicionado manualmente gerará uma nova compra. Essa decisão substitui a proposta de
permitir produto de estoque independente de compra. O campo `purchases.finish_products` passará a aceitar `NULL`; a
equipe responsável ainda corrigirá o banco hospedado. Até essa correção, o script de referência permanece com
`NOT NULL`. O contrato da API e as regras de preservação do histórico ainda precisam ser definidos com o backend antes
da integração.

## 2026-10-01 - Preservação do histórico após retirada da interface

O grupo definiu que produtos não serão apagados fisicamente. A nomenclatura atual para a remoção lógica do produto é
`pantry_products.is_deleted = true`, conforme decisão de 6 de outubro acima. A despensa receberá um campo booleano
equivalente para controlar sua exibição sem apagar o registro. Uma lista de compras sairá da tela de listas ativas
quando uma compra for realizada, mas permanecerá no banco como histórico. Compras na tabela `purchases` não serão
apagadas e servirão ao histórico e aos dashboards. Para repetir uma lista em outro mês, o sistema criará uma nova versão
por cópia. O usuário poderá alterar itens e preços apenas nessa nova versão; a lista histórica original e a compra
anterior permanecerão intactas.

## 2026-10-01 - Bloqueio de importação duplicada por despensa (identificador definido em 6/10)

O grupo aprovou impedir que a mesma NFC-e seja importada mais de uma vez na mesma despensa, permitindo sua importação em
despensas diferentes. A forma de identificação foi definida posteriormente, na decisão de 6 de outubro acima.

## 2026-10-01 - Marca e visualização de produtos equivalentes

O campo `pantry_products.brand` já atende ao armazenamento da marca; não é necessária uma nova coluna para isso.
Produtos com o mesmo nome e marcas diferentes, como dois cafés, são registros distintos no banco. No front, o usuário
poderá escolher se deseja visualizá-los juntos ou separados por marca. Essa escolha de apresentação não funde nem apaga
os registros dos produtos. Embalagens ou apresentações diferentes são produtos diferentes na despensa e não devem ter
suas quantidades somadas. A forma de persistir a preferência de visualização será detalhada posteriormente.

## 2026-10-01 - Compras e histórico no modelo hospedado

O grupo definiu que `purchases` representa as compras no funcionamento do sistema, não apenas uma tabela de histórico.
Os registros de compras permanecerão no banco e também serão usados para compor o histórico e os dashboards, junto dos
produtos vinculados por `pantry_products.purchase_id` e das demais relações existentes. Não foi aprovada, neste ponto, a
criação de uma tabela separada de itens históricos. As regras de edição dos dados vinculados à compra deverão ser
conferidas antes da integração para preservar a leitura das compras anteriores.

## 2026-10-01 - Saldo agregado por produto e consumo por antiguidade

Quando o mesmo produto com a mesma embalagem ou apresentação aparecer em compras diferentes, cada registro em
`pantry_products` manterá seu próprio ID e vínculo com a respectiva compra. O front exibirá a soma das quantidades
desses registros equivalentes na despensa. Produtos em embalagens ou apresentações diferentes permanecem separados e não
são somados. Ao reduzir uma unidade do estoque agregado, o sistema deverá reduzir primeiro o saldo do registro da compra
mais antiga que ainda tenha unidades. Ao aumentar pelo controle de estoque, deverá acrescentar a unidade ao registro da
compra mais recente. Se duas compras tiverem a mesma data, qualquer uma delas poderá ser escolhida no desempate. Saldo
zero não altera `is_deleted`; esse campo só passa a `true` quando o usuário remove o produto manualmente. Um registro
com saldo zero poderá voltar a receber unidades. A preservação da quantidade originalmente comprada e o tratamento de
atualizações simultâneas por participantes da despensa permanecem para discussão.

## 2026-10-01 - Unidade de medida no banco hospedado

O grupo informou que a unidade de medida do produto será armazenada no banco hospedado; em 5 de outubro confirmou o uso
de enum, conforme decisão posterior neste arquivo. Não haverá colunas distintas para preço unitário e preço total do
item: `pantry_products.price` armazenará o preço total do item na compra, e o front calculará o preço unitário quando
necessário. `purchases.total_price` continuará representando o total da compra. O cálculo precisará considerar a
quantidade originalmente comprada, que pode diferir do saldo atual após consumo ou ajuste de estoque.

## 2026-10-01 - Relação entre listas e produtos existentes (identidade por lista definida em 6/10)

O grupo apontou que `grocery_lists_pantry_products` associa listas de compras a registros em `pantry_products`. A
despensa de um produto comprado pode ser identificada indiretamente por `pantry_products.purchase_id` e
`purchases.pantry_id`. A decisão posterior de 6 de outubro exige registros `pantry_products` diferentes para ocorrências
do mesmo produto em listas diferentes. Como `purchase_id` é obrigatório no modelo recebido, o vínculo de itens
planejados antes da compra ainda depende de definição do backend. A garantia de que todos os itens de uma lista
pertençam à mesma despensa permanece para análise de implementação.

## 2026-10-01 - Permissões dos participantes da despensa

Conforme esclarecimento do usuário, todos os usuários convidados para uma despensa poderão realizar as mesmas ações
nela. Não há necessidade de papéis ou permissões individuais por participante em `users_pantries` para o escopo
discutido. O tópico anterior sobre níveis de permissão por despensa fica encerrado com essa regra.

## 2026-09-12 - Medida da embalagem no nome fiscal

Na importação por QR Code, uma medida única e explícita (`g`, `kg`, `ml` ou `L`) no nome será transferida para
peso/volume e unidade, removendo esse trecho do nome exibido. A revisão permite corrigir ou limpar a medida. A
quantidade comprada permanece independente; as descrições fiscais originais são preservadas no histórico. Agrupamento
ocorre antes da remoção, preservando a separação de embalagens diferentes. Multipacks e descrições com múltiplas medidas
não são interpretados automaticamente.

## 2026-09-12 - Categoria Outros e repetições na mesma nota

Por solicitação do usuário, a lista fixa passa a incluir `Outros`, disponível no cadastro manual, revisão fiscal e
filtros da despensa. Na importação, itens sem correspondência no dicionário recebem essa categoria, permanecendo
editáveis; isso substitui a decisão anterior de deixá-los sem categoria.

Linhas da mesma nota com descrição e unidade iguais após normalização de caixa, acentos e espaços são agrupadas antes da
revisão. Quantidades e totais são somados; marcas e apresentações descritas permanecem distintas. Havendo preços
unitários diferentes, a revisão informa o preço médio ponderado pela quantidade. As linhas fiscais originais ficam
preservadas em `sourceItems` no histórico, independentemente das edições na revisão. Esse agrupamento não equivale à
reconciliação com produtos de compras anteriores na despensa.

Este arquivo registra decisões confirmadas. Alterações devem incluir data e motivo.

## 2026-09-07 - Escopo do repositório

O trabalho deste repositório cobre somente o aplicativo mobile. Backend e banco de dados pertencem a outras pessoas da
equipe.

## 2026-09-07 - Linguagem

O projeto continuará em JavaScript porque nem todas as pessoas responsáveis pelo front-end trabalham com TypeScript.
PropTypes, JSDoc pontual e testes podem ser usados para reduzir erros sem migrar a linguagem.

A estilização da aplicação deve usar `styled-components/native`. Novos componentes devem consumir o tema compartilhado e
evitar cores, tipografia e espaçamentos literais quando houver tokens correspondentes.

## 2026-09-08 - Organização dos estilos

Cada componente e tela que usar `styled-components/native` deve manter as declarações `styled.*` em um arquivo irmão
chamado `styles.js`. O arquivo `index.js` fica responsável pela lógica, estado, handlers e JSX, importando os elementos
estilizados de `./styles`.

Helpers usados exclusivamente para resolver propriedades visuais podem permanecer em `styles.js`. Regras de domínio,
constantes funcionais e decisões de comportamento permanecem fora dele.

## 2026-09-07 - Plataformas

O aplicativo deve suportar Android e iOS. Expo Web não faz parte do escopo. Somente Android poderá ser validado
fisicamente pelo grupo durante a entrega atual.

## 2026-09-07 - Ambiente Expo

Expo Go será usado enquanto atender aos recursos implementados. O projeto poderá migrar para development build quando
uma dependência nativa realmente exigir.

## 2026-09-07 - Persistência temporária

Enquanto o backend não estiver pronto, os fluxos obrigatórios usarão persistência local. Telas não devem acessar a
tecnologia de armazenamento diretamente; devem depender de uma camada de serviço ou repositório substituível.

Quando a documentação do backend for fornecida, a implementação local correspondente será removida ou substituída pela
integração da API sem reescrever as telas.

O modo local deve permitir várias contas no mesmo aparelho. Contas, sessão ativa e dados associados a cada usuário devem
permanecer disponíveis após o aplicativo ser fechado e aberto novamente.

No cadastro local, o e-mail é obrigatório e deve ser único no aparelho. A senha é obrigatória e deve conter entre 8 e 20
caracteres. Não há requisito adicional de letra maiúscula, número ou caractere especial.

Conforme a tela atualizada do Figma, o cadastro contém nome, e-mail, cor do avatar, senha e confirmação de senha. A
confirmação deve coincidir com a senha e não deve ser persistida. A cor do avatar é escolhida entre 12 opções fixas
definidas no Figma. Localização e imagem de avatar não fazem parte do cadastro atual.

O aceite dos Termos de Uso e da Política de Privacidade é obrigatório para criar uma conta. Sem o aceite explícito, o
cadastro deve ser rejeitado com orientação visível ao usuário.

Após um cadastro bem-sucedido, o aplicativo deve autenticar a nova conta automaticamente. Um pop-up deve informar que a
conta foi criada e que o usuário será redirecionado para o aplicativo; depois, a tela inicial será aberta sem exigir um
novo login.

O pop-up de cadastro concluído deve apresentar o botão `Continuar`. O redirecionamento ocorre quando o usuário aciona
esse botão, sem temporizador automático.

A opção de recuperação de senha permanece visível na tela de login. Enquanto não houver backend para concluir o fluxo,
ela deve exibir uma mensagem informando que o recurso está indisponível no momento.

O compartilhamento de despensas permanecerá desativado enquanto o aplicativo operar com persistência local. Não haverá
simulação de convites, sincronização ou compartilhamento entre contas do mesmo aparelho. Esse recurso será habilitado
somente após a integração com o backend.

As despensas devem permitir criar, visualizar, editar e excluir. Nome e cor são os únicos campos obrigatórios na entrega
de 14 de setembro.

Ao excluir uma despensa que contenha produtos, o aplicativo deve solicitar confirmação explícita. Após a confirmação, a
despensa e todos os produtos vinculados a ela serão removidos do armazenamento local.

Os produtos devem permitir criar, visualizar, editar e excluir. Nome, quantidade, preço e categoria são obrigatórios;
peso é opcional. Atualização de 12 de setembro de 2026: o modal do Figma `824:4634` já inclui o preço; na adição manual,
o usuário escolhe se informou o preço por unidade ou o total do lote. O aplicativo calcula e armazena o valor
complementar pela quantidade, preservando o tipo de preço informado.

A exclusão de um produto exige confirmação explícita. Após a confirmação, somente o produto selecionado será removido da
despensa.

A tela da despensa deve oferecer busca e filtros por categoria funcionais na entrega de 14 de setembro. Ambos operam
sobre os produtos persistidos localmente. Atualização de 12 de setembro de 2026: as tags de categoria continuam
aceitando seleção múltipla diretamente na tela; o modal de filtros oferece ordenação por nome, preço ou quantidade e só
aplica a ordenação quando o usuário confirma.

A busca considera somente o nome do produto e ignora diferenças de maiúsculas, minúsculas e acentos. Conforme ajuste de
12 de setembro de 2026 solicitado pelo usuário, a busca pode ser combinada com múltiplas categorias selecionadas.
Produtos de qualquer categoria selecionada são incluídos; sem seleção, todas são incluídas.

A quantidade do produto aceita somente números inteiros positivos. O peso pode aceitar valores fracionados e deve ser
interpretado junto de sua unidade de medida.

As unidades aceitas inicialmente são `g`, `kg`, `ml` e `L`. O valor da medida e sua unidade devem ser armazenados
separadamente.

As categorias de produto são fixas: Bebidas, Orgânicos, Integrais/Cereais, Frescos, Limpeza/Higiene e Carnes. Usuários
não podem criar, editar ou excluir categorias. Atualização de 12 de setembro de 2026: categoria é obrigatória ao
adicionar um produto manualmente.

Produtos adicionados manualmente podem registrar uma data de validade opcional. A interface aplica a máscara
`DD/MM/AAAA` durante a digitação, valida uma data real igual ou posterior ao dia atual do aparelho e persiste em
`AAAA-MM-DD`. A categoria aparece no próprio card quando nenhuma tag de filtro estiver selecionada; com uma ou mais tags
ativas, a lista é agrupada por categoria como no Figma.

Os controles `-` e `+` do card alteram somente a quantidade atual do produto na despensa. A quantidade nunca fica abaixo
de 1, e o histórico da compra manual original não é reescrito por esses ajustes de estoque.

Na importação de nota fiscal, o aplicativo deve tentar sugerir uma categoria para cada produto a partir de seu nome. A
sugestão deve ser exibida na etapa de revisão e permanecer editável antes da confirmação.

A sugestão de categoria será feita localmente por um dicionário de palavras-chave normalizadas, sem IA ou API externa.
Quando não houver correspondência suficientemente clara, o item permanecerá sem categoria para seleção manual.

O produto deve armazenar preço unitário e preço total do item. Na importação fiscal, os valores originais fornecidos
pela nota devem ser preservados. Quando apenas um dos valores estiver disponível, o outro poderá ser calculado se houver
dados suficientes.

## 2026-09-07 - Importação por QR Code

A importação deve ser real: ler o QR Code da nota fiscal eletrônica, consultar os dados, extrair produtos e permitir
revisão antes de adicioná-los à despensa.

A primeira entrega precisa suportar notas de São Paulo. O objetivo final é aceitar notas de qualquer estado por meio de
extratores específicos e um modelo normalizado comum. A extração deverá permanecer no aplicativo mobile conforme decisão
da equipe.

O fluxo de leitura do QR Code deve ser iniciado dentro de uma despensa específica. Os produtos confirmados na revisão
serão adicionados diretamente à despensa de origem, sem uma etapa posterior para escolher o destino.

Antes da importação, uma tela de revisão deve listar os itens extraídos. O usuário pode desmarcar itens que não deseja
importar e editar nome, quantidade, preço unitário, preço total, peso, unidade e categoria antes da confirmação final.

Durante a revisão, o aplicativo deve procurar produtos equivalentes já existentes mesmo quando as descrições não forem
idênticas. A comparação deve considerar texto normalizado, marca, peso, unidade e apresentação. Correspondências
prováveis devem ser apresentadas ao usuário antes de mesclar ou somar quantidades.

Quando o usuário confirmar que duas descrições representam o mesmo produto, o aplicativo deve salvar um alias local
ligado ao produto canônico. Em notas futuras, essa associação será aplicada automaticamente e ficará visível na revisão.
O usuário pode corrigir o vínculo e remover aliases aprendidos.

Ao mesclar uma nova compra com um produto existente, a quantidade disponível deve ser somada e o produto deve exibir o
preço unitário mais recente. Cada compra e seus valores originais devem permanecer preservados em um histórico separado
para análises e dashboards futuros.

Produtos adicionados manualmente também devem gerar uma entrada no histórico. Cada registro local deve identificar sua
origem como `manual` ou `nota_fiscal`.

O histórico deve ser persistido corretamente na entrega de 14 de setembro, mas a tela para consultá-lo fica fora desse
marco.

O modelo local de histórico é provisório e não deve ser tratado como contrato definitivo do backend. Quando a
documentação da API for fornecida, entidades, adaptadores e estratégia de migração devem ser revistos conforme o modelo
oficial.

Ao adicionar um produto manualmente, o aplicativo deve registrar automaticamente a data e hora atuais do aparelho e
deixar o local da compra vazio. Esses dados não devem adicionar novos campos ao formulário da entrega atual.

Para uma compra importada por nota fiscal, o histórico visível deve guardar somente a data da compra, o local da compra
e o valor total, além dos itens associados. Chave de acesso, CNPJ e URL consultada não fazem parte dos dados funcionais
preservados.

Para o MVP local de 14 de setembro, a proposta era armazenar uma impressão digital técnica derivada do conteúdo do QR
Code e bloquear duplicidade por conta. A decisão de 6 de outubro acima substitui essa proposta para a integração
hospedada: código do parâmetro `p`, armazenado no banco e verificado por despensa. O identificador técnico não deve ser
exibido ao usuário.

A revisão deve procurar produtos equivalentes já existentes na despensa mesmo quando os nomes não forem idênticos. A
comparação deve normalizar descrições comerciais e considerar termos relevantes, marca, peso, unidade e apresentação.
Para cada correspondência provável, o aplicativo deve perguntar ao usuário se o item importado é o mesmo produto antes
de somar a quantidade ou mesclar dados. Sem confirmação, nenhum item deve ser mesclado automaticamente.

## 2026-09-07 - Figma

O Figma atualizado é a fonte de verdade visual. A página `Alta FIdelidade` prevalece sobre referências antigas. O fluxo
de QR Code ainda não existe no Figma e deverá ser especificado e revisado antes da implementação.

## 2026-09-07 - Git e colaboração

As duas pessoas do front-end trabalham em branches individuais. Alterações produzidas por agentes ficam sem commit até
solicitação explícita. Arquivos com mudanças humanas em andamento devem ser preservados.

## 2026-09-07 - Modelos e subagentes

Decisão histórica, substituída pela política de 8 de setembro de 2026 abaixo.

O orquestrador deve operar com GPT-5.6 Sol. Subagentes usam GPT-5.6 Luna com raciocínio médio por padrão. O limite
normal é de três subagentes simultâneos; o Sol pode excedê-lo quando houver tarefas independentes suficientes e
benefício claro.

O Sol pode escolher um modelo mais forte para tarefas que excedam a capacidade adequada do Luna.

## 2026-09-08 - Astra como orquestrador e escalonamento por complexidade

Decisão histórica: a escolha do orquestrador foi substituída em 9 de setembro de 2026. As regras de delegação continuam
válidas conforme a política vigente.

Por escolha do usuário, o orquestrador passa a ser GPT-6 Astra com raciocínio leve (`low`) por padrão. O objetivo é
concentrar planejamento, arquitetura, integração e revisão final no Astra, distribuindo trabalho independente conforme
sua complexidade.

GPT-5.6 Luna com raciocínio médio executa escopos delimitados. GPT-5.6 Sol com raciocínio médio, ou alto quando
justificado, assume tarefas intermediárias com maior síntese, documentação substancial, investigação ou implementação em
poucos módulos relacionados. O orquestrador pode escolher diretamente um agente mais forte quando Luna for inadequado;
não precisa esperar uma tentativa falhar.

Sol é opcional: não há cadeia obrigatória Astra → Sol → Luna. O limite é de três subagentes simultâneos em toda a
árvore, respeitando a capacidade do ambiente. Arquitetura de alto risco, segurança, autenticação, migração de dados,
decisões fiscais e integração final permanecem sob responsabilidade do Astra, com apoio independente quando útil.

Quando a dificuldade justificar, o orquestrador deve recomendar ao usuário subir o Astra para médio e explicar o motivo
concreto. O ajuste do modelo e do raciocínio da tarefa principal é feito pelo usuário no Codex. Uma recomendação não
bloqueia trabalho independente nem significa que a configuração foi alterada. Ao encerrar a etapa exigente, pode
recomendar retornar ao leve.

O procedimento operacional, inclusive transferência de escopo entre agentes, está em `docs/agents/workflow.md`.

## 2026-09-09 - Terra no leve para economia de tokens

Decisão histórica, substituída pela política de 30 de setembro de 2026 abaixo.

Por solicitação do usuário, GPT-5.6 Terra com raciocínio leve (`low`) passa a ser o orquestrador padrão. O usuário
selecionará esse modelo no novo chat. A documentação orienta a execução, mas não altera a configuração do modelo no
Codex.

Permanecem Luna/médio para execução delimitada, Sol/médio ou alto para trabalho independente de maior complexidade,
escolha direta de um agente mais forte quando necessário, limite global de três subagentes e revisão final pelo
orquestrador. Não há cadeia obrigatória entre modelos.

Para dificuldades concretas, recomendar elevar Terra para médio ou trocar o orquestrador para Sol/Astra, explicando o
motivo. Priorizar contexto relevante, relatórios concisos e delegações com benefício real. Os demais requisitos,
critérios de aceite e regras de colaboração permanecem vigentes.

## 2026-09-30 - GPT-6 Sol como orquestrador

Por solicitação do usuário, GPT-6 Sol com raciocínio leve (`low`) passa a ser o orquestrador padrão. A documentação
orienta os chats do projeto, mas a seleção do modelo e do raciocínio da tarefa principal é feita pelo usuário no Codex.

Permanecem GPT-5.6 Luna/médio para execução delimitada, GPT-5.6 Sol/médio ou alto para trabalho independente de maior
complexidade, escolha direta do agente adequado, limite global de três subagentes e revisão final pelo orquestrador.
Para dificuldades concretas, recomendar elevar o raciocínio do orquestrador para médio ou alto com justificativa.

## 2026-10-08 - Dados demonstrativos para sugestões de mercados

Para validar as sugestões locais de listas de compras, a fixture de desenvolvimento deve usar estabelecimentos, produtos
e marcas reais, com endereços, CEPs e coordenadas confirmados. Compras anteriores e seus preços permanecem sintéticos;
não podem ser apresentados nem documentados como transações, cupons ou preços atuais garantidos. Os itens planejados
precisam obedecer ao modelo local de inserção: nome, quantidade, categoria obrigatória e embalagem/unidade coerentes
quando informadas.

A fixture atual cobre três mercados da zona sul de São Paulo e cria uma lista ativa com arroz 5 kg, feijão 1 kg, leite 1
L, macarrão 500 g e óleo 900 ml. A geometria e a composição de histórico são montadas para exercitar as três opções
(mais perto, custo-benefício e marcas mais compradas). Os mocks antigos de CEPs genéricos podem ser removidos apenas
quando identificados pelos marcadores conhecidos; dados reais do usuário devem permanecer intactos.
