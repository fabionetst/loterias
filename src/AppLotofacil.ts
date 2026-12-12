import { RepositorioLotofacil } from './RepositorioLotofacil.js';
import { GeradorLotofacil } from './GeradorLotofacil.js';
import { ResultadoCarga } from './TiposLotofacil.js';

class AppLotofacil {
    private readonly botoesDezena: NodeListOf<HTMLButtonElement>;
    private readonly btnGerar: HTMLButtonElement;
    private readonly textoResultado: HTMLParagraphElement;
    private readonly infoUltimoConcurso: HTMLSpanElement;
    private readonly btnExportarJson: HTMLButtonElement;

    private readonly repositorio: RepositorioLotofacil;
    private readonly gerador: GeradorLotofacil;

    constructor() {
        this.botoesDezena = document.querySelectorAll('.dezena') as NodeListOf<HTMLButtonElement>;
        this.btnGerar = document.getElementById('btn-gerar') as HTMLButtonElement;
        this.textoResultado = document.getElementById('resultado-dezenas') as HTMLParagraphElement;
        this.infoUltimoConcurso = document.getElementById('info-ultimo-concurso') as HTMLSpanElement;
        this.btnExportarJson = document.getElementById('btn-exportar-json') as HTMLButtonElement;

        this.repositorio = new RepositorioLotofacil('./data/lotofacil.json');
        this.gerador = new GeradorLotofacil();
    }

    public async iniciar(): Promise<void> {
        this.registrarEventos();

        try {
            const resultado = await this.repositorio.inicializar();
            this.atualizarStatusRodape(resultado);
        } catch (erro) {
            console.error('Erro ao inicializar repositório:', erro);
            this.infoUltimoConcurso.textContent = 'Base local indisponível.';
        }
    }

    private registrarEventos(): void {
        this.btnGerar.addEventListener('click', () => {
            const jogo = this.gerador.gerar(this.repositorio.getTodos());
            this.atualizarVolante(jogo);
            this.exibirResultado(jogo);
        });

        this.btnExportarJson.addEventListener('click', () => {
            this.repositorio.exportarJsonAtualizado();
        });
    }

    private atualizarStatusRodape(resultado: ResultadoCarga): void {
        const ultimo = resultado.ultimoConcurso;

        if (!ultimo) {
            this.infoUltimoConcurso.textContent = 'Nenhum concurso registrado.';
            return;
        }

        const sufixoStatus =
            resultado.status === 'sincronizado'
                ? ` (+${resultado.novosAdicionados} novo${resultado.novosAdicionados > 1 ? 's' : ''})`
                : resultado.status === 'offline'
                ? ' (offline)'
                : '';

        this.infoUltimoConcurso.textContent =
            `Base: Concurso ${ultimo.concurso} (${ultimo.data})${sufixoStatus}`;

        // Exibe o botão discreto de download se novos concursos foram baixados da internet
        if (resultado.novosAdicionados > 0 || localStorage.getItem('lotofacil_concursos_extras_v1')) {
            this.btnExportarJson.hidden = false;
        }
    }

    private atualizarVolante(dezenasSorteadas: number[]): void {
        this.botoesDezena.forEach((botao) => {
            const valorBotao = Number(botao.textContent);
            botao.classList.toggle('selecionada', dezenasSorteadas.includes(valorBotao));
        });
    }

    private exibirResultado(dezenasSorteadas: number[]): void {
        const formatadas = dezenasSorteadas.map((num) => String(num).padStart(2, '0'));
        this.textoResultado.textContent = formatadas.join(' - ');
    }
}

const app = new AppLotofacil();
app.iniciar();