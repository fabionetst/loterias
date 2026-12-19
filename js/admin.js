import { AdminAuthRepository } from "./AdminAuthRepository.js";
import { errorMessage } from "./Types.js";
class AdminPage {
    auth = new AdminAuthRepository();
    form = this.requireElement("#admin-login-form");
    email = this.requireElement("#admin-email");
    password = this.requireElement("#admin-password");
    submitButton = this.requireElement("#admin-login-submit");
    status = this.requireElement("#admin-auth-status");
    start() {
        this.form.addEventListener("submit", (event) => {
            event.preventDefault();
            void this.login();
        });
        void this.restoreSession();
    }
    async restoreSession() {
        try {
            const result = await this.auth.restore();
            if (result.authenticated) {
                this.openSimulator();
                return;
            }
            this.setStatus(result.message, !this.auth.isConfigured);
        }
        catch (error) {
            this.setStatus(`Não foi possível verificar a sessão: ${errorMessage(error)}`, true);
        }
    }
    async login() {
        this.setBusy(true);
        this.setStatus("Verificando acesso...", false);
        try {
            await this.auth.login(this.email.value, this.password.value);
            this.openSimulator();
        }
        catch (error) {
            this.password.value = "";
            this.setStatus(`Não foi possível entrar: ${errorMessage(error)}`, true);
        }
        finally {
            this.setBusy(false);
        }
    }
    openSimulator() {
        window.location.replace("./lotofacil.html");
    }
    setBusy(isBusy) {
        this.email.disabled = isBusy;
        this.password.disabled = isBusy;
        this.submitButton.disabled = isBusy;
    }
    setStatus(message, isError) {
        this.status.classList.toggle("is-error", isError);
        this.status.textContent = message;
    }
    requireElement(selector) {
        const element = document.querySelector(selector);
        if (!element)
            throw new Error(`Elemento obrigatório não encontrado: ${selector}`);
        return element;
    }
}
new AdminPage().start();
