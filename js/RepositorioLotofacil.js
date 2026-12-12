import { SincronizadorLotofacil } from './SincronizadorLotofacil.js';
export class RepositorioLotofacil {
    concursos = [];
    caminhoJson;
    chaveStorage = 'lotofacil_concursos_extras_v1';
    sincronizador;
    constructor(caminhoJson = './data/lotofacil.json') {
        this.caminhoJson = caminhoJson;
        this.sincronizador = new SincronizadorLotofacil();
    }
    async inicializar() {
        // 1. Carrega o arquivo físico data/lotofacil.json
        const baseArquivo = await this.carregarArquivoBase();
        // 2. Mescla concursos que já estavam salvos no localStorage de acessos anteriores
        const extrasStorage = this.lerCacheLocal();
        this.concursos = this.mesclarEOrdenar(baseArquivo, extrasStorage);
        // 3. Verifica online se existem sorteios mais recentes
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
            status = 'offline';
        }
        return {
            ultimoConcurso: this.getUltimoConcurso(),
            totalConcursos: this.concursos.length,
            novosAdicionados,
            status
        };
    }
    getTodos() {
        return this.concursos;
    }
    getUltimoConcurso() {
        if (this.concursos.length === 0)
            return null;
        return this.concursos[this.concursos.length - 1];
    }
    // Opcional implementado: gera download do arquivo lotofacil.json completo atualizado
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
    // Salva no localStorage apenas os concursos além do arquivo base (economiza espaço)
    salvarCacheLocal(baseArquivo) {
        const ultimoDoArquivo = baseArquivo.length > 0
            ? baseArquivo[baseArquivo.length - 1].concurso
            : 0;
        const apenasExtras = this.concursos.filter((c) => c.concurso > ultimoDoArquivo);
        try {
            localStorage.setItem(this.chaveStorage, JSON.stringify(apenasExtras));
        }
        catch {
            // Ignora caso o navegador esteja em modo privado com storage bloqueado
        }
    }
    mesclarEOrdenar(listaA, listaB) {
        // Map evita duplicatas usando o número do concurso como chave única
        const mapa = new Map();
        for (const item of listaA)
            mapa.set(item.concurso, item);
        for (const item of listaB)
            mapa.set(item.concurso, item);
        return Array.from(mapa.values()).sort((a, b) => a.concurso - b.concurso);
    }
}
