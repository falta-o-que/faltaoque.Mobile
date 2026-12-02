# Revisão do front — 2 de dezembro de 2026

## Escopo e resultado

Checkout mobile `feature/APITest`, HEAD `28332c6`. Preservadas as alterações documentais anteriores. Revisadas as camadas de telas/componentes, navegação, autenticação/sessão, conexão, inventário, listas e conclusão, NFC-e, notificações, Dashboard, preferências e persistência. A verificação das chaves literais de tradução percorreu os 195 arquivos JavaScript de `src` e não encontrou chaves literais ausentes em pt-BR. Isso não comprova todas as traduções dinâmicas nem a qualidade dos textos.

Os **59 scripts existentes passaram**, executados individualmente com Node, excluindo `local-test-harness.cjs`, que é infraestrutura. Além deles, dez cenários adicionais reproduziram os problemas abaixo com dados sintéticos, o harness local e callbacks extraídos do código atual. Nenhuma requisição à API hospedada, leitura de arquivos de ambiente, alteração de código de execução, build, commit, push ou deploy. Não houve teste físico Android/iOS nem inspeção visual renderizada; problemas dependentes de plataforma/layout podem permanecer.

P1 indica risco de sobrescrita ou decisão de compra sem a revisão exigida. P2 indica resultado incorreto, atualização perdida ou interferência de navegação. A revisão não afirma ausência de outros bugs. Recuperação de senha e ordenação de despensas por data não são tratadas como bugs: estão adiadas por decisão de Miguel. A implantação das correções de perfil/e-mail foi confirmada por ele.

## F01 — P1 — Edição antiga sobrescreve alterações de outra conta

