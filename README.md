# Lotofácil

Aplicação front-end para montar jogos da Lotofácil. Feita com HTML, CSS e TypeScript, compilado para JavaScript pelo Vite.

## Requisitos

- Node.js 20.19 ou superior
- npm

## Executar localmente

```bash
npm install
npm run dev
```

O Vite informa o endereço local para abrir no navegador.

Também é possível abrir `index.html` com a extensão Live Server (Go Live). O arquivo
`index.html` é a página inicial e o simulador está em `lotofacil.html`. O arquivo
`js/main.js` é a versão compilada do TypeScript usada pelo simulador. Depois de alterar
os arquivos em `src/`, atualize-o com `npx tsc`.

## Organização do código

- `src/main.ts` inicializa a aplicação.
- `src/LotofacilApp.ts` coordena as ações e conecta as demais classes.
- `src/LotofacilGame.ts` cuida da seleção, análise estatística e geração de combinações.
- `src/HistoryRepository.ts` carrega, sincroniza e exporta o histórico.
- `src/SavedGamesRepository.ts` persiste os jogos e calcula os pontos por faixa.
- `src/LotofacilView.ts` cria e atualiza os elementos da interface.
- `src/Types.ts` define os tipos e utilitários compartilhados.

## Histórico de resultados

A base completa fica em `data/lotofacil.json`. A cada carregamento, o app consulta a API
pública de terceiros `loteriascaixa-api.herokuapp.com` (não é a API oficial da Caixa) e
busca concursos que ainda não estejam na base. O histórico sincronizado é mantido no
armazenamento local do navegador.

Como o Go Live serve apenas arquivos estáticos, o navegador não pode sobrescrever o JSON
do projeto. Use **Baixar histórico JSON** e substitua `data/lotofacil.json` manualmente
para persistir os novos concursos no projeto.

## Gerar versão de produção

```bash
npm run build
npm run preview
```

## Funcionalidades

- Seleção manual de até 15 dezenas entre 01 e 25.
- Sugestões aleatórias de 15 dezenas que não repetem resultados históricos nem sugestões
  já exibidas durante a sessão.
- Salvamento local de jogos gerados ou selecionados manualmente; a lista é restaurada ao
  reabrir a página e mostra quantas vezes cada jogo fez 11, 12, 13, 14 e 15 pontos no histórico.
- Cada jogo salvo pode ser carregado novamente no volante para visualizar ou editar as dezenas.
- Aviso visual quando o jogo completo está fora das faixas: soma 170–220, 7–9 ímpares,
  6–8 pares, 8–10 repetidas do último concurso, 9–11 dezenas de moldura, 4–7 primos,
  3–5 Fibonacci e 4–6 múltiplos de 3.
- O gerador só aceita combinações que atendam a todas essas faixas.
- Resumo com soma, quantidade de pares e quantidade de ímpares.
- Cópia da combinação para a área de transferência.
- Área de doação via Pix com chave aleatória copiável e QR Code.
- Atualização incremental do histórico e exportação do JSON sincronizado.

As faixas são critérios estatísticos configuráveis do simulador; não preveem nem garantem
premiações.
