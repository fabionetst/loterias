export class RepositorioLotomania {
    concursos = [];
    async carregar() {
        try {
            const resposta = await fetch('data/lotomania.json');
            if (!resposta.ok) {
                throw new Error(`Erro HTTP ${resposta.status}`);
            }
            const dados = await resposta.json();
            this.concursos = dados.map((item) => ({
                concurso: item.concurso,
                data: item.data,
                dezenas: item.dezenas
                    .map((n) => (n === 0 ? 100 : n))
                    .sort((a, b) => a - b)
            }));
        }
        catch (erro) {
            console.warn('Base histórica data/lotomania.json ainda não disponível:', erro);
            this.concursos = [];
        }
    }
    verificarHistorico50(dezenas50) {
        const setUsuario = new Set(dezenas50);
        let fez20Pontos = false;
        let fez0Pontos = false;
        for (const item of this.concursos) {
            let acertos = 0;
            for (const d of item.dezenas) {
                if (setUsuario.has(d))
                    acertos++;
            }
            if (acertos === 20)
                fez20Pontos = true;
            if (acertos === 0)
                fez0Pontos = true;
            if (fez20Pontos && fez0Pontos)
                break;
        }
        return { fez20Pontos, fez0Pontos };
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
