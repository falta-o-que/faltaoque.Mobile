# Estado atual

## Tags da lista de compras em ordem alfabética — 2 de dezembro de 2026

Reaplicada na branch `develop`, a pedido de Miguel, a ordenação das tags de categoria no topo da lista de compras: ordem alfabética pelo nome traduzido no idioma ativo, com Outros sempre por último, como na despensa. Alteração somente na apresentação; catálogo, IDs e seleção dos filtros preservados. Sem build ou teste físico Android/iOS nesta alteração.

## Revisão do front — 2 de dezembro de 2026

Por pedido de Miguel, revisadas as camadas do front e executados os 59 scripts existentes: todos passaram. Dez cenários adicionais com dados sintéticos reproduziram bugs de edição/conclusão de listas compartilhadas, revisão fiscal ambígua agrupada, atualização automática após resposta descartada, contagem do card após editar a despensa, mercado com mesmo CEP, comparação mensal do Dashboard, preferências concorrentes, precisão no agrupamento de medidas e navegação tardia de notificação após troca de conta. Evidências, prioridades e pontos do código em [Revisão do front](../reports/scan-front-2026-12-02.md). Alguns achados de auditorias anteriores continuam reproduzíveis; não tratá-los como corrigidos apenas porque a suíte existente passou.

Nenhum código de execução foi alterado nesta revisão. Não houve acesso à API na nuvem, leitura de ambientes/segredos, build, commit, push ou deploy. Sem teste físico Android/iOS ou inspeção visual renderizada. Próxima correção recomendada: preservar/conferir a revisão que originou o formulário de edição e a revisão de compra, antes de usar a revisão recém-consultada para salvar/concluir.

## Perfil implantado e recuperação de senha adiada — 2 de dezembro de 2026

Miguel confirmou que o backend na nuvem já recebeu as correções de edição de perfil/e-mail. A implantação dessas correções deixa de ser pendência; a confirmação é do usuário, sem nova verificação HTTP pelo agente e sem identificação independente do hash implantado. Isso não equivale a um relato de execução de todos os cenários funcionais.

A recuperação de senha fica pendente por decisão do usuário, aguardando o serviço de envio de e-mail/SMTP. Manter o aviso atual de indisponibilidade e não iniciar essa implementação nesta etapa.

## Retomada em outra máquina — 2 de dezembro de 2026

Retomada neste checkout para validação guiada com duas contas, antes de qualquer alteração de código. Git observado: mobile `feature/APITest`, HEAD `28332c6`; API em `../sla`, `develop`, HEAD `e98a795`. Ambos estavam sem alterações locais e alinhados às respectivas referências locais de `origin`; não foi feito fetch e isso não confirma sincronização atual com o servidor Git nem implantação. Miguel informa que a API roda na nuvem e posteriormente confirmou a implantação das correções de perfil/e-mail, conforme registro acima; o hash implantado não foi verificado pelo agente. Esta observação substitui as descrições históricas de checkouts ausentes e API executada pela IDE.

Primeiro teste solicitado: mesma lista aberta e expandida nos dois aparelhos, marcar/desmarcar em A observando B e depois em B observando A, sem atualizar manualmente. Relato físico desta rodada ainda pendente. Próximos cenários: alterações próximas, edição aberta, troca de tela/segundo plano e reconexão; contagem de listas ativas nos cards de Home e Despensas; cancelamento de convite, saída e remoção de participante individualmente. Convite, entrada e visualização de produtos/listas já funcionaram no teste anterior relatado por Miguel. A melhora ao adicionar, remover e ajustar quantidades de produtos foi novamente confirmada por ele; não é uma medição de desempenho. Ordenação de despensas por data adiada por decisão do usuário.

Roteiro, critérios e resultados desta rodada: [Validação compartilhada](../reports/validacao-compartilhada-2026-12-02.md). Não alterar código com base em hipótese antes de investigar uma falha relatada. Nenhum arquivo de ambiente ou segredo foi lido ou copiado para este registro; nenhum build, commit, push ou deploy foi executado.

## Atualização automática das listas compartilhadas — 2 de dezembro de 2026

Miguel pediu que duas pessoas possam acompanhar a mesma lista no mercado sem puxar para atualizar. A tela verifica as revisões no servidor a cada seis segundos enquanto está em foco e o app está ativo; só recarrega a projeção quando alguma revisão muda. A verificação usa a API atual de documentos, que retorna os documentos completos, sem WebSocket ou alteração de backend. A atualização pausa durante operações, edição, exclusão, histórico e painel de sugestões, e ignora respostas atrasadas. Falhas preservam o último estado; o próximo ciclo ou atualização manual pode tentar de novo. Testes automatizados de revisão, conflitos, sessão e leitura remota passaram; testar fisicamente com duas contas, marcações simultâneas, mudança de tela, reconexão e carga real de rede. A atualização não é instantânea nem garante resolução automática de edições simultâneas. Sem build ou deploy.

## Atualização manual das listas — 2 de dezembro de 2026

Adicionado gesto de puxar para baixo na tela de listas, inclusive vazia, para consultar as listas hospedadas. A atualização mantém filtros, evita gestos simultâneos e ignora respostas após perda de foco ou leitura mais recente. Em falha mostra aviso e preserva as listas exibidas. Para desempenho, o gesto consulta novamente as listas sem baixar todo o inventário; estimativas usam o histórico já disponível no aparelho. O carregamento inicial mantém sincronização de inventário. Testes do serviço cobrem nova leitura, ausência de recarga de inventário, falha e troca de conta; o gesto e desempenho ainda precisam de validação física no Android/iOS. Sem build.

## Contagem de listas em despensas compartilhadas — 2 de dezembro de 2026

Miguel relatou que o card às vezes não reconhece listas criadas em despensas compartilhadas. A contagem anterior vinha apenas do cache local, que podia estar desatualizado. Home e Despensas agora consultam listas ativas da API por despensa ao carregar ou atualizar; mostram traço enquanto a contagem não está confirmada e, em caso de falha, não apresentam zero como resultado. A consulta valida IDs, despensa e sessão e não altera o cache de listas. O usuário confirmou que as melhorias anteriores de adição, remoção e ajuste de estoque melhoraram muito. Ainda validar a contagem com duas contas e no aparelho; não foi feito build ou deploy.

## Agilidade nas ações da despensa — 2 de dezembro de 2026

Miguel relatou demora nos controles de quantidade e ao adicionar ou remover produtos. O mobile agora aplica ao cache as respostas confirmadas de criação, remoção e ajuste de estoque, sem reler todo o histórico em caso normal. Para dados incompatíveis ou falha de aplicação local, consulta novamente a projeção completa; falha após confirmação informa que a operação foi recebida e não deve ser repetida sem atualização. A gravação continua autenticada, por despensa e sem repetição automática. Alterações de outras pessoas fora das ocorrências retornadas aparecem na atualização completa, inclusive ao puxar para atualizar. Passaram sete testes de inventário, produtos e listas remotas, incluindo contagem de requisições, fallback, isolamento, falhas e timeout. Desempenho e contratos reais na nuvem ainda precisam de teste no aparelho; iOS físico não testado. Nenhum build ou alteração de backend.

## Edição de e-mail e identidade da sessão — 2 de dezembro de 2026

Preparadas alterações locais no `../sla` e no mobile: tokens novos contêm o ID estável e marcador de identidade; o filtro resolve o e-mail atual para os serviços existentes. Tokens anteriores são rejeitados, conforme autorização de Miguel. O perfil permite editar e-mail quando a sessão foi emitida pelo novo contrato; resposta incerta orienta conferir o perfil antes de repetir. Cobertos por testes de autenticação, renovação após mudança de e-mail, rejeição de token antigo, duplicidade, falha de rede e isolamento de sessão. Ainda não houve teste HTTP real, build, commit, push ou implantação. Atualizar o backend antes do app, entrar novamente e validar com contas de teste o e-mail disponível, duplicado, login novo, refresh, senha e falha de rede. Não registrar senhas ou tokens.

## Correção de perfil na API local — 2 de dezembro de 2026

Miguel informou que o checkout da API está em `../sla`. Nele, a edição de perfil exigia senha por compartilhar o DTO de cadastro e sempre a substituía. Criado DTO próprio para atualização: senha omitida preserva o hash atual; senha informada é validada e codificada; cadastro continua exigindo senha. Teste `UserProfileUpdateTest` passou com JDK 25 em `C:/Users/Miguelz/.jdks/openjdk-25.0.2`; `jwt-refresh.cjs` do mobile também passou. Não houve teste HTTP real, commit, push ou implantação. A versão na nuvem precisa receber a correção e ser validada com alteração de cor, login pela senha anterior e troca explícita de senha. Não armazenar senhas ou tokens nos registros.

## Edição da cor do perfil — 1º de dezembro de 2026

Miguel relatou erro ao salvar a cor do perfil. O mobile omite a senha quando ela não é alterada. No ZIP de backend fornecido nesta retomada, `PUT /users` reutiliza o DTO de cadastro que exige senha e o serviço sempre a substitui: incompatibilidade provável, sem confirmação do status HTTP ou da versão implantada. Preparado `C:/Users/Miguelz/Downloads/faltaoque-backend-profile-fix.patch` contra o ZIP, com DTO separado para atualização e preservação da senha quando omitida; cadastro mantém sua validação original. O patch foi conferido com `git apply --reverse --check` sobre cópia temporária, mas não compilado nem testado com servidor ou implantado. O Java não estava disponível no terminal desta retomada. Validar com o backend real: alteração apenas da cor, login com a senha antiga, senha nova explícita, rejeição de senha inválida e cadastro; então validar no app. Não registrar senha ou token.

## Desempenho de listas — 1º de dezembro de 2026

Após os ajustes de desempenho e a virtualização da lista de compras, Miguel informou que testou e que parece estar tudo bem. Não detalhou aparelho, volume de dados ou cenários específicos; essa confirmação não mede o ganho nem comprova individualmente todos os estados e plataformas.

Substituída a rolagem de listas de compras por uma FlatList única com cabeçalhos e itens como linhas individuais, incluindo listas com muitos itens. Filtragem, ordenação e expansão determinam as linhas; estado de seleção permanece na tela. A animação de opacidade/escala dos itens ao expandir foi removida para permitir virtualização individual; o indicador de expansão permanece animado. Os testes de listas, integração e construção de 300 linhas passaram, mas expansão, seleção, rolagem, sombras e desempenho ainda precisam de validação visual no Android com listas grandes, vazias e filtradas; iOS físico não testado. Não houve build.

Miguel também relatou demora nas notificações. Ao abrir a tela, a leitura visível agora antecede o agendamento no aparelho, em vez de disputar a mesma fila com ele; cada despensa fornece produtos e ocorrências por uma única leitura de inventário. A sincronização do aparelho ainda faz sua própria atualização e outras operações já enfileiradas podem causar espera. Cinco testes de notificações passaram; melhora não medida no dispositivo. A virtualização dos itens das listas continua pendente.

Na etapa seguinte, Home e Despensas passaram a exibir os metadados confirmados das despensas antes de terminar a sincronização dos inventários para contagem. Enquanto a contagem não é confirmada, o card mostra um traço, anunciado como carregamento; o resultado final mantém o cálculo agrupado anterior. As chamadas de inventário continuam existindo. Passaram os testes de serviço, carregamento, atualização e contagem, incluindo espera artificial do inventário. A virtualização dos cards da lista de compras continua pendente; ainda não houve validação física ou medição de desempenho.

Na continuação, Miguel informou lentidão geral, inclusive ao mostrar e abrir despensas. A tela de listas deixou de sincronizar produtos de todas as despensas para contagens que não usa. Na sincronização do inventário, as requisições de mercados e de produtos por compra agora ocorrem em paralelo, com validação completa antes de substituir o cache. A contagem local de produtos/listas foi reorganizada para evitar buscas aninhadas por compra. Passaram 25 scripts relacionados, incluindo teste de concorrência das consultas e preservação em falhas. Continua sem medição no aparelho: a Home e Despensas ainda sincronizam inventário de cada despensa para contagens, e a lista de compras ainda renderiza cards em ScrollView. Não afirmar melhora quantificada ou correção completa desses gargalos.

Miguel voltou a relatar baixa performance geral e lentidão em listas volumosas e sugestões. Portadas as otimizações de normalização de nomes nas estimativas e sugestões, removido um cálculo duplicado de estimativa na leitura hospedada e disponibilizadas as sugestões de preço e marcas enquanto o Maps busca coordenadas. Respostas de sugestões são invalidadas ao atualizar ou sair da tela. Oito scripts relacionados a listas, estimativas, sugestões e integração remota passaram. A melhora ainda precisa de medição no Android com dados volumosos; iOS físico não testado. A renderização de muitos cards permanece em ScrollView e requer investigação/validação específica. A leitura de inventário faz chamadas por compra, em paralelo, e pode sofrer com histórico grande e latência; não há medições que quantifiquem o custo. Não houve build ou alteração de backend.

## Retomada com backend na nuvem — 1º de dezembro de 2026

Miguel informou que o backend agora permanece na nuvem e não é mais executado localmente pela IDE. O arquivo `sla-develop.zip` fornecido contém os controllers das rotas de compartilhamento e entrada por convite esperadas pelo mobile. A presença no ZIP não confirma a versão implantada nem o resultado do teste com duas contas. Nenhuma alteração no backend foi considerada necessária antes dessa validação.

Na inspeção desta retomada, o mobile estava na branch `feature/APITest`, HEAD `38f7245`, sem alterações locais indicadas pelo Git; `../sla` não existe neste ambiente. Esses fatos substituem apenas a descrição do ambiente observada na retomada anterior. Miguel informou que já testou a geração do convite, entrada da segunda conta e visualização dos produtos e listas compartilhados, e que esse cenário funcionou. Os detalhes do teste não foram informados. Cancelamento, saída e remoção permanecem a validar nesta retomada; há detalhes de front a identificar.

## Retomada em outro chat — 1º de dezembro de 2026

O compartilhamento está implementado e Miguel aprovou o ajuste final de “Sair da despensa” e “Cancelar convite”. A seção **Interface aprovada para continuidade** em [Integração e fluxos](../specs/integracao-e-fluxos-2026-10-05.md) reúne as decisões de layout e texto. Os 54 scripts do mobile passaram na implementação inicial. Após o último ajuste passaram novamente `pantry-sharing-ui.cjs`, `pantry-sharing.cjs` e `create-pantry-submit-lock.cjs`.

Estado local observado para retomar na mesma máquina:

- Mobile: `feature/APITest`, HEAD `3047d85`. Há mudanças sem commit no app, nos testes e na documentação, incluindo componentes e serviços de compartilhamento ainda não rastreados.
- Backend ativo nesta etapa: `../sla`, branch `develop`, HEAD `88b4550`. Há mudanças sem commit no serviço de convites, no repositório de usuários, nos testes e na documentação, além de controller, serviço e DTO de compartilhamento ainda não rastreados. O ZIP foi referência inicial.
- O Git local indicava um commit à frente da respectiva referência remota em cada repositório. O trabalho desta retomada foi salvo nos arquivos locais.

**Próximo passo sugerido:** validar no app com duas contas de teste e o backend atualizado que Miguel roda pela IDE. A gera um código, B entra e confere os produtos e listas. A cancela o convite e ambas continuam com acesso. A gera outro código, B sai, e o código vigente deixa de permitir entrada. Repetir com novo convite para conferir a remoção por A e a perda de acesso de B. O último participante continua sem opção de sair. Os testes H2 seguem sem resultado confirmado: a tentativa pelo terminal encontrou Java 17 e o projeto exige Java 25.

## Compartilhamento de despensas — 1º de dezembro de 2026

Os modais Compartilhar despensa e Usar convite usam o X padrão no canto superior direito, acessível durante a rolagem. Em Editar despensa, cancelar e salvar ficam juntos no rodapé. A personalização desse formulário se limita a Participantes. As orientações ficam centralizadas. O convite ativo reúne o código selecionável e a validade no mesmo bloco.

Na tela inicial, **Suas despensas** fica centralizado, com o ícone de convite no canto direito. Na página Despensas, **Usar convite** aparece como um atalho de texto alinhado à direita abaixo da busca. **Criar** é a única ação flutuante.

Implementado diretamente no app, conforme escolha do usuário, seguindo os modais existentes do Figma. Referências lidas: Components, modal vazio `737:2234` e participantes/remoção `750:3434`. Foram mantidos o formulário atual e o endereço existente; o painel de participantes voltou ao modal de edição. Home e Despensas receberam a ação Entrar; o botão Compartilhar da despensa abre gestão de participantes e convite. Os estados de convite/entrada sem desenho próprio seguem os componentes e o padrão visual existentes. Nenhum arquivo do Figma foi alterado.

Skill `interaction-design`, de wshobson/agents, instalada globalmente em `C:/Users/Miguel Silva/.agents/skills/interaction-design` pelo CLI publicado no catálogo UI Skills. O instalador Python não estava disponível; usado `npx skills add ... --skill interaction-design --agent codex --global --yes`. A skill complementa a implementação de estados e feedback; Figma, React Native, tema e regras locais mantêm precedência. Não foi adicionada dependência de UI ao aplicativo. Os ícones de participantes e remoção seguem o padrão do app: componentes JavaScript em `src/assets/icons` (`UsersIcon` e `RemoveUserIcon`), com os traços do Figma e exportação via `export.js`.

Backend em `../sla`: novos GET `/pantries/{pantryId}/sharing`, POST/DELETE `.../invite` e DELETE `.../members/{userId}`. Entrada usa POST `/pantries-invites/join/{shareInvite}`; rotas antigas de criação e revogação foram coordenadas com o novo serviço. O fluxo compartilha um código UUID por meio do compartilhamento nativo; a outra pessoa informa esse código em Entrar. Não foram implementados links universais/deep links, envio automático de mensagens ou convite por e-mail. O convite vigente é reutilizado enquanto válido, com validade de 12 horas. Sem mudança de esquema/migration.

Mantida a decisão anterior de permissões iguais entre participantes, sem proprietário ou papéis por despensa. Operações de participação adquirem bloqueios na despensa e no usuário antes de modificar users_pantries. O último participante não pode sair deixando a despensa sem acesso: precisa convidar outra pessoa ou usar a exclusão existente. Remover alguém ou sair invalida o convite vigente; não representa banimento permanente, e uma nova entrada requer um novo convite válido. A revogação não remove os participantes atuais. Dados de membros não incluem e-mail. O app verifica a conta antes/depois das operações, impede envios simultâneos e exige atualização manual após resultado incerto, sem repetir gravações automaticamente.

Verificação: 54 scripts do mobile passaram sem falhas, incluindo os novos testes de contrato/autorização de conta, parsing de convite, leitura inválida, timeout sem retry, bloqueio de clique repetido, resposta tardia após troca de conta, estado incerto e correspondência dos SVGs locais com o original e dimensões 24x24. Os cenários antigos de formulário, agrupamento e pull-to-refresh passaram após ampliar os mocks para o novo componente. Os testes H2 de entrada/remoção/revogação, acesso, último participante e entrada concorrente foram preparados. A tentativa de executá-los no terminal parou antes dos testes por Java 17/release 25. Isso é uma limitação do terminal do agente, não um bloqueio da execução do servidor: o usuário confirmou que roda o backend pela própria IDE. Não presumir o JDK selecionado na IDE, sucesso dos testes H2 ou carregamento dos novos endpoints apenas dessa confirmação.

