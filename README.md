# Gerador Lotofácil

Aplicação web estática (*front-end only*) desenvolvida em **TypeScript**, **HTML5** e **CSS3 modular** para geração inteligente, conferência e análise estatística em tempo real de combinações da Lotofácil.

O sistema opera com base histórica local (`data/lotofacil.json`), sincronização incremental automática com APIs públicas de loterias (com *fallback* offline via `localStorage`) e validação obrigatória contra repetições de 15 pontos já sorteados.

---

## Funcionalidades Principais

* **Volante Interativo (01 a 25):**
  * Seleção manual de até 15 dezenas com contador em tempo real (`X/15`) e botão **Limpar**.
  * Exibição das 15 dezenas escolhidas ou geradas em grade simétrica `5×3`.
* **Análise Estatística e Alertas Visuais em Tempo Real:**
  * Calcula instantaneamente ímpares/pares, soma total, repetidas do último concurso, moldura, primos, Fibonacci e múltiplos de 3.
  * Ao completar **15 dezenas**, qualquer indicador fora da faixa estatística ideal — ou caso a combinação já tenha feito 15 acertos no histórico — é destacado em **vermelho** no painel de resumo.
* **Gerador Configurável (Aleatório ou Filtrado):**
  * **Modo Aleatório Puro:** Com todas as chaves desmarcadas, sorteia jogos totalmente aleatórios garantindo apenas o ineditismo de 15 pontos.
  * **Chaves Individuais + Chave Mestre (*Marcar / Desmarcar todos*):**
    * **Equilíbrio Pares / Ímpares:** `7 a 9` dezenas ímpares.
    * **Repetidas do Concurso Anterior:** `8 a 10` dezenas presentes no último sorteio.
    * **Soma das Dezenas:** total entre `170 e 220`.
    * **Moldura do Volante:** `9 a 11` dezenas nas bordas do volante 5×5 (`01..05, 06, 10, 11, 15, 16, 20, 21..25`).
    * **Números Primos:** `4 a 7` dezenas (`02, 03, 05, 07, 11, 13, 17, 19, 23`).
    * **Sequência de Fibonacci:** `3 a 5` dezenas (`01, 02, 03, 05, 08, 13, 21`).
    * **Múltiplos de 3:** `4 a 6` dezenas (`03, 06, 09, 12, 15, 18, 21, 24`).
    * **Priorizar Dezenas Quentes:** aumenta o peso das dezenas mais sorteadas nos últimos 20 concursos.
    * **Priorizar Dezenas Atrasadas:** aumenta o peso das dezenas há mais concursos sem aparecer.
* **Regra Obrigatória de Ineditismo:** Nenhuma combinação gerada automaticamente pode repetir um jogo que já tenha acertado 15 pontos no histórico oficial.
* **Sincronização Híbrida e Modo Administrador:**
  * Busca automaticamente concursos mais recentes nas APIs públicas e guarda os extras no `localStorage`.
  * Ao acessar com `?modo=admin2026`, habilita discretamente no rodapé o botão **Baixar JSON atualizado** para manter o arquivo `data/lotofacil.json` sincronizado no repositório.

---

## Estrutura de Pastas

```text
lotofacil/
├── index.html                    # Estrutura semântica da interface
├── tsconfig.json                 # Configuração do compilador TypeScript (ES2022)
├── README.md                     # Documentação técnica e diagramas UML
├── .gitignore                    # Arquivos ignorados pelo Git
├── css/
│   ├── style.css                 # Ponto de entrada CSS (@import)
│   ├── base.css                  # Variáveis (:root), reset, tipografia e rodapé
│   ├── volante.css               # Cartão principal, contador e grade interativa 5x5
│   └── controles.css             # Painel de filtros, botão Gerar e grade 5x3 de resultado
├── data/
│   └── lotofacil.json            # Base histórica oficial de concursos
├── src/
│   ├── TiposLotofacil.ts         # Contratos de dados (Interfaces e Types)
│   ├── SincronizadorLotofacil.ts # Consumo de APIs públicas com timeout e Adapter
│   ├── RepositorioLotofacil.ts   # Mesclagem JSON + localStorage + exportação
│   ├── GeradorLotofacil.ts       # Motor estatístico, roleta ponderada e validação
│   └── AppLotofacil.ts           # Controlador da interface e eventos do DOM
└── js/                           # Código JavaScript compilado pelo tsc (ES Modules)
```

---

## Arquitetura e Fluxos (UML)

