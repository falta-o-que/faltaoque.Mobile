# Validação compartilhada — 2 de dezembro de 2026

## Ambiente observado

- Mobile: `feature/APITest`, `28332c6`, árvore limpa antes deste registro.
- API: checkout `../sla`, `develop`, `e98a795`, árvore limpa.
- HEADs coincidem com as referências locais de `origin`; sem fetch nesta rodada.
- API na nuvem conforme Miguel; ele confirmou posteriormente que as correções de perfil/e-mail já foram implantadas. Hash implantado não verificado pelo agente.
- Aparelhos, sistemas, versão do app efetivamente carregada e latência: aguardando relato. Contas identificadas apenas como A e B; não registrar credenciais, tokens ou códigos de convite.

## Lista de compras compartilhada

A implementação consulta revisões a cada seis segundos após o ciclo anterior, com a tela em foco e o app ativo. Rede e processamento acrescentam tempo; observar até 20 segundos é uma janela inicial de diagnóstico, não um prazo garantido. Durante edição, operação, exclusão, histórico ou sugestões, a consulta automática pausa. A revisão pode rejeitar gravações concorrentes; não há fusão automática garantida.

Executar por etapas; diante de falha, registrar e investigar antes de mudar código ou continuar com gravações que dificultem reproduzi-la.

| Etapa | Procedimento e critério | Resultado físico nesta rodada |
| --- | --- | --- |
| 1. Marcar e desmarcar | A e B abrem a mesma despensa/lista expandida, com ao menos dois itens e sem modais. A marca um item e aguarda B receber; A desmarca e aguarda. Repetir de B para A, sem atualização manual. Registrar as quatro alterações e tempos. | Solicitado; aguardando relato. |
| 2. Alterações próximas | Com estados iguais, A marca um item e B marca outro quase ao mesmo tempo. Registrar se ambas persistem ou se aparece aviso de conflito; após observar, atualizar se solicitado pelo aviso e conferir convergência. Repetir com alterações opostas no mesmo item, anotando a sequência. Nenhuma alteração confirmada deve desaparecer silenciosamente. | Pendente. |
| 3. Edição aberta | B abre a edição de um item e altera um campo sem salvar; A marca outro item. Observar se o rascunho de B permanece intacto durante 20 s. Cancelar a edição em B e observar a retomada automática. Repetir e tentar salvar após mudança de A, registrando sucesso ou conflito e preservação do estado remoto. | Pendente. |
| 4. Troca de tela e segundo plano | B sai da tela de listas; A altera um item. B volta e confere a leitura. Repetir deixando B em segundo plano e retornando ao app. Não exigir consultas enquanto a tela está fora de foco ou o app inativo. | Pendente. |
| 5. Reconexão | Deixar ambos iguais. Desconectar B; A altera um item. Conferir o bloqueio de conexão previsto no app. Reconectar B e observar atualização sem puxar manualmente. Não reenviar gravações de resultado incerto; relatar mensagem, tempo e estado final. | Pendente. |

## Contagem de listas nos cards das despensas compartilhadas

Contar listas ativas, excluindo as concluídas do histórico. Home e Despensas consultam a API ao carregar/atualizar; os cards não têm o ciclo automático da tela de listas. Traço durante carregamento ou contagem indisponível não equivale a zero.

| Etapa | Procedimento e critério | Resultado físico nesta rodada |
| --- | --- | --- |
| Contagem inicial | Antes de abrir listas em B, carregar Home e Despensas nas duas contas e comparar o card com o número real de listas ativas. Registrar valor e eventual traço persistente. | Pendente. |
| Mudança por outra conta | Em uma despensa de teste, A cria uma lista temporária. B volta a Home/Despensas ou usa a atualização dessas telas: a contagem deve aumentar em um sem precisar abrir a lista. Remover somente a lista temporária e repetir: deve diminuir em um. | Pendente. |

## Cancelamento de convite

Teste individual após a lista compartilhada: com A e B participantes, gerar convite e cancelar com confirmação. Ambos devem continuar acessando produtos/listas e o convite cancelado não deve permitir nova entrada. Para conferir a rejeição com duas contas, após validar a permanência de acesso, B pode sair e tentar entrar com o código cancelado; a saída também invalida convites, portanto esse último teste isoladamente não comprova a revogação anterior. Registrar essa limitação; não afirmar rejeição isolada do cancelamento sem uma tentativa independente.

Resultado: pendente. Geração de convite, entrada e visualização já funcionaram no teste anterior relatado por Miguel, sem detalhes de aparelhos/cenários.

## Saída da despensa

Com duas contas participantes e um convite vigente, B sai pela ação própria e confirma. A permanece com acesso; B perde acesso à despensa e o convite anterior não permite voltar. Novo convite de A permite a reentrada de B. Conferir que o último participante não recebe opção de sair.

Resultado: pendente.

## Remoção de participante

Após reentrada de B e com novo convite vigente, A remove B e confirma. A permanece com acesso; B perde acesso ao recarregar/tentar consultar a despensa e não volta com o convite anterior. Gerar novo convite se necessário para restaurar o cenário. Não representa banimento permanente.

Resultado: pendente.

## Verificações locais

Passaram nesta retomada: `node tests/remote-grocery.cjs`, `node tests/grocery-list-refresh.cjs`, `node tests/grocery-list-count.cjs`, `node tests/pantry-loading-state.cjs` e `node tests/pantry-remote-service.cjs`. São testes locais com simulações; não validam o ciclo completo nos aparelhos nem a versão implantada.

Miguel confirmou novamente grande melhora ao adicionar, remover e ajustar quantidades de produtos. Não houve medição. Ordenação de despensas por data adiada por decisão dele. Nenhum código de execução alterado, build, commit, push ou deploy nesta rodada; Android/iOS físicos ainda sem relato desta rodada.
