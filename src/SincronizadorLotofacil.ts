import { ConcursoLotofacil } from './TiposLotofacil.js';

interface ProvedorApi {
    urlUltimo: string;
    urlPorNumero: (numero: number) => string;
}

export class SincronizadorLotofacil {
    private readonly timeoutMs = 5000;

    // Lista de APIs públicas com CORS liberado (se a primeira falhar, tenta a segunda)
    private readonly provedores: ProvedorApi[] = [
        {
            urlUltimo: 'https://loteriascaixa-api.herokuapp.com/api/lotofacil/latest',
            urlPorNumero: (n) => `https://loteriascaixa-api.herokuapp.com/api/lotofacil/${n}`
        },
        {
            urlUltimo: 'https://api.guidi.dev.br/loteria/lotofacil/ultimo',
            urlPorNumero: (n) => `https://api.guidi.dev.br/loteria/lotofacil/${n}`
        }
    ];

    public async buscarNovosConcursos(ultimoConcursoLocal: number): Promise<ConcursoLotofacil[]> {
        const maisRecenteOnline = await this.obterUltimoConcursoOnline();

        // Se não conseguiu acessar a internet ou não há novidade, retorna vazio
        if (!maisRecenteOnline || maisRecenteOnline.concurso <= ultimoConcursoLocal) {
            return [];
        }

        const novos: ConcursoLotofacil[] = [];

        // Busca sequencialmente apenas os concursos que faltam até o penúltimo
        for (let num = ultimoConcursoLocal + 1; num < maisRecenteOnline.concurso; num++) {
            const sorteio = await this.obterConcursoEspecifico(num);
            if (sorteio) {
                novos.push(sorteio);
            }
            // Pequena pausa para evitar bloqueio por excesso de requisições
            await this.aguardar(120);
        }

        // Adiciona o último concurso já obtido na primeira consulta
        novos.push(maisRecenteOnline);
        return novos;
    }

    private async obterUltimoConcursoOnline(): Promise<ConcursoLotofacil | null> {
        for (const provedor of this.provedores) {
            try {
                const dados = await this.fetchComTimeout(provedor.urlUltimo);
                const normalizado = this.normalizarResposta(dados);
                if (normalizado) return normalizado;
            } catch {
                // Tenta o próximo provedor da lista
            }
        }
        return null;
    }

    private async obterConcursoEspecifico(numero: number): Promise<ConcursoLotofacil | null> {
        for (const provedor of this.provedores) {
            try {
                const dados = await this.fetchComTimeout(provedor.urlPorNumero(numero));
                const normalizado = this.normalizarResposta(dados);
                if (normalizado) return normalizado;
            } catch {
                // Tenta o próximo provedor
            }
        }
        return null;
    }

    // Padrão Adapter: converte diferentes formatos de API para o formato padrão do projeto
    private normalizarResposta(bruto: unknown): ConcursoLotofacil | null {
        if (!bruto || typeof bruto !== 'object') return null;

        const obj = bruto as Record<string, unknown>;
        const concurso = Number(obj.concurso ?? obj.numero);
        const data = String(obj.data ?? obj.dataApuracao ?? '').trim();

        const listaBruta = Array.isArray(obj.dezenas)
            ? obj.dezenas
            : Array.isArray(obj.listaDezenas)
            ? obj.listaDezenas
            : [];

        const dezenas = listaBruta
            .map((d) => Number(d))
            .filter((n) => Number.isInteger(n) && n >= 1 && n <= 25)
            .sort((a, b) => a - b);

        if (!Number.isInteger(concurso) || concurso <= 0 || !data || dezenas.length !== 15) {
            return null;
        }

        return { concurso, data, dezenas };
    }

    private async fetchComTimeout(url: string): Promise<unknown> {
        // AbortController cancela a requisição caso a API demore mais que o timeout
        const controlador = new AbortController();
        const temporizador = setTimeout(() => controlador.abort(), this.timeoutMs);

        try {
            const resposta = await fetch(url, { signal: controlador.signal });
            if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
            return await resposta.json();
        } finally {
            clearTimeout(temporizador);
        }
    }

    private aguardar(ms: number): Promise<void> {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }
}