Próxima validação do usuário, com a versão nova carregada na IDE: gerar/compartilhar código com a conta A, entrar com B, consultar os mesmos produtos/listas, conferir participantes, remover B e confirmar perda de acesso/convite inválido, revogar convite e verificar que os atuais permanecem. Verificar layout no aparelho, nomes longos, lista de participantes extensa, erro/reconexão e entrada durante troca de sessão. A interface foi conferida contra o contexto/screenshot do Figma e por testes de árvore/estados; não foi renderizada ou testada fisicamente no Android/iOS pelo agente. Nenhum build, deploy, alteração automática de URL ou commit/push. Alterações humanas anteriores preservadas.


## Integração validada em teste geral pelo usuário — 1º de dezembro de 2026

O usuário confirmou que seu teste geral abrangeu também a integração das listas com o backend, e não apenas a remoção do indicador de carregamento acima de Finalizar compra. Relatou que parece estar funcionando perfeitamente. Registrar a integração como validada nesse teste geral, sem manter a validação geral como pendência. Não houve detalhamento dos cenários exercitados; essa confirmação não comprova individualmente concorrência, rollback, falhas de rede, NFC-e repetida, histórico em outro aparelho ou testes automatizados do backend com Java 25. Nenhuma nova execução técnica ou alteração de código foi realizada nesta confirmação.


## Listas hospedadas — 1º de dezembro de 2026

- Verificação mobile: 52 scripts passaram sem falhas. O harness de domínio passou a simular listas hospedadas; o teste `remote-grocery.cjs` executa os adaptadores reais contra transporte simulado, cobrindo IDs remotos de lista/item/categoria, CRUD, marcação, repetição, histórico, resposta inválida, sessão divergente, revisão desatualizada, timeout sem reenvio e confirmação remota seguida de falha no cache. Reexecutados os testes de inventário e listas remotas após os últimos ajustes. Sem teste físico/build pelo agente.


O usuário autorizou excepcionalmente adicionar `grocery_lists.purchase_id` opcional e `completed_at`, com a migration correspondente. A restrição de não alterar o restante do esquema continua vigente. Também autorizou descartar listas locais de teste: uma leitura remota completa e validada substitui as listas somente daquela conta/despensa; falhas preservam o cache.

Implementação preparada no checkout `../sla` e no mobile: documentos de lista com itens e revisão calculada, criação/edição/remoção transacionais e conclusão com compra, estoque, vínculo e estado da lista na mesma transação. A conclusão manual sem selecionados não cria compra; NFC-e sem produtos registra identidade fiscal e total. Listas vazias são rejeitadas. Histórico recebe vínculo, data da compra, total e timestamp de conclusão do servidor. Linhas históricas anteriores à migration ficam sem vínculo/data, sem associação inferida por nome/data. Sem compra, a data do histórico usa o timestamp da conclusão. Listas concluídas não podem ser alteradas/excluídas; compras vinculadas não mudam de despensa.

Novos contratos: GET/POST `/pantries/{pantry}/grocery-documents`; PUT/DELETE `.../{listId}`; POST `/pantries/{pantryId}/grocery-lists/{listId}/complete`. Escritas em listas existentes exigem a revisão consultada; divergência retorna 409. Essa revisão não é versão monotônica nem idempotência. Resultado incerto exige atualizar antes de tentar novamente; não há repetição automática de gravações. Rotas antigas de listas coordenam gravações pelo bloqueio da despensa. Cache continua técnico, sem modo offline.

A migration `V4__link_grocery_list_purchase.sql` foi escrita, não aplicada pelo agente. Iniciar o backend com Flyway habilitado poderá aplicá-la ao banco configurado: conferir o ambiente antes de iniciar. O `.env` do backend já continha alteração humana e foi preservado; o ZIP não foi alterado. Nenhum deploy, troca de URL, commit/push ou build foi executado.

Os testes H2 preparados incluem conclusão, preço total, ausência de compra, autorização/conflito e rollback. A tentativa de executá-los parou antes dos testes com `release version 25 not supported`: a máquina tem Java 17 e o projeto exige JDK 25. Executar com JDK 25, depois validar HTTP/MySQL e Android: duas sessões, edição concorrente, NFC-e repetida, conclusão sem produtos, histórico em outro aparelho, rollback e resultado incerto. Não atribuir sucesso aos testes do backend ainda não executados. iOS físico não testado.


## Primeira redução de consultas repetidas — 1º de dezembro de 2026

- A revisão do código encontrou trabalho repetido no fluxo de produtos: a gravação já consultava e confirmava o inventário completo, mas a tela o consultava novamente; depois aguardava a atualização das notificações, que ainda carregava contagens de produtos sem utilizá-las. Isso identifica desperdícios no código, sem comprovar a causa total da lentidão percebida no aparelho.
- Novo `getProductInventory` retorna cards e ocorrências da mesma leitura da projeção local. Por padrão, sincroniza com a API. Após uma gravação com confirmação remota e atualização local bem-sucedidas, ou ao mudar somente o agrupamento visual, a tela usa `refresh: false` para reaproveitar essa projeção; a sessão é verificada antes e depois da leitura, e o repositório mantém a validação de acesso à despensa. Abrir a tela e puxar para atualizar continuam consultando o servidor.
- A tela de produtos e as notificações pedem os metadados das despensas com `includeProductCounts: false`, evitando carregar inventários de todas as despensas apenas para obter nome/cor. A Home e os demais consumidores mantêm contagens remotas por padrão. As notificações começam depois da primeira confirmação dos produtos e não prolongam a espera dos botões de gravação; recebem `confirmedPantryId` para reaproveitar o inventário recém-confirmado daquela despensa. Outras despensas e atualizações normais de notificações continuam com leitura remota.
- **51 scripts passaram, nenhuma falha.** Testes ampliados verificam ausência de requisições extras ao projetar uma gravação confirmada, leitura remota por padrão, compartilhamento de consultas simultâneas, rejeição sem sessão/conta divergente/despensa alheia, ausência de contagem quando não solicitada, manutenção da atualização das demais despensas e liberação do controle de saldo enquanto as notificações aguardam. Pull-to-refresh, erros, troca de foco e agrupamento continuaram passando.
- Não foram medidos tempos na rede/API ou no aparelho, nem comparadas builds de desenvolvimento e produção. A lentidão geral permanece como pendência de acompanhamento; não atribuir sua causa ao modo de desenvolvimento nem declarar melhora de tempo medida. Ainda há consultas por compra/mercado e atualização global de notificações que podem ser avaliadas com medições. Sem build, ADB, alteração do backend/banco ou commit pelo agente nesta etapa; iOS físico não testado.

## Validação pelo usuário e lentidão relatada — 1º de dezembro de 2026

- O usuário confirmou que já testou adicionar um produto, sair e reabrir a despensa, verificando a persistência.
- O usuário confirmou que já testou consumir, repor e editar o produto, conferindo saldo e preço.
- O usuário confirmou que já testou adicionar em outra sessão e puxar para atualizar na primeira. Esses três fluxos deixam de ser pendências de validação; não solicitar a repetição sem uma nova mudança ou um problema específico que a justifique. A confirmação não abrange automaticamente os demais cenários fiscais, falhas, histórico ou plataformas.
- O usuário relatou demora nos retornos das ações e uma experiência geral lenta no aplicativo. Registrar como pendência de desempenho, ainda sem tempos medidos ou causa diagnosticada. A possível relação com a build de desenvolvimento foi levantada pelo usuário como hipótese, não como conclusão.
- Na investigação de desempenho, medir o tempo das ações e das consultas, a quantidade de requisições e o trabalho no app para distinguir rede/API, processamento/renderização e possível influência do modo de desenvolvimento. Uma comparação com build de produção depende de uma build disponibilizada pelo usuário; não executar builds automaticamente. Integração hospedada das listas continua pendente, conforme os registros abaixo.

## Puxar para atualizar os produtos — 1º de dezembro de 2026

- Por solicitação posterior do usuário, os filtros de categoria na tela da despensa aparecem em ordem alfabética pelo nome no idioma ativo, com Outros sempre por último. A ordenação é somente visual; o catálogo e os IDs permanecem os mesmos.
- A lista de produtos da despensa agora permite puxar para baixo para consultar produtos e saldos pela API. Preserva os cards durante a consulta, além da busca, categorias e ordenação. Lista vazia ou sem resultados continua com área rolável e mensagem apropriada. Estilos da lista foram movidos para o `styles.js` da tela.
- Gestos repetidos compartilham a consulta em andamento. Respostas de um foco anterior e leituras ultrapassadas por uma atualização mais recente não substituem os produtos confirmados. Falha da consulta atual usa o erro e o botão de tentar novamente existentes; a projeção local continua protegida pela camada remota. Novas ocorrências passam pelo fluxo existente de agrupamento de marcas.
- Passaram os testes de pull-to-refresh (ampliados para produtos, filtros, vazio, repetição, erro/recuperação, troca de foco e concorrência com alteração de saldo), ciclo de agrupamento, inventário remoto, atalhos da Home e carregamento de despensas. A rodada completa anterior de 51 scripts está registrada abaixo. O agente não executou build ou teste físico; posteriormente o usuário confirmou o fluxo entre sessões, conforme a atualização acima. Lista vazia/filtrada e iOS físico não tiveram confirmação específica. Alterações desta etapa foram deixadas sem commit.

## Front integrado e categorias da branch incorporadas — 1º de dezembro de 2026

### Código e comportamento

- Alvo mantido: API pessoal. Nesta retomada os dois repositórios têm Git: mobile `feature/APITest`, HEAD observado `565dedd`; API `develop`, HEAD `ec15c711d8e5cfd3ab4f5ee690acb3fb4b218b3b`. A API estava limpa antes do novo ajuste agregado. A afirmação histórica de ausência de `.git` já não descreve o ambiente atual. Alterações desta etapa permanecem sem commit/push.
- Incorporado o conteúdo específico de `origin/feature/Category` (`2e09c2e`, base `1cde83d`), após fetch e verificação do patch, preservando a integração em andamento. Foram trazidas as 11 categorias, cores, traduções, sugestões de NFC-e, cards, gráfico e atualização do catálogo local para versão 14. Corrigida uma declaração de opacidade incompleta em `CategoryTag/styles.js` ao revisar a branch. Navbar e ícones não foram editados.
- Novos `inventoryApi`, `remoteInventoryService` e `remoteProductRepository`. `productService` agora usa a API para consulta, compra manual composta, edição com saldo esperado, exclusão lógica e ajuste agregado. Reutilizado o transporte autenticado de despensas, com refresh, invalidação em 401, preservação em 403 e bloqueio de conectividade. Nenhuma gravação é repetida automaticamente.
- O usuário autorizou descartar os registros locais de teste. Cada leitura remota completa e válida substitui as compras/produtos somente da despensa da conta ativa no cache existente. Leitura parcial/inválida, falha e resposta após logout preservam os dados; IDs/vínculos são validados. Isso ocorre no aparelho ao usar o app, não foi uma exclusão executada pelo agente em banco real. Não há alteração de tabelas/campos locais; a versão 14/catalogação vem da branch solicitada.
- Mercado selecionado é criado por `POST /locations` e seu ID é enviado à compra; ausência envia nulo. A criação de local é separada da transação de compra e pode deixar um local sem compra em caso de falha posterior; não há repetição automática. O total por ocorrência é enviado diretamente, e edição unitária usa a quantidade comprada original, nunca o saldo.
- NFC-e direta também usa a criação composta. A conclusão manual/fiscal de lista envia compra/produtos à API e só depois atualiza o histórico local com o ID remoto. Lista manual sem produtos selecionados conclui somente a lista. NFC-e sem produtos selecionados registra compra/identidade fiscal. A lista e sua conclusão continuam locais: não há atomicidade entre servidor e histórico local; a falha após confirmação retorna aviso `PRODUCT_REMOTE_COMMITTED`, sem repetir compra. Listas planejadas, preferências e outros recursos ainda locais não foram transformados em entidades hospedadas.
- Dashboard, estimativas de listas e notificações leem a projeção dos registros remotos; Dashboard e listas atualizam a projeção antes de calcular. Categorias são resolvidas pelo nome do catálogo usando o domínio trazido da branch. Nome sem correspondência para gravação bloqueia o envio; categoria desconhecida na leitura é exibida como Outros e mantém o ID original ao editar sem trocar a categoria.
- Na API pessoal foi finalizado `PATCH /pantries/{pantryId}/products/stock`: grupo explícito de até 500 IDs únicos, validação de despensa/participação, exclusão e apresentação; normalização de nome e equivalência kg/g e L/ml. Marca pode diferir no conjunto escolhido explicitamente pelo front. Consumo nas compras mais antigas, reposição na mais recente; datas iguais sem tratamento especial. Mesma transação READ_COMMITTED/bloqueio da despensa usado pelas demais gravações. Resposta com saldo agregado e ocorrências confirmadas, sem alterar preços ou quantidades compradas.

### Verificação e próximo teste real

- API: **32 testes passaram**, nenhuma falha/erro: 21 em `PurchaseContractTest`, 5 de acesso e 6 do filtro JWT. Incluem consumo/reposição agregados, apresentações equivalentes, concorrência em datas iguais, rollback e teste MVC do JSON efetivo de compra, enum/unidade, datas, total e saldo. H2 em memória e MockMvc isolados; sem Flyway ou banco real. Comando: `mvnw.cmd -Dtest=PurchaseContractTest,PurchaseAccessServiceTest,SecurityFilterTest test`.
- Mobile: **51 scripts passaram, nenhuma falha**, na nova execução de todos os `tests/*.cjs`, exceto o módulo auxiliar `local-test-harness.cjs`. Corrigidos os dois testes desatualizados da rodada inicial: `notification-shortcut-navigation.cjs` agora verifica Perfil disponível, seleção/conteúdo das quatro seções por parâmetro e clique, além da preservação da seção diante de destino inválido; `settings-notification-permission-sync.cjs` inclui as simulações de `FormattedDocument` e `DocumentLink`, permitindo executar os cenários de concessão, resposta atrasada, falha/repetição e permissão já concedida. Esta correção alterou somente os testes e este registro, sem mudar as telas ou o banco. Smoke anterior de execução das declarações de estilo de CategoryTag passou para as 11 cores/categorias.
- `remote-inventory.cjs` cobre preço total exato, IDs de categoria não presumidos, descarte do teste local por escopo, isolamento, resposta parcial, conflito de edição, delta a partir do saldo exibido, timeout sem retry, servidor confirmado/cache falho, logout durante envio, mercado, NFC-e vazia, conclusão de lista e projeção para Dashboard. Harnesses antigos de domínio usam explicitamente o adaptador local simulado; esse teste executa a nova camada remota com API simulada.
- A URL de ambiente não foi alterada. Consultas de leitura a `http://10.105.80.136:8080/v3/api-docs` foram recusadas pela máquina de destino nesta etapa. Não houve gravações HTTP reais nem validação em MySQL. O usuário precisa iniciar/recarregar a API com os novos endpoints; iniciar o app contra o ambiente já configurado e fazer login novo se necessário.
- Próximo teste no Android: 11 categorias e cores; compra manual de três unidades por R$ 10 com/sem mercado; reabrir a despensa; consumir grupo até zero e repor; editar preço após consumo; excluir produto preservando histórico; NFC-e repetida; concluir lista e conferir Dashboard; desconectar durante envio e conferir por leitura antes de reenviar. Conferir também os fluxos de conclusão local de lista após falha de armazenamento. Sem build/bundle pelo agente; iOS não testado fisicamente. Nenhuma alteração do esquema/dados do banco real, deploy ou sincronização foi feita.

## Compras no mesmo dia: desempate dispensado — 1º de dezembro de 2026

O usuário confirmou que não haverá tratamento especial para compras no mesmo dia. Manter a prioridade por data no consumo/reposição agregados e permitir qualquer ocorrência entre datas iguais, sem exigir ordem de inserção. Esse caso deixa de ser pendência ou bloqueio. O ajuste agregado ainda precisa ser implementado; a API atual continua com ajuste por ocorrência. Atualizados memory bank, SDD, skill e documentação da API pessoal; nenhuma mudança em código de execução ou esquema nesta correção documental.

## Continuação: compra composta, fiscal, saldo e JWT na API pessoal — 1º de dezembro de 2026

- Alvo mantido: a cópia pessoal `../faltaoque.API`, sem metadados Git. Não é a API oficial implantada. A URL e os serviços de compras/produtos do mobile continuam inalterados e locais. Nenhuma migration, tabela, coluna, índice ou constraint foi alterada; nenhum dado real foi acessado.
- Nova rota `POST /pantries/{pantryId}/purchases/with-items`: compra e produtos numa transação, mercado opcional, `items[].totalPrice` preservado em `pantry_products.price`. Total manual é a soma dos itens. NFC-e recebe `qrCodeId` de 44 dígitos e `fiscalTotal`, inclusive com nenhum item selecionado, e preserva o total fiscal na edição/consumo/exclusão lógica dos produtos.
- Duplicidade fiscal agora é por despensa. Criação, mudança de despensa e escrita de produto tomam bloqueio pessimista na linha existente da despensa em READ_COMMITTED; mudanças de despensa travam origem/destino em ordem estável. Essa coordenação não cria constraint nem protege escritores externos que ignorem o protocolo. Compras acessíveis não podem mais ser excluídas por DELETE, conforme o SDD de preservação do histórico.
- Nova rota `PATCH /products/{id}/stock` recebe `delta` inteiro não zero e devolve saldo confirmado por ocorrência, sem redefinir quantidade comprada/preço. Zero marca esgotamento; reposição positiva reativa `isInPantry` e limpa `finishDate`. `PUT /products/{id}` passa a exigir `expectedCurrentQuantity` para rejeitar saldo desatualizado com 409 e mantém a ocorrência na compra original. Esse campo não é uma versão geral da entidade. Exclusão lógica preserva os totais históricos.
- O preço legado `price` passa a significar total da ocorrência; consumidores antigos e registros de teste unitários não foram convertidos. Edição só recalcula total de compra manual com uma ocorrência; compras com múltiplas ocorrências e fiscais preservam o total. Adição manual soma o item novo sem reprecificar os anteriores. Não repetir gravações após timeout: a compra manual e o delta não têm deduplicação persistida.
- Log enviado pelo usuário mostrou `SignatureException` escapando de `SecurityFilter`. Corrigido para JSON 401 em token inválido/vencido ou usuário inexistente, sem expor credenciais. Necessário novo login na API pessoal após trocar de backend/chave; nenhuma chave ou arquivo de ambiente foi modificado. Assinaturas são verificadas normalmente.
- Verificação final: `mvnw.cmd -Dtest=PurchaseContractTest,PurchaseAccessServiceTest,SecurityFilterTest test` passou com Java 25: **27 testes, nenhuma falha/erro** (16 de contrato H2, 5 de acesso e 6 do filtro JWT). Inclui regressões das rotas legadas e preservação de histórico. H2 é dependência somente de teste e usa banco temporário isolado, sem Flyway/aplicação/ambiente real. Nenhuma verificação separada de build/compilação foi executada.
- Ajuste agregado entre ocorrências ainda pendente de implementação, sem exigir desempate entre compras do mesmo dia por decisão posterior do usuário. A rota de saldo implementada atua por ocorrência. Listas/conclusão hospedada e integração do mobile continuam pendentes.
- Próxima validação real com o servidor iniciado pelo usuário: login novo; duas contas; compra manual de três unidades por R$ 10 sem mercado; rollback; NFC-e repetida na mesma/outra despensa; concorrência em MySQL; esgotamento/reposição. Android físico pendente e iOS não testado fisicamente. Contrato detalhado e comando dos testes em [docs/purchases-and-stock.md da API pessoal](../../../faltaoque.API/docs/purchases-and-stock.md). Sem implantação ou commit/push.

## Retomada na API pessoal desta máquina — 1º de dezembro de 2026

