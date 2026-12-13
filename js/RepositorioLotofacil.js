import { SincronizadorLotofacil } from './SincronizadorLotofacil.js';
export class RepositorioLotofacil {
    // Lista unificada e ordenada de todos os concursos carregados em memória.
    concursos = [];
    caminhoJson;
    // Chave utilizada para salvar concursos novos no localStorage do navegador.
    chaveStorage = 'lotofacil_concursos_extras_v1';
    // Composição: o Repositório utiliza o Sincronizador para buscar novidades online.
    sincronizador;
    constructor(caminhoJson = './data/lotofacil.json') {
        this.caminhoJson = caminhoJson;
        this.sincronizador = new SincronizadorLotofacil();
    }
    // Orquestra o fluxo de dados: JSON físico -> cache local -> sincronização online.
    async inicializar() {
        // 1. Carrega o arquivo estático data/lotofacil.json
        const baseArquivo = await this.carregarArquivoBase();
        // 2. Recupera concursos extras salvos no navegador em visitas anteriores
        const extrasStorage = this.lerCacheLocal();
        // 3. Mescla tudo removendo duplicatas e ordenando pelo número do concurso
        this.concursos = this.mesclarEOrdenar(baseArquivo, extrasStorage);
        // 4. Verifica online se há sorteios mais novos
        const ultimoLocal = this.getUltimoConcurso()?.concurso ?? 0;
        let status = 'atualizado';
        let novosAdicionados = 0;
        try {
            const novosOnline = await this.sincronizador.buscarNovosConcursos(ultimoLocal);
            if (novosOnline.length > 0) {
                this.concursos = this.mesclarEOrdenar(this.concursos, novosOnline);
                this.salvarCacheLocal(baseArquivo);
                novosAdicionados = novosOnline.length;
                status = 'sincronizado';
            }
        }
        catch {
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
    getTodos() {
        return this.concursos;
    }
    // Retorna o sorteio mais recente da base.
    getUltimoConcurso() {
        if (this.concursos.length === 0)
            return null;
        return this.concursos[this.concursos.length - 1];
    }
    // Gera um arquivo lotofacil.json atualizado (base + novos) e dispara o download.
    exportarJsonAtualizado() {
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
    async carregarArquivoBase() {
        const resposta = await fetch(this.caminhoJson);
        if (!resposta.ok) {
            throw new Error(`Erro HTTP ao carregar ${this.caminhoJson}: ${resposta.status}`);
        }
        return (await resposta.json());
    }
    lerCacheLocal() {
        try {
            const bruto = localStorage.getItem(this.chaveStorage);
            return bruto ? JSON.parse(bruto) : [];
        }
        catch {
            return [];
        }
    }
    // Guarda no localStorage apenas os concursos além do arquivo físico para economizar espaço.
    salvarCacheLocal(baseArquivo) {
        const ultimoDoArquivo = baseArquivo.length > 0
            ? baseArquivo[baseArquivo.length - 1].concurso
            : 0;
        const apenasExtras = this.concursos.filter((c) => c.concurso > ultimoDoArquivo);
        try {
            localStorage.setItem(this.chaveStorage, JSON.stringify(apenasExtras));
        }
        catch {
            // Ignora falha caso o storage esteja bloqueado pelo navegador.
        }
    }
    // Usa Map para garantir que cada número de concurso exista apenas uma vez na lista final.
    mesclarEOrdenar(listaA, listaB) {
        const mapa = new Map();
        for (const item of listaA)
            mapa.set(item.concurso, item);
        for (const item of listaB)
            mapa.set(item.concurso, item);
        return Array.from(mapa.values()).sort((a, b) => a.concurso - b.concurso);
    }
}
