export class GeradorLotomania {
    repositorio;
    static PRIMOS = new Set([
        2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41,
        43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97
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
        const contagemQuadrantes = [0, 0, 0, 0];
        for (const n of ordenadas) {
            if (n % 2 !== 0)
                impares++;
            soma += n;
            if (GeradorLotomania.PRIMOS.has(n))
                primos++;
            const linha = Math.floor((n - 1) / 10); // 0 a 9
            const coluna = (n - 1) % 10; // 0 a 9
            linhas.add(linha);
            colunas.add(coluna);
            // Moldura do volante 10x10 (36 dezenas externas)
            if (linha === 0 || linha === 9 || coluna === 0 || coluna === 9) {
                moldura++;
            }
            // 4 Quadrantes (5x5 = 25 dezenas cada)
            const qLinha = linha < 5 ? 0 : 1;
            const qColuna = coluna < 5 ? 0 : 1;
            contagemQuadrantes[qLinha * 2 + qColuna]++;
        }
        const pares = 50 - impares;
        const miolo = 50 - moldura;
        const ultimo = this.repositorio.obterUltimoConcurso();
        let repetidasUltimo = 0;
        if (ultimo) {
            const setUltimo = new Set(ultimo.dezenas);
            repetidasUltimo = ordenadas.filter((n) => setUltimo.has(n)).length;
        }
        const { fez20Pontos, fez0Pontos } = this.repositorio.verificarHistorico50(ordenadas);
        const parImparIdeal = impares >= 22 && impares <= 28;
        const somaIdeal = soma >= 2250 && soma <= 2750;
        const linhasIdeal = linhas.size >= 9;
        const colunasIdeal = colunas.size >= 9;
        const quadrantesIdeal = contagemQuadrantes.every((q) => q >= 10 && q <= 15);
        const primosIdeal = primos >= 10 && primos <= 15;
        const molduraIdeal = moldura >= 15 && moldura <= 21;
        const repetidasIdeal = ultimo ? (repetidasUltimo >= 8 && repetidasUltimo <= 12) : true;
        const criterios = [
            parImparIdeal,
            somaIdeal,
            linhasIdeal,
            colunasIdeal,
            quadrantesIdeal,
            primosIdeal,
            molduraIdeal,
            repetidasIdeal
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
            contagemQuadrantes,
            quadrantesIdeal,
            primos,
            primosIdeal,
            moldura,
            miolo,
            molduraIdeal,
            repetidasUltimo,
            repetidasIdeal,
            fez20Pontos,
            fez0Pontos,
            totalIndicadoresIdeais
        };
    }
    gerarCombinacao(filtros) {
        const universo = Array.from({ length: 100 }, (_, i) => i + 1);
        const maxTentativas = 15000;
        for (let tentativa = 0; tentativa < maxTentativas; tentativa++) {
            const candidata = this.sortearCinquenta(universo);
            const diag = this.analisarJogo(candidata);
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
            if (filtros.repetidas && !diag.repetidasIdeal)
                continue;
            return candidata;
        }
        return this.sortearCinquenta(universo);
    }
    gerarEspelho(selecionadas) {
        const espelho = [];
        for (let n = 1; n <= 100; n++) {
            if (!selecionadas.has(n)) {
                espelho.push(n);
            }
        }
        return espelho;
    }
    sortearCinquenta(universo) {
        const copia = [...universo];
        for (let i = copia.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [copia[i], copia[j]] = [copia[j], copia[i]];
        }
        return copia.slice(0, 50).sort((a, b) => a - b);
    }
}
