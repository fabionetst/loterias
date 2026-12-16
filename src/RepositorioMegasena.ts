export interface ConcursoMegasena {
    concurso: number;
    data: string;
    dezenas: number[];
}

export class RepositorioMegasena {
    private concursos: ConcursoMegasena[] = [];
    private chavesHistoricas: Set<string> = new Set();

    public async carregar(): Promise<void> {
        try {
            const resposta = await fetch('data/megasena.json');
            if (!resposta.ok) {
                throw new Error(`Erro HTTP ${resposta.status}`);
            }

            const dados: ConcursoMegasena[] = await resposta.json();
            this.concursos = dados;
            this.chavesHistoricas.clear();

            for (const item of dados) {
                const chave = RepositorioMegasena.normalizarChave(item.dezenas);
                this.chavesHistoricas.add(chave);
            }
        } catch (erro) {
            console.warn('Base histórica data/megasena.json ainda não disponível:', erro);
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

    public jaSaiuSena(dezenas: number[]): boolean {
        const chave = RepositorioMegasena.normalizarChave(dezenas);
        return this.chavesHistoricas.has(chave);
    }

    public obterUltimoConcurso(): ConcursoMegasena | null {
        if (this.concursos.length === 0) return null;
        return this.concursos[this.concursos.length - 1];
    }

    public obterTotalConcursos(): number {
        return this.concursos.length;
    }
}