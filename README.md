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

- `src/main.ts` inicializa a aplicação.
- `src/admin.ts` inicializa a tela de login administrativo.
- `src/AdminAuthRepository.ts` valida e mantém a sessão administrativa no Supabase.
- `src/AdminAuthConfig.ts` contém os dados públicos de configuração do Supabase.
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
- Acesso administrativo autenticado para exibir a exportação do histórico.

As faixas são critérios estatísticos configuráveis do simulador; não preveem nem garantem
premiações.
