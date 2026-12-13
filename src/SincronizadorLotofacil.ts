import { ConcursoLotofacil } from './TiposLotofacil.js';

// Interface interna para padronizar os endereços das APIs públicas de loterias.
interface ProvedorApi {
    urlUltimo: string;
    urlPorNumero: (numero: number) => string;
}

export class SincronizadorLotofacil {
    // Tempo máximo de espera (5 segundos) antes de cancelar uma requisição lenta.
    private readonly timeoutMs = 5000;

    // Lista ordenada de APIs públicas com CORS liberado (se a primeira falhar, tenta a segunda).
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

    // Recebe o número do último concurso local e baixa apenas os sorteios mais recentes.
    public async buscarNovosConcursos(ultimoConcursoLocal: number): Promise<ConcursoLotofacil[]> {
        const maisRecenteOnline = await this.obterUltimoConcursoOnline();

        // Se a base local já estiver em dia com o último sorteio oficial, retorna lista vazia.
        if (maisRecenteOnline.concurso <= ultimoConcursoLocal) {
            return [];
        }

        const novos: ConcursoLotofacil[] = [];

        // Loop incremental: busca concurso por concurso do próximo faltante até o penúltimo.
        for (let num = ultimoConcursoLocal + 1; num < maisRecenteOnline.concurso; num++) {
            const sorteio = await this.obterConcursoEspecifico(num);
            if (sorteio) {
                novos.push(sorteio);
            }
            // Pequena pausa (120ms) para evitar bloqueio por excesso de requisições na API gratuita.
            await this.aguardar(120);
        }

        // Adiciona o último concurso já obtido na primeira consulta.
        novos.push(maisRecenteOnline);
        return novos;
    }

    // Tenta buscar o último sorteio em cada provedor; se todos falharem, lança erro para sinalizar offline.
    private async obterUltimoConcursoOnline(): Promise<ConcursoLotofacil> {
        for (const provedor of this.provedores) {
            try {
                const dados = await this.fetchComTimeout(provedor.urlUltimo);
                const normalizado = this.normalizarResposta(dados);
                if (normalizado) return normalizado;
            } catch {
                // Silencia a falha deste provedor e tenta o próximo da lista.
            }
        }

        throw new Error('Nenhuma API pública de loterias respondeu.');
    }

    // Busca um concurso específico pelo número tentando os provedores disponíveis.
    private async obterConcursoEspecifico(numero: number): Promise<ConcursoLotofacil | null> {
        for (const provedor of this.provedores) {
            try {
                const dados = await this.fetchComTimeout(provedor.urlPorNumero(numero));
                const normalizado = this.normalizarResposta(dados);
                if (normalizado) return normalizado;
            } catch {
                // Passa para o próximo provedor.
            }
        }
        return null;
    }

    // PADRÃO ADAPTER: Traduz os diferentes formatos de JSON das APIs externas para o nosso contrato.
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

        // Converte strings ("01") em números inteiros (1), valida faixa 1..25 e ordena crescente.
        const dezenas = listaBruta
            .map((d) => Number(d))
            .filter((n) => Number.isInteger(n) && n >= 1 && n <= 25)
            .sort((a, b) => a - b);

        // Descarta registros incompletos ou corrompidos.
        if (!Number.isInteger(concurso) || concurso <= 0 || !data || dezenas.length !== 15) {
            return null;
        }

        return { concurso, data, dezenas };
    }

    // Executa o fetch() com um cronômetro de segurança (AbortController).
    private async fetchComTimeout(url: string): Promise<unknown> {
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

    // Converte setTimeout em Promise para permitir pausa assíncrona com 'await'.
    private aguardar(ms: number): Promise<void> {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }
}