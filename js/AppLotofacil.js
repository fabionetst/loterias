import { RepositorioLotofacil } from './RepositorioLotofacil.js';
import { GeradorLotofacil } from './GeradorLotofacil.js';
class AppLotofacil {
    botoesDezena;
    btnGerar;
    textoResultado;
    infoUltimoConcurso;
    btnExportarJson;
    repositorio;
    gerador;
    constructor() {
        this.botoesDezena = document.querySelectorAll('.dezena');
        this.btnGerar = document.getElementById('btn-gerar');
        this.textoResultado = document.getElementById('resultado-dezenas');
        this.infoUltimoConcurso = document.getElementById('info-ultimo-concurso');
        this.btnExportarJson = document.getElementById('btn-exportar-json');
        this.repositorio = new RepositorioLotofacil('./data/lotofacil.json');
        this.gerador = new GeradorLotofacil();
    }
    async iniciar() {
        this.registrarEventos();
        try {
            const resultado = await this.repositorio.inicializar();
            this.atualizarStatusRodape(resultado);
        }
        catch (erro) {
            console.error('Erro ao inicializar repositório:', erro);
            this.infoUltimoConcurso.textContent = 'Base local indisponível.';
        }
    }
    registrarEventos() {
        this.btnGerar.addEventListener('click', () => {
            const jogo = this.gerador.gerar(this.repositorio.getTodos());
            this.atualizarVolante(jogo);
            this.exibirResultado(jogo);
        });
        this.btnExportarJson.addEventListener('click', () => {
            this.repositorio.exportarJsonAtualizado();
        });
    }
    atualizarStatusRodape(resultado) {
        const ultimo = resultado.ultimoConcurso;
        if (!ultimo) {
            this.infoUltimoConcurso.textContent = 'Nenhum concurso registrado.';
            return;
        }
        const sufixoStatus = resultado.status === 'sincronizado'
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
    atualizarVolante(dezenasSorteadas) {
        this.botoesDezena.forEach((botao) => {
            const valorBotao = Number(botao.textContent);
            botao.classList.toggle('selecionada', dezenasSorteadas.includes(valorBotao));
        });
    }
    exibirResultado(dezenasSorteadas) {
        const formatadas = dezenasSorteadas.map((num) => String(num).padStart(2, '0'));
        this.textoResultado.textContent = formatadas.join(' - ');
    }
}
const app = new AppLotofacil();
app.iniciar();
