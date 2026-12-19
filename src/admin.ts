import { AdminAuthRepository } from "./AdminAuthRepository.js";
import { errorMessage } from "./Types.js";

class AdminPage {
  private readonly auth = new AdminAuthRepository();
  private readonly form = this.requireElement<HTMLFormElement>("#admin-login-form");
  private readonly email = this.requireElement<HTMLInputElement>("#admin-email");
  private readonly password = this.requireElement<HTMLInputElement>("#admin-password");
  private readonly submitButton = this.requireElement<HTMLButtonElement>("#admin-login-submit");
  private readonly status = this.requireElement<HTMLElement>("#admin-auth-status");

  start(): void {
    this.form.addEventListener("submit", (event) => {
      event.preventDefault();
      void this.login();
    });
    void this.restoreSession();
  }

  private async restoreSession(): Promise<void> {
    try {
      const result = await this.auth.restore();
      if (result.authenticated) {
        this.openSimulator();
        return;
      }
      this.setStatus(result.message, !this.auth.isConfigured);
    } catch (error) {
      this.setStatus(`Não foi possível verificar a sessão: ${errorMessage(error)}`, true);
    }
  }

  private async login(): Promise<void> {
    this.setBusy(true);
    this.setStatus("Verificando acesso...", false);

    try {
      await this.auth.login(this.email.value, this.password.value);
      this.openSimulator();
    } catch (error) {
      this.password.value = "";
      this.setStatus(`Não foi possível entrar: ${errorMessage(error)}`, true);
    } finally {
      this.setBusy(false);
    }
  }

  private openSimulator(): void {
    window.location.replace("./lotofacil.html");
  }

  private setBusy(isBusy: boolean): void {
    this.email.disabled = isBusy;
    this.password.disabled = isBusy;
    this.submitButton.disabled = isBusy;
  }

  private setStatus(message: string, isError: boolean): void {
    this.status.classList.toggle("is-error", isError);
    this.status.textContent = message;
  }

  private requireElement<T extends Element>(selector: string): T {
    const element = document.querySelector<T>(selector);
    if (!element) throw new Error(`Elemento obrigatório não encontrado: ${selector}`);
    return element;
  }
}

new AdminPage().start();