- Confirmação atual do usuário: aplicar os ajustes da revisão da equipe na **sua API pessoal** `../faltaoque.API`. Esta é a direção vigente; a seção anterior sobre preparar checkout separado do ZIP fica histórica.
- Mobile encontrado limpo na branch `feature/APITest`, HEAD `c17fef1b46d6fd1f68ed12266b31f0fe5a8627ad`. A cópia da API não contém `.git`; não há branch/commit verificáveis nem comparação com mudanças humanas via Git. Também não contém `docs/manual-purchase.md`, a rota composta ou os testes registrados no handoff antigo. Não apagar/substituir esta cópia nem tratá-la como sincronizada com `60aedbf`.
- Primeiro ajuste aplicado nesta cópia: `PurchaseService` verifica participação na despensa de destino antes de criar ou mover uma compra, usando a consulta existente. Falta de participação retorna 403 antes de verificar identidade fiscal na criação ou alterar a compra na edição. A consulta autenticada da compra de origem permanece obrigatória. Edição também aceita localização nula, como a criação já aceitava.
- Verificação: `mvnw.cmd -Dtest=PurchaseAccessServiceTest test` passou com Java 25: cinco testes, nenhuma falha/erro. Cobre criação negada/permitida, origem inacessível, destino inacessível sem mutação e movimentação permitida sem mercado. Sem acesso ao banco real, teste HTTP ou dispositivo. Não executada verificação separada de compilação/build; Maven compila como parte necessária do teste.
- Pendências nesta cópia: compra composta transacional, preço total exato e preservação fiscal, NFC-e por despensa com concorrência, reposição e consumo concorrente. A criação ainda usa consulta global de QR e os totais ainda multiplicam preço por quantidade; não usar o contrato antigo da API pessoal como se estivesse presente. Próximo incremento: implementar criação composta e semântica de total com testes de rollback antes de integrar escrita no mobile.
- Sem mudanças de esquema/migrations, URL do aplicativo, implantação ou commit/push. Compilação/build continuam com o usuário. Android e iOS não foram testados fisicamente.

## Retomada prioritária em outro chat: alterar o backend da equipe — 1º de dezembro de 2026

- Direcionamento mais recente: o usuário autorizou fazer alterações no backend da equipe e pediu registrar o contexto para continuar em outro chat. **O próximo trabalho é corrigir o backend da equipe recebido no ZIP**, antes de integrar a escrita de compras/produtos no mobile. O handoff anterior da API pessoal abaixo é histórico e não define o alvo desta retomada.
- Fonte recebida: `C:\Users\49799078814\Downloads\faltaoque.API-develop.zip`. Servidor informado: `http://10.105.80.138:8080/`; OpenAPI acessado em `/v3/api-docs`. Este endereço de rede pode mudar. Se o ZIP não estiver disponível no próximo ambiente, obter novamente o arquivo ou o checkout correspondente da equipe. Não presumir que `../faltaoque.API` seja esse código: ele foi identificado como API pessoal de teste.
- Revisão concluída em `../reports/backend-equipe-develop-2026-12-01.md`: verificar participação na despensa ao criar/mover compra; gravar compra e itens numa transação; preservar total exato e total fiscal; verificar duplicidade NFC-e por despensa; tratar reposição e concorrência do estoque. O ZIP já possui consultas por participação/despensa, campos separados de quantidade/saldo e criação com localização opcional. Esquema implantado e identidade entre ZIP e servidor ainda não foram comprovados.
- No próximo chat: localizar/preparar um checkout separado e identificado do código da equipe, conferir suas instruções e alterações existentes, então implementar os ajustes com o banco atual e testes comportamentais. Não portar cegamente o backend pessoal. A autorização atual cobre alterações de código nesse backend, sem autorizar mudanças no esquema, implantação ou commit/push.
- Compras/produtos/listas/Dashboard do mobile continuam locais. A URL do app não foi alterada. Nenhuma implementação foi feita no backend da equipe nesta revisão; apenas leitura do ZIP/Swagger e documentação. Não houve testes de execução, build, gravações na API ou validação física Android/iOS. Próxima validação após os ajustes: duas contas para isolamento, falha intermediária com rollback, três unidades por R$ 10, mercado ausente, NFC-e repetida na mesma/outra despensa e reposição de saldo zerado.
- Permanecem: nenhum ajuste de tabelas/colunas/índices/constraints/migrations; compilação/build com o usuário; sem testes via ADB; preservar Navbar e ícones. Mudanças documentais desta conversa ficam sem commit/push até pedido explícito atual de sincronização. Não transportar segredos.

## Handoff para outra máquina — 1º de dezembro de 2026

### Ambientes e restrições vigentes

- O checkout irmão `../faltaoque.API` é a **API pessoal, local e de teste do Miguel**, com somente dados de teste. O trabalho desta sessão não comprova atualização da API oficial da equipe ou da hospedagem. Não apontar automaticamente o mobile para outro ambiente.
- Usar exclusivamente o banco existente, sem alterações de esquema, novas colunas, tabelas, índices, constraints ou migrations. As propostas `operation_id`/`request_hash` e V4/V5 foram removidas antes de qualquer aplicação no banco real. Não reutilizar campos fiscais para identificar compras manuais.
- Compilação e builds ficam com o usuário; o agente executa os testes automatizados pertinentes. Não usar ADB para testes. Navbar e ícones permanecem áreas humanas protegidas. Nenhum segredo integra o handoff.

### Ponto de parada e código disponível

- Mobile: branch `feature/APITest`, commit observado antes deste handoff `21df04f` (alinhado à referência local `origin/feature/APITest`). Cadastro/login, despensas, perfil com e-mail bloqueado e sessão segura/renovação já implementados. Compras, produtos, listas e Dashboard continuam locais; o adaptador remoto de compras/produtos ainda não foi ativado.
- API pessoal: branch `develop`, commit `60aedbf` (`sla`), criado e enviado pelo usuário com o código desta sessão; HEAD alinhado à referência local `origin/develop`. A documentação produzida depois desse commit está sendo sincronizada agora por pedido explícito do usuário.
- Na API pessoal: autorização por participação nos serviços de compras/produtos; listagens globais restritas a ADMIN; aplicação preparada para localização opcional; consultas por despensa; criação de compra manual e itens numa transação; resposta com `isInPantry`. Rotas novas: `GET /pantries/{pantryId}/purchases`, `GET /pantries/{pantryId}/products` e `POST /pantries/{pantryId}/purchases/manual`.
- Contrato atual: a criação composta recebe `items[].totalPrice`; `pantry_products.price` e o `price` das rotas legadas representam o total da ocorrência. A compra soma os totais. Três unidades por R$ 10 preservam `price=10.00`; o unitário é derivado pela quantidade comprada. Registros/mocks antigos de teste não foram apagados ou convertidos: validar com compras novas.
- A transação protege contra gravação parcial, mas não deduplica reenvios após timeout. Não repetir POST automaticamente: consultar e conferir o resultado. O suporte a mercado ausente depende de a coluna existente já aceitar nulo; não conferir isso alterando o esquema nem criar mercado fictício.

### Verificação e próxima etapa concreta

- Última execução: dez testes passaram na API pessoal: `ManualPurchaseServiceTest` (5), `ManualPurchaseTransactionTest` (2), `PurchaseAccessServiceTest` (2) e `PurchaseTotalsTest` (1). Cobrem validação, acesso, mercado ausente, persistência conjunta, rollback em H2 e soma dos totais independente de quantidade/saldo. Não reexecutados apenas por mudanças de documentação.
- Comando dos testes, com Java 25 disponível: `mvnw.cmd -Dtest=ManualPurchaseServiceTest,ManualPurchaseTransactionTest,PurchaseAccessServiceTest,PurchaseTotalsTest test`. Não houve verificação separada de compilação/build nesta última etapa, acesso ao banco real, validação HTTP/MySQL ou teste físico Android/iOS.
- Na outra máquina, obter as branches dos **dois repositórios** e ler este handoff e a skill antes de retomar. Configurar o ambiente local privadamente; arquivos de ambiente e credenciais não foram transportados. A documentação técnica da API está em `docs/manual-purchase.md` naquele checkout.
- Primeiro conferir a API pessoal executada pelo usuário: autenticação e leitura do catálogo, consultas por despensa com duas contas e criação manual nova de três unidades por R$ 10, inclusive sem mercado se a coluna existente permitir. Depois integrar consulta/compra manual no mobile, definindo como listas, contagens, Dashboard e notificações ainda locais consumirão os registros remotos.
- Android físico: usuário verifica a compra nova, seu total após reabrir/atualizar e perda de conexão durante envio sem repetição automática. iOS não testado fisicamente. Ainda pendentes saldo separado/concorrência, regras de reposição e `finishDate`, preservação do total fiscal e duplicidade NFC-e por despensa.
- O usuário autorizou commit/push do handoff nos dois repositórios. Os hashes finais dessa sincronização devem ser consultados no Git; os commits acima identificam o código antes dos commits documentais. Nenhum código de execução foi alterado nesta preparação.

## Preços por total da ocorrência — 1º de dezembro de 2026

- O usuário confirmou que o banco contém somente dados de teste. O backend foi alinhado ao SDD sem alterar tabelas, colunas ou migrations: pantry_products.price e a resposta price passam a representar o total da ocorrência. A criação composta recebe items[].totalPrice; o DTO legado mantém o nome price, agora documentado/validado como total. O cálculo da compra soma esses totais sem multiplicar pela quantidade.
- Caso coberto: três unidades por R$ 10 preservam price=10.00, inclusive após consumir parte do saldo. O unitário é derivado de price / quantity, como já faz o mobile. Não houve arredondamento ou divisão na persistência do total.
- Dados de teste existentes e mocks V2 não foram apagados nem convertidos; registros criados sob a convenção unitária não devem ser usados para validar o contrato novo. Nenhum acesso ao banco real nesta etapa. Consumidores do backend precisam acompanhar a mudança semântica.
- Dez testes específicos passaram (compra manual, acesso, validação, persistência/rollback em H2 e regressão de soma de totais com saldo reduzido/zerado). Sem verificação separada de compilação/build, HTTP/MySQL ou teste físico Android/iOS. Sem commit/push.
- Próximo passo: integrar consulta e compra manual no mobile, definindo o consumo dos dados remotos por listas/Dashboard ainda locais. As pendências de edição/saldo e preservação do total fiscal permanecem; a integração mobile ainda não foi ativada. Esta entrada substitui a convenção unitária registrada nas etapas anteriores.


## Retomada com o backend da equipe — 1º de dezembro de 2026

- O usuário direcionou a integração para o backend da equipe, deixando o backend próprio fora desta etapa. Recebidos o endereço `http://10.105.80.138:8080/` e o ZIP `faltaoque.API-develop.zip`; consultado o OpenAPI sem mudar a URL do app.
- Revisão estática confirma consultas por participação e despensa, saldo separado e criação com localização opcional. Persistem criação/mudança de despensa sem verificar participação no destino, gravação separada de compra/itens, preço unitário de duas casas sem representação de total exato, duplicidade fiscal global e reposição sem reativar indicadores. Detalhes em `../reports/backend-equipe-develop-2026-12-01.md`.
- Compras/produtos continuam locais. Próximo passo: alinhar esses contratos com a equipe antes de ativar escrita remota e definir a coexistência com listas/Dashboard locais. As rotas criadas no backend próprio não representam funcionalidades deste servidor.
- Sem alterações em código de execução, gravações remotas, testes comportamentais, build ou validação física Android/iOS nesta revisão. ZIP e Swagger não comprovam o esquema implantado.

## Backend local sem alterações de esquema — 1º de dezembro de 2026

- Restrição explícita do usuário: todo ajuste deve usar o banco existente, sem novas colunas, tabelas, índices, constraints ou migrations. Removidas integralmente as colunas propostas para identificar operação, o hash, as migrations V4/V5 e o código/testes de deduplicação que dependiam delas. Nenhuma migration foi aplicada ao banco real.
- Permanecem autorização por participação em compras/produtos, restrição das listagens globais a ADMIN, suporte de aplicação a mercado opcional, consultas por despensa e POST /pantries/{pantryId}/purchases/manual com compra e itens numa transação. A entidade Purchase e a migration V1 conservam somente as alterações humanas que já existiam antes do trabalho do agente.
- A transação impede gravação parcial, mas não identifica reenvios de uma compra manual já confirmada. Não há garantia de deduplicação entre requisições nem autorização para repetir POST automaticamente após timeout; consultar compras e conferir o resultado antes de uma nova ação. Não reutilizar campos fiscais para identificar compras manuais.
- Mercado ausente exige que a coluna existente aceite nulo; isso não foi confirmado no banco real. Caso ainda seja NOT NULL, o fluxo permanece incompatível com o esquema e não deve ser contornado criando mercado fictício ou alterando o banco.
- Mantida a convenção unitária explícita em items[].unitPrice. Antes de integrar o mobile, resolver total exato (três unidades por R$ 10), compatibilidade com o esquema implantado e coexistência com listas/Dashboard locais. Compras/produtos do mobile continuam locais.
- Por instrução do usuário, não executar verificações separadas de compilação/build; o usuário assume essa validação. Testes automatizados pertinentes continuam aplicáveis. Sem validação HTTP/MySQL, build/bundle ou teste físico Android/iOS; sem commit/push.
- Após retirar as mudanças de esquema, passaram nove testes específicos de acesso, validação, mercado ausente, gravação conjunta e rollback em H2 isolado. Não foi executada uma verificação separada de compilação/build nem acessado o banco real.

## Revisão do backend local para compra manual — 1º de dezembro de 2026

- Backend localizado no checkout irmão `../faltaoque.API`, commit observado `53532d6`. O usuário autorizou trabalhar também no backend para viabilizar o front. Preservadas as alterações humanas em `Purchase.java` e na migration V1, que tornam a localização anulável; DTO, serviço e mapper ainda não completam esse suporte.
- Revisão estática confirmou os bloqueios de autorização por despensa, criação separada de compra/produtos, edição que redefine saldo e quantidade comprada e divergência de preço. Proposta concreta de contrato e sequência de aceite em `../reports/contrato-compra-manual-2026-12-01.md`. Rotas propostas ainda não implementadas.
- Próximo incremento: corrigir autorização e completar mercado opcional, depois criar compra manual composta/transacional e consultas por despensa, com testes, antes de ativar o adaptador remoto no mobile. Não alterado código de execução ou banco, não executados testes de implementação ou build e não feita validação física Android/iOS nesta revisão. Sem commit/push.

## Perfil integrado com e-mail bloqueado — 30 de novembro de 2026

- O usuário autorizou integrar a edição após o ajuste de senha opcional e confirmou que mudar o e-mail ainda quebra o JWT; a correção permanece pendente no backend. O mobile libera Perfil na Home e permite editar nome, cor e senha, mantendo o e-mail visível e sem edição. Por solicitação posterior do usuário, o formulário não exibe mensagem sobre a indisponibilidade da alteração de e-mail. O serviço também impede enviar um e-mail diferente.
- PUT /users envia o ID de cor resolvido pelo catálogo e omite password quando vazio. A resposta confirmada atualiza a conta ativa e o SecureStore; senha não é persistida. Renovação de JWT preserva os dados mais recentes do perfil. Não há repetição automática de gravações nem alteração da URL do ambiente.
- Teste real na API local com conta de teste: cadastro 201, edição de nome sem password 200, novo login com a senha original 200 e nome atualizado confirmado; conta de teste excluída com 204. O Swagger ainda marca password como obrigatório, divergindo do comportamento observado. Não testada alteração real de e-mail. Disponibilidade dessas alterações na hospedagem não confirmada.
- Testes automatizados passaram para omissão/envio de senha, catálogo, persistência, conta divergente, bloqueio de e-mail, 401/403 e resposta atrasada após logout, além dos testes de autenticação, sessão segura, restauração e API de despensas. Sem build/bundle ou validação física Android/iOS nesta etapa. Próxima verificação: nome/cor e senha opcional no aparelho; liberar e-mail somente após conferir a correção do JWT.


## Edição de perfil aguardando backend — 30 de novembro de 2026

- Consultado o Swagger local: PUT /users edita o usuário autenticado, mas UserRequest ainda exige password. A tela existente permite manter a senha ao deixar nova senha e confirmação vazias e continua bloqueada para uso remoto.
- O usuário informou que o backend será alterado para aceitar senha omitida e corrigir a invalidação do JWT após mudança de e-mail. Definições registradas no SDD e em decisions.md; não considerar as correções implementadas ou implantadas.
- Próximo passo: conferir os contratos corrigidos, incluindo a continuidade da sessão e eventual token substituto; integrar nome, e-mail, cor e senha opcional, atualizar a sessão segura e liberar o atalho Perfil. Nenhum código de edição remota foi implementado nesta etapa.


## Inicialização sem sessão — 30 de novembro de 2026

- Corrigido aviso indevido de sessão encerrada após limpar os dados do app: ausência inicial de sessão abre o login sem disparar aviso de expiração. O aviso continua aplicável quando existe sessão e ela expira ou é rejeitada. Adicionado teste de regressão com armazenamento vazio, sem chamada à API e sem callback de invalidação. Passaram jwt-refresh, registration-session e auth-session-restore; validação física pendente.

## Restauração e renovação do JWT — 30 de novembro de 2026

- Integrado o contrato consultado em http://10.105.81.88:8080/v3/api-docs: GET /users/me retorna UserResponse e GET /auth/refresh recebe Bearer e retorna TokenResponse. O usuário informou que essas correções ainda não foram publicadas na hospedagem.
- A restauração consulta o próprio perfil, resolve a cor no catálogo e atualiza os dados da conta no SecureStore. Não usa mais GET /users/{id}.
- O JWT é renovado quando faltam até cinco minutos para expirar: verificação a cada 30 segundos somente com o app ativo, no retorno ao primeiro plano, após reconexão e antes das operações de despensa. Renovações simultâneas do mesmo token compartilham uma chamada; a gravação condicional impede que respostas antigas ressuscitem logout ou substituam outro login. Não há repetição automática das gravações de despensa.
- Token já vencido ou rejeição 401 exige novo login. Não foi presumida renovação com JWT expirado. Falhas de transporte, armazenamento, resposta inválida e 403 preservam a sessão para nova tentativa; o bloqueio global de conectividade continua vigente.
- Testes locais de autenticação, restauração, SecureStore, API de despensas e renovação passaram, incluindo concorrência, logout/login durante refresh, isolamento e falhas. Sem build/bundle ou validação física nesta etapa; iOS não testado fisicamente. A configuração local de URL não foi alterada. Para teste real, apontar o ambiente para o servidor local acessível pelo aparelho com uma build que permita HTTP, ou aguardar a publicação HTTPS dos endpoints.


## Indicadores de produto confirmados — 29 de novembro de 2026

O usuário confirmou os campos de produto: `is_in_pantry` inicia como `true` e passa a `false` quando `current_quantity` chega a zero; `expiration_date` é a data de validade; `finish_date` é a data em que o saldo chegou a zero; `is_deleted` passa a `true` quando o usuário exclui o produto. Saldo zero não implica exclusão lógica. Essa definição de `finish_date` é do produto e não esclarece, por si só, `purchases.is_finished` ou `purchases.finish_date`. A regra para atualizar/limpar `finish_date` e reativar `is_in_pantry` após repor um produto zerado ainda não foi explicitada nesta confirmação.


## Início da integração de compras — 29 de novembro de 2026

