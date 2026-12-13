import { RepositorioLotofacil } from './RepositorioLotofacil.js';
import { GeradorLotofacil } from './GeradorLotofacil.js';
import {
    ConfiguracaoFiltros,
    EstatisticasJogo,
    ResultadoCarga
} from './TiposLotofacil.js';

interface CartaoEstatisticoVisual {
    titulo: string;
    valor: string;
    ideal: string;
    status: 'neutro' | 'ok' | 'alerta';
}

class AppLotofacil {
    private readonly limiteSelecao = 15;
    private readonly selecionadas = new Set<number>();

    // Elementos principais do volante, contador, resultado e status no rodapé
    private readonly botoesDezena: NodeListOf<HTMLButtonElement>;
    private readonly contadorSelecionadas: HTMLSpanElement;
    private readonly btnLimpar: HTMLButtonElement;
    private readonly btnGerar: HTMLButtonElement;
    private readonly textoResultado: HTMLParagraphElement;
    private readonly infoUltimoConcurso: HTMLSpanElement;
    private readonly btnExportarJson: HTMLButtonElement;

    // Elementos do Painel de Diagnóstico Estatístico
    private readonly painelEstatisticas: HTMLElement;
    private readonly faixaAviso: HTMLDivElement;
    private readonly avisoIcone: HTMLSpanElement;
    private readonly avisoTitulo: HTMLElement;
    private readonly avisoDescricao: HTMLParagraphElement;
    private readonly gradeEstatisticas: HTMLDivElement;

    // Elementos da Janela Modal de Apoio via PIX
    private readonly btnAbrirPix: HTMLButtonElement;
    private readonly modalPix: HTMLDialogElement;
    private readonly btnFecharPix: HTMLButtonElement;
    private readonly chavePixTexto: HTMLElement;
    private readonly btnCopiarPix: HTMLButtonElement;
    private readonly feedbackCopiaPix: HTMLParagraphElement;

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
        this.faixaAviso = document.getElementById('faixa-aviso') as HTMLDivElement;
        this.avisoIcone = document.getElementById('aviso-icone') as HTMLSpanElement;
        this.avisoTitulo = document.getElementById('aviso-titulo') as HTMLElement;
        this.avisoDescricao = document.getElementById('aviso-descricao') as HTMLParagraphElement;
        this.gradeEstatisticas = document.getElementById('grade-estatisticas') as HTMLDivElement;

        this.btnAbrirPix = document.getElementById('btn-abrir-pix') as HTMLButtonElement;
        this.modalPix = document.getElementById('modal-pix') as HTMLDialogElement;
        this.btnFecharPix = document.getElementById('btn-fechar-pix') as HTMLButtonElement;
        this.chavePixTexto = document.getElementById('chave-pix-texto') as HTMLElement;
        this.btnCopiarPix = document.getElementById('btn-copiar-pix') as HTMLButtonElement;
        this.feedbackCopiaPix = document.getElementById('feedback-copia-pix') as HTMLParagraphElement;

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
        this.registrarEventosModalPix();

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

    // Controla abertura, fechamento e cópia da chave PIX com 1 clique
    private registrarEventosModalPix(): void {
        this.btnAbrirPix.addEventListener('click', () => {
            this.feedbackCopiaPix.textContent = '';
            this.modalPix.showModal();
        });

        this.btnFecharPix.addEventListener('click', () => {
            this.modalPix.close();
        });

        // Fecha o modal ao clicar no fundo escuro fora da caixa
        this.modalPix.addEventListener('click', (evento) => {
            if (evento.target === this.modalPix) {
                this.modalPix.close();
            }
        });

        this.btnCopiarPix.addEventListener('click', async () => {
            const chave = (this.chavePixTexto.textContent ?? '').trim();
            if (!chave) return;

            try {
                await navigator.clipboard.writeText(chave);
                this.feedbackCopiaPix.textContent = '✅ Chave PIX copiada! Obrigado pelo apoio.';
            } catch {
                this.feedbackCopiaPix.textContent = 'Selecione e copie a chave acima manualmente.';
            }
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
            this.textoResultado.textContent = 'Clique nos números acima ou pressione Gerar Combinação.';
            this.painelEstatisticas.hidden = true;
        });
    }

    private atualizarInterfaceSelecaoManual(): void {
        this.sincronizarVisualVolante();

        if (this.selecionadas.size === 0) {
            this.textoResultado.classList.remove('grade-resultado');
            this.textoResultado.textContent = 'Clique nos números acima ou pressione Gerar Combinação.';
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

        this.painelEstatisticas.hidden = false;

        const jogoCompleto = dezenas.length === this.limiteSelecao;
        const temHistorico = this.repositorio.getTodos().length > 0;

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

        this.atualizarFaixaAviso(jogoCompleto, stats.jaFez15Pontos, cartoes);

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

    private atualizarFaixaAviso(
        jogoCompleto: boolean,
        jaFez15Pontos: boolean,
        cartoes: CartaoEstatisticoVisual[]
    ): void {
        this.faixaAviso.className = 'faixa-aviso';

        if (!jogoCompleto) {
            const faltam = this.limiteSelecao - this.selecionadas.size;
            this.avisoIcone.textContent = '🎯';
            this.avisoTitulo.textContent =
                `Selecione mais ${faltam} dezena${faltam > 1 ? 's' : ''}`;
            this.avisoDescricao.textContent =
                'Complete as 15 dezenas no volante para validar todas as estatísticas.';
            return;
        }

        const totalAlertas = cartoes.filter((c) => c.status === 'alerta').length;

        if (jaFez15Pontos) {
            this.faixaAviso.classList.add('aviso-critico');
            this.avisoIcone.textContent = '🚨';
            this.avisoTitulo.textContent = 'Combinação já premiada com 15 pontos!';
            this.avisoDescricao.textContent =
                'Esse jogo exato já saiu no passado. Troque pelo menos 1 dezena para tornar o bilhete inédito.';
        } else if (totalAlertas === 0) {
            this.faixaAviso.classList.add('aviso-otimo');
            this.avisoIcone.textContent = '✅';
            this.avisoTitulo.textContent = 'Excelente! Combinação equilibrada';
            this.avisoDescricao.textContent =
                'Todos os 8 critérios estatísticos estão dentro das faixas mais frequentes e o jogo é inédito.';
        } else {
            this.faixaAviso.classList.add('aviso-atencao');
            this.avisoIcone.textContent = '⚠️';
            this.avisoTitulo.textContent =
                `Atenção: ${totalAlertas} indicador${totalAlertas > 1 ? 'es' : ''} fora do padrão`;
            this.avisoDescricao.textContent =
                'Os cartões em vermelho fogem da tendência histórica. Ajuste as dezenas no volante se desejar.';
        }
    }
}

const app = new AppLotofacil();
app.iniciar();