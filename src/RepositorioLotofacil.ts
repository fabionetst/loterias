import { ConcursoLotofacil, ResultadoCarga, StatusSincronizacao } from './TiposLotofacil.js';
import { SincronizadorLotofacil } from './SincronizadorLotofacil.js';

export class RepositorioLotofacil {
    // Lista unificada e ordenada de todos os concursos carregados em memória.
    private concursos: ConcursoLotofacil[] = [];
    private readonly caminhoJson: string;

    // Chave utilizada para salvar concursos novos no localStorage do navegador.
    private readonly chaveStorage = 'lotofacil_concursos_extras_v1';

    // Composição: o Repositório utiliza o Sincronizador para buscar novidades online.
    private readonly sincronizador: SincronizadorLotofacil;

    constructor(caminhoJson: string = './data/lotofacil.json') {
        this.caminhoJson = caminhoJson;
        this.sincronizador = new SincronizadorLotofacil();
    }

    // Orquestra o fluxo de dados: JSON físico -> cache local -> sincronização online.
    public async inicializar(): Promise<ResultadoCarga> {
        // 1. Carrega o arquivo estático data/lotofacil.json
        const baseArquivo = await this.carregarArquivoBase();

        // 2. Recupera concursos extras salvos no navegador em visitas anteriores
        const extrasStorage = this.lerCacheLocal();

        // 3. Mescla tudo removendo duplicatas e ordenando pelo número do concurso
        this.concursos = this.mesclarEOrdenar(baseArquivo, extrasStorage);

        // 4. Verifica online se há sorteios mais novos
        const ultimoLocal = this.getUltimoConcurso()?.concurso ?? 0;
        let status: StatusSincronizacao = 'atualizado';
        let novosAdicionados = 0;

        try {
            const novosOnline = await this.sincronizador.buscarNovosConcursos(ultimoLocal);

            if (novosOnline.length > 0) {
                this.concursos = this.mesclarEOrdenar(this.concursos, novosOnline);
                this.salvarCacheLocal(baseArquivo);
                novosAdicionados = novosOnline.length;
                status = 'sincronizado';
            }
        } catch {
            // Se não houver internet ou as APIs estiverem fora do ar, trabalha com a base local
            status = 'offline';
        }

        return {
            ultimoConcurso: this.getUltimoConcurso(),
            totalConcursos: this.concursos.length,
            novosAdicionados,
            status
        };
    }

    // Retorna o histórico completo de concursos para análise do Gerador.
    public getTodos(): ConcursoLotofacil[] {
        return this.concursos;
    }

    // Retorna o sorteio mais recente da base.
    public getUltimoConcurso(): ConcursoLotofacil | null {
        if (this.concursos.length === 0) return null;
        return this.concursos[this.concursos.length - 1];
    }

    // Gera um arquivo lotofacil.json atualizado (base + novos) e dispara o download.
    public exportarJsonAtualizado(): void {
        const conteudoJson = JSON.stringify(this.concursos, null, 2);
        const blob = new Blob([conteudoJson], { type: 'application/json;charset=utf-8' });
        const urlTemporaria = URL.createObjectURL(blob);

        const link = document.createElement('a');
        link.href = urlTemporaria;
        link.download = 'lotofacil.json';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        URL.revokeObjectURL(urlTemporaria);
    }

    private async carregarArquivoBase(): Promise<ConcursoLotofacil[]> {
        const resposta = await fetch(this.caminhoJson);
        if (!resposta.ok) {
            throw new Error(`Erro HTTP ao carregar ${this.caminhoJson}: ${resposta.status}`);
        }
        return (await resposta.json()) as ConcursoLotofacil[];
    }

    private lerCacheLocal(): ConcursoLotofacil[] {
        try {
            const bruto = localStorage.getItem(this.chaveStorage);
            return bruto ? (JSON.parse(bruto) as ConcursoLotofacil[]) : [];
        } catch {
            return [];
        }
    }

    // Guarda no localStorage apenas os concursos além do arquivo físico para economizar espaço.
    private salvarCacheLocal(baseArquivo: ConcursoLotofacil[]): void {
        const ultimoDoArquivo = baseArquivo.length > 0
            ? baseArquivo[baseArquivo.length - 1].concurso
            : 0;

        const apenasExtras = this.concursos.filter((c) => c.concurso > ultimoDoArquivo);

        try {
            localStorage.setItem(this.chaveStorage, JSON.stringify(apenasExtras));
        } catch {
            // Ignora falha caso o storage esteja bloqueado pelo navegador.
        }
    }

    // Usa Map para garantir que cada número de concurso exista apenas uma vez na lista final.
    private mesclarEOrdenar(
        listaA: ConcursoLotofacil[],
        listaB: ConcursoLotofacil[]
    ): ConcursoLotofacil[] {
        const mapa = new Map<number, ConcursoLotofacil>();
        for (const item of listaA) mapa.set(item.concurso, item);
        for (const item of listaB) mapa.set(item.concurso, item);

        return Array.from(mapa.values()).sort((a, b) => a.concurso - b.concurso);
    }
}