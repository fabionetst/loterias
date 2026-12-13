import { RepositorioLotofacil } from './RepositorioLotofacil.js';
import { GeradorLotofacil } from './GeradorLotofacil.js';
import {
    ConfiguracaoFiltros,
    EstatisticasJogo,
    ResultadoCarga
} from './TiposLotofacil.js';

// Interface interna para representar cada indicador exibido no resumo estatístico
interface ItemEstatisticoVisual {
    texto: string;
    foraDoPadrao: boolean;
}

class AppLotofacil {
    // Limite máximo de dezenas marcáveis manualmente no volante
    private readonly limiteSelecao = 15;

    // Guarda as dezenas atualmente marcadas no volante (seja por clique manual ou pelo botão Gerar)
    private readonly selecionadas = new Set<number>();

    // Elementos principais do volante, contador, resultado e status no rodapé
    private readonly botoesDezena: NodeListOf<HTMLButtonElement>;
    private readonly contadorSelecionadas: HTMLSpanElement;
    private readonly btnLimpar: HTMLButtonElement;
    private readonly btnGerar: HTMLButtonElement;
    private readonly textoResultado: HTMLParagraphElement;
    private readonly resumoEstatistico: HTMLParagraphElement;
    private readonly infoUltimoConcurso: HTMLSpanElement;
    private readonly btnExportarJson: HTMLButtonElement;

    // Chave mestre e chaves individuais dos filtros
    private readonly chkMarcarTodos: HTMLInputElement;
    private readonly chkParImpar: HTMLInputElement;
    private readonly chkRepetidas: HTMLInputElement;
    private readonly chkSoma: HTMLInputElement;
    private readonly chkMoldura: HTMLInputElement;
    private readonly chkPrimos: HTMLInputElement;
    private readonly chkFibonacci: HTMLInputElement;
    private readonly chkMultiplos3: HTMLInputElement;
    private readonly chkQuentes: HTMLInputElement;
    private readonly chkAtrasadas: HTMLInputElement;

    // Controle de acesso restrito para exibição do botão de exportar JSON
    private readonly chaveAdmin = 'lotofacil_modo_admin';
    private readonly tokenAdmin = 'admin2026';

    private readonly repositorio: RepositorioLotofacil;
    private readonly gerador: GeradorLotofacil;

    constructor() {
        this.botoesDezena = document.querySelectorAll('.dezena') as NodeListOf<HTMLButtonElement>;
        this.contadorSelecionadas = document.getElementById('contador-selecionadas') as HTMLSpanElement;
        this.btnLimpar = document.getElementById('btn-limpar') as HTMLButtonElement;
        this.btnGerar = document.getElementById('btn-gerar') as HTMLButtonElement;
        this.textoResultado = document.getElementById('resultado-dezenas') as HTMLParagraphElement;
        this.resumoEstatistico = document.getElementById('resumo-estatistico') as HTMLParagraphElement;
        this.infoUltimoConcurso = document.getElementById('info-ultimo-concurso') as HTMLSpanElement;
        this.btnExportarJson = document.getElementById('btn-exportar-json') as HTMLButtonElement;

        this.chkMarcarTodos = document.getElementById('filtro-marcar-todos') as HTMLInputElement;
        this.chkParImpar = document.getElementById('filtro-par-impar') as HTMLInputElement;
        this.chkRepetidas = document.getElementById('filtro-repetidas') as HTMLInputElement;
        this.chkSoma = document.getElementById('filtro-soma') as HTMLInputElement;
        this.chkMoldura = document.getElementById('filtro-moldura') as HTMLInputElement;
        this.chkPrimos = document.getElementById('filtro-primos') as HTMLInputElement;
        this.chkFibonacci = document.getElementById('filtro-fibonacci') as HTMLInputElement;
        this.chkMultiplos3 = document.getElementById('filtro-multiplos3') as HTMLInputElement;
        this.chkQuentes = document.getElementById('peso-quentes') as HTMLInputElement;
        this.chkAtrasadas = document.getElementById('peso-atrasadas') as HTMLInputElement;

        this.repositorio = new RepositorioLotofacil('./data/lotofacil.json');
        this.gerador = new GeradorLotofacil();

        this.verificarAcessoAdmin();
    }

    public async iniciar(): Promise<void> {
        this.registrarEventos();

        try {
            const resultado = await this.repositorio.inicializar();
            this.atualizarStatusRodape(resultado);

            // Caso o usuário já tenha clicado em dezenas enquanto a base carregava, recalcula com o histórico pronto
            if (this.selecionadas.size > 0) {
                this.atualizarInterfaceSelecaoManual();
            }
        } catch (erro) {
            console.error('Erro ao inicializar repositório:', erro);
            this.infoUltimoConcurso.textContent = 'Base local indisponível.';
        }
    }

