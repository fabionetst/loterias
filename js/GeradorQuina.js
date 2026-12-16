export class GeradorQuina {
    repositorio;
    static PRIMOS = new Set([
        2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31,
        37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79
    ]);
    constructor(repositorio) {
        this.repositorio = repositorio;
    }
    analisarJogo(dezenas) {
        const ordenadas = [...dezenas].sort((a, b) => a - b);
        let impares = 0;
        let soma = 0;
        let primos = 0;
        let moldura = 0;
        const linhas = new Set();
        const colunas = new Set();
        const quadrantes = new Set();
        for (const n of ordenadas) {
            if (n % 2 !== 0)
                impares++;
            soma += n;
            if (GeradorQuina.PRIMOS.has(n))
                primos++;
            const linha = Math.floor((n - 1) / 10); // 0 a 7
            const coluna = (n - 1) % 10; // 0 a 9
            linhas.add(linha);
            colunas.add(coluna);
            // Moldura do volante 8x10 (32 dezenas nas bordas)
            if (linha === 0 || linha === 7 || coluna === 0 || coluna === 9) {
                moldura++;
            }
            // 4 Quadrantes (4x5 cada)
            const qLinha = linha < 4 ? 0 : 1;
            const qColuna = coluna < 5 ? 0 : 1;
            quadrantes.add(qLinha * 2 + qColuna + 1);
        }
        const pares = 5 - impares;
        const miolo = 5 - moldura;
        const ultimo = this.repositorio.obterUltimoConcurso();
        let repetidasUltimo = 0;
        if (ultimo) {
            const setUltimo = new Set(ultimo.dezenas);
            repetidasUltimo = ordenadas.filter((n) => setUltimo.has(n)).length;
        }
        const jaPremiado5Pontos = this.repositorio.jaSaiuQuina(ordenadas);
        const parImparIdeal = impares === 2 || impares === 3;
        const somaIdeal = soma >= 150 && soma <= 255;
        const linhasIdeal = linhas.size >= 4;
        const colunasIdeal = colunas.size >= 4;
        const quadrantesIdeal = quadrantes.size >= 3;
        const primosIdeal = primos >= 1 && primos <= 2;
        const molduraIdeal = moldura >= 1 && moldura <= 3;
        const semRepetidasIdeal = repetidasUltimo === 0;
        const criterios = [
            parImparIdeal,
            somaIdeal,
            linhasIdeal,
            colunasIdeal,
            quadrantesIdeal,
            primosIdeal,
            molduraIdeal,
            !jaPremiado5Pontos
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
            semRepetidasIdeal,
            jaPremiado5Pontos,
            totalIndicadoresIdeais
        };
    }
    gerarCombinacao(filtros) {
        const universo = Array.from({ length: 80 }, (_, i) => i + 1);
        const maxTentativas = 15000;
        for (let tentativa = 0; tentativa < maxTentativas; tentativa++) {
            const candidata = this.sortearCinco(universo);
            const diag = this.analisarJogo(candidata);
            if (diag.jaPremiado5Pontos)
                continue;
            if (filtros.parImpar && !diag.parImparIdeal)
                continue;
            if (filtros.soma && !diag.somaIdeal)
                continue;
            if (filtros.linhas && !diag.linhasIdeal)
                continue;
            if (filtros.colunas && !diag.colunasIdeal)
                continue;
            if (filtros.quadrantes && !diag.quadrantesIdeal)
                continue;
            if (filtros.primos && !diag.primosIdeal)
                continue;
            if (filtros.moldura && !diag.molduraIdeal)
                continue;
            if (filtros.semRepetidas && !diag.semRepetidasIdeal)
                continue;
            return candidata;
        }
        // Fallback caso alguma combinação extrema de filtros não feche no limite
        return this.sortearCinco(universo);
    }
    sortearCinco(universo) {
        const copia = [...universo];
        for (let i = copia.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [copia[i], copia[j]] = [copia[j], copia[i]];
        }
        return copia.slice(0, 5).sort((a, b) => a - b);
    }
}