- O usuário pediu avançar para compras/produtos e deixar a restauração da sessão fora desta etapa. Foi fornecido o ZIP `C:/Users/Miguelz/Downloads/faltaoque.API-test.zip`; comparado com o OpenAPI público e com o fluxo mobile vigente.
- A análise encontrou bloqueios de contrato: serviços sem autorização por participação na despensa e listagens globais; edição que redefine quantidade comprada e saldo juntos; cálculo de preço aparentemente unitário divergente do modelo anterior; localização remota obrigatória embora mercado seja opcional no app; criação separada de compra/itens sem protocolo transacional e total fiscal; duplicidade de NFC-e global em vez de por despensa.
- Relatório com evidências por arquivo/método, exemplos e ajustes necessários: `docs/reports/integracao-compras-api-2026-11-29.md`. Não ativada integração de compras/produtos, não alterados fluxos locais e não gravados dados na API. A análise confirma o ZIP, não a implantação de todas essas regras.
- Próximo passo: confirmar/corrigir esses contratos com a equipe do backend; depois integrar consulta, compra manual e NFC-e preservando saldo, histórico, total fiscal e isolamento. Restauração de perfil permanece adiada por pedido do usuário.


## Validação do bloqueio e botão estável — 29 de novembro de 2026

- O usuário confirmou no Android o bloqueio ao desconectar na Home e com modal aberto, e a recuperação ao reconectar e
  tentar novamente. A restauração ao fechar/reabrir continua impedida pela rota privada de perfil; não considerar esse
  fluxo validado ou resolvido.
- Ajustado o botão de reconexão: largura e altura estáveis entre Tentar novamente e Verificando conexão, sem indicador
  giratório, conforme pedido posterior do usuário; durante a consulta aparece somente Verificando conexão. A altura
  acompanha a escala de fonte, sem mudar pelo estado de carregamento. O texto usa uma linha para evitar deslocar o
  conteúdo da tela. A correção visual ainda precisa ser conferida no aparelho; os testes connectivity,
  pantry-loading-state e pantry-pull-to-refresh passaram. Não foi gerado bundle/build. iOS não testado fisicamente.

## Nova build e acesso à documentação — 29 de novembro de 2026

- Endereço público confirmado pelo usuário: `https://foq.intsis.com.br`. A variável local `EXPO_PUBLIC_API_URL` já
  corresponde a esse endereço. Confirmado HTTP 200 em `/colors`, `/v3/api-docs` e `/swagger-ui/index.html`.
  Swagger: https://foq.intsis.com.br/swagger-ui/index.html.

- O usuário informou que gerou uma nova build. Instalação e validação do bloqueio global no aparelho ainda não foram
  confirmadas. O próximo passo é validar perda/recuperação da conexão e restauração da sessão no Android.
- Consulta de leitura à API configurada no ambiente confirmou HTTP 200 em `/v3/api-docs` (OpenAPI com 27 rotas) e
  `/swagger-ui/index.html`. A documentação online está acessível deste ambiente; contratos devem ser conferidos
  novamente antes de integrar novas funcionalidades. Nenhum token, senha ou valor do ambiente foi registrado.

## Ponto de retomada consolidado — 28 de novembro de 2026

- Branch atual: `feature/DespensaPage`. Último commit observado: `12574c8`
  (`feat: implement session expiration checks and invalidate sessions on 401 responses`). O restante desta conversa está
  na árvore de trabalho, incluindo arquivos novos não rastreados; não foi solicitado commit/push. Preservar essas
  alterações ao retomar.
- Já integrado: cadastro/login e CRUD de despensas pela API; sessão segura; banco local no esquema 13 com cache técnico
  de despensas remotas. Listas, compras, produtos e Dashboard ainda dependem dos dados locais. Compartilhamento e edição
  de perfil continuam sem integração concluída.
- Decisões vigentes: HTTPS e cascata confirmados pelo usuário; sem modo offline; bloquear o app inteiro ao perder
  conexão, inclusive as funcionalidades locais. Manter sessão/dados e não repetir gravações automaticamente. 403
  preserva sessão; expiração ou 401 encerram a sessão com aviso. Os registros históricos abaixo não reabrem essas
  decisões.
- Mudanças ainda sem commit: painel de erro compartilhado de Home/Despensas, exclamação ajustada e conferida por captura
  ADB, ocultação dos cards em erro e bloqueio global de conexão. Principais arquivos novos:
  `src/components/PantryLoadError/styles.js`, `src/components/ConnectionGate/index.js`,
  `src/components/ConnectionGate/styles.js`, `src/services/connectivityService.js` e `tests/connectivity.cjs`. O
  bloqueio preserva telas e formulários montados; reconexão consulta somente `GET /colors` e atualiza as listagens sem
  repetir gravações.
- Próximo passo concreto: o usuário precisa gerar/instalar nova build de desenvolvimento Android para incluir
  `expo-network ~57.0.3`. Não basta OTA para adicionar o módulo nativo. O agente não gerou build nem bundle. Validar
  desconexão na Home, em outra aba e com modal aberto; tentativa de requisição após perder conexão; botão voltar sem
  contornar o bloqueio; Tentar novamente e retorno da rede; preservação de sessão/dados; sessão vencida durante o
  bloqueio; conferir o resultado de uma gravação interrompida antes de repetir. O bloqueio global ainda não foi validado
  fisicamente; iOS não testado fisicamente.
- Pendência independente: confirmar uma rota acessível a USER para consultar o próprio usuário na restauração.
  `GET /users/{id}` era restrito a ADMIN no código recebido; o mobile agora preserva o token em 403, mas isso não
  resolve a autorização da rota.
- Verificação desta etapa: passaram `connectivity.cjs`, `auth-session-restore.cjs`, `secure-session.cjs`,
  `registration-session.cjs`, `pantry-api.cjs`, `pantry-remote-service.cjs`, `pantry-remote-cache.cjs`,
  `pantry-loading-state.cjs`, `pantry-pull-to-refresh.cjs`, `create-pantry-submit-lock.cjs`, `font-startup.cjs`,
  `checkout-errors-localization.cjs` e `notification-session.cjs`, todos em `tests/`. Não foi uma execução da suíte
  completa; falhas históricas não foram reavaliadas nesta etapa.
- Configuração local: manter `EXPO_PUBLIC_API_URL` apontando para HTTPS e a chave do Maps somente no ambiente local. Não
  copiar segredos para documentação ou commits. Navbar e ícones continuam áreas humanas protegidas.

## Bloqueio global de conexão — 28 de novembro de 2026

- Implementado ConnectionGate em toda a aplicação, inclusive autenticação e funcionalidades locais. A tela bloqueia
  interação e retorno pelo botão voltar, preservando os componentes, sessão e dados. Rede desconectada, falhas de
  transporte, timeout e respostas 5xx da API acionam o bloqueio; 401/403 e erros de validação continuam nos respectivos
  fluxos. Alertas de erro comuns não sobrepõem o bloqueio.
- Tentar novamente consulta GET /colors sem credenciais ou gravações; mudanças de rede e retorno ao primeiro plano
  iniciam uma nova verificação. Respostas antigas não liberam o app após uma falha mais recente. Ao recuperar,
  Home/Despensas fazem nova leitura e a restauração com erro transitório pode tentar novamente. Nenhuma gravação é
  repetida automaticamente; a tela orienta conferir uma alteração antes de repeti-la.
- Cards são ocultados durante erro de carregamento, mas os dados/cache são preservados. O registro anterior de manter
  cards visíveis após falha de atualização fica substituído por esta decisão.
- Adicionado expo-network ~57.0.3 com npx expo install após consulta da documentação do SDK 57. Uma nova build de
  desenvolvimento é necessária para incluir o módulo nativo; não foi gerado bundle/build nem feita validação física
  deste fluxo. Android precisa validar perda e recuperação da rede dentro e fora de modais, falha durante gravação e
  sessão expirada durante o bloqueio; iOS não testado fisicamente.
- Passaram os testes de conectividade (rede, retry, timeout, concorrência e limpeza), restauração, sessão segura,
  cadastro/login, API/cache/serviço de despensas, carregamento, atualização com recuperação, trava de criação, fontes,
  localização de erros de checkout e sessão de notificações.

## Estado de erro das despensas — 28 de novembro de 2026

- Home e Despensas usam um painel de erro centralizado com símbolo de atenção, título, orientação de conexão traduzida e
  botão verde de nova tentativa. Estilos compartilhados preservam o tema, a escala de fonte e a rolagem existente.
  Testes de carregamento e atualização passaram; o alinhamento do símbolo foi ajustado 2 px para baixo e conferido por
  captura ADB no Android a pedido do usuário. Não foi gerado bundle; iOS não testado fisicamente.

## Sessão durante o uso e HTTPS — 28 de novembro de 2026

- Implementada verificação da validade da sessão a cada 30 segundos na área autenticada, ao voltar ao primeiro plano e
  antes das requisições de despensa. Uma expiração ou resposta 401 encerra a sessão, limpa a sessão das notificações e
  retorna ao login com o aviso existente. Respostas 403 e falhas de rede não removem a sessão; a restauração também
  preserva o token em 403. A rota de consulta ao próprio usuário ainda precisa ser resolvida no backend para permitir a
  restauração de contas USER.
- Invalidação compara o token atual; respostas antigas não encerram um novo login. Gravação, logout e invalidação são
  serializados; invalidações concorrentes notificam uma única vez. Falhas de armazenamento não são tratadas como sessão
  ausente.
- Usuário confirmou HTTPS com URL já alterada no ambiente e cascata ao excluir despensa. Removidos app.config.js (usado
  somente para HTTP) e expo-build-properties. Não houve leitura nem alteração dos segredos. A retirada da permissão
  nativa de HTTP depende de nova build; não foi gerado bundle/build pelo agente.
- Testes de sessão segura, restauração, cadastro/login e API de despensas passaram, cobrindo expiração, 401, preservação
  em 403, concorrência, retomada e limpeza do monitor. Validação física no Android pendente; iOS não testado
  fisicamente. As pendências históricas abaixo sobre HTTPS e confirmação da cascata ficam substituídas por esta
  atualização.

## Atualização manual das despensas — 28 de novembro de 2026

- A Home e a tela de Despensas permitem puxar a lista para baixo para consultá-la novamente na API, inclusive nos
  estados vazio e de erro. Os cards existentes permanecem durante a atualização e em falha. Testes locais cobrem
  respostas atrasadas e alterações concorrentes; validação visual e do gesto no Android ainda pendente, iOS não testado
  fisicamente.

## Proteção do fluxo de despensas — 28 de novembro de 2026

- O formulário bloqueia submissões simultâneas com uma trava síncrona; as requisições da API têm limite de 15 segundos,
  inclusive para leitura da resposta. Se uma gravação expirar, o app orienta conferir o resultado antes de repetir.
  Testes locais cobrem duplo toque, nova tentativa e requisições sem resposta; validação no aparelho pendente.
- A revisão identificou outra pendência: se o token expirar durante o uso, as operações de despensa podem falhar sem
  encerrar a sessão ou solicitar novo login. Tratar separadamente sem presumir que toda resposta 403 significa token
  inválido.

## Integração de despensas — 28 de novembro de 2026

- Despensas são listadas, criadas, editadas e excluídas pela API autenticada. As cores vêm do catálogo da API; nome de
  endereço e contagens de listas/produtos permanecem locais. Um cache técnico usa o ID remoto para os fluxos que ainda
  não foram integrados. O usuário autorizou descartar as despensas locais anteriores e seus dados associados; a
  atualização para o esquema 13 descarta o banco válido da versão 12 na primeira abertura, sem migrar esses dados e sem
  apagar a sessão.
- A resposta remota ausente ou inválida e as falhas de rede não apagam os dados locais. Alterações remotas com resultado
  incerto orientam atualizar e conferir antes de repetir. A exclusão primeiro chama a API e depois remove os vínculos
  locais; a cascata no backend é esperada pelo usuário, mas ainda precisa ser confirmada e validada. Uma mesma despensa
  hospedada que já tenha dados locais pertencentes a outra conta neste aparelho é bloqueada para evitar exposição dos
  dados; compartilhamento ainda não está integrado.
- A inicialização do banco foi serializada e relê o valor antes de recriar o banco, tratando a corrida B35 na
  implementação local. Os testes de versão, descarte, preservação em falhas, concorrência, cache e serviços de despensa
  passaram. Dados inválidos, versões desconhecidas ou futuras e gravações pendentes não são descartados automaticamente.
  A validação em aparelho continua pendente.
- Falta validar criação, edição, listagem e exclusão com uma conta real no Android, incluindo CEP, cores, falhas de rede
  e a exclusão dos dados vinculados no servidor. O usuário cuida da verificação de build; iOS não foi testado
  fisicamente. Os problemas de restauração de sessão e HTTPS descritos abaixo permanecem relevantes.

## Aviso de sessão encerrada — 28 de novembro de 2026

- Pendências registradas após análise do código da API fornecido pelo usuário: o JWT é emitido com validade de duas
  horas, mas `GET /users/{id}`, usado pelo mobile para restaurar a sessão, é restrito a ADMIN no código recebido. Para
  uma conta USER, isso pode causar resposta 403 e a remoção da sessão pelo mobile mesmo com token válido. Confirmar a
  versão implantada e o perfil da conta; disponibilizar no backend uma consulta ao próprio usuário autenticado e ajustar
  o mobile para utilizá-la. Diferenciar falta de permissão (403) de token inválido antes de apagar a sessão. Nenhuma
  dessas correções foi aplicada nesta análise.
- A API hospedada usa HTTP no momento; a configuração nativa do perfil de produção não permite tráfego HTTP. A equipe
  pretende disponibilizar HTTPS; após a mudança, atualizar a URL e planejar a remoção da configuração de HTTP e do
  `expo-build-properties` na próxima build nativa, caso não haja outro uso. Não considerar a build de produção pronta
  para a API HTTP atual.

- Ao restaurar uma sessão expirada ou rejeitada pela API, o app agora informa que a sessão terminou e pede novo login.
  Falhas de conexão continuam preservando a sessão e oferecendo nova tentativa. Os testes locais de autenticação,
  restauração e armazenamento seguro passaram; falta validar o aviso no aparelho.
- O usuário relatou que a build de desenvolvimento volta ao login imediatamente ao fechar e reabrir, com aparência de
  dados ausentes. A causa ainda não foi identificada; investigar a resposta autenticada da API, a validade recebida e a
  persistência no aparelho sem registrar tokens ou senhas. O descarte de bancos anteriores ao esquema 12 ocorreu por
  decisão previamente autorizada e não explica, por si só, descartes repetidos.

## Passagem para outra máquina — 27 de novembro de 2026

- Base desta passagem: branch `feature/LoginPage`, commit `bc22b37`
  (`feat: add session restoration error handling and update avatar color logic based on API response`). A árvore estava
  limpa e a branch acompanhava `origin/feature/LoginPage` antes da edição desta passagem; as atualizações desta
  documentação precisam ser incluídas na sincronização que o usuário fará.
- A autenticação usa a API: cadastro consulta cores e envia o ID selecionado; login recebe token, usuário e validade; a
  sessão fica no SecureStore. Na restauração, somente expiração ou rejeição da consulta autenticada removem a sessão;
  falha de rede ou de cores apresenta opção de tentar novamente. O perfil está temporariamente indisponível. Despensas,
  listas e compras ainda são locais e não estão sincronizadas com o backend.
- O banco local está no esquema 12, sem tabela `users`. O usuário autorizou descartar os bancos locais de versões
  anteriores; a abertura do banco atualizado os recria sem migrar seus dados. A preferência de agrupamento de marcas não
  deve ser sobrescrita após erro de leitura ou dados inválidos.
- Última suíte local executada nesta conversa: 41 scripts, 40 passaram.
  `tests/settings-notification-permission-sync.cjs` falhou porque o mock não contempla `FormattedDocument`; não foi
  corrigido. Passaram os testes específicos de autenticação, sessão segura, nova tentativa e preferência de agrupamento.
  Não houve execução de Expo para verificar build por preferência expressa do usuário; não há validação física posterior
  dessas últimas correções.
- Na outra máquina, recriar a configuração local `EXPO_PUBLIC_API_URL` em `.env.local` com o endereço alcançável da API
  e configurar separadamente `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` se os fluxos de endereço forem utilizados. Esses
  arquivos/valores locais não acompanham o repositório; senhas e tokens de usuários não pertencem ao `.env`. Para HTTP
  local no Android é necessária uma build de desenvolvimento com a configuração nativa atual e conectividade do aparelho
  à rede da API; antes do uso real, configurar HTTPS.
- Próxima verificação: no Android, testar cadastro com cores diferentes, login manual, fechamento e restauração,
  desconexão temporária seguida de nova tentativa, e logout. Confirmar que a conta e a cor correspondem ao backend e que
  falha em `/colors` não apaga a sessão. O usuário informou que cuidará da verificação de build; iOS não foi testado
  fisicamente.
- Pendências relevantes: B35 (inicializações concorrentes podem sobrescrever dados) segue aberto; B41 e C03 foram
  tratados, mas aguardam validação física. Consultar `docs/reports/auditoria-bugs-2026-11-06.md` e reavaliar os demais
  achados históricos antes de considerá-los atuais.

## Correções de sessão e preferências — 27 de novembro de 2026

- A sessão só é removida por expiração ou rejeição da consulta autenticada do usuário; falhas de `/colors` preservam o
  token. Falhas transitórias de restauração oferecem nova tentativa sem exigir reiniciar o app. O token é salvo no
  SecureStore; a chave antiga no AsyncStorage serve apenas para migração e limpeza e é removida antes de salvar uma nova
  sessão.
- Resposta HTTP 404 no login informa indisponibilidade da rota, em vez de culpar as credenciais. B41 foi corrigido: erro
  de leitura ou preferências inválidas interrompem a operação e não sobrescrevem os dados. A falha de restauração C03
  foi tratada com nova tentativa. Validação física no Android e iOS permanece pendente.

## Integração inicial de autenticação — 27 de novembro de 2026

- A cor do avatar no login e na restauração agora vem do ID da conta consultado no catálogo `/colors`, sem priorizar
  preferência antiga do aparelho. A paleta usa `#00DD00` como no backend; despensas locais que registraram `#168A62` são
  exibidas com `#00DD00` sem apagar seus dados. Falta validação física do fluxo.

- Após relato de cadastro criado sem login, corrigida a interpretação da validade retornada pela API: o backend usa
  `dd/MM/yyyy HH:mm:ss` no fuso GMT-03:00, enquanto o mobile esperava ISO. O app agora normaliza esse formato para UTC e
  continua rejeitando datas inválidas ou expiradas. Testes locais passaram; falta o usuário confirmar login manual e
  automático no aparelho contra o servidor implantado.

- Login e cadastro usam `POST /auth/login` e `POST /auth/sign-up` do Swagger disponibilizado na rede local. O endereço é
  configurado em `EXPO_PUBLIC_API_URL` no `.env.local`. O cadastro consulta `GET /colors` e envia o ID correspondente ao
  código hexadecimal selecionado; se não houver correspondência única, não envia o cadastro. A rota pública respondeu
  HTTP 200 em 27 de novembro e retornou as 12 cores, incluindo o verde `#00DD00` atualmente usado no app. O cadastro
  completo ainda requer validação real. Não colocar senhas ou tokens no `.env`.
- O token e a sessão ativa ficam no SecureStore, conforme solicitação posterior do usuário. Uma sessão anteriormente
  salva no AsyncStorage é transferida ao armazenamento seguro e removida do armazenamento antigo. A restauração consulta
  o usuário com Bearer token; expiração ou rejeição da sessão exige novo login. A cor do avatar é resolvida pelo ID
  retornado pela API e pelo catálogo de cores.
- A tabela local `users` foi removida. O esquema local é versão 12 e, conforme autorizado pelo usuário, bancos
  anteriores são descartados quando o banco local for aberto. Despensas e demais dados ainda usam adaptadores locais e
  seus vínculos usam o ID da conta da API. Não há migração nem sincronização dos dados anteriores.