    private registrarEventos(): void {
        this.registrarEventosVolante();
        this.registrarEventosFiltros();

        this.btnGerar.addEventListener('click', () => {
            const filtrosAtivos = this.lerConfiguracaoFiltros();
            const resultado = this.gerador.gerar(this.repositorio.getTodos(), filtrosAtivos);

            if (!resultado.sucesso) {
                this.textoResultado.classList.remove('grade-resultado');
                this.textoResultado.textContent = resultado.mensagemErro ?? 'Não foi possível gerar.';
                this.resumoEstatistico.innerHTML = '';
                return;
            }

            // Sincroniza o conjunto 'selecionadas' com o jogo gerado automaticamente
            this.selecionadas.clear();
            resultado.dezenas.forEach((d) => this.selecionadas.add(d));

            this.sincronizarVisualVolante();
            this.exibirResultado(resultado.dezenas, resultado.estatisticas);
        });

        this.btnExportarJson.addEventListener('click', () => {
            this.repositorio.exportarJsonAtualizado();
        });
    }

    // Permite ao usuário clicar nas dezenas do volante (até 15) e limpar a seleção
    private registrarEventosVolante(): void {
        this.botoesDezena.forEach((botao) => {
            botao.addEventListener('click', () => {
                const numero = Number(botao.textContent);

                if (this.selecionadas.has(numero)) {
                    this.selecionadas.delete(numero);
                } else {
                    if (this.selecionadas.size >= this.limiteSelecao) {
                        return;
                    }
                    this.selecionadas.add(numero);
                }

                this.atualizarInterfaceSelecaoManual();
            });
        });

        this.btnLimpar.addEventListener('click', () => {
            this.selecionadas.clear();
            this.sincronizarVisualVolante();
            this.textoResultado.classList.remove('grade-resultado');
            this.textoResultado.textContent = 'Clique nas dezenas acima ou pressione Gerar.';
            this.resumoEstatistico.innerHTML = '';
        });
    }

    // Atualiza o volante, a grade de resultado e calcula as estatísticas em tempo real a cada clique
    private atualizarInterfaceSelecaoManual(): void {
        this.sincronizarVisualVolante();

        if (this.selecionadas.size === 0) {
            this.textoResultado.classList.remove('grade-resultado');
            this.textoResultado.textContent = 'Clique nas dezenas acima ou pressione Gerar.';
            this.resumoEstatistico.innerHTML = '';
            return;
        }

        const ordenadas = Array.from(this.selecionadas).sort((a, b) => a - b);
        const stats = this.gerador.analisarDezenas(ordenadas, this.repositorio.getTodos());
        this.exibirResultado(ordenadas, stats);
    }

    // Sincroniza as bolinhas roxas do volante e o contador 'X/15' com o Set 'selecionadas'
    private sincronizarVisualVolante(): void {
        this.botoesDezena.forEach((botao) => {
            const valorBotao = Number(botao.textContent);
            botao.classList.toggle('selecionada', this.selecionadas.has(valorBotao));
        });

        this.contadorSelecionadas.textContent = `${this.selecionadas.size}/${this.limiteSelecao}`;
    }

    private registrarEventosFiltros(): void {
        const todosFiltros: HTMLInputElement[] = [
            this.chkParImpar,
            this.chkRepetidas,
            this.chkSoma,
            this.chkMoldura,
            this.chkPrimos,
            this.chkFibonacci,
            this.chkMultiplos3,
            this.chkQuentes,
            this.chkAtrasadas
        ];

        this.chkMarcarTodos.addEventListener('change', () => {
            const marcar = this.chkMarcarTodos.checked;
            todosFiltros.forEach((checkbox) => {
                checkbox.checked = marcar;
            });
        });

        todosFiltros.forEach((checkbox) => {
            checkbox.addEventListener('change', () => {
                this.chkMarcarTodos.checked = todosFiltros.every((item) => item.checked);
            });
        });
    }

    private lerConfiguracaoFiltros(): ConfiguracaoFiltros {
        return {
            equilibrioParImpar: this.chkParImpar.checked,
            repetidasUltimoConcurso: this.chkRepetidas.checked,
            somaDezenas: this.chkSoma.checked,
            molduraVolante: this.chkMoldura.checked,
            numerosPrimos: this.chkPrimos.checked,
            sequenciaFibonacci: this.chkFibonacci.checked,
            multiplosDeTres: this.chkMultiplos3.checked,
            priorizarQuentes: this.chkQuentes.checked,
            priorizarAtrasadas: this.chkAtrasadas.checked
        };
    }

