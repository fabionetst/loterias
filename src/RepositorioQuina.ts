export interface ConcursoQuina {
    concurso: number;
    data: string;
    dezenas: number[];
}

export class RepositorioQuina {
    private concursos: ConcursoQuina[] = [];
    private chavesHistoricas: Set<string> = new Set();

    public async carregar(): Promise<void> {
        try {
            const resposta = await fetch('data/quina.json');
            if (!resposta.ok) {
                throw new Error(`Erro HTTP ${resposta.status}`);
            }

            const dados: ConcursoQuina[] = await resposta.json();
            this.concursos = dados;
            this.chavesHistoricas.clear();

            for (const item of dados) {
                const chave = RepositorioQuina.normalizarChave(item.dezenas);
                this.chavesHistoricas.add(chave);
            }
        } catch (erro) {
            console.warn('Base histórica data/quina.json ainda não disponível:', erro);
            this.concursos = [];
            this.chavesHistoricas.clear();
        }
    }

    public static normalizarChave(dezenas: number[]): string {
        return [...dezenas]
            .sort((a, b) => a - b)
            .map((n) => n.toString().padStart(2, '0'))
            .join('-');
    }

    public jaSaiuQuina(dezenas: number[]): boolean {
        const chave = RepositorioQuina.normalizarChave(dezenas);
        return this.chavesHistoricas.has(chave);
    }

    public obterUltimoConcurso(): ConcursoQuina | null {
        if (this.concursos.length === 0) return null;
        return this.concursos[this.concursos.length - 1];
    }

    public obterTotalConcursos(): number {
        return this.concursos.length;
    }
}