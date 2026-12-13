import { RepositorioLotofacil } from './RepositorioLotofacil.js';
import { GeradorLotofacil } from './GeradorLotofacil.js';
import {
    ConfiguracaoFiltros,
    EstatisticasJogo,
    ResultadoCarga
} from './TiposLotofacil.js';

// Define a estrutura visual de cada cartão do Painel de Diagnóstico Estatístico
interface CartaoEstatisticoVisual {
    titulo: string;
    valor: string;
    ideal: string;
    status: 'neutro' | 'ok' | 'alerta';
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
    private readonly infoUltimoConcurso: HTMLSpanElement;
    private readonly btnExportarJson: HTMLButtonElement;

    // Elementos do novo Painel de Diagnóstico Estatístico
    private readonly painelEstatisticas: HTMLElement;
    private readonly badgeVeredito: HTMLSpanElement;
    private readonly gradeEstatisticas: HTMLDivElement;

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
        this.infoUltimoConcurso = document.getElementById('info-ultimo-concurso') as HTMLSpanElement;
        this.btnExportarJson = document.getElementById('btn-exportar-json') as HTMLButtonElement;

        this.painelEstatisticas = document.getElementById('painel-estatisticas') as HTMLElement;
        this.badgeVeredito = document.getElementById('badge-veredito') as HTMLSpanElement;
        this.gradeEstatisticas = document.getElementById('grade-estatisticas') as HTMLDivElement;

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
                this.painelEstatisticas.hidden = true;
                return;
            }

            this.selecionadas.clear();
            resultado.dezenas.forEach((d) => this.selecionadas.add(d));

            this.sincronizarVisualVolante();
            this.exibirResultado(resultado.dezenas, resultado.estatisticas);
        });

        this.btnExportarJson.addEventListener('click', () => {
            this.repositorio.exportarJsonAtualizado();
        });
    }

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
            this.painelEstatisticas.hidden = true;
        });
    }

    private atualizarInterfaceSelecaoManual(): void {
        this.sincronizarVisualVolante();

        if (this.selecionadas.size === 0) {
            this.textoResultado.classList.remove('grade-resultado');
            this.textoResultado.textContent = 'Clique nas dezenas acima ou pressione Gerar.';
            this.painelEstatisticas.hidden = true;
            return;
        }

        const ordenadas = Array.from(this.selecionadas).sort((a, b) => a - b);
        const stats = this.gerador.analisarDezenas(ordenadas, this.repositorio.getTodos());
        this.exibirResultado(ordenadas, stats);
    }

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

    // Avalia se um critério está aprovado, fora do padrão ou ainda em seleção (neutro)
    private avaliarCriterio(jogoCompleto: boolean, condicaoOk: boolean): 'neutro' | 'ok' | 'alerta' {
        if (!jogoCompleto) return 'neutro';
        return condicaoOk ? 'ok' : 'alerta';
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

        if (!stats) {
            this.painelEstatisticas.hidden = true;
            return;
        }

        // Exibe o Painel de Diagnóstico Estatístico
        this.painelEstatisticas.hidden = false;

        const jogoCompleto = dezenas.length === this.limiteSelecao;
        const temHistorico = this.repositorio.getTodos().length > 0;

        // Monta os 8 cartões explicativos com nome completo, valor calculado e faixa ideal
        const cartoes: CartaoEstatisticoVisual[] = [
            {
                titulo: 'Ímpares / Pares',
                valor: `${stats.impares} Ímpares • ${stats.pares} Pares`,
                ideal: 'Ideal: 7 a 9 ímpares',
                status: this.avaliarCriterio(jogoCompleto, stats.impares >= 7 && stats.impares <= 9)
            },
            {
                titulo: 'Soma das Dezenas',
                valor: `${stats.soma}`,
                ideal: 'Ideal: 170 a 220',
                status: this.avaliarCriterio(jogoCompleto, stats.soma >= 170 && stats.soma <= 220)
            },
            {
                titulo: 'Repetidas do Anterior',
                valor: `${stats.repetidasAnterior} dezenas`,
                ideal: 'Ideal: 8 a 10 repetidas',
                status: !temHistorico
                    ? 'neutro'
                    : this.avaliarCriterio(jogoCompleto, stats.repetidasAnterior >= 8 && stats.repetidasAnterior <= 10)
            },
            {
                titulo: 'Moldura do Volante',
                valor: `${stats.naMoldura} na borda`,
                ideal: 'Ideal: 9 a 11 na moldura',
                status: this.avaliarCriterio(jogoCompleto, stats.naMoldura >= 9 && stats.naMoldura <= 11)
            },
            {
                titulo: 'Números Primos',
                valor: `${stats.primos} primos`,
                ideal: 'Ideal: 4 a 7 primos',
                status: this.avaliarCriterio(jogoCompleto, stats.primos >= 4 && stats.primos <= 7)
            },
            {
                titulo: 'Sequência Fibonacci',
                valor: `${stats.fibonacci} dezenas`,
                ideal: 'Ideal: 3 a 5 de Fibonacci',
                status: this.avaliarCriterio(jogoCompleto, stats.fibonacci >= 3 && stats.fibonacci <= 5)
            },
            {
                titulo: 'Múltiplos de 3',
                valor: `${stats.multiplosDe3} dezenas`,
                ideal: 'Ideal: 4 a 6 múltiplos',
                status: this.avaliarCriterio(jogoCompleto, stats.multiplosDe3 >= 4 && stats.multiplosDe3 <= 6)
            },
            {
                titulo: 'Histórico 15 Pontos',
                valor: !jogoCompleto
                    ? 'Aguardando 15...'
                    : stats.jaFez15Pontos
                    ? 'Já saiu antes!'
                    : 'Combinação inédita',
                ideal: 'Nunca ter feito 15 pts',
                status: this.avaliarCriterio(jogoCompleto, !stats.jaFez15Pontos)
            }
        ];

        // Atualiza o selo de veredito geral no cabeçalho do painel
        this.atualizarSeloVeredito(jogoCompleto, stats.jaFez15Pontos, cartoes);

        // Renderiza os 8 cartões na grade 2x4
        this.gradeEstatisticas.innerHTML = '';
        cartoes.forEach((cartao) => {
            const divCard = document.createElement('div');
            divCard.className = 'card-stat';

            if (cartao.status === 'ok') divCard.classList.add('stat-ok');
            if (cartao.status === 'alerta') divCard.classList.add('stat-alerta');

            divCard.innerHTML = `
                <span class="stat-titulo">${cartao.titulo}</span>
                <span class="stat-valor">${cartao.valor}</span>
                <span class="stat-ideal">${cartao.ideal}</span>
            `;

            this.gradeEstatisticas.appendChild(divCard);
        });
    }

    // Define o texto e a cor do veredito geral do jogo no topo do painel
    private atualizarSeloVeredito(
        jogoCompleto: boolean,
        jaFez15Pontos: boolean,
        cartoes: CartaoEstatisticoVisual[]
    ): void {
        this.badgeVeredito.className = 'badge-veredito';

        if (!jogoCompleto) {
            const faltam = this.limiteSelecao - this.selecionadas.size;
            this.badgeVeredito.textContent = `Falta${faltam > 1 ? 'm' : ''} ${faltam}`;
            return;
        }

        const totalAlertas = cartoes.filter((c) => c.status === 'alerta').length;

        if (jaFez15Pontos) {
            this.badgeVeredito.textContent = 'Já fez 15 pts';
            this.badgeVeredito.classList.add('veredito-critico');
        } else if (totalAlertas === 0) {
            this.badgeVeredito.textContent = 'Padrão excelente';
            this.badgeVeredito.classList.add('veredito-otimo');
        } else {
            this.badgeVeredito.textContent =
                `${totalAlertas} fora do padrão`;
            this.badgeVeredito.classList.add('veredito-atencao');
        }
    }
}

const app = new AppLotofacil();
app.iniciar();