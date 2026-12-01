# Revisão do backend da equipe — 1º de dezembro de 2026

## Fonte e alcance

Revisão estática de `faltaoque.API-develop.zip`, recebido do usuário, e comparação com o OpenAPI consultado em `http://10.105.80.138:8080/v3/api-docs`. Os caminhos abaixo são internos ao ZIP, sob `src/main/java/com/tcc/faltaoque/`. A correspondência das rotas não comprova que todo o código do ZIP esteja implantado. Não foram feitas gravações na API, execução do backend, build ou consulta ao banco real.

O direcionamento atual é tentar integrar o backend da equipe. As implementações no checkout irmão do backend próprio são históricas e não devem ser presumidas disponíveis neste servidor.

## Melhorias confirmadas no código

- `PurchaseRepository` restringe consultas de compras por usuário participante e oferece consulta por despensa. `PantryProductService` verifica acesso à compra/produto nas operações analisadas.
- `PantryProductMapper.updateEntity` recebe separadamente `quantity` e `currentQuantity`; a criação inicia o saldo com a quantidade comprada.
- Criação de compra aceita localização ausente no DTO, serviço e mapper. A entidade e o SQL V1 fornecidos também permitem nulo; isso não confirma o esquema implantado. A edição ainda busca localização mesmo quando ausente.

## Bloqueios e divergências

1. **Autorização na criação e mudança de despensa.** `PurchaseService.createPurchase` recebe o e-mail, mas busca a despensa somente por ID. Um usuário autenticado que conheça o ID pode criar compra em despensa da qual não participa. `purchaseUpdate` valida a compra de origem, mas busca a despensa de destino somente por ID. Verificar participação também no destino; o repositório já oferece `existsByIdAndUsers_Email`.
2. **Gravação parcial.** `POST /purchases` cria a compra; cada `POST /products` grava um item em outra transação. Falha no segundo item pode deixar compra e primeiro item persistidos. Não há rota composta nos controllers analisados. Não repetir automaticamente após timeout nem apagar a compra como compensação presumidamente segura.
3. **Preço e total exato.** `PurchaseService.updatePurchaseTotals` soma `price * quantity`, portanto o preço tem semântica unitária nessa API. `PantryProduct.price` e o SQL usam duas casas decimais. Três unidades por R$ 10 não têm preço unitário representável nesse formato: R$ 3,33 resulta em R$ 9,99. `PurchaseRequest` não recebe total fiscal, e a atualização dos produtos recalcula o total da compra. Não converter silenciosamente o total do mobile com perda de centavos nem supor preservação do total de NFC-e.
4. **Duplicidade fiscal global.** `createPurchase` usa `findByQrCodeId`, sem despensa. Isso impede importar a mesma nota em outra despensa, contrariando o SDD. A verificação prévia também não prova proteção contra duas requisições concorrentes.
5. **Reposição e consumo concorrente.** O mapper marca `isInPantry=false` e preenche `finishDate` quando o saldo é zero; não reativa nem limpa a data quando o saldo volta a ser positivo. `PUT /products/{id}` substitui valores absolutos, sem protocolo visível de consumo agregado atômico ou proteção contra perda de atualização entre participantes. O front sozinho não garante consistência concorrente.

## Encaminhamento

As consultas autenticadas permitem preparar o mapeamento remoto. A ativação de escrita depende de resolver autorização, operação composta, total exato e regras de estoque/NFC-e com a equipe, mantendo a restrição de usar o banco existente. Uma integração parcial de leitura também precisa definir como conviverá com listas e Dashboard ainda locais antes de substituir os serviços atuais.

Nenhum código de execução do mobile ou backend foi alterado nesta revisão. Testes comportamentais e validação física Android/iOS não foram executados, pois esta etapa foi documental e estática.
