export interface ConcursoLotomania {
    concurso: number;
    data: string;
    dezenas: number[]; // 20 dezenas sorteadas (1 a 100, onde 100 representa o 00)
}

export class RepositorioLotomania {
    private concursos: ConcursoLotomania[] = [];

    public async carregar(): Promise<void> {
        try {
            const resposta = await fetch('data/lotomania.json');
            if (!resposta.ok) {
                throw new Error(`Erro HTTP ${resposta.status}`);
            }

            const dados: ConcursoLotomania[] = await resposta.json();
            this.concursos = dados.map((item) => ({
                concurso: item.concurso,
                data: item.data,
                dezenas: item.dezenas
                    .map((n) => (n === 0 ? 100 : n))
                    .sort((a, b) => a - b)
            }));
        } catch (erro) {
            console.warn('Base histórica data/lotomania.json ainda não disponível:', erro);
            this.concursos = [];
        }
    }

    public verificarHistorico50(dezenas50: number[]): {
        fez20Pontos: boolean;
        fez0Pontos: boolean;
    } {
        const setUsuario = new Set(dezenas50);
        let fez20Pontos = false;
        let fez0Pontos = false;

        for (const item of this.concursos) {
            let acertos = 0;
            for (const d of item.dezenas) {
                if (setUsuario.has(d)) acertos++;
            }
            if (acertos === 20) fez20Pontos = true;
            if (acertos === 0) fez0Pontos = true;
            if (fez20Pontos && fez0Pontos) break;
        }

        return { fez20Pontos, fez0Pontos };
    }

    public obterUltimoConcurso(): ConcursoLotomania | null {
        if (this.concursos.length === 0) return null;
        return this.concursos[this.concursos.length - 1];
    }

    public obterTotalConcursos(): number {
        return this.concursos.length;
    }
}