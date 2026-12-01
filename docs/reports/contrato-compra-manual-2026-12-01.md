# Revisão do backend local e proposta de compra manual

Data: 1º de dezembro de 2026.

## Restrição posterior confirmada

O usuário determinou o uso exclusivo do esquema existente, sem alterações no banco. As sugestões abaixo de identificador persistido, unicidade nova ou migrations são históricas e não autorizadas. As colunas de operação/hash e migrations criadas pelo agente foram retiradas, sem aplicação no banco real. O estado implementado está em current-state.md: criação composta transacional, sem garantia de deduplicação de reenvios manuais. Mercado opcional depende da nulabilidade já existente no banco real; não haverá alteração automática. Compilação/build ficam com o usuário.


## Escopo e estado observado

Revisado o checkout irmão `../faltaoque.API`, commit `53532d6`, incluindo as alterações humanas existentes em `Purchase.java` e `V1__create_initial_schema.sql`. Nenhum arquivo do backend foi alterado. Esta revisão é estática: não confirma implantação, execução do servidor ou estado do banco.

O primeiro incremento proposto é consultar produtos de uma despensa e registrar uma compra manual com seus produtos atomicamente. O mobile atual cria uma compra por adição manual em `src/services/productService.js`; a interface pode continuar usando esse serviço, com adaptação no repositório.

## Bloqueios confirmados no código atual

| Ponto | Evidência no backend | Consequência |
| --- | --- | --- |
| Autorização | `PurchaseService` e `PantryProductService` não recebem identidade nem verificam participação; listagens usam `findAll`. `SecurityConfig` permite `/purchases/**` e `/products/**` antes das regras ADMIN. | Filtrar no app não protege dados de outra conta. |
| Mercado opcional incompleto | Entidade e V1 já permitem nulo, mas `PurchaseRequest.location` tem `@NotBlank`; serviço sempre chama `findById`; mapper usa `location.getId()`. | Compra sem mercado continua falhando. |
| Gravação parcial | `POST /purchases` não recebe itens; `addProduct` grava produto e recalcula compra em etapas separadas, sem transação de serviço. | Falhas podem deixar compra vazia ou totais inconsistentes. |
| Histórico e saldo | `PantryProductMapper.updateEntity` redefine `quantity` e `currentQuantity` com o mesmo valor. | Editar pode repor estoque e sobrescrever quantidade comprada. |
| Preço | `updatePurchaseTotals` multiplica `price` por `quantity`; o SDD usa `price` como total da ocorrência. | Conversão literal do mobile multiplica o total novamente. |
| Resposta | `PantryProductMapper.toResponse` não preenche `isInPantry`. | Indicador não representa o estado persistido. |
| Histórico removível | `deleteById` exclui a compra; `productUpdate` pode trocar sua compra e recalcula totais indiscriminadamente. | Contraria preservação do histórico e do total fiscal. |

Já existe uma verificação reutilizável de participação em `PantryService.findPantryForUserOrThrow`. O backend tem apenas o teste de contexto encontrado em `src/test`; os fluxos acima precisam de cobertura específica.

## Contrato proposto para implementação

As rotas e campos abaixo são propostas, ainda não implementadas ou confirmadas em Swagger.

- `GET /pantries/{pantryId}/products`: autenticar e verificar participação; retornar ocorrências com ID, compra, quantidade comprada, saldo, preço total, categoria, medida, marca, datas e indicadores. A apresentação exclui removidos, mas o histórico preserva seus registros. Saldo zero continua representável.
- `POST /pantries/{pantryId}/purchases/manual`: autenticar, verificar participação e validar todos os itens antes de gravar compra e produtos numa única transação. Não aceitar troca de despensa por um item do corpo.
- Corpo: `title`, `purchaseDate` em `YYYY-MM-DD`, `location` opcional com ID remoto e `items` não vazio. Cada item contém `name`, `quantity` inteira positiva, `totalPrice` monetário positivo com até dois decimais, `category` do catálogo e, opcionalmente, `brand`, `contentValue`, `unitOfMeasure` e `expirationDate`. Medida e unidade devem ser consistentes. A categoria do exemplo não deve ser fixada no app.
- Usar `totalPrice` explicitamente no novo DTO para evitar ambiguidade com o contrato antigo. Proposta: persistir o total da ocorrência em `price`, conforme SDD, e somar os totais para a compra manual. Antes dessa mudança, revisar todos os consumidores de `price` no backend para evitar contratos mistos. Três unidades por R$ 10 devem continuar totalizando R$ 10, sem arredondar o preço unitário na persistência.
- Retorno `201`: compra confirmada e ocorrências criadas, com IDs remotos, `quantity == currentQuantity`, `isInPantry=true`, `isDeleted=false` e `finishDate=null`. Total da compra calculado no servidor; `location=null` deve ser serializável.
- Erros: `400` para corpo inválido, `401` sem autenticação válida, `403` sem participação e `404` para referência inexistente. Nenhum desses erros pode deixar registros parciais.
- Não repetir POST automaticamente após timeout. Para recuperação segura, propor um identificador de operação persistido com unicidade por despensa: mesma operação e mesmo conteúdo devolvem a compra original; conteúdo diferente gera conflito. O protocolo e a migration devem ser implementados/testados juntos antes de habilitar retentativa no app.

Não alterar o significado de `price` em rotas existentes silenciosamente. Se a equipe mantiver preço unitário nessas rotas, o adaptador e o contrato novo precisam distinguir os formatos, preservando o total exato.

## Sequência de implementação e aceite

1. Corrigir autorização de compras/produtos em todas as rotas existentes, incluindo acesso por ID, filtros, exclusão, criação e movimentação entre compras. Criar consultas por despensa e corrigir a ordem das regras de segurança.
2. Completar mercado opcional em DTO, serviço e mapper. Não editar novamente V1 automaticamente: conferir se foi aplicada e preparar migration incremental para bancos existentes; mudança em V1 não atualiza banco já migrado e pode divergir do checksum registrado.
3. Implementar criação composta, contrato monetário e testes de transação. Não integrar o app por uma sequência de POSTs de produto.
4. Adicionar adaptador remoto no mobile com catálogo de categorias e unidades, datas e sessão; preservar a interface de serviços. Definir como listas e Dashboard ainda locais receberão esses dados antes de ativar a troca, evitando duas fontes de verdade.
5. Validar duas contas e despensas, compra sem mercado/com mercado, item inválido entre válidos, falha de persistência, total de R$ 10 para três unidades e resposta perdida após confirmação. Validar no Android pelo usuário.

Edição/consumo vêm depois: precisam de operação de saldo separada, concorrência, consumo por antiguidade e regra explícita para reativar produto zerado/limpar `finishDate`. NFC-e e checkout de listas permanecem no incremento seguinte, com total fiscal e duplicidade por despensa.

## Verificação desta revisão

Somente leitura de código e documentação; não foram executados testes de implementação nem chamadas com gravação. Sem build/bundle mobile ou teste físico Android/iOS. Alterações humanas do backend preservadas; nenhum commit/push.
