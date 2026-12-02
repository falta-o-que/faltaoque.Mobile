# Visão do projeto

## Compartilhamento implementado — 1º de dezembro de 2026

O app ganhou entrada por código, compartilhamento nativo de convite e gestão de participantes com os modais existentes do Figma. Backend em `../sla` recebeu as rotas de participantes e a coordenação de convites sem alterar o esquema. Mantidas permissões iguais entre participantes. 54 scripts do mobile passaram; os testes H2 não executaram no terminal por incompatibilidade do JDK. O usuário executa o servidor pela própria IDE; isso não está bloqueado pela limitação do terminal. Validação visual no aparelho e fluxo com duas contas ainda não foram confirmados para esta etapa. Detalhes em `current-state.md`.

## Integração validada em teste geral pelo usuário — 1º de dezembro de 2026

O usuário confirmou que seu teste geral abrangeu também a integração das listas com o backend, e não apenas a remoção do indicador de carregamento acima de Finalizar compra. Relatou que parece estar funcionando perfeitamente. Registrar a integração como validada nesse teste geral, sem manter a validação geral como pendência. Não houve detalhamento dos cenários exercitados; essa confirmação não comprova individualmente concorrência, rollback, falhas de rede, NFC-e repetida, histórico em outro aparelho ou testes automatizados do backend com Java 25. Nenhuma nova execução técnica ou alteração de código foi realizada nesta confirmação.


## Listas hospedadas preparadas — 1º de dezembro de 2026

O mobile passou a consultar e gravar listas/itens remotamente; o backend em `../sla` ganhou revisão calculada e conclusão transacional com compra/estoque. O usuário autorizou a migration mínima de `purchase_id` e `completed_at` e o descarte das listas locais de teste. A migration não foi aplicada nem o backend iniciado pelo agente. 52 scripts do mobile passaram; os testes do backend aguardam Java 25 (a máquina tem Java 17). Detalhes, autorização e próximos testes em `current-state.md` e `decisions.md`. Essa etapa substitui o estado anterior de listas exclusivamente locais após ativar o backend compatível.

## Integração do front e categorias redesenhadas — 1º de dezembro de 2026

Incorporadas as alterações de `origin/feature/Category` (`2e09c2e`): 11 categorias, cores, traduções e uso nos cards/Dashboard. Compras e produtos do mobile agora usam a API pessoal através de um adaptador remoto, incluindo compra manual, NFC-e, edição, exclusão lógica e saldo agregado. Os registros confirmados são projetados no cache local para listas, Dashboard e notificações. O usuário autorizou descartar os dados locais de teste; a substituição de compras/produtos ocorre somente após leitura remota completa e válida, por despensa/conta. Listas planejadas e seu estado ainda são locais.

O catálogo local passa à versão 14 trazida pela branch; nenhum esquema ou dado do banco real foi alterado pelo agente. A consulta inicial do agente ao endereço configurado recusou conexão; posteriormente, o usuário confirmou no aparelho a persistência do produto ao reabrir a despensa, consumo/reposição/edição com saldo e preço e atualização entre sessões. Também relatou lentidão geral e demora nos retornos, com causa ainda não diagnosticada; a build de desenvolvimento é somente uma hipótese. Demais cenários e limites da validação em `current-state.md`. Builds continuam a cargo do usuário.

## Continuação mais recente na API pessoal — 1º de dezembro de 2026

A cópia pessoal atual ganhou criação composta manual/fiscal, preço total exato, preservação fiscal, duplicidade por despensa e ajuste concorrente de saldo por ocorrência. O filtro JWT trata assinatura inválida com 401. Tudo usa o esquema existente; compras/produtos do mobile continuam locais e nenhuma implantação foi feita. O ajuste agregado ainda precisa ser implementado; o usuário dispensou tratamento especial de desempate entre compras do mesmo dia. Estado, testes e próxima validação HTTP/MySQL em `current-state.md`.

## Retomada vigente: versão pessoal nesta máquina — 1º de dezembro de 2026

O usuário confirmou nesta retomada que o alvo das correções levantadas na revisão da equipe é sua API pessoal em `../faltaoque.API`. A cópia encontrada nesta máquina não possui `.git`, documentação de compra manual nem os testes/rota composta registrados no handoff anterior. Não presumir que aquele código foi transportado. A primeira correção nesta cópia verifica participação na despensa ao criar/mover compra e permite editar sem mercado. Estado e verificações em `current-state.md`. A API oficial e a configuração do mobile não foram alteradas.