    private verificarAcessoAdmin(): void {
        const params = new URLSearchParams(window.location.search);

        if (params.get('modo') === this.tokenAdmin) {
            localStorage.setItem(this.chaveAdmin, 'true');
            window.history.replaceState({}, document.title, window.location.pathname);
        }
    }

    private isAdmin(): boolean {
        return localStorage.getItem(this.chaveAdmin) === 'true';
    }

    private atualizarStatusRodape(resultado: ResultadoCarga): void {
        const ultimo = resultado.ultimoConcurso;

        if (!ultimo) {
            this.infoUltimoConcurso.textContent = 'Nenhum concurso registrado.';
            return;
        }

        const sufixoStatus =
            resultado.status === 'sincronizado'
                ? ` • +${resultado.novosAdicionados} novo${resultado.novosAdicionados > 1 ? 's' : ''}`
                : resultado.status === 'offline'
                ? ' • offline'
                : '';

        this.infoUltimoConcurso.textContent =
            `Base: Concurso ${ultimo.concurso} (${ultimo.data})${sufixoStatus}`;

        this.btnExportarJson.hidden = !this.isAdmin();
    }

    private exibirResultado(dezenas: number[], stats?: EstatisticasJogo): void {
        this.textoResultado.innerHTML = '';
        this.textoResultado.classList.add('grade-resultado');

        dezenas.forEach((num) => {
            const etiqueta = document.createElement('span');
            etiqueta.className = 'dezena-resultado';
            etiqueta.textContent = String(num).padStart(2, '0');
            this.textoResultado.appendChild(etiqueta);
        });

        this.resumoEstatistico.innerHTML = '';
        if (!stats) return;

        // Só valida e pinta de vermelho depois que o usuário terminar de escolher as 15 dezenas
        const jogoCompleto = dezenas.length === this.limiteSelecao;
        const temHistorico = this.repositorio.getTodos().length > 0;

        // Monta cada item do resumo com sua respectiva condição de alerta
        const itens: ItemEstatisticoVisual[] = [
            {
                texto: `${stats.impares}Í/${stats.pares}P`,
                foraDoPadrao: jogoCompleto && (stats.impares < 7 || stats.impares > 9)
            },
            {
                texto: `Soma: ${stats.soma}`,
                foraDoPadrao: jogoCompleto && (stats.soma < 170 || stats.soma > 220)
            },
            {
                texto: `Rep: ${stats.repetidasAnterior}`,
                foraDoPadrao: jogoCompleto && temHistorico && (stats.repetidasAnterior < 8 || stats.repetidasAnterior > 10)
            },
            {
                texto: `Mold: ${stats.naMoldura}`,
                foraDoPadrao: jogoCompleto && (stats.naMoldura < 9 || stats.naMoldura > 11)
            },
            {
                texto: `Primos: ${stats.primos}`,
                foraDoPadrao: jogoCompleto && (stats.primos < 4 || stats.primos > 7)
            },
            {
                texto: `Fib: ${stats.fibonacci}`,
                foraDoPadrao: jogoCompleto && (stats.fibonacci < 3 || stats.fibonacci > 5)
            },
            {
                texto: `M3: ${stats.multiplosDe3}`,
                foraDoPadrao: jogoCompleto && (stats.multiplosDe3 < 4 || stats.multiplosDe3 > 6)
            }
        ];

        // Quando completar 15 dezenas, acrescenta também o status dos 15 pontos no histórico
        if (jogoCompleto) {
            itens.push({
                texto: stats.jaFez15Pontos ? 'Já fez 15pts!' : '15pts inéditos',
                foraDoPadrao: stats.jaFez15Pontos
            });
        }

        // Renderiza cada indicador como um <span> individual separado por '•'
        itens.forEach((item, indice) => {
            if (indice > 0) {
                const separador = document.createElement('span');
                separador.textContent = '•';
                this.resumoEstatistico.appendChild(separador);
            }

            const spanItem = document.createElement('span');
            spanItem.textContent = item.texto;

            // Aplica a cor vermelha apenas nos itens que ficaram fora do padrão
            if (item.foraDoPadrao) {
                spanItem.classList.add('stat-alerta');
            }

            this.resumoEstatistico.appendChild(spanItem);
        });
    }
}

const app = new AppLotofacil();
app.iniciar();