# Simuladores de Loterias

Aplicação front-end para montar jogos de loteria. Feita com HTML, CSS e TypeScript,
compilado para JavaScript pelo Vite.

## Requisitos

- Node.js 20.19 ou superior
- npm

## Executar localmente

```bash
npm install
npm run dev
```

O Vite informa o endereço local para abrir no navegador.

Também é possível abrir `index.html` com a extensão Live Server (Go Live). `index.html` é a página inicial; os simuladores estão em `lotofacil.html` e `megasena.html`.
Os arquivos em `js/` são as versões compiladas do TypeScript usadas pelo Go Live. Depois
de alterar os arquivos em `src/`, atualize-os com `npx tsc`.

## Acesso administrativo

O login fica em `admin.html`, sem link na interface pública. Depois de autenticar com a
conta administradora do Supabase, o simulador reconhece a sessão neste navegador e mostra
**Baixar histórico JSON**. A sessão é validada pelo Supabase; o PIN/senha não é gravado
pelo simulador.

Para configurar:

1. Crie um projeto Supabase no plano gratuito.
2. Crie a conta administradora em **Authentication → Users** e desative o cadastro público.
3. Copie a URL do projeto e a chave pública `anon`/publishable nas configurações de API.
4. Preencha `projectUrl`, `anonKey` e `adminEmail` em `src/AdminAuthConfig.ts`.
5. Execute `npx tsc` para atualizar os módulos usados pelo Go Live e publique o build.

A chave `anon`/publishable é pública; nunca coloque a `service_role key` ou uma senha no
código. O histórico JSON continua sendo um arquivo público do site: a autenticação
controla a exibição do botão, não restringe o acesso direto ao arquivo.

## Organização do código

- `src/main.ts` inicializa o simulador da Lotofácil.
- `src/megasena.ts` inicializa o simulador da Mega-Sena.
- `src/admin.ts` inicializa a tela de login administrativo.
- `src/AdminAuthRepository.ts` valida e mantém a sessão administrativa no Supabase.
- `src/AdminAuthConfig.ts` contém os dados públicos de configuração do Supabase.
- `src/LotteryApp.ts` coordena os simuladores com configuração própria para cada loteria.
- `src/LotteryView.ts` renderiza a interface compartilhada.
- `src/LotofacilGame.ts` implementa as regras e estatísticas da Lotofácil.
- `src/MegaSenaGame.ts` implementa as regras e estatísticas da Mega-Sena.
- `src/HistoryRepository.ts` carrega, sincroniza e exporta o histórico.
- `src/SavedGamesRepository.ts` persiste os jogos e calcula os pontos por faixa.
- `src/Types.ts` define os tipos e utilitários compartilhados.

## Histórico de resultados

A base de cada jogo fica em `data/lotofacil.json` e `data/megasena.json`. A cada
carregamento, o simulador consulta a API pública de terceiros
`loteriascaixa-api.herokuapp.com` (não é a API oficial da Caixa) e busca concursos novos.
Cada histórico sincronizado é mantido separadamente no armazenamento local do navegador.

Como o Go Live serve apenas arquivos estáticos, o navegador não pode sobrescrever o JSON
do projeto. Use **Baixar histórico JSON** e substitua o arquivo correspondente em `data/`
manualmente para persistir os novos concursos no projeto.

## Estatísticas da Mega-Sena

O volante permite escolher 6 dezenas entre 01 e 60. As faixas de soma, pares e ímpares,
repetidas do concurso anterior, primos, Fibonacci, múltiplos de 3 e dezenas entre 01 e 30
são calculadas pelos percentis 5–95% do histórico carregado. O gerador aceita apenas jogos
inéditos que atendam a essas faixas. Elas descrevem resultados passados e não preveem
resultados futuros.

## Google Search Console

O token de verificação por meta tag já está no `index.html`. Os arquivos `robots.txt` e
`sitemap.xml` apontam para as páginas públicas no GitHub Pages; ambos também são copiados
para `dist/` no build. No Search Console, adicione a propriedade de prefixo de URL
`https://fabionetst.github.io/loterias/` e envie o sitemap `sitemap.xml`.

## Gerar versão de produção

```bash
npm run build
npm run preview
```

## Funcionalidades

- Seleção manual de 15 dezenas entre 01 e 25 na Lotofácil e 6 dezenas entre 01 e 60 na Mega-Sena.
- Sugestões aleatórias que não repetem resultados históricos nem sugestões
  já exibidas durante a sessão.
- Salvamento local de jogos gerados ou selecionados manualmente; a lista é restaurada ao
  reabrir a página e mostra os acertos nas faixas de premiação de cada loteria.
- Cada jogo salvo pode ser carregado novamente no volante para visualizar ou editar as dezenas.
- Na Lotofácil, aviso visual quando o jogo completo está fora das faixas: soma 170–220, 7–9 ímpares,
  6–8 pares, 8–10 repetidas do último concurso, 9–11 dezenas de moldura, 4–7 primos,
  3–5 Fibonacci e 4–6 múltiplos de 3.
- Na Mega-Sena, análise da soma, pares e ímpares, repetidas do último concurso, primos,
  Fibonacci, múltiplos de 3 e dezenas entre 01 e 30; as faixas são calculadas pelo histórico.
- O gerador só aceita combinações que atendam às faixas estatísticas de cada loteria.
- Resumo com soma, quantidade de pares e quantidade de ímpares.
- Cópia da combinação para a área de transferência.
- Área de doação via Pix com chave aleatória copiável e QR Code.
- Atualização incremental do histórico e exportação do JSON sincronizado.
- Acesso administrativo autenticado para exibir a exportação do histórico.

As faixas são critérios estatísticos configuráveis do simulador; não preveem nem garantem
premiações.
