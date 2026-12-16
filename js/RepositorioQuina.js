export class RepositorioQuina {
    concursos = [];
    chavesHistoricas = new Set();
    async carregar() {
        try {
            const resposta = await fetch('data/quina.json');
            if (!resposta.ok) {
                throw new Error(`Erro HTTP ${resposta.status}`);
            }
            const dados = await resposta.json();
            this.concursos = dados;
            this.chavesHistoricas.clear();
            for (const item of dados) {
                const chave = RepositorioQuina.normalizarChave(item.dezenas);
                this.chavesHistoricas.add(chave);
            }
        }
        catch (erro) {
            console.warn('Base histórica data/quina.json ainda não disponível:', erro);
            this.concursos = [];
            this.chavesHistoricas.clear();
        }
    }
    static normalizarChave(dezenas) {
        return [...dezenas]
            .sort((a, b) => a - b)
            .map((n) => n.toString().padStart(2, '0'))
            .join('-');
    }
    jaSaiuQuina(dezenas) {
        const chave = RepositorioQuina.normalizarChave(dezenas);
        return this.chavesHistoricas.has(chave);
    }
    obterUltimoConcurso() {
        if (this.concursos.length === 0)
            return null;
        return this.concursos[this.concursos.length - 1];
    }
    obterTotalConcursos() {
        return this.concursos.length;
    }
}
