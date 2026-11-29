# Integração de compras e produtos — análise do contrato

Data: 29 de novembro de 2026.

## Escopo e evidência

O usuário pediu avançar para compras e finalizar o núcleo da despensa, deixando a restauração de sessão fora desta etapa. Foram comparados o SDD vigente, o modelo hospedado de 8 de outubro (e o SQL histórico de 1º de outubro), o código mobile, o OpenAPI consultado em https://foq.intsis.com.br/v3/api-docs e o arquivo fornecido pelo usuário em C:/Users/Miguelz/Downloads/faltaoque.API-test.zip.

Os caminhos Java abaixo são relativos a faltaoque.API-test/src/main/java/com/tcc/faltaoque/. A análise confirma comportamento do código recebido; não comprova que esse mesmo código esteja implantado. Não foram feitas requisições autenticadas, criadas contas nem gravados dados na API. A consulta pública do Swagger foi somente leitura.

## Contratos existentes

| Operação | Rota atual | Observação |
| --- | --- | --- |
| Criar compra | POST /purchases | title, location (ID obrigatório), purchaseDate, qrCodeId, pantryId; não recebe produtos nem total fiscal |
| Listar compras | GET /purchases | O serviço recebido usa findAll, sem escopo por usuário/despensa |
| Consultar compra | GET /purchases/{id} | Sem validação de participação na despensa no serviço recebido |
| Listar itens de uma compra | GET /purchases/{purchaseId}/products | Compra e seus itens; falta validar acesso à despensa |
| Criar produto | POST /products | name, quantity, contentValue, unitOfMeasure, price, brand, expirationDate, purchase, category |
| Editar produto | PUT /products/{id} | Mesmo DTO da criação; altera quantity e currentQuantity juntos |
| Excluir produto | DELETE /products/{productId} | Marca isDeleted=true; não é exclusão física |
| Categorias | GET /categories | Mapear catálogo por nome, sem presumir IDs |
| Local | POST /locations | localName, customName, cep, latitude, longitude; precisa existir antes de criar compra |

Unidades da API: GRAM, KILOGRAM, LITER, MILLILITER, correspondentes a g, kg, L, ml do mobile. Datas nos DTOs são LocalDate e aparecem no OpenAPI como date; as anotações de formatação das entidades não comprovam o formato serializado pelos DTOs em uma resposta real.

## Pontos que impedem substituir com segurança o fluxo local

### 1. Escopo por conta e despensa