- Edição de perfil fica temporariamente indisponível; ao selecionar Perfil, o app informa que a atualização está em
  andamento. O contrato `PUT /users/{id}` exige senha mesmo para outras alterações, enquanto o fluxo atual permite
  manter a senha sem informá-la. Cadastro e login reais no aparelho ainda precisam de validação com o backend; iOS não
  foi testado fisicamente.
- O servidor HTTP é provisório para desenvolvimento na rede local. Uma build Android de desenvolvimento nova é
  necessária para aplicar a configuração nativa de HTTP; builds de produção não habilitam tráfego HTTP pela configuração
  adicionada. Antes de uso real é necessário HTTPS.

## Pendências de desempenho nas listas de compras — 16 de novembro de 2026

Na branch `feature/MockData`, o usuário relatou lentidão intensa ao abrir a tela de uma despensa com lista de compras
populada e, separadamente, ao abrir as sugestões de mercado. O histórico demonstrativo tinha 24 compras e 384
ocorrências de produtos. Os gargalos identificados estão em código compartilhado e também podem afetar dados reais na
`develop` quando o histórico cresce. **As correções abaixo ainda precisam ser aplicadas e verificadas na `develop`.**

1. **Abertura da tela de listas:** `listGroceryLists` em `src/services/groceryListService.js` calculava a estimativa da
   lista ativa três vezes: em `readScope` durante a atualização, novamente para persistir o preço e outra vez após reler
   o banco. Em `src/services/groceryPriceEstimateService.js`, a comparação de cada item com cada ocorrência normalizava
   os mesmos nomes repetidamente. Na demo, a correção reutilizou as views e estimativas da operação enfileirada e
   normalizou os tokens uma vez por nome durante cada cálculo. Ao portar, preservar o isolamento por conta, a fila e as
   garantias de erro e persistência do banco, assim como as regras atuais de correspondência, embalagem e preço.
2. **Sugestões de mercado:** `src/services/groceryMarketSuggestionService.js` repetia a normalização e a comparação de
   nomes e marcas sobre o histórico. Além disso, a resposta do Geocoding para “Mais perto” bloqueava a entrega das
   outras opções. Na demo, os nomes e marcas foram reutilizados no cálculo, e “Melhor custo-benefício” e “Marcas mais
   compradas” passaram a aparecer assim que calculados, enquanto “Mais perto” aguarda a localização. Em
   `src/screens/GroceryListScreen/index.js`, proteger respostas atrasadas para que não atualizem listas ou telas já
   invalidadas. Preservar as regras de cobertura, preço, marcas e as mensagens de falha de localização.

Referência: commit `7b00682` da `feature/MockData`, em particular os serviços e a tela citados, e
`tests/grocery-market-suggestions.cjs`. O commit também contém alterações específicas dos dados demonstrativos; revisar
e portar somente o que for adequado à `develop`, sem reintroduzir a fixture removida. Os testes de lista, estimativa,
inicialização demo e sugestões passaram na branch de demonstração, assim como o bundle Android; a melhora não foi medida
nem validada fisicamente no aparelho. Na `develop`, testar equivalência dos resultados, isolamento e falhas de
persistência, resposta lenta/falha do Geocoding e atualizações tardias; gerar o bundle e verificar a abertura e as
sugestões no Android com histórico volumoso. iOS não foi testado fisicamente.

## Compatibilidade da cor verde — 15 de novembro de 2026, substituída em 27 de novembro

- Bancos locais existentes que guardam a cor antiga `#00DD00` passam a exibi-la como `#168A62`; ao escolher o novo
  verde, a gravação reutiliza o identificador da cor existente sem substituir dados. Verificados os cenários de banco
  antigo e cadastro em harness, além dos scripts de versão do banco e sessão de cadastro. Validação física pendente.

## Valor do saldo em estoque — 13 de novembro de 2026

- O detalhe do produto mostra “Preço do lote” calculado pelo saldo atual e pelo preço unitário da compra. Os controles
  de quantidade atualizam esse valor sem alterar o histórico da compra. Validação física pendente.

## Abertura de notificações — 13 de novembro de 2026

- Ao tocar em uma notificação do sistema, o aplicativo abre a seção atual de Notificações na Home e apresenta os
  detalhes. O usuário validou o fluxo no aparelho. As versões independentes antigas de Perfil e Notificações e a rota
  antiga foram removidas.

## Rolagem dos atalhos da Home — 13 de novembro de 2026

- Os títulos de Notificações, Perfil e Configurações integram a rolagem do conteúdo de cada atalho. A saudação, os
  atalhos e a navegação da Home continuam fora dessas áreas roláveis. Validação física pendente.
- Nos três atalhos da Home, os títulos não exibem o marcador circular da cor do perfil.

## Configuração de atualizações OTA — 9 de novembro de 2026

- Instalado `expo-updates` compatível com o SDK 57. `app.json` agora define `updates.url` usando o ID EAS existente e
  `runtimeVersion` com política `appVersion`; os perfis `development`, `preview` e `production` usam canais próprios em
  `eas.json`.
- A primeira tentativa de `eas update:configure` parou porque o EAS CLI ainda não estava autenticado. Após a
  autenticação
  do usuário em 9 de novembro, o comando concluiu com sucesso.