## Retomada mais recente — 1º de dezembro de 2026

Cadastro/login, despensas e perfil (com e-mail bloqueado) já têm integração mobile; sessão segura e renovação de JWT estão implementadas. Compras, produtos, listas e Dashboard continuam locais no mobile. O checkout irmão `../faltaoque.API` que estamos alterando é **a API pessoal, local e de teste do Miguel**, com somente dados de teste. Não representa a API oficial da equipe nem comprova atualização da hospedagem.

Nessa API pessoal foram implementados autorização por despensa, criação transacional de compra manual e contrato de preço total por ocorrência, usando o esquema existente. Nenhuma nova coluna/migration permanece e nenhuma alteração foi aplicada ao banco real. Compilação/build ficam com o usuário. Para retomar em outra máquina, começar por “Handoff para outra máquina” em `current-state.md`. O usuário já sincronizou o código da API e autorizou a sincronização desta documentação nos dois repositórios. Os registros históricos abaixo não substituem esse ponto de parada.


Última revisão: 10 de outubro de 2026. Este arquivo resume o produto e aponta para as fontes mantidas no repositório; a implementação está em `current-state.md`, decisões confirmadas em `decisions.md` e requisitos detalhados nos SDDs de `../specs/`.

## Produto

FaltaOquê? é um aplicativo mobile para gerenciar despensas, produtos e listas de compras. O sistema pretende facilitar o controle de quantidade, validade, histórico de compras e gastos de uma residência compartilhada.

O nome público, package Android, ativos de marca e créditos da equipe estão mantidos em [`app-identity.md`](app-identity.md), fonte de referência para os builds e materiais do projeto.

## Responsabilidade deste repositório

Este repositório contém exclusivamente o aplicativo mobile desenvolvido com React Native e Expo. Backend, banco de dados e versão web são responsabilidades externas. O mobile deve consumir os contratos do backend quando eles estiverem disponíveis.

## Plataformas

- Android: plataforma principal de desenvolvimento e validação física.
- iOS: plataforma suportada pelo código, mas sem dispositivo disponível no grupo para validação física antes da entrega atual.
- Web: fora do escopo.

## Fontes de verdade

Para decisões de interface, usar esta ordem:

1. Página `Alta FIdelidade` do Figma.
2. Páginas `Page Flow` e `Components` do Figma.
3. Página `StyleGuide` e biblioteca `Icons` do Figma.
4. Documentação funcional em PDF.
5. Wireframes e páginas de brainstorm como referências históricas.

Figma: https://www.figma.com/design/clwpIe4TC12SEAwf26SGo9/FaltaOqu%C3%AA----Design?node-id=500-6300

Documentação funcional de referência: `C:\Users\Miguel\Downloads\FaltaOquê_ - Documentação.pdf`.

Para desenvolvimento e retomada, use também esta ordem documental:

1. `decisions.md` para decisões posteriores confirmadas pelo usuário.
2. `../specs/integracao-e-fluxos-2026-10-05.md` para fluxos e contratos mobile definidos após o MVP, com atualizações até 10 de outubro de 2026.
3. `current-state.md` para distinguir o que foi implementado, validado e ainda precisa de verificação.
4. `../specs/milestone-2026-09-14.md` como registro do escopo original do MVP local, não como descrição completa do comportamento atual.
5. Documentos em `../architecture/`; os retratos JSON recebidos descrevem modelos, não comprovam esquema implantado nem API disponível.

## Escopo funcional geral do mobile

- Cadastro e autenticação de usuários.
- Criação e configuração local de despensas; o compartilhamento permanece desativado até a integração com o backend.
- Cadastro, edição e acompanhamento de produtos.
- Listas de compras.
- Importação de produtos por QR Code de nota fiscal.
- Histórico e dashboards.
- Integração futura com o backend da equipe.

O escopo está sendo desenvolvido primeiro com adaptadores locais substituíveis. A página de listas e as sugestões de mercado foram validadas no Android em 9 de outubro; a validação física do fluxo atual de finalização e revisão de compra está registrada em `current-state.md`. A API hospedada e o esquema de mercados ainda dependem de confirmação da equipe responsável.

## Escopo acadêmico

O ambiente poderá apoiar posteriormente a monografia, referências, diagramas, documentação técnica e apresentação do TCC. Essa frente deve permanecer separada da memória operacional de desenvolvimento enquanto não for prioridade.