Evidência: SecurityConfig libera /purchases/** e /products/** para USER e ADMIN antes dos matchers que pretendem restringir as listagens gerais a ADMIN. PurchaseService.listAllPurchases e PantryProductService.listAllProducts usam findAll. As consultas por ID, criação, edição e exclusão nesses serviços não verificam se o usuário autenticado participa da despensa. Os controllers não recebem identidade autenticada para realizar essa checagem e não há checagem nos métodos analisados.

Consequência: no código recebido, usuário autenticado pode alcançar registros fora da sua despensa. Filtrar esses dados no mobile não resolve a autorização do servidor. Não habilitar as listagens globais como fonte do app antes da correção.

Necessário: validar participação pela conta autenticada em todas as operações. Disponibilizar consulta de compras/produtos restrita à despensa autorizada. Uma possível forma é GET /pantries/{id}/purchases e GET /pantries/{id}/products; são propostas, não rotas existentes confirmadas.

### 2. Saldo e histórico são alterados juntos

Evidência: mapper/PantryProductMapper.java, método updateEntity, chama setQuantity(request.quantity()) e setCurrentQuantity(request.quantity()). O DTO PantryProductRequest não contém currentQuantity. PantryProductService.productUpdate recalcula os totais da compra após essa edição.

Consequência: reduzir estoque de 3 para 2 reescreveria a quantidade originalmente comprada como 2. Editar somente o nome enviando a quantidade comprada também reporia um saldo já consumido. Isso altera histórico, preço unitário, estimativas e Dashboard.

Necessário: separar edição de atributos, correção de compra e ajuste de saldo. Alterar apenas o saldo deve preservar quantity, price e os totais originais. O ajuste de um grupo deve ser transacional no backend e obedecer ao consumo mais antigo/aumento mais recente; atualizar ocorrências em chamadas independentes não garante consistência entre participantes. O mapper de resposta também omite isInPantry, embora o DTO/Swagger o exponha; conferir o contrato desse indicador.

### 3. Preço da API diverge do contrato anterior

Evidência: service/PurchaseService.java, updatePurchaseTotals, calcula soma de product.price * product.quantity. O mobile e o modelo de referência tratam pantry_products.price como total da ocorrência; usam price / quantity para obter preço unitário.

Exemplo: três unidades a R$ 10 resultam em price=30 no modelo mobile. Enviar esse valor literalmente faria o backend calcular R$ 90. O cálculo recebido sugere price unitário no backend, mas a regra precisa ser confirmada pela equipe antes de definir a conversão.

Necessário: confirmar e documentar se price é unitário ou total. Se for unitário, o adaptador converte explicitamente. Confirmar arredondamento quando o total não divide exatamente pela quantidade; por exemplo, três unidades por R$ 10 não podem perder um centavo por arredondamento. Não reinterpretar o campo silenciosamente.

### 4. Mercado opcional não é representável

Evidência: dto/request/PurchaseRequest.java exige location com @NotBlank; PurchaseService.createPurchase consulta LocationRepository.findById; entity/Purchase.java define location_id nullable=false. Portanto location não é um CEP e não pode ficar vazio no contrato recebido.

Consequência: a compra manual e a NFC-e do app permitem não selecionar mercado. Não é correto inventar mercado, coordenadas ou um ID para contornar a obrigação.

Necessário: aceitar localização ausente no backend ou uma decisão explícita do produto que altere a obrigatoriedade. O fluxo com mercado deve criar/resolver a entidade remota com os dados selecionados no Places, mantendo preferências locais como acordado.

### 5. Compra composta, total fiscal e repetição da nota

Evidência: criação da compra e inserção de cada produto são chamadas distintas; os serviços recebidos não oferecem operação composta transacional nem chave de idempotência. PurchaseRequest não aceita totalPrice nem lista de produtos. PurchaseService.updatePurchaseTotals deriva o total de todos os produtos. createPurchase usa PurchaseRepository.findByQrCodeId, sem pantryId, bloqueando a nota globalmente.

Consequências: falha após criar a compra pode deixar compra vazia ou apenas parte dos itens; a nota já registrada impede repetir o envio. Selecionar apenas parte da NFC-e perderia o total fiscal original, que deve ser preservado mesmo sem todos os itens no estoque. Uma mesma nota fica impedida em outra despensa, contrariando o requisito vigente.

Necessário: registrar compra e produtos atomicamente, ou um protocolo confirmado de rascunho/finalização com recuperação segura. Preservar o total original da NFC-e independentemente dos produtos selecionados. Tornar a identidade da nota única por despensa, com proteção contra concorrência no banco. Não implementar rollback por exclusão automática de compra em resultado de rede incerto, nem repetir POST automaticamente.

## Outros ajustes a confirmar

- PantryProductService.deletePurchaseProduct marca isDeleted, mas não atualiza isInPantry. updatePurchaseTotals inclui os registros retornados por findByPurchaseId, sem filtrar removidos. A preservação do histórico é desejável; não deduzir que remover do estoque deva reduzir o valor originalmente pago.
- A edição de preço recalcula qualquer compra, inclusive NFC-e ou compra com vários itens. A regra atual do mobile preserva o total original nesses casos; somente a correção manual de compra com um único produto altera o total correspondente.
- O contrato não oferece finalização de compra nem atribui isFinished/finishDate na criação. Confirmar a finalidade desses campos antes de usá-los em estoque/histórico.
- Validar limites e valores positivos no servidor: quantity é int sem restrição positiva no DTO recebido, category é int primitivo com @NotNull, e price não tem validação de obrigatoriedade/valor positivo nesse DTO.
- Validar autorização das localidades e acesso ao catálogo para a conta USER. Não criar categorias pelo mobile para compensar catálogo incompatível.

## Sequência para concluir a integração

1. Equipe de backend confirma semântica de preço/localização e entrega as correções de escopo, saldo e criação composta.
2. Conferir Swagger e versão implantada; manter a restauração de perfil fora deste escopo, conforme solicitado.
3. Implementar adaptador remoto para consulta e compra manual, mapeando categorias, unidades, preços e datas sem alterar as telas.
4. Integrar NFC-e preservando revisão, código extraído de p, duplicidade por despensa e total fiscal. Integrar edição, exclusão lógica e controles de estoque com os contratos corrigidos.
5. Atualizar cache técnico consumido pelos fluxos ainda locais, ou trocar os respectivos repositórios, para evitar totais inconsistentes nas contagens, listas, notificações e Dashboard. Não descartar dados antigos adicionais sem decisão específica.
6. Executar testes de contrato, isolamento entre contas/despensas, falha parcial, timeout com resultado incerto, concorrência de saldo e duplicidade fiscal; validar Android físico. iOS ainda sem validação física.

## Estado desta etapa

Análise concluída. A integração remota de compras/produtos não foi ativada, e nenhum fluxo local foi substituído. Os bloqueios acima são do contrato/código recebido e exigem confirmação ou correção externa. Não foram executados testes de implementação mobile porque esta etapa alterou somente documentação.

## Esclarecimentos posteriores do usuário

O usuário confirmou os campos de produto: `is_in_pantry` inicia como `true` e passa a `false` quando `current_quantity` chega a zero; `expiration_date` é a data de validade; `finish_date` é a data em que o saldo chegou a zero; `is_deleted` passa a `true` quando o usuário exclui o produto. Saldo zero não implica exclusão lógica. Essa definição de `finish_date` é do produto e não esclarece, por si só, `purchases.is_finished` ou `purchases.finish_date`. A regra para atualizar/limpar `finish_date` e reativar `is_in_pantry` após repor um produto zerado ainda não foi explicitada nesta confirmação.

A exclusão lógica via isDeleted está de acordo com o requisito e não é, por si só, um defeito. Para produtos, verificar o retorno de isInPantry pelo mapper e a atualização consistente dos indicadores e da data de esgotamento. A adaptação de preço unitário/total pode ser feita no mobile, com atenção ao arredondamento; não constitui isoladamente uma correção obrigatória do backend. O mobile também pode filtrar a apresentação por conta/despensa, mas a autorização do servidor permanece necessária.
