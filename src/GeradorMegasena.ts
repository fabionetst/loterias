import { RepositorioMegasena } from './RepositorioMegasena.js';

export interface FiltrosMegasena {
    parImpar: boolean;
    soma: boolean;
    linhas: boolean;
    colunas: boolean;
    quadrantes: boolean;
    primos: boolean;
    moldura: boolean;
    repetidas: boolean;
}

export interface DiagnosticoMegasena {
    impares: number;
    pares: number;
    parImparIdeal: boolean;
    soma: number;
    somaIdeal: boolean;
    linhasOcupadas: number;
    linhasIdeal: boolean;
    colunasOcupadas: number;
    colunasIdeal: boolean;
    quadrantesOcupados: number;
    quadrantesIdeal: boolean;
    primos: number;
    primosIdeal: boolean;
    moldura: number;
    miolo: number;
    molduraIdeal: boolean;
    repetidasUltimo: number;
    repetidasIdeal: boolean;
    jaPremiado6Pontos: boolean;
    totalIndicadoresIdeais: number;
}

export class GeradorMegasena {
    private static readonly PRIMOS: ReadonlySet<number> = new Set([
        2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59
    ]);

    constructor(private readonly repositorio: RepositorioMegasena) {}

    public analisarJogo(dezenas: number[]): DiagnosticoMegasena {
        const ordenadas = [...dezenas].sort((a, b) => a - b);

        let impares = 0;
        let soma = 0;
        let primos = 0;
        let moldura = 0;

        const linhas = new Set<number>();
        const colunas = new Set<number>();
        const quadrantes = new Set<number>();

        for (const n of ordenadas) {
            if (n % 2 !== 0) impares++;
            soma += n;
            if (GeradorMegasena.PRIMOS.has(n)) primos++;

            const linha = Math.floor((n - 1) / 10); // 0 a 5
            const coluna = (n - 1) % 10;            // 0 a 9
            linhas.add(linha);
            colunas.add(coluna);

            // Moldura do volante 6x10 (28 dezenas externas)
            if (linha === 0 || linha === 5 || coluna === 0 || coluna === 9) {
                moldura++;
            }

            // 4 Quadrantes (3x5 cada)
            const qLinha = linha < 3 ? 0 : 1;
            const qColuna = coluna < 5 ? 0 : 1;
            quadrantes.add(qLinha * 2 + qColuna + 1);
        }

        const pares = 6 - impares;
        const miolo = 6 - moldura;

        const ultimo = this.repositorio.obterUltimoConcurso();
        let repetidasUltimo = 0;
        if (ultimo) {
            const setUltimo = new Set(ultimo.dezenas);
            repetidasUltimo = ordenadas.filter((n) => setUltimo.has(n)).length;
        }

        const jaPremiado6Pontos = this.repositorio.jaSaiuSena(ordenadas);

        const parImparIdeal = impares >= 2 && impares <= 4;
        const somaIdeal = soma >= 140 && soma <= 225;
        const linhasIdeal = linhas.size >= 4;
        const colunasIdeal = colunas.size >= 5;
        const quadrantesIdeal = quadrantes.size >= 3;
        const primosIdeal = primos >= 1 && primos <= 3;
        const molduraIdeal = moldura >= 2 && moldura <= 4;
        const repetidasIdeal = repetidasUltimo <= 1;

        const criterios = [
            parImparIdeal,
            somaIdeal,
            linhasIdeal,
            colunasIdeal,
            quadrantesIdeal,
            primosIdeal,
            molduraIdeal,
            !jaPremiado6Pontos && repetidasIdeal
        ];

        const totalIndicadoresIdeais = criterios.filter(Boolean).length;

        return {
            impares,
            pares,
            parImparIdeal,
            soma,
            somaIdeal,
            linhasOcupadas: linhas.size,
            linhasIdeal,
            colunasOcupadas: colunas.size,
            colunasIdeal,
            quadrantesOcupados: quadrantes.size,
            quadrantesIdeal,
            primos,
            primosIdeal,
            moldura,
            miolo,
            molduraIdeal,
            repetidasUltimo,
            repetidasIdeal,
            jaPremiado6Pontos,
            totalIndicadoresIdeais
        };
    }

    public gerarCombinacao(filtros: FiltrosMegasena): number[] {
        const universo = Array.from({ length: 60 }, (_, i) => i + 1);
        const maxTentativas = 15000;

        for (let tentativa = 0; tentativa < maxTentativas; tentativa++) {
            const candidata = this.sortearSeis(universo);
            const diag = this.analisarJogo(candidata);

            if (diag.jaPremiado6Pontos) continue;
            if (filtros.parImpar && !diag.parImparIdeal) continue;
            if (filtros.soma && !diag.somaIdeal) continue;
            if (filtros.linhas && !diag.linhasIdeal) continue;
            if (filtros.colunas && !diag.colunasIdeal) continue;
            if (filtros.quadrantes && !diag.quadrantesIdeal) continue;
            if (filtros.primos && !diag.primosIdeal) continue;
            if (filtros.moldura && !diag.molduraIdeal) continue;
            if (filtros.repetidas && !diag.repetidasIdeal) continue;

            return candidata;
        }

        return this.sortearSeis(universo);
    }

    private sortearSeis(universo: number[]): number[] {
        const copia = [...universo];
        for (let i = copia.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [copia[i], copia[j]] = [copia[j], copia[i]];
        }
        return copia.slice(0, 6).sort((a, b) => a - b);
    }
}