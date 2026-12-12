export class GeradorLotofacil {
    totalDezenasVolante = 25;
    quantidadePorJogo = 15;
    gerar(historico) {
        let jogo = this.sortear15Unicas();
        while (historico.length > 0 && this.jaFez15Pontos(jogo, historico)) {
            jogo = this.sortear15Unicas();
        }
        return jogo;
    }
    sortear15Unicas() {
        const dezenas = new Set();
        while (dezenas.size < this.quantidadePorJogo) {
            const num = Math.floor(Math.random() * this.totalDezenasVolante) + 1;
            dezenas.add(num);
        }
        return Array.from(dezenas).sort((a, b) => a - b);
    }
    jaFez15Pontos(jogo, historico) {
        return historico.some((item) => item.dezenas.every((dezena, idx) => dezena === jogo[idx]));
    }
}