- Canais e builds Android criados em 9 de novembro: `production` — build
  `7924604f-2b71-4bdf-a6dd-ee5d11921c09`
  ([APK](https://expo.dev/artifacts/eas/xAVNN9wcmqv3uRr4yIpYj75fNEQqEIUdac7qx1BdVys.apk));
  `development` — build `35978fc7-09c3-4a29-9dbb-003b622adfda`
  ([APK](https://expo.dev/artifacts/eas/HQ7mJ3gtx6nA00ZEEopq_zUpl-Wfhtfa4acGOinIk-I.apk)). As duas compilações
  terminaram com sucesso, distribuição interna e runtime `1.0.0`. Os links expiram em 23 de novembro de 2026.
- Ambos os APKs usam o identificador `com.faltaoque.app`; instalar um sobre o outro substitui o app instalado. Cada
  build recebe apenas atualizações do próprio canal. Os APKs anteriores à configuração não recebem OTA.
- Em 13 de novembro, a atualização “Ajusta rolagem do cadastro e atalhos da Home” foi publicada no canal `production`,
  Android, runtime `1.0.0` (grupo `a2fbba67-5c73-4725-9c4d-f705816f0015`; atualização Android
  `01a1d4e4-a163-75a5-a23f-a1835d8d0489`). [Detalhes no EAS](https://expo.dev/accounts/miguelzack/projects/FaltaOQueFront/updates/a2fbba67-5c73-4725-9c4d-f705816f0015).
  iOS permanece sem validação física.

## Texto de “Como usar” — 12 de novembro de 2026

- O texto enviado pelo usuário foi aplicado integralmente ao modal em português brasileiro, preservando a redação,
  inclusive as referências a convites e sincronização compartilhada. O cabeçalho do modal é o único título “Como usar”;
  o
  corpo começa em “Despensa” e seus equivalentes. O conteúdo está disponível em português, inglês e espanhol, com
  títulos
  e listas formatados. A versão do app aparece sem o prefixo “Beta”.

## Política de Privacidade e Termos — 12 de novembro de 2026

- Os antigos modais de Política de Privacidade e Termos de Uso foram consolidados em um único documento, disponível em
  português, inglês e espanhol tanto em Configurações quanto no cadastro. A redação em português foi aplicada conforme
  enviada pelo usuário. O texto afirma que as senhas são criptografadas, mas a implementação local as armazena como
  hash.
  Também afirma que os dados locais são acessíveis apenas aos alunos, enquanto o app atual armazena os dados no aparelho
  do usuário sem um canal de acesso da equipe. Esses pontos precisam ser revisados antes da divulgação aos usuários.
- O título do modal usa “Políticas de Privacidade e Termos de Uso”, com traduções correspondentes. No cadastro, a frase
  de aceite mantém “Concordo com os Termos de Uso e a Política de Privacidade”; o trecho do documento abre o modal. Os
  @ dos alunos abrem seus perfis no GitHub, e instituição e orientadora aparecem em parágrafos separados.
- Corrigida a expressão JSX da lista de documentos em Configurações; a tela deixava de renderizar por `labelKey` fora de
  uma expressão JSX.

## Remoção de fixtures locais — 9 de novembro de 2026

- Removidos os geradores de dados do Dashboard e das estimativas de mercado, seus botões e módulos de geração. As telas
  de seleção de despensas e Dashboard não oferecem ações para criar dados mockados.
- Os dados demonstrativos persistidos foram removidos do aparelho Android via ADB. A Home e o seletor do Dashboard
  confirmaram que a despensa demonstrativa não aparece mais; os dados reais não foram redefinidos.
- A rotina temporária usada para remover os registros também foi retirada do código após a confirmação. `node
  tests/dashboard-repository.cjs` passou e `npx expo export --platform android` gerou o bundle. O processo Android
  permaneceu aberto na Home e no seletor do Dashboard, sem erro JS/AndroidRuntime nos logs consultados. iOS não foi
  testado fisicamente.
- A tela Dashboard continua reunindo compras da despensa selecionada, com filtros de 30 dias, 3 meses ou 6 meses,
  gráficos de gastos, categorias e preços e estados vazios quando necessário. Não estima economia.
- Especificação e regras de cálculo foram registradas em `docs/specs/integracao-e-fluxos-2026-10-05.md` e
  `docs/project/decisions.md`. A inspeção Android anterior confirmou os filtros e a leitura dos gráficos de gastos,
  categorias e preços; iOS não foi testado fisicamente.

## Nova auditoria de código — 6 de novembro de 2026

- Auditoria consolidada reúne B35 a B44 e C03 como 11 problemas abertos, além das decisões R01 e C05, em
  `docs/reports/auditoria-bugs-2026-11-06.md`. A suíte existente de 36 scripts passou; cenários de concorrência e falha
  foram reproduzidos com mocks/harness, sem ADB. Nenhuma correção dos novos achados foi aplicada nesta auditoria.
- Conferência posterior da auditoria complementar de 18/10: C01 corresponde ao B36; C02 foi tratado na correção de
  sessão das notificações; C03 continua presente por inspeção; C04 é um handler em Perfil independente sem rota ativa
  identificada; C05 depende de decisão; C06 corresponde ao cenário do B38 e depende de confirmar a representação.
- O usuário validou no Android o B30 e os ajustes dos botões da revisão de compra.

## Agrupamento de linhas fiscais — 7 de novembro de 2026

- Linhas fiscais idênticas são agrupadas automaticamente. Como o portal pode dividir um produto que aparece junto no
  comprovante impresso, o agrupamento não mostra aviso nem exige revisão adicional; a quantidade de uma linha não é
  interpretada como duplicidade. Ambiguidades reais continuam exigindo revisão. Sem validação física no Android; iOS não
  testado.

## Ordenação da despensa — 7 de novembro de 2026

- Adicionada a opção “Menor quantidade”, que mostra primeiro os produtos com menor saldo atual. “Maior quantidade” e
  as demais ordenações existentes continuam disponíveis. A opção também foi adicionada ao filtro de itens das listas
  de compras, usando a quantidade planejada.

## Cancelar edição na revisão de compra — 6 de novembro de 2026

- O editor compartilhado de produto da revisão tem X vermelho padrão para cancelar e restaurar os campos anteriores,
  tanto no checkout da lista quanto na importação direta. Testes automatizados e bundle Android passaram; falta
  validação
  física no Android, iOS não testado.

## Etapas da revisão fiscal — 6 de novembro de 2026

- B30 corrigido: etapas concluídas deixam o progresso quando se avança, enquanto a etapa atual permanece estável.
  Após pedido do usuário, o botão de voltar percorre as etapas já visitadas e permite avançar novamente. O resumo
  permite reabrir decisões e editar dados da compra. Testes de transições e bundle Android passaram; validação física no
  Android pendente, iOS não testado.

## Atalhos da tela de notificações — 6 de novembro de 2026

- O usuário validou no Android e considera o B25 resolvido.

- B25 corrigido: os atalhos da tela independente abrem Despensa, Perfil e Configurações na Home; Perfil da barra abre
  a área de perfil. Testes de navegação e bundle Android passaram; validação física pendente.

## Carregamento de despensas — 6 de novembro de 2026

- B24 corrigido na Home e em Despensas: um indicador aparece durante a leitura, e o estado vazio só aparece após
  resposta vazia. Testes cobrem dados, vazio, falha e nova tentativa; bundle Android gerado. Validação física pendente.

## Navegação da despensa — 6 de novembro de 2026

- O usuário validou no Android e considera o B23 resolvido.

- B23 corrigido: a tela da despensa informa a aba Despensa como ativa na barra de navegação. Validação física pendente.

## Mensagens de erro na finalização — 6 de novembro de 2026

- B19 corrigido: o serviço de checkout retorna códigos estáveis para erros esperados, traduzidos em português, inglês e
  espanhol; erros desconhecidos usam mensagem geral. Testes cobrem falhas reais e traduções; 32 scripts e bundle Android
  passaram. A apresentação no aparelho não foi validada fisicamente; iOS não testado.

## Leituras simultâneas no scanner — 6 de novembro de 2026

- B15 já havia sido corrigido junto ao B14: uma trava síncrona bloqueia novos eventos antes da atualização da tela e
  durante a preparação da revisão. Teste do componente confirma uma única consulta e entrega; testes de cancelamento e
  cache passaram. Validação física específica no Android pendente; iOS não testado fisicamente.

## Linhas fiscais repetidas — 6 de novembro de 2026

- B31 reclassificado após esclarecimento do usuário: linhas do mesmo produto e unidade, ainda que separadas no caixa,
  são consolidadas em um produto e uma ocorrência com quantidade e preço somados. `sourceItems` mantém as linhas
  fiscais originais; detalhes de duplicidade não exigem revisão adicional. Após constatar que o portal pode separar
  linhas consolidadas no comprovante, a atualização de 7 de novembro removeu o aviso nos agrupamentos do portal.
  Testes automatizados e bundle Android passaram em atualizações anteriores; nenhum teste foi executado nesta alteração.

## Histórico protegido contra falha de leitura — 1º de novembro de 2026

- B28 corrigido no fluxo local: metadados ausentes iniciam vazios; erro de leitura, JSON inválido ou estrutura inválida
  interrompe a operação e não é gravado como estado vazio. Regressão cobre falha de leitura e JSON inválido. Os 29
  scripts automatizados `.cjs` passaram; nenhum teste via ADB foi executado. Validação física não realizada.

## Desempate de compras na mesma data — 1º de novembro de 2026

Registro histórico: tratamento especial dispensado pelo usuário em 1º de dezembro de 2026; não constitui requisito ou validação pendente da integração atual.

- B34 corrigido no fluxo local: ao empatar a data de compra, a ordem de inserção define qual compra é a mais recente.
  Cards agrupados sem saldo exibem essa ocorrência e o aumento pelo contador acrescenta unidades nela. Validação
  automatizada e física ainda pendentes.

## Ordem da lista de notificações — 1º de novembro de 2026

- B33 corrigido no fluxo local: a lista é ordenada da notificação mais recente para a mais antiga. O instante em que
  cada aviso fica ativo é guardado localmente; avisos de validade usam a própria data de vencimento. Validação
  automatizada e física ainda pendentes.

## Aviso de produto de marca separada com saldo zero — 1º de novembro de 2026

- B32 corrigido no fluxo local: quando marcas de uma apresentação estão explicitamente separadas, cada marca continua
  como card e produto de notificação independente ao chegar a zero, mesmo que outra marca equivalente tenha saldo.
  Compras da mesma marca continuam agregadas; no modo agrupado, o aviso espera o saldo combinado chegar a zero. Testes
  de agrupamento/notificação e bundle Android passaram; validação física pendente no Android. iOS não testado.

## Sincronização ao conceder permissão de notificações — 1º de novembro de 2026

- B27 corrigido e validado pelo usuário no Android: ao retornar dos ajustes do sistema com a permissão recém-concedida,
  Configurações atualiza o controle e sincroniza imediatamente os avisos do aparelho, sem exigir Salvar. Leituras
  assíncronas antigas são ignoradas, e eventos repetidos não duplicam a sincronização. Testes automatizados e bundle
  Android passaram. iOS não testado fisicamente.

## Pergunta de agrupamento após sair da despensa — 1º de novembro de 2026

- B22 considerado resolvido pelo usuário. A validação física foi considerada difícil porque o timer é muito rápido.
  No fluxo local, leituras assíncronas e timers usam a sessão de foco da tela. Ao sair da despensa, timers
  são cancelados, alertas ainda pendentes deixam de abrir novas etapas, callbacks antigos não gravam a preferência e
  rejeições dos timers são tratadas sem alerta fora da tela. Testes determinísticos do ciclo de vida, regressões de
  agrupamento e bundle Android passaram; falta validação física no Android. iOS não testado.

## Aberturas concorrentes de notificações — 1º de novembro de 2026

- B21 considerado resolvido pelo usuário no fluxo local. A tela usa uma versão da seleção para ignorar respostas de
  listas que pertencem a uma notificação anterior.
  Resultado antigo não substitui listas, erro ou estado de carregamento da notificação atual. Teste de regressão cobre
  respostas fora de ordem entre duas despensas, erro atrasado e a inclusão usando somente a despensa e a lista atuais.
  Teste automatizado passou; falta validar a corrida no Android. iOS não testado fisicamente.

## Modal de notificação — 1º de novembro de 2026

- B20 confirmado como resolvido pelo usuário no Android. A proteção impede reabertura ou substituição por resultado
  atrasado; a inclusão concluída atualiza também a mesma notificação reaberta durante a gravação, evitando que continue
  parecendo pendente. Teste automatizado da tela com gravação suspensa e bundle Android passaram.

## Carregamento de fontes — 1º de novembro de 2026

- B18 corrigido: se o carregamento das fontes falhar, o app continua com fontes do sistema, sem bloquear a sessão.
  Testes de inicialização e compilação Android passaram; falha física no aparelho ainda não simulada.

## Validação de formulário da lista — 1º de novembro de 2026

- O usuário testou e considera o B16 resolvido.

- B16 corrigido no formulário de criação, edição e repetição: erros de nome, data e mercado são associados ao campo por
  identificador e traduzidos na apresentação. Testes automatizados e bundle Android passaram; validação física pendente.

## Cancelamento do scanner NFC-e — 1º de novembro de 2026

- O usuário testou e considera o B14 resolvido.

- B14 corrigido: fechar o scanner invalida a consulta e a preparação da revisão em ambos os fluxos; resultado e erro
  atrasados não reabrem a tela nem interferem em nova leitura. Testes simulam concorrência; validação física pendente.

## Associação no histórico de listas — 1º de novembro de 2026

- O usuário não observou problemas no teste e considera o B13 resolvido no fluxo local.

- B13 corrigido localmente: listas concluídas usam somente o vínculo exato gravado com a compra. Para registros sem
  vínculo confiável, o histórico informa data desconhecida e valor não registrado; não tenta adivinhar. Testes cobrem
  listas homônimas, finalização sem compra, vínculos inválidos e isolamento por despensa. Validação Android pendente.

## Revisão de itens fiscais ambíguos — 1º de novembro de 2026

- O usuário considera o B12 resolvido.

- B12 corrigido nos fluxos de importação direta e por lista: itens ambíguos incluídos exigem confirmação explícita;
  podem ser ignorados. A validação física no Android permanece pendente.

## Preços na revisão direta de NFC-e — 1º de novembro de 2026

- O usuário confirmou que o B11 está resolvido após o teste no aparelho.

- B11 corrigido: alterações no preço unitário, total ou quantidade mantêm os preços do item coerentes; o total original
  da nota é preservado. Testes automatizados passaram; falta validação física no Android.

## Estimativa ao concluir lista — 1º de novembro de 2026

- O usuário confirmou no Android que considera o B10 resolvido.

- B10 corrigido no simulador local: a finalização preserva a estimativa e salva o valor pago na compra. Um vínculo
  auxiliar local, gravado na mesma operação da finalização, mantém data e total no histórico existente sem alterar o
  esquema hospedado ou adicionar detalhamento. A correção posterior do B13 elimina associações por suposição.

## Conversão de unidades na estimativa — 1º de novembro de 2026

- O usuário confirmou no Android a estimativa com o histórico e a lista vinculados ao mesmo mercado e considera o B07
  resolvido.

- B07 corrigido: a estimativa compara e converte g/kg e ml/L por dimensão, reconhece apresentações equivalentes e não
  usa massa para estimar volume ou vice-versa. Testes automatizados cobrem conversões, prioridade da apresentação
  equivalente, quantidade e histórico incompatível; bundle Android gerado. Validação física pendente.

## Edição de produto zerado ou vencido — 1º de novembro de 2026

- Teste Android via ADB: produto de teste zerado teve nome editado e salvo; depois, uma validade passada foi preparada
  somente nesse produto com instrumento temporário removido antes do teste, e a edição da marca salvou mantendo saldo
  zero e validade 01/01/2020. O produto fictício `TesteB06Vencido` permanece na despensa `Teste`.

- B06 corrigido no fluxo local: editar aceita saldo zero e preserva a validade vencida já registrada; uma nova validade
  passada continua inválida. O cadastro continua exigindo quantidade positiva e validade atual ou futura. Testes
  simulados cobrem edição, preservação de preço histórico e validações de criação; validação física pendente.

## Cadastro e sessão — 1º de novembro de 2026

- Teste físico Android via ADB: com falha temporária simulada na gravação da sessão após criar uma conta fictícia, o app
  informou que a conta existia e retornou ao login; o login posterior da conta de teste funcionou. A simulação foi
  removida e o aparelho deixado desconectado. As contas locais fictícias `teste-b05@exemplo.test` e
  `teste-b05-2@exemplo.test` foram criadas durante os testes e não foram removidas.

- B05 corrigido no fluxo local: se a conta foi criada e a gravação da sessão falhar, o app verifica se a sessão foi
  efetivada; caso não seja possível confirmá-la, informa que a conta existe e encaminha ao login. Testes simulam falhas
  antes e depois da gravação e falha na leitura; bundle Android gerado. Validação física do caminho de erro pendente.

## Notificações e troca de conta — 1º de novembro de 2026

- O usuário confirmou no Android que o teste solicitado de notificações, logout e troca entre contas funcionou. A
  corrida com sincronização pausada também foi exercitada em teste simulado; iOS não foi testado fisicamente.

- B26 corrigido: a sessão de notificações é invalidada ao sair, sincronizações antigas são descartadas e a reconciliação
  e limpeza usam fila compartilhada no aparelho. A limpeza é restrita às notificações desta funcionalidade e da conta
  que saiu; a próxima sincronização aguarda sua conclusão. Teste simulado cobre sincronização anterior pausada, troca de
  conta e preservação de notificações externas. Validação física Android pendente; iOS não testado fisicamente.

## Seleção de endereço e mercado — 1º de novembro de 2026

- Teste controlado no Android via ADB: com atraso temporário de 25 segundos na primeira resposta de detalhes, uma
  segunda seleção permaneceu no campo após o prazo da resposta antiga; em outra rodada, o campo permaneceu vazio após
  ser limpo durante a resposta pendente. O formulário foi cancelado sem salvar e o atraso temporário foi removido.

- Teste Android via ADB: busca real por endereço retornou sugestões; uma edição logo após selecionar permaneceu no
  campo, e uma seleção posterior foi preenchida. O formulário foi cancelado sem salvar. O teste não controlou a ordem
  das respostas de rede; essa corrida foi coberta apenas em simulação.

- B17 corrigido no campo Places: respostas antigas de detalhes são invalidadas ao escolher outra opção, editar ou limpar
  o texto, desabilitar ou desmontar o campo; buscas antigas também são invalidadas ao selecionar. Teste isolado cobriu
  respostas fora de ordem e cancelamento, e o bundle Android foi gerado. Validação com Places no aparelho pendente.

## Total fiscal na importação direta — 1º de novembro de 2026

- O usuário confirmou que considera o B09 resolvido após a correção e os testes.

- B09 corrigido no simulador local: a importação direta grava o total extraído da NFC-e na compra, mesmo quando itens ou
  sacolas não são incluídos no estoque. Total fiscal ausente ou inválido bloqueia a confirmação. Teste automatizado
  cobre seleção parcial e total inválido; validação física pendente.

## Card zerado e marca — 1º de novembro de 2026

- O usuário confirmou no Android que, após recarregar o app com o código atualizado, o card agrupado deixou de mostrar
  marcas enquanto havia duas compras com saldo.

- Corrigida a divisão em cards por marca quando todas as ocorrências da apresentação chegam a zero. Uma apresentação
  totalmente zerada mostra um card da ocorrência mais recente. Em um card com marcas agrupadas e duas ou mais compras
  com saldo, o nome não exibe marca; com uma única compra, exibe sua marca ou “Sem marca”. Testes direcionados passaram;
  validação no Android pendente.

## Ocorrências zeradas na despensa — 1º de novembro de 2026

- Na apresentação e nos avisos de compras/marcas, ocorrências com saldo zero deixam de competir com as que têm saldo. Se
  apenas uma compra tiver saldo, seus dados aparecem sem aviso de múltiplas compras; histórico e regra FIFO são
  preservados. Se todas estiverem zeradas, permanece card zerado da ocorrência mais recente. Teste automatizado cobre o
  cenário relatado; validação no aparelho pendente.

## Contador de produtos da despensa — 1º de novembro de 2026

- B29 corrigido na listagem de despensas: o contador usa a mesma lista agrupada de cards da tela da despensa, inclusive
  produtos zerados visíveis e preferência de separar/juntar marcas, em vez de contar ocorrências de compras. Teste
  automatizado cobre compras repetidas e agrupamento de marcas; testes repetidos em 6 de novembro passaram. Validação
  específica no aparelho pendente.

## Marcas e notificação — 1º de novembro de 2026

- Após relato do usuário, a edição persiste a marca na ocorrência; a pergunta de agrupamento passa a exigir marcas
  distintas na mesma apresentação, incluindo a comparação de marca preenchida com ausência de marca. Foi corrigida uma
  corrida que reabria o modal de notificação após seu fechamento durante a adição à lista, e protegida a seleção contra
  respostas antigas. O caso de botão Fechar relatado ainda precisa de reteste no Android; a alteração da marca e a
  escolha de agrupamento também precisam de validação física.

## Correspondência automática na NFC-e — 1º de novembro de 2026

- O usuário confirmou no Android que o vínculo de “Banana” com “BANANA NANICA kg” funcionou. Após isso passaram os
  testes de reconciliação, checkout, extração fiscal, medidas e cache. O usuário considera encerrada esta correção do
  B08; descrições adicionais ainda podem exigir revisão manual.

- Na validação Android com NFC-e real, as linhas de desodorante e néctar com nomes parciais foram apresentadas para
  vínculo manual; após correção feita pelo usuário, a leitura da tela via ADB confirmou cada vínculo no item
  correspondente. A compra de teste não foi finalizada. O vínculo automático para nome equivalente ainda não foi
  conferido nesse teste.
- B08 corrigido no fluxo local de finalização de lista: somente nomes equivalentes após normalização, na mesma ordem,
  são elegíveis para vínculo automático; nomes parciais ou com termos adicionais exigem revisão manual. A
  compatibilidade de tamanho e a regra de vínculo um a um continuam obrigatórias. Testes automatizados cobrem os casos
  relatados, normalizações e ambiguidades; validação física com NFC-e pendente.

## Preço histórico do produto — 1º de novembro de 2026

- B03 corrigido no simulador local e considerado resolvido pelo usuário após o teste solicitado: preço unitário editado
  usa a quantidade comprada, não o saldo; compra manual de uma ocorrência tem o total corrigido, enquanto totais de
  NFC-e e de compras com vários produtos são preservados. Testes automatizados cobrem consumo, preço unitário e total e
  os três tipos de compra. Compras locais sem QR são tratadas como manuais; o contrato hospedado de origem permanece a
  confirmar.

## Banco local sem legado — 1º de novembro de 2026

- Gravações do banco recebem identificador e marcador local de operação pendente. Se a escrita falhar, o app relê o
  banco para verificar se o registro foi salvo; se a leitura também falhar, bloqueia novas gravações até verificar o
  resultado, inclusive após reiniciar. Na verificação posterior, informa se a operação anterior foi gravada e não
  executa automaticamente a nova tentativa. Testes simulados cobrem falhas antes/depois da gravação, indisponibilidade
  de leitura e reinício. O marcador é local e não altera o modelo hospedado. O usuário confirmou no Android o teste
  manual do fluxo normal de conta, despensa, produtos e listas, incluindo persistência após reabrir; os caminhos de
  falha foram testados apenas em simulação, e não houve validação física no iOS.

- O usuário autorizou descartar dados de versões anteriores. Bancos locais anteriores à versão 11 são recriados vazios
  no esquema atual, sem migração; estrutura inválida na versão atual, versão futura e versão desconhecida são rejeitadas
  sem sobrescrever dados. Versão e tabelas são gravadas juntas em uma única chave, corrigindo a falha de segunda
  gravação do B02. O formato anterior da própria versão 11 é lido e convertido na próxima escrita para preservar a
  instalação atual; versões de dados anteriores não são migradas.
- Revisão localizada removeu o adaptador de checkout antigo sem uso e a limpeza de fixtures antigas. Os testes de
  listas, produtos e checkout foram atualizados para o modelo atual; testes de versão verificam falha de gravação e o
  formato anterior da própria versão 11. Bundle Android gerado e fluxo normal validado pelo usuário no aparelho. Os
  novos testes não preservam toda a cobertura pretendida pelos antigos scripts desatualizados.

## Decisão sobre lista sem produtos — 1º de novembro de 2026

- O usuário confirmou que a finalização manual sem produtos selecionados conclui somente a lista, sem criar compra ou
  estoque. Foi acrescentado aviso de confirmação; a NFC-e continua registrada mesmo sem produtos incluídos. A alteração
  do aviso ainda requer verificação no aparelho.
- Listas sem itens cadastrados não podem ser finalizadas; o app orienta a adicionar um produto ou excluir a lista. A
  regra é verificada também no serviço e na gravação local. Validação em aparelho pendente.

## Calendário nos campos de data — 1º de novembro de 2026

- Campos editáveis de validade, data planejada da lista e data da compra manual oferecem calendário nativo pelo ícone.
  Validade e data planejada limitam a escolha a hoje ou depois; compra manual, a hoje ou antes. A data da NFC-e continua
  somente para leitura. O preenchimento digitado e as validações existentes permanecem. A biblioteca nativa exige nova
  development build; validação física Android e iOS ainda pendente.

## Criar despensa na página Despensas — 1º de novembro de 2026

- A página Despensas voltou a oferecer o botão flutuante Criar, reutilizando o botão, o formulário e o serviço da Home.
  A lista atualiza após a criação e reserva espaço para os últimos cards. Bundle Android compilado; validação visual e
  interativa no aparelho ainda pendente.

## Cache local de NFC-e — 1º de novembro de 2026

- Notas lidas com sucesso são armazenadas em cache local versionado por conta e código fiscal, sem URL completa ou HTML.
  Leituras posteriores da mesma nota pela mesma conta reutilizam os dados em qualquer despensa, inclusive entre os
  fluxos de lista e despensa. A verificação de duplicidade por despensa continua obrigatória antes da revisão e na
  gravação. Contas diferentes não compartilham cache; notas lidas antes da implementação só entram no cache após nova
  leitura. Falhas de cache não impedem consulta à SEFAZ; registros inválidos não são sobrescritos automaticamente.
- Testes simulados verificam reutilização, isolamento, preservação de cache inválido e falha de gravação. O usuário
  confirmou a validação do cache e dos fluxos no Android. O cache é local ao aparelho e pode não refletir alterações
  posteriores na nota; não houve confirmação de teste físico no iOS.

## Consulta direta NFC-e — 1º de novembro de 2026

- O usuário validou a consulta direta com outras notas. Considerou um backup automático, mas informou que não é possível
  implementá-lo no backend e decidiu manter a solução atual. Quando a SEFAZ rejeita a consulta, a mensagem orienta
  tentar mais tarde ou inserir os produtos manualmente e procurar o suporte se o problema persistir. Não há segunda
  fonte fiscal automática confirmada.
- A análise de captura anônima fornecida pelo usuário mostrou a nota completa na primeira resposta, sem cookies prévios.
  No Android, três consultas de diagnóstico usando os cabeçalhos dessa requisição retornaram a página da nota; após
  aplicar os cabeçalhos à consulta direta, o usuário confirmou que a nota chegou à revisão. O diagnóstico temporário foi
  removido. O teste automatizado do extrator e o bundle Android passaram; outros estabelecimentos e iOS físico não foram
  verificados. O funcionamento depende do serviço externo da SEFAZ. O usuário pediu a remoção da alternativa WebView por
  não ter resolvido o problema; o aplicativo mantém a consulta direta.

## Falha de consulta NFC-e — 31 de outubro de 2026

- Uma tentativa de identificar a requisição como navegador móvel permitiu uma leitura na development build, mas o
  usuário confirmou que a rejeição voltou logo depois. A tentativa foi removida; a leitura automática continua com falha
  e a causa da rejeição pela SEFAZ não foi confirmada.

- O usuário relatou falha na leitura da mesma NFC-e tanto na development build quanto na produção. No Android, o
  navegador abriu a nota e o extrator reconheceu os 11 itens na resposta obtida pelo navegador; a requisição do app
  recebeu HTTP 200 com uma página curta intitulada `Request Rejected`, sem os dados fiscais. A causa exata da rejeição
  pela SEFAZ não foi confirmada. Codificar os separadores da URL não resolveu no teste físico e a tentativa foi
  removida.
- O app identifica essa resposta de rejeição e apresenta uma mensagem específica, em vez de atribuir o erro à
  interpretação dos itens. Isso não restaura a leitura; ainda é necessário definir e validar uma integração aceita pela
  SEFAZ. O diagnóstico temporário foi removido. Nenhum conteúdo ou identificador da nota foi registrado no repositório.
- O usuário rejeitou uma solução com WebView: deseja preservar a leitura automática dentro do app. O motivo da rejeição
  da consulta direta continua não confirmado e deve ser investigado sem assumir que a nota ou o extrator mudaram.
- Em nova verificação física, três consultas com o cliente padrão e três com cabeçalhos de navegador retornaram a mesma
  página de rejeição; outras três com `XMLHttpRequest` também foram rejeitadas. O teste temporário foi removido. Esses
  resultados não estabelecem o motivo da recusa nem uma correção estável.
- Posteriormente, o usuário autorizou testar uma WebView quando a consulta direta falhasse; após o teste, pediu sua
  remoção completa por não ter resolvido o problema.

Última atualização: 31 de outubro de 2026. As seções mais antigas deste arquivo são registros cronológicos; para a
situação vigente, use primeiro o resumo abaixo e depois os registros datados mais recentes.

## Novo vínculo Expo/EAS e build Development — 31 de outubro de 2026

- A nova conta Expo `zackkmini` foi autenticada e o projeto EAS `@zackkmini/FaltaOQueFront` foi criado e vinculado ao
  repositório. O `projectId` atual é `f19e401e-2ee1-41b0-a9a9-dadd61f8a60b`; o campo `owner` não foi reintroduzido no
  `app.json`.
- O build Android Development foi concluído com sucesso. Build:
  `d1abfbab-0c51-4e94-b1b5-a1c72660c9f0`. [Instalar APK](https://expo.dev/accounts/zackkmini/projects/FaltaOQueFront/builds/d1abfbab-0c51-4e94-b1b5-a1c72660c9f0).

## Retorno ao vínculo Expo/EAS anterior — 6 de novembro de 2026

- Por solicitação do usuário, o `app.json` voltou a apontar para o projeto EAS anterior, com `owner` `miguelzack` e
  `projectId` `73ea38cc-3585-408a-bd46-eaceabefa581`. O projeto temporário `@zackkmini/FaltaOQueFront` e seu build
  continuam existentes na nuvem, mas deixaram de ser o vínculo configurado neste checkout.

## Vínculo Expo/EAS removido — 31 de outubro de 2026

- O projeto foi desvinculado localmente da conta Expo/EAS anterior para permitir a vinculação de outra conta
  posteriormente. O `projectId` EAS e o campo `owner` foram removidos de `app.json`, e o CLI local foi desconectado com
  `expo logout`.
- O projeto remoto e os builds existentes não foram apagados. Ao retomar a configuração de nuvem, será necessário
  autenticar a nova conta e criar ou vincular um novo projeto EAS.

## Validação dos fluxos de compra — 31 de outubro de 2026

- O usuário confirmou a validação física no Android da finalização manual e por NFC-e, da revisão da compra e do estoque
  agregado, incluindo a leitura de uma NFC-e real. Essa confirmação substitui as pendências de validação Android desses
  fluxos registradas anteriormente. Não houve confirmação de teste físico no iOS.
- O cadastro permite abrir Termos de Uso e Política de Privacidade em modais, usando os mesmos textos provisórios de
  Configurações. Abrir ou fechar um documento não altera o aceite obrigatório; os textos definitivos seguem pendentes de
  envio/aprovação.

## Revisão de traduções — 11 de outubro de 2026

- **Feature Configurações finalizada por confirmação do usuário.** Inclui português/inglês/espanhol, fonte de 90% a
  110%, Salvar/Cancelar reutilizados, controle de notificações pelo sistema, Sobre (versão sem prefixo “Beta”, equipe em
  ordem
  alfabética e GitHub), modais de Guia/Política/Termos e saída da conta com confirmação. Título fixo segue as demais
  abas; conteúdo rola abaixo.
- O usuário confirmou a validação inicial das traduções no front e encerrou a feature após as três correções adicionais
  de Configurações. Os textos definitivos dos modais seguem pendentes de envio/aprovação. Não houve relato de validação
  específica dos últimos caminhos de falha ou das permissões nativas.

- Configurações: controles de idioma e fonte ficam bloqueados durante o salvamento; falhas ao abrir ajustes do sistema
  ou o projeto mostram aviso traduzido. Falhas de sincronização de notificações informam que as preferências já foram
  salvas e oferecem nova tentativa no idioma salvo, sem exigir outra alteração das preferências. Validação no aparelho
  desses caminhos de falha permanece pendente.

- Corrigidos os 13 pontos solicitados: chaves ausentes de botões, 18 mensagens de notificações, sugestões de mercados,
  estados da revisão de compra, dica da importação por QR, erros específicos, callbacks com idioma antigo, ordenação por
  idioma, fallbacks, acessibilidade de carregamento, permissão nativa de câmera e 39 definições duplicadas do catálogo
  de compras.
- Erros aprovados preservam sua causa nos três idiomas; sugestões retornam chaves e são traduzidas na interface. A
  configuração nativa inclui textos de câmera em português, inglês e espanhol; no iOS seguem o idioma do sistema para o
  app e exigem nova build. O diálogo de permissão Android é traduzido pelo sistema.
- Revisão estática da etapa dos 13 problemas: 154 arquivos JavaScript analisados sem erro de sintaxe; 810 chaves por
  idioma, com paridade de placeholders; arquivos de tradução nativa resolvidos pelo plugin Expo. Depois dessa etapa,
  foram adicionadas cinco mensagens por idioma para as falhas de Configurações e o usuário confirmou a validação inicial
  no front.

## Estado consolidado — 10 de outubro de 2026

- A página de listas e as sugestões de mercado foram consideradas concluídas e validadas no Android pelo usuário. A
  fixture demonstrativa está desligada e não é uma etapa pendente.
- O fluxo de finalização manual/NFC-e, a revisão de compra e o estoque agregado estão implementados no simulador local e
  foram validados pelo usuário no Android, incluindo leitura de uma NFC-e real. iOS não foi testado fisicamente.
- O esquema local atual é a versão 11. Desde 1º de novembro, versões locais anteriores são recriadas sem preservar
  dados. Isso não confirma migração no banco hospedado.
- A API hospedada não foi confirmada/recebida. O JSON de 8 de outubro é a fotografia de referência do modelo recebido; a
  entidade `markets` e seus vínculos ainda são responsabilidade da equipe de backend.
- A identidade configurada do aplicativo é `FaltaOquê?` (`com.faltaoque.app`). O perfil EAS `production` gera APK de
  instalação direta e aponta explicitamente para o ambiente EAS `production`. A variável
  `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` foi cadastrada nesse ambiente como sensível; seu valor é compilado no bundle público
  do app. O build Android de produção `e9572dbf-fc65-4be3-90be-c4ba56f04ca5` foi interrompido pelo usuário antes do
  ajuste do ícone. A build `e0cca5a0-3cb9-4398-bfd9-12be32a5b79b` terminou com sucesso e inclui o foreground adaptativo
  `src/assets/branding/adaptive-icon-foreground.png`, com margem transparente e fundo branco, além da correção de Safe
  Area na revisão de
  compra. [APK de produção](https://expo.dev/artifacts/eas/DGyWOkewnEFWdzaTryPTDljH-b-Wf-0DNA1tCqO-K8k.apk). Marca,
  créditos e detalhes de configuração estão em `app-identity.md`.
- Próxima verificação mobile registrada: instalar o APK no Android e conferir o ícone no launcher. A validação dos
  fluxos de compra foi confirmada posteriormente, em 31 de outubro.
- A edição da despensa foi concluída nas telas Home e Despensas: o modal baseado em `750:3139` altera nome, cor e
  localização; o seletor aberto segue `775:2517` sem amostra circular, e participantes foram removidos enquanto o
  compartilhamento segue desativado. Excluir exige confirmação e limpa os registros locais dependentes. O botão
  destrutivo reutilizável mantém o mesmo formato arredondado para despensas, produtos e listas, variando o texto. Bundle
  Android exportado com sucesso em 10 de outubro; a validação em aparelho desta feature ainda não foi feita.
- A permissão de notificações é solicitada uma vez ao abrir a Home autenticada; tocar no sino não abre o pedido. A tela
  de notificações continua sincronizando os avisos sem solicitar permissão.
- Feature de edição do Perfil concluída: o componente na Home permite alterar nome, e-mail e cor do avatar; a nova senha
  opcional exige confirmação correspondente, e cada campo controla sua própria visibilidade. As alterações são salvas na
  conta local e e-mails duplicados são rejeitados. Após a exportação Android, o usuário testou no aparelho e informou
  que aparentemente está tudo correto. O contrato de perfil hospedado continua indefinido.

## Marco original do MVP (referência histórica)

Entrega em 14 de setembro de 2026.

Funcionalidades exigidas para essa entrega:

- Cadastro e login.
- Suporte a várias contas locais no mesmo aparelho, com sessão e dados persistentes após reiniciar o aplicativo.
- Criação e configuração de despensa.
- CRUD completo de despensas, com nome e cor obrigatórios.
- Adição e configuração de produtos.
- CRUD de produtos com nome, quantidade e preço obrigatórios; peso e categoria opcionais.
- Busca de produtos e filtros por categoria funcionais.
- Leitura real do QR Code de nota fiscal de São Paulo.
- Extração dos produtos da nota.
- Revisão dos itens antes da inclusão na despensa.
- Persistência local enquanto o backend correspondente não estiver disponível.
- Compartilhamento de despensas desativado até a integração com o backend.

## Implementação atual

- Em 9 de outubro, a revisão de finalização manual/NFC-e da lista passou a aplicar Safe Area nas bordas superior,
  inferior e laterais, protegendo o cabeçalho e as ações das barras do sistema no Android edge-to-edge.
- Em 9 de outubro, foi criada a tela autenticada `Despensas` a partir do Figma `608:1261`, com busca e navegação pelo
  terceiro item da Navbar. Os botões de criar e filtrar foram removidos da tela a pedido do usuário. Ela reutiliza o
  `PantryCard` existente sem alterações e preserva a Home. O bundle Android foi gerado com sucesso; não houve validação
  em aparelho nesta etapa.
- Em 5 de outubro, `CategoryTag` recebeu o ícone de tag do SVG fornecido pelo usuário, convertido ao padrão
  `react-native-svg`; o ícone usa a mesma cor calculada para o texto. O espaçamento da variante de produto foi ajustado
  ao nó Figma `654:2312`. A verificação por bundle permanece pendente porque as dependências locais não estão instaladas
  neste checkout e a consulta ao registro npm foi bloqueada.

- Projeto Expo SDK 57 com React Native e JavaScript.
- Estilização com `styled-components`.
- `styled-components/native` é o padrão obrigatório para novos componentes e deve consumir o tema compartilhado.
- Tokens do Figma exportados em `src/theme/tokens.json` e adaptados em `src/theme/index.js`.
- Componentes existentes incluem `ButtonClick`, `DangerActionButton`, `CategoryTag`, `Navbar`, `QuickActionButton`,
  `CreatePantryModal`, `ModalActionButton`, `PantryCard`, `SearchField`, `ProductCard` e `AddProductModal`.
- React Navigation separa o fluxo público (`Login` e `Register`) do fluxo autenticado (`Home` e `Pantry`).
- As telas-base de login, cadastro e home foram criadas a partir dos nós atuais de alta fidelidade do Figma.
- O catálogo `src/utils/userErrors.js` padroniza mensagens de falha e alertas: converte códigos conhecidos, aceita
  apenas mensagens de domínio aprovadas e oculta exceções técnicas não reconhecidas. Validações permanecem junto dos
  campos, falhas de carregamento oferecem nova tentativa, operações preservam os dados e os erros são anunciados por
  acessibilidade. Places e Geocoding mantêm instruções específicas para problemas de chave, API e faturamento.
- A troca entre os navegadores depende da sessão restaurada pelo contexto de autenticação.
- Contas locais são persistidas em um esquema versionado por meio de repositório substituível; senhas são armazenadas
  somente como hash com salt.
- A sessão ativa usa armazenamento seguro e é restaurada após reiniciar o aplicativo.
- Cadastro, login, login automático após cadastro e logout estão conectados às telas existentes.
- Despensas locais são criadas e listadas na Home por uma camada de serviço e repositório, com isolamento por
  `accountId`. O esquema local está na versão 3, com migração das versões 1 e 2 preservando contas e despensas e
  acrescentando produtos e compras.
- O modal de criação valida nome e cor, reutiliza botões de ação, bloqueia reenvio durante a persistência e apresenta
  erros junto aos dois campos. O seletor de cor abre e fecha com a mesma animação do seletor de avatar do cadastro.
- O card de despensa exibe nome, cor, contagem de produtos cadastrados e quantidade de listas de compras ativas na
  despensa, além do ícone de configuração em `black/400` e reticências para nomes longos. Essa quantidade usa o campo
  existente de lista ativa e não altera o modelo de dados. Ao tocar no card, a Home abre um modal próprio, com a ação de
  abrir a despensa antes da lista de compras. A Home atualiza a listagem ao recuperar o foco.
- A listagem da Home possui estado vazio e de erro, espaçamento de 16 px entre cards, rolagem por trás do botão `Criar`
  e recorte junto à Navbar.
- Ações indisponíveis dos atalhos e das demais opções da Navbar exibem o aviso `Em breve`; a configuração do card abre o
  modal de edição completa descrito no estado consolidado.
- A cor do avatar exibida na Home é a cor escolhida e persistida durante o cadastro.
- O toque em um card da Home abre a tela da própria despensa (Figma `641:1776`). A tela consulta a despensa da conta
  ativa pelo identificador, mostra nome e cor persistidos e trata carregamento, erro e despensa indisponível.
- A tela da despensa inicia sem produtos de demonstração e mantém Perfil selecionado na Navbar, pois foi aberta pela
  Home. Possui busca reutilizável (`SearchField`), categorias com seleção múltipla e texto branco nos fundos escuros e
  botões redondos reutilizados de `ModalActionButton`. O botão de filtro abre `ProductFilterModal` seguindo o Figma
  `820:3267`: ele ordena produtos por nome, preço ou quantidade após confirmação; as tags da tela mantêm a filtragem
  múltipla por categoria. Quando não há produtos, inclusive após excluir o último, mostra explicitamente o estado vazio;
  quando busca/filtros não encontram resultados, mostra a mensagem correspondente. Compartilhamento continua
  indisponível.
- Os ícones `AddUserIcon`, `DeliveryIcon` e `BoxIcon` foram convertidos dos SVGs fornecidos. O `ProductCard`
  reutilizável usa `legumesGrocery.png` como imagem genérica, exibe o preço unitário em reais e um círculo colorido ao
  lado do nome para indicar visualmente a categoria. A tela carrega os produtos persistidos da despensa/conta ativa e
  combina busca sem acentos com seleção múltipla de categorias. A ação Info abre um modal de consulta e edição: ao
  salvar, o card é atualizado sem reescrever a compra manual original.
- O botão de adição abre `AddProductModal`, baseado no Figma `824:4634`, com nome, quantidade e categoria única
  obrigatórios; peso/volume e validade opcionais. Antes de informar o preço, o usuário escolhe entre valor por unidade
  ou total do lote; o valor complementar é calculado a partir da quantidade e ambos ficam persistidos. A validade recebe
  máscara `DD/MM/AAAA`, aceita somente o dia atual ou posterior e é persistida em `AAAA-MM-DD`. Quando há medida, exige
  uma unidade entre `g`, `kg`, `ml` e `L`. O modal trata erros por campo, impede reenvio e preserva o formulário se o
  salvamento falhar.
- O seletor de categoria do modal inicia fechado e abre/fecha em 180 ms com opacidade, escala vertical, deslocamento e
  rotação da seta, seguindo o padrão dos seletores de cor existentes.
- Sem filtros de categoria, o card mostra sua tag para preservar o contexto; com filtros ativos, a lista é agrupada sob
  as tags selecionadas conforme o Figma `641:2244`.
- Os botões de quantidade do `ProductCard` agora alteram e persistem a quantidade atual. O botão de diminuir fica
  indisponível em 1, atualizações concorrentes do mesmo card são bloqueadas e falhas preservam o valor exibido.
- A adição manual persiste produto e compra numa única gravação, com origem `manual`, data/hora atual, local vazio e
  valores unitário/total. As operações de criação de contas, despensas e produtos usam uma fila de gravação para evitar
  perda por concorrência. Após adicionar, a tela limpa busca e filtros para mostrar o novo produto.
- Testes com armazenamento simulado em `tests/product-addition.cjs` cobrem validação de validade, migração, isolamento
  por conta, falha de gravação, concorrência, histórico, alteração de quantidade e releitura; executar com
  `node tests/product-addition.cjs`.
- A fatia da tela da despensa compilou no bundle Android e foi comparada ao Figma; na data daquele registro, a validação
  visual/interativa ainda estava pendente. Posteriormente, o usuário aprovou essa página como base visual e funcional.
  Não há validação física em iOS.
- Implementação histórica anterior ao alinhamento de 6 de outubro: a revisão fiscal gravava fingerprint e bloqueava por
  conta. A versão atual usa o código do parâmetro `p` em `purchases.qr_code_id` e impede repetição por despensa; ver a
  atualização do modelo final abaixo. A leitura de NFC-e real no Android foi validada posteriormente pelo usuário.
- A cobertura automatizada inicial se concentra na adição de produtos e persistência; ainda não há suíte de interface
  consolidada.

## Trabalho humano em andamento

- Biblioteca de ícones convertida para componentes React Native SVG e centralizada em `src/assets/icons/export.js`.
- Ajustes na navbar.

Áreas temporariamente protegidas contra alterações não solicitadas:

- `src/components/Navbar/`
- `src/assets/icons/`

## Preparação concluída

- Fluxo de agentes e política de modelos registrados.
- Política vigente: GPT-6 Sol/leve como orquestrador, GPT-5.6 Luna/médio para execução delimitada e GPT-5.6 Sol/médio ou
  alto para maior complexidade. Escalonamento e recomendações de raciocínio seguem `docs/agents/workflow.md` e a decisão
  de 30 de setembro de 2026.
- Memória operacional do projeto criada em `docs/project`.
- Especificação executável do marco criada em `docs/specs/milestone-2026-09-14.md`.
- Arquitetura substituível entre armazenamento local e backend registrada.
- Estratégia de spike da NFC-e de São Paulo documentada.
- `styled-components/native` definido como padrão obrigatório.

## Registro de implementação fiscal iniciado em setembro (histórico)

- A tela de leitura de QR Code foi reestilizada com a linguagem da despensa: fundo claro, cabeçalho com ação circular de
  cancelamento, painel explicativo, moldura verde no preview e botão principal reutilizado para a permissão. Estados de
  carregamento, consulta e erro seguem a tipografia e as cores do tema. Bundle Android compilado; validar a aparência e
  a câmera no Expo Go.

- Reconhecimento de medidas ampliado para abreviações coladas à medida por ponto, hífen ou dois-pontos (ex.:
  `ALMOF.500G`, `TRAD.300G`). Validado contra a segunda nota fornecida pelo usuário sem gravar HTML ou URL em arquivo,
  com testes sintéticos de regressão; o molho dessa nota registra 300 g.

- A importação extrai medidas explícitas da embalagem do nome (`500g`, `1 kg`, `350 ml`, `1,5 L`), remove o trecho do
  nome de revisão e persiste peso/unidade separados. A revisão oferece campo editável e seletor reutilizado do cadastro
  manual. A quantidade e o histórico fiscal original são preservados; multipacks e múltiplas medidas permanecem para
  revisão manual. Testes de persistência cobrem extração, correção da medida e unidade inválida; teste físico no Expo Go
  pendente.

- Revisão fiscal agrupa linhas repetidas da mesma descrição/unidade, mostra a quantidade somada e preserva as linhas
  originais no histórico. A seleção usa estado explícito “Será adicionado” / “Não será adicionado”, com ação textual
  para excluir da seleção ou incluir novamente. Categoria `Outros` implementada em todos os seletores e filtros, com
  sugestão automática para itens não reconhecidos. Testes cobrem agrupamento, separação por apresentação, preços,
  exclusão da seleção e gravação atômica; reteste visual no Expo Go pendente.

- Refinamento visual da revisão fiscal: título “Guardar compras”, identificação da despensa por nome/cor, cards com a
  imagem já usada na despensa, sombra e preço verde, seleção explícita para inclusão, categoria editável diretamente e
  atalho para resolver categorias pendentes. Reutiliza `ModalActionButton` para editar/concluir/cancelar e `ButtonClick`
  para guardar. Bundle Android aprovado; validação visual no Expo Go permanece pendente.

- Revisão de NFC-e convertida em uma rota própria (`NfceReview`) por solicitação do usuário. A página reutiliza
  `FormField`, `CategoryTag` e `ButtonClick`, apresenta resumo da nota, cards selecionáveis com edição expansível e
  rodapé fixo com contagem e valor selecionados. Nome, quantidade, preço unitário, total e categoria possuem validação
  antes da importação; vírgula decimal é aceita. Ao salvar, volta à despensa e recarrega seus produtos. O modal antigo
  foi removido. Bundle Android compilado; aparência e interação no Expo Go aguardam validação física, assim como iOS.

Iniciar a próxima funcionalidade definida pelo usuário. A página da despensa, seus modais de adição e consulta/edição,
busca, filtros por tags e controles de quantidade foram aprovados pelo usuário como base visual e funcional; ajustes
futuros devem ser tratados como novo escopo ou feedback concreto.

## Ponto de parada histórico — 12 de setembro de 2026

- Branch da sessão: `feature/DespensaPage`. As alterações permanecem locais e sem commit; conferir a branch e o estado
  do Git ao retomar e preservar esse trabalho.
- Referências visuais: página da despensa no Figma `641:1776` e modal de produto `824:4634`, arquivo
  `clwpIe4TC12SEAwf26SGo9`.
- Implementado nesta sessão: navegação Home → despensa, estado vazio, busca, seleção múltipla de categorias, ordenação
  no modal de filtros do Figma `820:3267`, card reutilizável com `legumesGrocery.png`, preço unitário, marcador circular
  de categoria, modais de adição e consulta/edição/exclusão e persistência local de produto/histórico.
- Correções aprovadas pelo usuário: manter Perfil selecionado na Navbar ao abrir pela Home; tags da busca aceitam
  múltipla seleção e usam texto branco em fundos escuros; categoria única e obrigatória; preço pode ser informado por
  unidade ou como total do lote, com cálculo do complementar. A página da despensa está aprovada como concluída para
  esta etapa.
- Verificação realizada: bundle Android compilado e `node tests/product-addition.cjs` aprovado com armazenamento
  simulado. Isso não substitui validação visual/interativa nem testes físicos de Android/iOS.
- O modal Info permite consulta e edição de nome, preço por unidade ou total do lote, quantidade, validade, peso/volume,
  unidade e categoria. A edição atualiza somente o produto; a compra manual original no histórico permanece imutável.
- Naquela data, a exclusão do produto estava disponível no modal Info e o próximo passo aguardava definição. Esse
  registro não descreve a prioridade atual; consulte o estado consolidado no início deste arquivo.

## Modelo hospedado e novos fluxos — atualização em 8 de outubro de 2026

O JSON anterior enviado pelo grupo em 6 de outubro está preservado em
`docs/architecture/hosted-database-model-2026-10-06.json`; o JSON oficial fechado recebido em 8 de outubro está em
`docs/architecture/hosted-database-model-2026-10-08.json` e é a fotografia de modelo mais recente recebida. Ele contém
`grocery_lists.is_active` (ativo quando `true`, concluído quando `false`) e `grocery_list_products.category_id`. O campo
diz respeito a listas e não substitui `purchases.is_finished`. Não há confirmação de que o modelo atualizado esteja
implantado nem de que a API esteja pronta.

As decisões funcionais e os pontos em aberto estão consolidados em `docs/specs/integracao-e-fluxos-2026-10-05.md` e em
`docs/project/decisions.md`. O app usa localmente as tabelas e campos do JSON oficial fechado de 8 de outubro, com os
aditivos locais `markets`/`market_id` e `pantries.location_name` no esquema 11 de `src/storage/localDatabase.js`; apenas
o número da versão fica em uma chave separada. As migrações preservam os registros e criam mercados legados por CEP
histórico, com coordenadas nulas, pois os dados antigos não identificam unidades por coordenadas. O Places API fornece
CEP, coordenadas e nome do local selecionado; o app mantém os nomes apenas localmente. Isso ainda não prova integração
nem implantação no banco hospedado.

Decisão anterior de 6 de outubro: a exclusão lógica usa `pantry_products.is_deleted`, iniciado como `false`; o modelo
final enviado pelo grupo em seguida inclui esse campo junto com `is_in_pantry`. `users.is_active` permanece distinto e
não muda por essa decisão.

## Página de listas de compras — 6 de outubro de 2026

A branch `feature/page-grocery-list` recebeu a primeira implementação da página de listas a partir do Figma `601:3423`.
Pela Navbar, o usuário escolhe a despensa em uma página intermediária; pela Home, ainda pode acessar a lista pelo modal
de destino de uma despensa. A tela apresenta categorias, criação de listas, expansão/recolhimento, adição de itens,
marcação de compra, seleção para retirada, configuração e conclusão. O histórico fica em modal próprio e permite repetir
uma lista concluída. O mesmo nome adicionado a duas listas recebe IDs de ocorrência diferentes.

Como o contrato das rotas `grocery_lists` ainda não foi recebido, a primeira implementação mantinha estado apenas em
memória. Em 6 de outubro, por solicitação do usuário, essa camada foi substituída por um simulador local durável da API,
usando coleções locais de listas e itens planejados na chave do banco. Após a confirmação do usuário, estado da lista e
categoria do item passaram a ser colunas das tabelas; somente a versão fica separada. A interface continua chamando
`groceryListService`, que poderá receber o adaptador hospedado depois. O usuário considerou a página de listas validada
no Android em 9 de outubro; essa validação não equivale à integração com a API hospedada.

Na continuação de 6 de outubro, o usuário forneceu os nós dos modais de criação (`766:3283`), edição (`777:3266`),
adição de itens (`780:3994`) e filtros (`820:3050`) e pediu um indicador com o nome da despensa na página. O modal de
criação/edição terá campo adicional de data planejada com o ícone `Calendar.svg` convertido em componente, embora o
Figma original ainda não mostre essa data. A data planejada é opcional; quando informada, aceita somente dias reais do
calendário a partir do dia atual do aparelho, inclusive, tanto no formulário quanto no serviço de persistência. Repetir
uma lista concluída também permite deixar a nova data planejada em branco e não reutiliza a data anterior. A data real
de `purchases.purchase_date` continua obrigatória no registro da compra e é definida automaticamente ao concluir a
lista. O usuário confirmou que finalizar uma lista deve adicionar os itens marcados ao estoque local nesta etapa,
solicitando o preço unitário de cada item antes de gravar. O serviço de conclusão valida os preços e grava os produtos e
suas compras em uma única atualização local; após essa gravação, a lista persistida passa ao histórico. Esta solução
temporária não substitui a futura integração hospedada das listas e compras.

Outra correção de 6 de outubro: a Navbar de listas abre uma tela intermediária para escolher a despensa, mesmo quando há
apenas uma. A página de uma despensa mostra somente listas ativas; um botão redondo verde com o componente
`HistoryIcon`, derivado do SVG enviado, abre o histórico em modal e permite repetir uma lista concluída. O modal de
filtros não mostra controle de histórico nem ícones de ticket nas opções de ordenação. O botão de retirar produtos ativa
um modo de seleção separado das marcações de compra; a remoção exige escolha dos itens e confirmação, e o serviço valida
todos os IDs antes de alterar a lista da sessão.

### Status para retomada — 6 de outubro de 2026

- Implementado na branch `feature/page-grocery-list`: tela de escolha da despensa pela Navbar; listas ativas por
  despensa com indicador de nome/cor; modais de criação, edição, produto, filtro, finalização com preço unitário e
  histórico; seleção e confirmação para remover itens; repetição de lista histórica por cópia. Os SVGs de calendário,
  histórico e check foram convertidos em componentes. A opção de ordenar por preço permanece desabilitada porque os
  itens planejados não têm preço.
- Persistência atual: `groceryListService` grava nas coleções locais `grocery_lists` e `grocery_list_products`, com
  isolamento por membership de usuário/despensa. `grocery_lists.is_active` guarda o estado (ativo `true`, concluído
  `false`) e `grocery_list_products.category_id` guarda a categoria. A finalização cria uma linha `purchases` e linhas
  de estoque `pantry_products`. O contrato e a implantação da API hospedada ainda precisam ser verificados.
- O campo `grocery_lists.estimated_price` é recalculado para listas ativas como a soma dos itens com histórico na
  própria despensa: busca por nome (incluindo nome curto pelo termo principal), preço pela mediana das até três compras
  recentes por item e preferência pela mesma medida quando informada. Categoria e medida não são chaves obrigatórias;
  itens sem histórico não entram na soma, e a tela mostra a cobertura. Listas concluídas preservam a estimativa. O
  histórico sintético de desenvolvimento usado para validar esse cálculo foi removido em 9 de novembro de 2026.
- Peso/volume é opcional e categoria obrigatória nos itens da lista. Sem peso/volume, a estimativa seleciona a
  apresentação de embalagem mais recorrente dentro da categoria escolhida, com desempate pela compra mais recente; se
  não houver histórico nela, usa ocorrências compatíveis pelo nome em outras categorias. Peso informado prioriza o
  tamanho exato ou estima o tamanho pedido pelo preço histórico normalizado por g/ml na mesma unidade.
- Verificação registrada anteriormente: bundle Android via `npx expo export --platform android`;
  `node tests/grocery-list.cjs`, `node tests/grocery-checkout.cjs` e `node tests/product-addition.cjs`;
  `git diff --check`. Em 9 de outubro, o usuário considerou a página e o fluxo atual validados no Android.
- Registro histórico: em 8 de outubro, o esquema local foi alinhado ao JSON recebido e chegou à versão 8. A decisão
  inicial de descartar dados anteriores foi substituída por migrações preservadoras; o esquema atual é versão 11.
  `grocery_lists.is_active` representa estado ativo/concluído e é convertido para o estado consumido pela interface.
- Estado do Git ao registrar: alterações da funcionalidade presentes na branch e sem commit solicitado. Há exclusões de
  SVGs em `src/assets/icons/` no estado de trabalho; são trabalho humano pré-existente e não devem ser revertidas ou
  editadas automaticamente.

### CEPs de despensa e mercado — 8 de outubro de 2026

- Implementados campos opcionais de CEP na criação/configuração da despensa, na criação/edição/repetição da lista, na
  compra manual e na revisão de NFC-e. A entrada é formatada como `00000-000` e persistida somente com os oito dígitos.
  A configuração da despensa permite alterar ou remover o CEP de despensas já existentes.
- A estimativa de uma lista ativa passa a restringir o histórico ao CEP da lista quando preenchido; sem CEP, conserva o
  cálculo geral anterior. A tela permite consultar os produtos sem histórico no mercado selecionado e mostra o mercado
  escolhido mesmo antes da inclusão dos primeiros itens. Nas configurações, a ação “Remover CEP da lista” limpa a
  localização e recalcula a estimativa sem filtro. Ao concluir a lista, o CEP da lista segue para `purchases.location`;
  o histórico de listas mostra o CEP, `estimated_price` preservado e a data efetiva lida de `purchases.purchase_date`.
- Histórico antigo: a fixture `groceryEstimateDemoData` usava mercados da zona sul de São Paulo para validar
  estimativas.
  O módulo gerador foi removido em 9 de novembro de 2026.
- A validação anterior das sugestões no Android usou dados demonstrativos locais. Em 9 de outubro, o usuário confirmou
  como validado o fluxo Android atual de endereço da despensa, nomes de mercados e estimativas na tela; não solicitou
  uma nova rodada de ADB. A fixture com endereços reais permanece desativada a pedido do usuário.

### Modelo de mercado — decisão de 8 de outubro de 2026

- Aprovada a tabela `markets` com ID interno, CEP, latitude/longitude e `local_name` apenas local. Listas e compras
  apontam para ela por `market_id` opcional; CEP não é único. O nome principal vem do estabelecimento selecionado no
  Google Places e fica cacheado no registro local do mercado, sem persistir `place_id`.
- A decisão está documentada em `docs/architecture/markets-model-addendum-2026-10-08.md` e implementada no banco local
  do app (versão 11), incluindo relação opcional de listas e compras com `markets`. A busca Google Places foi conectada
  à lista, compra manual, revisão de NFC-e e criação/edição da despensa. Para mercados guarda CEP, coordenadas e somente
  o nome principal retornado pelo Places, sem persistir `place_id`; para despensas grava o CEP em `pantries.location` e
  somente o nome principal em cache local em `pantries.location_name`. O usuário informou que os ajustes da entidade,
  vínculos e histórico legado serão feitos no banco hospedado; isso não é uma pendência atual do mobile. A fotografia
  oficial recebida em 8 de outubro continua preservada como retrato histórico.
- A chave preenchida pelo usuário está em `.env.local` (ignorado pelo Git; o conteúdo não é registrado na memória).
  Places Autocomplete retornou quatro sugestões e Place Details forneceu CEP e coordenadas em uma chamada real feita
  deste ambiente. Chamadas separadas ao Routes API e ao Directions API (Legacy) foram rejeitadas; não são necessárias
  para a busca de endereço. O usuário considera o fluxo atual validado no Android e não lista a revisão de proteção da
  chave para produção como pendência desta etapa.
- Os campos de endereço/mercado informam quando o Google não encontra resultados e exigem selecionar uma sugestão válida
  antes de salvar; texto aleatório não é aceito. Place Details continua exigindo CEP válido e coordenadas.
- O aparelho Android `RMX3710` está conectado pelo ADB quando executado fora do sandbox.

- O estado recolhida/aberta das listas ativas é salvo localmente por conta e despensa. Ao voltar à página, os cards
  recolhidos permanecem recolhidos; listas removidas ou concluídas são ignoradas ao restaurar a preferência.
- Implementado o seletor de sugestões no cartão de estimativa: “Mais perto”, “Melhor custo-benefício” e “Marcas mais
  compradas”. O cálculo local compara mercados do histórico, estima a lista por mercado, prioriza cobertura antes do
  menor preço, e relaciona marcas preferidas com os registros de cada mercado. A proximidade geocodifica o CEP da
  despensa e compara coordenadas em linha reta; requer Geocoding API habilitada e faturamento ativo no projeto Google
  Cloud da chave. No Android, as três sugestões foram validadas com dados locais após ativação da API.

### Fixtures demonstrativas de sugestões — 8 de outubro de 2026

- O endereço recomendado para testar a despensa é a Estação São Judas, Av. Jabaquara, 2438, Mirandópolis, São Paulo -
  SP, CEP 04046-400. No formulário, procurar o endereço no Maps e selecionar a sugestão correta; a lista de sugestões
  usa o CEP e o nome que o Places devolver para o local selecionado.
- Em desenvolvimento, a primeira abertura da página de listas cria uma lista ativa `Lista demonstrativa — Indianópolis`,
  com arroz tipo 1 5 kg, feijão carioca tipo 1 1 kg, leite semidesnatado UHT 1 L, macarrão espaguete com ovos 500 g e
  óleo de soja 900 ml. Cada item tem categoria obrigatória, quantidade e unidade/embalagem coerentes com o modelo local.
- O histórico de demonstração cria sete compras sintéticas ligadas a Atacadão - Indianópolis (CEP 04045-004), Carrefour
  Express Moema (CEP 04077-023) e Minuto Pão de Açúcar (CEP 04089-001), com nomes cacheados, coordenadas, marcas e itens
  em `pantry_products`. Isso permite diferenciar o Atacadão como mercado mais próximo e de menor custo no cenário, e o
  Minuto Pão de Açúcar como mercado com maior cobertura das marcas preferidas. Os produtos, marcas e lojas são reais; as
  compras não são transações nem cupons reais, e os preços são valores de referência demonstrativos, aproximados de
  catálogos públicos e podem variar por unidade, promoção e data.
- Endereços verificados
  em [Metrô São Judas](https://www.metro.sp.gov.br/pt_BR/sua-viagem/linhas-estacoes/linha-1-azul/estacao-sao-judas/), [Atacadão Indianópolis](https://www.atacadao.com.br/loja/indianopolis), [Carrefour Express Moema](https://www.waze.com/live-map/directions/br/sp/carrefour-express-moema?to=place.ChIJvxt21fpbzpQRM_SDSVHIFzI)
  e [Minuto Pão de Açúcar Indianópolis](https://www.paodeacucar.com/nossas-lojas/alameda-dos-maracatins-88.sdx?filter=Minuto).
  CEP/coords dos registros locais foram conferidos com Places para os locais selecionados.
- Ao inserir a nova fixture, o serviço remove apenas os mocks antigos identificados pelos títulos/nome exatos. Registros
  de compras e mercados sem esses marcadores são preservados. Se a fixture completa já existir, ela não é recriada nem
  sobrescreve alterações feitas pelo usuário na lista demonstrativa.
- Em 9 de novembro de 2026, o módulo `src/services/groceryEstimateDemoData.js` foi removido por solicitação do usuário;
  a fixture já salva no aparelho também foi apagada via ADB.
- Em 9 de outubro, os valores nos cartões receberam o rótulo visual “Preço estimado”; ao expandir as opções, uma
  mensagem centralizada em caixa clara explica que o valor usa o histórico e pode variar. O custo-benefício também
  rotula o preço dentro da opção. O formulário de conclusão, que recebe o preço pago pelo usuário, permanece sem esse
  rótulo.

### Status atual — página de listas de compras — 9 de outubro de 2026

O usuário considera a página de listas de compras concluída e o fluxo anterior validado no Android. A fixture
demonstrativa segue desativada. As decisões fechadas e a implementação atual do fluxo de finalização estão registradas
abaixo. A revisão fiscal apresenta etapas nomeadas somente quando são relevantes, preserva a etapa enquanto a pessoa
termina suas decisões e encerra com um resumo editável do que vai ou não para a despensa. Os vínculos são um a um e
automações ambíguas ficam para decisão manual; as regras continuam sem alteração do esquema hospedado.

Na continuação da página, os cards dos produtos usam a cor da categoria na barrinha lateral; `Limpeza/Higiene`, cujo
fundo é branco puro, recebe contorno cinza. Foi incluído um atalho de lápis para abrir o modal de edição do produto, que
permite alterar nome, quantidade, peso/volume, unidade e categoria na lista ativa. O serviço mantém o estado de marcação
do item.

Os dropdowns com seta da página de listas e do seletor de categoria animam a mudança de layout e a rotação da seta,
preservando as alturas naturais definidas pelo conteúdo. A entrada e a saída do conteúdo usam 180 ms de opacidade,
escala vertical e deslocamento, seguindo o padrão dos seletores de avatar/cor.

Decisões fechadas em 9 de outubro: concluir e manter a lista no histórico ainda que alguns itens não sejam comprados;
não adicionar esses itens ao estoque; aplicar conflito de categoria somente à nova ocorrência. A escolha de exibição das
marcas é local por conta e despensa, específica a cada nome e tamanho; perguntar quando houver ao menos duas ocorrências
com nome normalizado e tamanho compatível, mesmo que tenham marcas diferentes. O filtro não oferece a escolha de
agrupamento.

### Implementação local concluída — revisão da compra e estoque — 9 de outubro de 2026

- A finalização da lista oferece entrada manual ou leitura de NFC-e. As duas entradas chegam à revisão antes de gravar;
  a entrada manual aceita data atual ou passada e preço unitário ou total, enquanto a NFC-e usa a data extraída sem
  edição. O mercado é opcional e vem das sugestões do Google. A conclusão grava compra, ocorrências de estoque e mudança
  da lista para o histórico numa única atualização local. Quando nenhum item é incluído, a NFC-e e a lista ficam
  registradas sem criar ocorrências de estoque.
- A NFC-e é bloqueada assim que lida caso seu código já conste nas compras da mesma despensa, seja pela lista ou pela
  entrada direta na despensa. A confirmação faz a mesma verificação dentro da gravação local para cobrir leituras
  concorrentes. Outra despensa pode importar a mesma nota; a conclusão via lista também registra a nota mesmo quando
  nenhum produto for enviado ao estoque, preservando o bloqueio sem adicionar produtos.
- A reconciliação propõe nome, marca e tamanho e tenta vínculo automático conservador com a lista. A descrição fiscal
  original e o resultado destinado à despensa aparecem lado a lado. Linhas sem vínculo seguro e itens planejados
  ausentes exigem uma decisão explícita de inclusão, vínculo ou descarte. Conflitos de categoria são mostrados antes de
  gravar e a escolha altera apenas a nova ocorrência. A lista continua sem marca; a marca vai para `pantry_products`.
- A revisão por NFC-e apresenta somente as etapas que ainda têm itens pendentes: vínculos automáticos, associação manual
  das linhas fiscais, itens planejados ausentes e linhas sem vínculo que podem entrar como produtos novos ou ser
  ignoradas. Quando os produtos já foram tratados, as etapas vazias desaparecem. Os vínculos são um para um nos dois
  sentidos e itens já usados ficam indisponíveis. A revisão da lista e a entrada direta por QR na despensa usam o mesmo
  componente de card e editor, com nome, marca, quantidade, preço unitário/total, embalagem, unidade e categoria na
  mesma ordem; vínculo e conflito de categoria aparecem somente quando recolhido no fluxo da lista. A comparação
  reconhece `Bic.` e `Bisc.` como Biscoito e `Rech.` como Recheio, remove os pontos no nome normalizado e continua
  exibindo a descrição fiscal original.
- A unidade fiscal `UND9` recebida na NFC-e é exibida como `un.` na revisão; o texto original extraído permanece
  disponível nos dados de origem.
- A entrada direta por QR Code na despensa também propõe nome normalizado e marca editável na revisão. O reconhecimento
  automático de marcas contém inicialmente Nestlé e Tio João e pode receber marcas conhecidas do histórico no fluxo da
  lista. Descrições ambíguas continuam visíveis para correção. A NFC-e de São Paulo permanece dependente da página
  fiscal externa.
- Linhas fiscais com “sacola” no nome são descartadas antes da revisão e filtradas novamente antes da gravação, tanto no
  checkout da lista quanto na importação direta para a despensa. A taxa da sacola plástica não vira produto nem estoque.
- A despensa soma os saldos por nome normalizado e tamanho equivalente, mantendo cada compra e sua ocorrência
  independentes. Quando surge uma segunda ocorrência do mesmo nome normalizado e tamanho equivalente, pergunta como
  exibir as marcas, inclusive quando as marcas forem diferentes, e repete a pergunta a cada nova ocorrência. Antes de
  salvar, pede confirmação de que a escolha não poderá ser desfeita; voltar retorna às opções de juntar ou separar. A
  preferência é salva somente no aparelho por conta, despensa, nome e tamanho. A opção não aparece ao abrir filtros. Ao
  reduzir o saldo agregado, o simulador local usa as compras mais antigas primeiro; ao aumentar, usa a ocorrência mais
  recente. Os controles podem levar o saldo a zero.
- O esquema hospedado não foi alterado. O contrato da API hospedada ainda não foi recebido, portanto esta implementação
  opera sobre o simulador local. A validação Android foi confirmada posteriormente em 31 de outubro; não há confirmação
  de validação em iOS físico.

## Riscos conhecidos

- Em 12/09, o extrator foi corrigido e validado por consulta HTTP de uma NFC-e SP fornecida pelo usuário: reconhece os
  campos `txtTit`, `Rqtd`, `RUN`, `RvlUnit`, `valor`, `u20` e `txtMax`, incluindo quantidade fracionada, preço sem
  símbolo de moeda e emissão. A amostra real não foi gravada em arquivo; o teste `node tests/nfce-extraction.cjs` usa
  dados sintéticos. O reteste no Expo Go continua pendente. Essa validação cobre a extração, não conclui os requisitos
  de revisão completa, aliases e conversão de produtos vendidos por peso para o estoque de quantidade inteira.

- Prazo curto para o escopo obrigatório.
- Ausência de dispositivo iOS para teste físico.
- Backend ainda indisponível para alguns fluxos.
- Consulta e extração de páginas da SEFAZ podem variar ou mudar sem controle do aplicativo.
- Fluxo visual da importação por QR Code ainda não foi aprovado no Figma.
- O Figma atualizado `824:4634` inclui o campo de preço; a pendência visual anterior desse campo foi resolvida.
- Sombras no Android dependem de `elevation` e não reproduzem de forma idêntica o `box-shadow` uniforme do Figma; a
  aparência final deve continuar sendo validada no aparelho-alvo.
- A compatibilidade visual e comportamental desta fatia ainda não foi validada em dispositivo iOS físico.
