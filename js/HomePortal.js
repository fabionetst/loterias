"use strict";
class HomePortal {
    btnAbrirPix;
    modalPix;
    btnFecharPix;
    chavePixTexto;
    btnCopiarPix;
    feedbackCopiaPix;
    constructor() {
        this.btnAbrirPix = document.getElementById('btn-abrir-pix');
        this.modalPix = document.getElementById('modal-pix');
        this.btnFecharPix = document.getElementById('btn-fechar-pix');
        this.chavePixTexto = document.getElementById('chave-pix-texto');
        this.btnCopiarPix = document.getElementById('btn-copiar-pix');
        this.feedbackCopiaPix = document.getElementById('feedback-copia-pix');
    }
    iniciar() {
        this.btnAbrirPix.addEventListener('click', () => {
            this.feedbackCopiaPix.textContent = '';
            this.modalPix.showModal();
        });
        this.btnFecharPix.addEventListener('click', () => {
            this.modalPix.close();
        });
        this.modalPix.addEventListener('click', (evento) => {
            if (evento.target === this.modalPix) {
                this.modalPix.close();
            }
        });
        this.btnCopiarPix.addEventListener('click', async () => {
            const chave = (this.chavePixTexto.textContent ?? '').trim();
            if (!chave)
                return;
            try {
                await navigator.clipboard.writeText(chave);
                this.feedbackCopiaPix.textContent = '✅ Chave PIX copiada! Obrigado pelo apoio.';
            }
            catch {
                this.feedbackCopiaPix.textContent = 'Selecione e copie a chave acima manualmente.';
            }
        });
    }
}
const portal = new HomePortal();
portal.iniciar();
