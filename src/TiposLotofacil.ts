// ==========================================================================
// CONTRATOS DE DADOS (Interfaces e Tipos do TypeScript)
// ==========================================================================

export interface ConcursoLotofacil {
    concurso: number;   // Número oficial do sorteio (ex: 3851)
    data: string;       // Data do sorteio em texto (ex: "10/12/2026")
    dezenas: number[];  // Lista ordenada com os 15 números sorteados (de 1 a 25)
}

export type StatusSincronizacao = 'atualizado' | 'sincronizado' | 'offline';

export interface ResultadoCarga {
    ultimoConcurso: ConcursoLotofacil | null;
    totalConcursos: number;
    novosAdicionados: number;
    status: StatusSincronizacao;
}

// Estado (ligado/desligado) de cada chave de filtro escolhida pelo usuário
export interface ConfiguracaoFiltros {
    equilibrioParImpar: boolean;      // 7 a 9 ímpares
    repetidasUltimoConcurso: boolean; // 8 a 10 repetidas do último sorteio
    somaDezenas: boolean;             // Soma total entre 170 e 220
    molduraVolante: boolean;          // 9 a 11 dezenas nas bordas do volante
    numerosPrimos: boolean;           // 4 a 7 números primos
    sequenciaFibonacci: boolean;      // 3 a 5 números de Fibonacci
    multiplosDeTres: boolean;         // 4 a 6 múltiplos de 3
    priorizarQuentes: boolean;        // Dá peso maior às dezenas mais sorteadas
    priorizarAtrasadas: boolean;      // Dá peso maior às dezenas mais atrasadas
}

// Estatísticas calculadas tanto para jogos gerados quanto para dezenas clicadas pelo usuário
export interface EstatisticasJogo {
    impares: number;
    pares: number;
    soma: number;
    repetidasAnterior: number;
    naMoldura: number;
    primos: number;
    fibonacci: number;
    multiplosDe3: number;
    jaFez15Pontos: boolean; // Indica se a combinação já saiu com 15 acertos no histórico
}

// Resposta completa devolvida pelo GeradorLotofacil para a interface
export interface ResultadoGeracao {
    sucesso: boolean;
    dezenas: number[];
    estatisticas?: EstatisticasJogo;
    mensagemErro?: string;
}