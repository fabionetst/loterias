import {
    ConcursoLotofacil,
    ConfiguracaoFiltros,
    EstatisticasJogo,
    ResultadoGeracao
} from './TiposLotofacil.js';

export class GeradorLotofacil {
    // Regras fixas do volante da Lotofácil
    private readonly totalDezenasVolante = 25;
    private readonly quantidadePorJogo = 15;
    private readonly limiteTentativas = 15000;

    // Conjuntos matemáticos constantes (Set permite consulta instantânea com .has())
    private readonly conjuntoMoldura = new Set([1, 2, 3, 4, 5, 6, 10, 11, 15, 16, 20, 21, 22, 23, 24, 25]);
    private readonly conjuntoPrimos = new Set([2, 3, 5, 7, 11, 13, 17, 19, 23]);
    private readonly conjuntoFibonacci = new Set([1, 2, 3, 5, 8, 13, 21]);
    private readonly conjuntoMultiplos3 = new Set([3, 6, 9, 12, 15, 18, 21, 24]);

    // Gera combinação automática respeitando chaves ativas e a regra obrigatória de 15 pts inéditos
    public gerar(historico: ConcursoLotofacil[], filtros: ConfiguracaoFiltros): ResultadoGeracao {
        const pesos = this.calcularPesosDezenas(historico, filtros);

        for (let tentativa = 1; tentativa <= this.limiteTentativas; tentativa++) {
            const jogoCandidato = this.sortear15ComPesos(pesos);
            const stats = this.analisarDezenas(jogoCandidato, historico);

            // 1. Verifica todas as chaves opcionais que o usuário ativou
            if (!this.atendeFiltrosAtivos(stats, filtros, historico.length > 0)) {
                continue;
            }

            // 2. REGRA OBRIGATÓRIA: nunca permite gerar um jogo que já fez 15 pontos
            if (stats.jaFez15Pontos) {
                continue;
            }

            return {
                sucesso: true,
                dezenas: jogoCandidato,
                estatisticas: stats
            };
        }

        return {
            sucesso: false,
            dezenas: [],
            mensagemErro: 'Combinação muito restrita. Desmarque algum filtro e tente novamente.'
        };
    }

    // Método público que calcula todas as estatísticas de qualquer conjunto de dezenas (manual ou gerado)
    public analisarDezenas(dezenas: number[], historico: ConcursoLotofacil[]): EstatisticasJogo {
        const ordenadas = [...dezenas].sort((a, b) => a - b);
        const ultimoConcurso = historico.length > 0 ? historico[historico.length - 1].dezenas : [];

        let impares = 0;
        let soma = 0;
        let repetidasAnterior = 0;
        let naMoldura = 0;
        let primos = 0;
        let fibonacci = 0;
        let multiplosDe3 = 0;

        for (const dezena of ordenadas) {
            if (dezena % 2 !== 0) impares++;
            soma += dezena;
            if (ultimoConcurso.includes(dezena)) repetidasAnterior++;
            if (this.conjuntoMoldura.has(dezena)) naMoldura++;
            if (this.conjuntoPrimos.has(dezena)) primos++;
            if (this.conjuntoFibonacci.has(dezena)) fibonacci++;
            if (this.conjuntoMultiplos3.has(dezena)) multiplosDe3++;
        }

        // Só verifica 15 pontos se o usuário tiver selecionado exatamente 15 dezenas
        const jaFez15 =
            ordenadas.length === this.quantidadePorJogo &&
            historico.length > 0 &&
            this.jaFez15Pontos(ordenadas, historico);

        return {
            impares,
            pares: ordenadas.length - impares,
            soma,
            repetidasAnterior,
            naMoldura,
            primos,
            fibonacci,
            multiplosDe3,
            jaFez15Pontos: jaFez15
        };
    }

