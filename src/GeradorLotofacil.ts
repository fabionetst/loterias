import { ConcursoLotofacil } from './TiposLotofacil.js';

export class GeradorLotofacil {
    private readonly totalDezenasVolante = 25;
    private readonly quantidadePorJogo = 15;

    public gerar(historico: ConcursoLotofacil[]): number[] {
        let jogo = this.sortear15Unicas();

        while (historico.length > 0 && this.jaFez15Pontos(jogo, historico)) {
            jogo = this.sortear15Unicas();
        }

        return jogo;
    }

    private sortear15Unicas(): number[] {
        const dezenas = new Set<number>();

        while (dezenas.size < this.quantidadePorJogo) {
            const num = Math.floor(Math.random() * this.totalDezenasVolante) + 1;
            dezenas.add(num);
        }

        return Array.from(dezenas).sort((a, b) => a - b);
    }

    private jaFez15Pontos(jogo: number[], historico: ConcursoLotofacil[]): boolean {
        return historico.some((item) =>
            item.dezenas.every((dezena, idx) => dezena === jogo[idx])
        );
    }
}