### 1. Diagrama de Classes

```mermaid
classDiagram
    class AppLotofacil {
        -limiteSelecao: number
        -selecionadas: Set~number~
        -repositorio: RepositorioLotofacil
        -gerador: GeradorLotofacil
        +iniciar() Promise~void~
        -registrarEventos() void
        -atualizarInterfaceSelecaoManual() void
        -exibirResultado(dezenas, stats) void
    }

    class RepositorioLotofacil {
        -concursos: ConcursoLotofacil[]
        -sincronizador: SincronizadorLotofacil
        +inicializar() Promise~ResultadoCarga~
        +getTodos() ConcursoLotofacil[]
        +getUltimoConcurso() ConcursoLotofacil
        +exportarJsonAtualizado() void
    }

    class SincronizadorLotofacil {
        -timeoutMs: number
        -provedores: ProvedorApi[]
        +buscarNovosConcursos(ultimoLocal) Promise~ConcursoLotofacil[]~
        -normalizarResposta(bruto) ConcursoLotofacil
    }

    class GeradorLotofacil {
        -limiteTentativas: number
        +gerar(historico, filtros) ResultadoGeracao
        +analisarDezenas(dezenas, historico) EstatisticasJogo
        -calcularPesosDezenas(historico, filtros) Map
        -jaFez15Pontos(jogo, historico) boolean
    }

    AppLotofacil *-- RepositorioLotofacil : gerencia dados
    AppLotofacil *-- GeradorLotofacil : solicita cálculos
    RepositorioLotofacil *-- SincronizadorLotofacil : busca novidades
```

### 2. Diagrama de Sequência

```mermaid
sequenceDiagram
    actor Usuario as Usuário
    participant App as AppLotofacil
    participant Repo as RepositorioLotofacil
    participant Sync as SincronizadorLotofacil
    participant Ger as GeradorLotofacil

    Note over App,Sync: 1. Inicialização do Sistema
    Usuario->>App: Abre index.html
    App->>App: verificarAcessoAdmin()
    App->>Repo: inicializar()
    Repo->>Repo: Carrega data/lotofacil.json + localStorage
    Repo->>Sync: buscarNovosConcursos(ultimoLocal)
    Sync-->>Repo: Retorna sorteios novos (ou sinaliza offline)
    Repo-->>App: ResultadoCarga (último concurso + status)
    App-->>Usuario: Atualiza rodapé (e libera botão JSON se admin)

    Note over Usuario,Ger: 2. Fluxo de Geração Automática
    Usuario->>App: Marca filtros e clica em "Gerar"
    App->>Ger: gerar(historico, filtrosAtivos)
    loop Até 15.000 tentativas
        Ger->>Ger: sortear15ComPesos()
        Ger->>Ger: analisarDezenas() + valida filtros + jaFez15Pontos()
    end
    Ger-->>App: ResultadoGeracao (15 dezenas + estatísticas)
    App-->>Usuario: Acende volante 5x5 e exibe grade 5x3 + resumo

    Note over Usuario,Ger: 3. Fluxo de Seleção Manual no Volante
    Usuario->>App: Clica nas bolas (01 a 25)
    App->>Ger: analisarDezenas(selecionadas, historico)
    Ger-->>App: EstatisticasJogo
    App-->>Usuario: Atualiza contadores (em vermelho se 15/15 fora do padrão)
```

### 3. Fluxograma do Algoritmo de Geração

```mermaid
flowchart TD
    A([Início: Clicou em Gerar]) --> B[Lê estado das chaves de filtro]
    B --> C[Calcula pesos das 25 dezenas<br/>Base 1.0 + Quentes + Atrasadas]
    C --> D{Tentativas <= 15.000?}
    D -- Não --> E([Retorna erro: Combinação muito restrita])
    D -- Sim --> F[Sorteia 15 dezenas únicas<br/>via Roleta Ponderada]
    F --> G[Calcula estatísticas do jogo candidato]
    G --> H{Atende a todos os<br/>filtros opcionais ativos?}
    H -- Não --> D
    H -- Sim --> I{Combinação já fez<br/>15 pontos no histórico?}
    I -- Sim --> D
    I -- Não --> J([Retorna Sucesso: 15 Dezenas + Estatísticas])
```

---

## Como Executar e Publicar

### 1. Compilar o TypeScript localmente
Na raiz do projeto, execute o compilador para gerar os módulos na pasta `js/`:
```bash
tsc
```
*(Para