    // Calcula o peso de cada número (1 a 25) conforme chaves de quentes e atrasadas
    private calcularPesosDezenas(
        historico: ConcursoLotofacil[],
        filtros: ConfiguracaoFiltros
    ): Map<number, number> {
        const pesos = new Map<number, number>();

        for (let n = 1; n <= this.totalDezenasVolante; n++) {
            pesos.set(n, 1.0);
        }

        if (historico.length === 0) return pesos;

        if (filtros.priorizarQuentes) {
            const ultimos20 = historico.slice(-20);
            const frequencia = new Map<number, number>();

            for (const sorteio of ultimos20) {
                for (const dezena of sorteio.dezenas) {
                    frequencia.set(dezena, (frequencia.get(dezena) ?? 0) + 1);
                }
            }

            for (let n = 1; n <= this.totalDezenasVolante; n++) {
                const qtdAparicoes = frequencia.get(n) ?? 0;
                const pesoAtual = pesos.get(n) ?? 1.0;
                pesos.set(n, pesoAtual + qtdAparicoes * 0.15);
            }
        }

        if (filtros.priorizarAtrasadas) {
            for (let n = 1; n <= this.totalDezenasVolante; n++) {
                let atraso = 0;

                for (let i = historico.length - 1; i >= 0; i--) {
                    if (historico[i].dezenas.includes(n)) {
                        break;
                    }
                    atraso++;
                }

                const pesoAtual = pesos.get(n) ?? 1.0;
                pesos.set(n, pesoAtual + atraso * 0.35);
            }
        }

        return pesos;
    }

    // Sorteia 15 dezenas únicas usando roleta ponderada pelos pesos calculados
    private sortear15ComPesos(pesos: Map<number, number>): number[] {
        const disponiveis: number[] = [];
        for (let n = 1; n <= this.totalDezenasVolante; n++) {
            disponiveis.push(n);
        }

        const escolhidas: number[] = [];

        while (escolhidas.length < this.quantidadePorJogo) {
            let somaPesos = 0;
            for (const num of disponiveis) {
                somaPesos += pesos.get(num) ?? 1;
            }

            let pontoRoleta = Math.random() * somaPesos;
            let indiceEscolhido = 0;

            for (let i = 0; i < disponiveis.length; i++) {
                const pesoAtual = pesos.get(disponiveis[i]) ?? 1;
                if (pontoRoleta <= pesoAtual) {
                    indiceEscolhido = i;
                    break;
                }
                pontoRoleta -= pesoAtual;
            }

            const [numeroSorteado] = disponiveis.splice(indiceEscolhido, 1);
            escolhidas.push(numeroSorteado);
        }

        return escolhidas.sort((a, b) => a - b);
    }

    // Verifica apenas os filtros cuja chave está marcada como 'true'
    private atendeFiltrosAtivos(
        stats: EstatisticasJogo,
        filtros: ConfiguracaoFiltros,
        temUltimoConcurso: boolean
    ): boolean {
        if (filtros.equilibrioParImpar && (stats.impares < 7 || stats.impares > 9)) {
            return false;
        }

        if (
            filtros.repetidasUltimoConcurso &&
            temUltimoConcurso &&
            (stats.repetidasAnterior < 8 || stats.repetidasAnterior > 10)
        ) {
            return false;
        }

        if (filtros.somaDezenas && (stats.soma < 170 || stats.soma > 220)) {
            return false;
        }

        if (filtros.molduraVolante && (stats.naMoldura < 9 || stats.naMoldura > 11)) {
            return false;
        }

        if (filtros.numerosPrimos && (stats.primos < 4 || stats.primos > 7)) {
            return false;
        }

        if (filtros.sequenciaFibonacci && (stats.fibonacci < 3 || stats.fibonacci > 5)) {
            return false;
        }

        if (filtros.multiplosDeTres && (stats.multiplosDe3 < 4 || stats.multiplosDe3 > 6)) {
            return false;
        }

        return true;
    }

    // Compara um jogo de 15 dezenas com todo o histórico oficial
    private jaFez15Pontos(jogo: number[], historico: ConcursoLotofacil[]): boolean {
        return historico.some((item) =>
            item.dezenas.every((dezena, idx) => dezena === jogo[idx])
        );
    }
}