Ponto: [`groceryListService.js:159`](../../src/services/groceryListService.js#L159), também nos métodos `updateGroceryItem` e `updateGroceryList`.

`mutateScope` consulta novamente a lista antes de mutá-la e atribui à operação a revisão dessa consulta. O formulário aberto continua contendo os valores antigos e não transmite a revisão em que a edição começou. Assim, o backend recebe uma revisão atual junto de campos antigos e aceita a sobrescrita.

Reprodução: A abre Leite, quantidade 1. B muda para Leite integral, quantidade 6, revisão v2. A altera apenas a quantidade para 2 e salva. Resultado observado no adaptador real com transporte simulado: nome volta para Leite, quantidade 2, `expectedRevision=v2`; nenhum conflito. O teste existente de revisão desatualizada chama diretamente o adaptador, sem passar pela releitura que ocorre no serviço usado pela tela.

Correção a considerar: manter a revisão/base do formulário e detectar alterações antes de aplicar o rascunho, preservando-o para resolução explícita.

## F02 — P1 — Finalização aceita uma lista alterada durante a revisão

Ponto: [`groceryCheckoutService.js:74`](../../src/services/groceryCheckoutService.js#L74) e linha 98; a tela não envia a revisão/base que originou os itens revisados.

A finalização consulta a lista outra vez e envia a revisão mais recente, mas usa os itens da revisão antiga da interface. Uma alteração ocorrida antes dessa consulta deixa de produzir o conflito esperado. O conflito ainda protege alterações posteriores à consulta; não protege o intervalo em que a pessoa preparou a compra.

Reprodução: A inicia a revisão com Leite. B adiciona Arroz antes da confirmação. A confirma o rascunho antigo. Resultado: finalização usa a revisão que já contém Arroz e conclui a lista inteira com somente Leite incluído, sem pedir que A confira a mudança. Concluir com itens não comprados é permitido; o problema é aceitar silenciosamente uma revisão diferente da que gerou a decisão do usuário.

Correção a considerar: conferir a revisão da lista que iniciou a revisão da compra e apresentar a divergência antes de concluir.

## F03 — P1 — Linhas fiscais agrupadas dispensam revisão de ambiguidade real

Pontos: [`nfceImportService.js:113`](../../src/services/nfceImportService.js#L113) e [`NfceReviewScreen/index.js:54`](../../src/screens/NfceReviewScreen/index.js#L54).

O agrupamento desativa `requiresReview` na tela e também exclui o item da validação do serviço. A decisão funcional dispensa a revisão causada somente pelo agrupamento; ambiguidades de embalagem/descrição continuam exigindo confirmação.

Reprodução: descrição sintética `REFRIGERANTE PACK 6 X 350ML`, reconhecida pelo domínio como ambígua, agrupada em duas linhas, com `reviewed=false`. O serviço aceitou e gravou o produto no adaptador de teste. A45 da auditoria anterior continua reproduzível; não é uma pendência apenas de teste físico.

Correção a considerar: separar o aviso de agrupamento da exigência de revisão do nome/embalagem, mantendo a validação no serviço.

## F04 — P2 — Atualização automática pode permanecer com estado antigo após abrir edição

Pontos: [`GroceryListScreen/index.js:276`](../../src/screens/GroceryListScreen/index.js#L276), linha 277, e [`remoteGroceryService.js:90`](../../src/services/remoteGroceryService.js#L90).

O serviço atualiza o snapshot ao terminar a leitura. Se a pessoa abrir um modal enquanto essa leitura está em andamento, o efeito anterior fica inativo e descarta a atualização da tela. Depois de fechar o modal, a verificação compara o servidor com o snapshot já atualizado, em vez da versão efetivamente exibida, e pode deixar de corrigir a tela.

Reprodução com o callback original do efeito e os serviços reais sob transporte simulado: tela exibia v1, consulta baixou v2 com item marcado, efeito foi cancelado pela abertura de edição antes de aplicar `setLists`. Ao retomar, `haveRemoteListsChanged` retornou `false`; a tela permaneceu desmarcada também no ciclo seguinte. Nova alteração no servidor ou atualização manual pode destravar a apresentação.

Correção a considerar: comparar com a revisão aplicada à tela ou exigir releitura após invalidar uma resposta que avançou o snapshot.

## F05 — P2 — Salvar a despensa pode trocar a contagem remota de listas por zero

Ponto: [`pantryService.js:169`](../../src/services/pantryService.js#L169). Home e Despensas substituem o card pelo objeto retornado em seus handlers de edição.

`listPantries` consulta a contagem remota, mas `cacheCommittedPantry` chama `enrichedRemotePantries` sem habilitar essa contagem. O objeto retornado pela edição usa a quantidade de listas do cache local, que pode estar vazio se a tela de listas ainda não foi aberta.

Reprodução com repositório local real: consulta inicial retorna duas listas ativas da API simulada; salvar somente o nome da despensa retorna `shoppingListCount=0`. A interface substitui o card e pode mostrar zero até uma nova leitura da listagem. A correção anterior da contagem cobre o carregamento, mas não esse retorno de edição.

Correção a considerar: obter a contagem confirmada também após edição ou preservar o estado confirmado/indisponível do card até a nova consulta.

## F06 — P2 — Trocar o mercado por outro com o mesmo CEP conserva o mercado anterior

Ponto: [`remoteGroceryService.js:115`](../../src/services/remoteGroceryService.js#L115).

A decisão de criar/associar o mercado escolhido compara somente o CEP da lista. Mercados distintos podem compartilhar CEP, conforme o modelo aprovado. Quando o CEP não muda, o ID do mercado antigo é reutilizado, embora o formulário mostre a nova escolha.

Reprodução: lista associada à Loja A, ID m1. Selecionar Loja B, com outras coordenadas e mesmo CEP. Nenhuma chamada de criação/associação do novo mercado ocorreu; o PUT continuou enviando `location=m1`.

Correção a considerar: comparar a identidade e os dados da seleção, sem tratar CEP como identidade única.

## F07 — P2 — Comparação mensal do Dashboard usa todo o mês anterior

Ponto: [`dashboardAnalytics.js:87`](../../src/domain/dashboardAnalytics.js#L87).

O total atual vai até hoje, enquanto o anterior inclui o mês inteiro. Contraria a decisão de 7 de novembro de comparar os mesmos dias dos dois meses.

Reprodução em 5 de dezembro: compra de R$ 10 em 2 de novembro, R$ 90 em 20 de novembro e R$ 20 em 2 de dezembro. Resultado observado: queda de 80%; comparação equivalente deveria mostrar aumento de 100%. A47 continua reproduzível.

Correção a considerar: limitar o intervalo anterior ao mesmo dia, respeitando o último dia daquele mês.

## F08 — P2 — Gravações simultâneas perdem preferências de agrupamento

Ponto: [`pantryProductViewPreferenceService.js:49`](../../src/services/pantryProductViewPreferenceService.js#L49) e linha 61.

As operações fazem leitura, alteração e escrita da mesma chave sem fila por conta/despensa. Duas operações podem ler o mesmo valor e uma eliminar a mudança confirmada pela outra. A contagem de prompts usa a mesma chave das escolhas de agrupamento.

Reprodução: salvar agrupamentos de Leite e Arroz com `Promise.all`. Ambas as promessas concluem, mas somente uma escolha permanece. Uma gravação de contagem de prompt pode disputar o mesmo registro. B40 continua reproduzível; a proteção contra erro de leitura de preferências não corrige essa concorrência.

Correção a considerar: serializar todas as mutações e a limpeza dessa chave por conta/despensa.

## F09 — P2 — Medidas equivalentes podem produzir grupos diferentes

Ponto: [`pantryProductGrouping.js:12`](../../src/domain/pantryProductGrouping.js#L12).

A chave usa diretamente a multiplicação de ponto flutuante por mil, sem normalização decimal. Apresentações equivalentes podem virar chaves diferentes, separando cards, saldos e preferências.

Reprodução: Arroz 1,001 kg gerou `arroz:mass:1000.9999999999999`; Arroz 1001 g gerou `arroz:mass:1001`. B39 continua reproduzível. Não se refere à ordenação de despensas por data ou ao desempate de compras na mesma data.

Correção a considerar: normalizar a medida com precisão definida antes de produzir a chave; conferir também a chave equivalente no repositório local.

## F10 — P2 — Resposta atrasada de notificação navega após a troca de conta

Ponto: [`RootNavigator.js:82`](../../src/navigation/RootNavigator.js#L82).

O cleanup remove o listener, mas não invalida o callback pendente de `getLastNotificationResponseAsync`. Ele mantém o ID da conta anterior em sua closure e pode navegar depois que outra conta assumiu o navegador.

Reprodução do componente original com efeitos e resposta controlados: iniciar a consulta em A, renderizar B, resolver depois a resposta da notificação de A. O navegador da sessão B recebeu a navegação para Home/Notificações com o ID da notificação de A. Não foi demonstrada exposição de produtos da conta A; o defeito reproduzido é a navegação indevida e o tratamento da resposta antiga. B43 continua reproduzível.

Correção a considerar: invalidar callbacks de efeitos anteriores e conferir a geração/conta corrente antes de navegar ou limpar a resposta.

## Próxima etapa

Investigar/corrigir primeiro F01–F03, que afetam decisões e dados. Em seguida F04 e F05, diretamente ligados à validação compartilhada solicitada. Os demais têm reproduções isoladas e podem receber correções menores. Cada correção deve ganhar uma regressão pelo caminho realmente usado pela tela; os 59 testes atuais não cobrem esses dez cenários.
