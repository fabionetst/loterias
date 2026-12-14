class HomePortal {
    private readonly btnAbrirPix: HTMLButtonElement;
    private readonly modalPix: HTMLDialogElement;
    private readonly btnFecharPix: HTMLButtonElement;
    private readonly chavePixTexto: HTMLElement;
    private readonly btnCopiarPix: HTMLButtonElement;
    private readonly feedbackCopiaPix: HTMLParagraphElement;

    constructor() {
        this.btnAbrirPix = document.getElementById('btn-abrir-pix') as HTMLButtonElement;
        this.modalPix = document.getElementById('modal-pix') as HTMLDialogElement;
        this.btnFecharPix = document.getElementById('btn-fechar-pix') as HTMLButtonElement;
        this.chavePixTexto = document.getElementById('chave-pix-texto') as HTMLElement;
        this.btnCopiarPix = document.getElementById('btn-copiar-pix') as HTMLButtonElement;
        this.feedbackCopiaPix = document.getElementById('feedback-copia-pix') as HTMLParagraphElement;
    }

    public iniciar(): void {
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
            if (!chave) return;

            try {
                await navigator.clipboard.writeText(chave);
                this.feedbackCopiaPix.textContent = '✅ Chave PIX copiada! Obrigado pelo apoio.';
            } catch {
                this.feedbackCopiaPix.textContent = 'Selecione e copie a chave acima manualmente.';
            }
        });
    }
}

const portal = new HomePortal();
portal.iniciar();