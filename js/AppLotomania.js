import { RepositorioLotomania } from './RepositorioLotomania.js';
import { GeradorLotomania } from './GeradorLotomania.js';
class AppLotomania {
    repositorio = new RepositorioLotomania();
    gerador = new GeradorLotomania(this.repositorio);
    selecionadas = new Set();
    botoesVolante = new Map();
    async iniciar() {
        this.construirVolante();
        this.vincularEventos();
        this.configurarModalPix();
        await this.repositorio.carregar();
        this.atualizarStatusBase();
    }
    construirVolante() {
        const grade = document.getElementById('grade-volante');
        if (!grade)
            return;
        grade.innerHTML = '';
        for (let n = 1; n <= 100; n++) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'btn-dezena-lotomania';
            // No volante oficial da Lotomania, o número 100 é representado como 00
            btn.textContent = n === 100 ? '00' : n.toString().padStart(2, '0');
            btn.setAttribute('aria-pressed', 'false');
            btn.addEventListener('click', () => this.alternarDezena(n));
            grade.appendChild(btn);
            this.botoesVolante.set(n, btn);
        }
    }
    alternarDezena(dezena) {
        if (this.selecionadas.has(dezena)) {
            this.selecionadas.delete(dezena);
        }
        else {
            if (this.selecionadas.size >= 50)
                return;
            this.selecionadas.add(dezena);
        }
        this.sincronizarInterface();
    }
    vincularEventos() {
        document.getElementById('btn-gerar')?.addEventListener('click', () => {
            const filtros = this.lerFiltros();
            const jogo = this.gerador.gerarCombinacao(filtros);
            this.selecionadas.clear();
            jogo.forEach((n) => this.selecionadas.add(n));
            this.sincronizarInterface();
        });
        document.getElementById('btn-espelho')?.addEventListener('click', () => {
            if (this.selecionadas.size === 0)
                return;
            const espelho = this.gerador.gerarEspelho(this.selecionadas);
            this.selecionadas.clear();
            espelho.forEach((n) => this.selecionadas.add(n));
            this.sincronizarInterface();
        });
        document.getElementById('btn-limpar')?.addEventListener('click', () => {
            this.selecionadas.clear();
            this.sincronizarInterface();
        });
    }
    lerFiltros() {
        const marcado = (id) => document.getElementById(id)?.checked ?? false;
        return {
            parImpar: marcado('filtro-par-impar'),
            soma: marcado('filtro-soma'),
            linhas: marcado('filtro-linhas'),
            colunas: marcado('filtro-colunas'),
            quadrantes: marcado('filtro-quadrantes'),
            primos: marcado('filtro-primos'),
            moldura: marcado('filtro-moldura'),
            repetidas: marcado('filtro-repetidas')
        };
    }
    sincronizarInterface() {
        this.botoesVolante.forEach((btn, numero) => {
            const ativo = this.selecionadas.has(numero);
            btn.classList.toggle('selecionada', ativo);
            btn.setAttribute('aria-pressed', String(ativo));
        });
        const contador = document.getElementById('contador-selecao');
        if (contador) {
            contador.textContent = `${this.selecionadas.size} / 50 selecionadas`;
        }
        if (this.selecionadas.size === 50) {
            this.renderizarDiagnostico(Array.from(this.selecionadas));
        }
        else {
            this.resetarDiagnostico();
        }
    }
    renderizarDiagnostico(dezenas) {
        const d = this.gerador.analisarJogo(dezenas);
        this.atualizarCartao('ind-par-impar', 'val-par-impar', `${d.impares}I / ${d.pares}P`, d.parImparIdeal);
        this.atualizarCartao('ind-soma', 'val-soma', `${d.soma}`, d.somaIdeal);
        this.atualizarCartao('ind-linhas', 'val-linhas', `${d.linhasOcupadas} linhas`, d.linhasIdeal);
        this.atualizarCartao('ind-colunas', 'val-colunas', `${d.colunasOcupadas} colunas`, d.colunasIdeal);
        this.atualizarCartao('ind-quadrantes', 'val-quadrantes', d.contagemQuadrantes.join(' • '), d.quadrantesIdeal);
        this.atualizarCartao('ind-primos', 'val-primos', `${d.primos} primos`, d.primosIdeal);
        this.atualizarCartao('ind-moldura', 'val-moldura', `${d.moldura}M / ${d.miolo}C`, d.molduraIdeal);
        let textoHistorico = 'Inédita';
        if (d.fez20Pontos && d.fez0Pontos)
            textoHistorico = '20 e 0 pts!';
        else if (d.fez20Pontos)
            textoHistorico = 'Já fez 20!';
        else if (d.fez0Pontos)
            textoHistorico = 'Já fez 0!';
        this.atualizarCartao('ind-historico', 'val-historico', textoHistorico, !d.fez20Pontos && !d.fez0Pontos);
        const metaRepetidas = document.getElementById('meta-repetidas');
        if (metaRepetidas) {
            metaRepetidas.textContent = `Repetidas: ${d.repetidasUltimo}`;
        }
        const faixa = document.getElementById('faixa-status-geral');
        if (faixa) {
            faixa.classList.remove('neutro', 'ideal', 'alerta');
            if (d.totalIndicadoresIdeais >= 7) {
                faixa.classList.add('ideal');
                faixa.innerHTML = `✅ <strong>Excelente!</strong> ${d.totalIndicadoresIdeais}/8 indicadores dentro do padrão histórico.`;
            }
            else {
                faixa.classList.add('alerta');
                faixa.innerHTML = `⚠️ <strong>Atenção:</strong> ${d.totalIndicadoresIdeais}/8 indicadores dentro do padrão ideal.`;
            }
        }
    }
    resetarDiagnostico() {
        const idsCartoes = [
            'ind-par-impar', 'ind-soma', 'ind-linhas', 'ind-colunas',
            'ind-quadrantes', 'ind-primos', 'ind-moldura', 'ind-historico'
        ];
        const idsValores = [
            'val-par-impar', 'val-soma', 'val-linhas', 'val-colunas',
            'val-quadrantes', 'val-primos', 'val-moldura', 'val-historico'
        ];
        idsCartoes.forEach((id) => {
            document.getElementById(id)?.classList.remove('ideal', 'alerta');
        });
        idsValores.forEach((id) => {
            const el = document.getElementById(id);
            if (el)
                el.textContent = '—';
        });
        const metaRepetidas = document.getElementById('meta-repetidas');
        if (metaRepetidas)
            metaRepetidas.textContent = 'Repetidas: —';
        const faixa = document.getElementById('faixa-status-geral');
        if (faixa) {
            faixa.className = 'faixa-diagnostico neutro';
            faixa.innerHTML = 'Selecione 50 dezenas no volante ou clique em <strong>Gerar Combinação</strong>.';
        }
    }
    atualizarCartao(idCartao, idValor, texto, ideal) {
        const cartao = document.getElementById(idCartao);
        const valor = document.getElementById(idValor);
        if (valor)
            valor.textContent = texto;
        if (cartao) {
            cartao.classList.remove('ideal', 'alerta');
            cartao.classList.add(ideal ? 'ideal' : 'alerta');
        }
    }
    atualizarStatusBase() {
        const el = document.getElementById('status-base-dados');
        if (!el)
            return;
        const ultimo = this.repositorio.obterUltimoConcurso();
        const total = this.repositorio.obterTotalConcursos();
        if (ultimo) {
            el.textContent = `Base sincronizada: ${total} concursos (último: #${ultimo.concurso} em ${ultimo.data})`;
        }
        else {
            el.textContent = 'Modo offline: adicione data/lotomania.json para validar o histórico oficial.';
        }
    }
    configurarModalPix() {
        const btnAbrir = document.getElementById('btn-abrir-pix');
        const modal = document.getElementById('modal-pix');
        const btnFechar = document.getElementById('btn-fechar-pix');
        const btnCopiar = document.getElementById('btn-copiar-pix');
        const chaveTexto = document.getElementById('chave-pix-texto');
        const feedback = document.getElementById('feedback-copia-pix');
        btnAbrir?.addEventListener('click', () => {
            if (feedback)
                feedback.textContent = '';
            modal?.showModal();
        });
        btnFechar?.addEventListener('click', () => modal?.close());
        modal?.addEventListener('click', (e) => {
            if (e.target === modal)
                modal.close();
        });
        btnCopiar?.addEventListener('click', async () => {
            const chave = (chaveTexto?.textContent ?? '').trim();
            if (!chave)
                return;
            try {
                await navigator.clipboard.writeText(chave);
                if (feedback)
                    feedback.textContent = '✅ Chave PIX copiada! Obrigado pelo apoio.';
            }
            catch {
                if (feedback)
                    feedback.textContent = 'Selecione e copie a chave acima manualmente.';
            }
        });
    }
}
const app = new AppLotomania();
app.iniciar();
