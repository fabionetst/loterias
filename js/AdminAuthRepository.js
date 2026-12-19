import { ADMIN_AUTH_CONFIG } from "./AdminAuthConfig.js";
import { errorMessage } from "./Types.js";
const SESSION_STORAGE_KEY = "lotofacil-admin-session-v1";
export class AdminAuthRepository {
    get isConfigured() {
        try {
            const projectUrl = new URL(ADMIN_AUTH_CONFIG.projectUrl);
            return (projectUrl.protocol === "https:" &&
                Boolean(ADMIN_AUTH_CONFIG.anonKey.trim()) &&
                Boolean(ADMIN_AUTH_CONFIG.adminEmail.trim()));
        }
        catch {
            return false;
        }
    }
    async restore() {
        if (!this.isConfigured) {
            return {
                authenticated: false,
                message: "Configure o Supabase em src/AdminAuthConfig.ts para habilitar o acesso administrativo.",
            };
        }
        let stored;
        try {
            stored = window.localStorage.getItem(SESSION_STORAGE_KEY);
        }
        catch (error) {
            return {
                authenticated: false,
                message: `Não foi possível ler a sessão administrativa: ${errorMessage(error)}`,
            };
        }
        if (!stored) {
            return { authenticated: false, message: "Entre como administrador para exportar o histórico." };
        }
        let session;
        try {
            session = this.parseStoredSession(JSON.parse(stored));
        }
        catch (error) {
            this.clearStoredSession();
            return {
                authenticated: false,
                message: `A sessão administrativa salva está inválida: ${errorMessage(error)}`,
            };
        }
        if (!session || !this.isAdminEmail(session.email)) {
            this.clearStoredSession();
            return { authenticated: false, message: "Entre como administrador para exportar o histórico." };
        }
        try {
            if (session.expiresAt <= Date.now() + 60_000) {
                const refreshed = this.parseAuthResponse(await this.request("token?grant_type=refresh_token", "POST", {
                    refresh_token: session.refreshToken,
                }));
                if (!refreshed || !this.isAdminEmail(refreshed.email)) {
                    throw new Error("O Supabase não retornou uma sessão administrativa válida.");
                }
                session = refreshed;
                this.storeSession(session);
            }
            const email = this.parseUserEmail(await this.request("user", "GET", undefined, session.accessToken));
            if (!email || !this.isAdminEmail(email)) {
                this.clearStoredSession();
                return { authenticated: false, message: "A conta conectada não está autorizada como administradora." };
            }
            return { authenticated: true, message: "Acesso de administrador restaurado neste dispositivo." };
        }
        catch (error) {
            return {
                authenticated: false,
                message: `Não foi possível validar a sessão administrativa: ${errorMessage(error)}`,
            };
        }
    }
    async login(email, password) {
        if (!this.isConfigured) {
            throw new Error("Configure o Supabase em src/AdminAuthConfig.ts antes de entrar.");
        }
        if (!this.isAdminEmail(email)) {
            throw new Error("Este e-mail não está autorizado como administrador.");
        }
        if (!password)
            throw new Error("Informe a senha da conta administradora.");
        const session = this.parseAuthResponse(await this.request("token?grant_type=password", "POST", {
            email: email.trim(),
            password,
        }));
        if (!session || !this.isAdminEmail(session.email)) {
            throw new Error("O Supabase não retornou uma sessão para a conta administradora configurada.");
        }
        this.storeSession(session);
    }
    logout() {
        this.clearStoredSession();
    }
    async request(endpoint, method, body, accessToken) {
        const projectUrl = ADMIN_AUTH_CONFIG.projectUrl.trim().replace(/\/+$/, "");
        const controller = new AbortController();
        const timeout = window.setTimeout(() => controller.abort(), 15_000);
        const headers = {
            apikey: ADMIN_AUTH_CONFIG.anonKey.trim(),
            "Content-Type": "application/json",
        };
        if (accessToken)
            headers.Authorization = `Bearer ${accessToken}`;
        let response;
        try {
            response = await fetch(`${projectUrl}/auth/v1/${endpoint}`, {
                method,
                headers,
                body: body ? JSON.stringify(body) : undefined,
                credentials: "omit",
                signal: controller.signal,
            });
        }
        finally {
            window.clearTimeout(timeout);
        }
        const responseText = await response.text();
        let payload = null;
        if (responseText) {
            try {
                payload = JSON.parse(responseText);
            }
            catch {
                payload = responseText;
            }
        }
        if (!response.ok) {
            throw new Error(this.responseError(payload, response.status));
        }
        return payload;
    }
    parseAuthResponse(raw) {
        if (raw === null || typeof raw !== "object")
            return null;
        const response = raw;
        const email = this.parseUserEmail(response.user);
        if (typeof response.access_token !== "string" ||
            typeof response.refresh_token !== "string" ||
            typeof response.expires_in !== "number" ||
            !Number.isFinite(response.expires_in) ||
            response.expires_in <= 0 ||
            !email) {
            return null;
        }
        return {
            accessToken: response.access_token,
            refreshToken: response.refresh_token,
            expiresAt: Date.now() + response.expires_in * 1000,
            email,
        };
    }
    parseStoredSession(raw) {
        if (raw === null || typeof raw !== "object")
            return null;
        const session = raw;
        if (typeof session.accessToken !== "string" ||
            typeof session.refreshToken !== "string" ||
            typeof session.expiresAt !== "number" ||
            !Number.isFinite(session.expiresAt) ||
            typeof session.email !== "string") {
            return null;
        }
        return {
            accessToken: session.accessToken,
            refreshToken: session.refreshToken,
            expiresAt: session.expiresAt,
            email: session.email,
        };
    }
    parseUserEmail(raw) {
        if (raw === null || typeof raw !== "object")
            return null;
        const user = raw;
        return typeof user.email === "string" ? user.email : null;
    }
    isAdminEmail(email) {
        return email.trim().toLowerCase() === ADMIN_AUTH_CONFIG.adminEmail.trim().toLowerCase();
    }
    storeSession(session) {
        window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    }
    clearStoredSession() {
        window.localStorage.removeItem(SESSION_STORAGE_KEY);
    }
    responseError(payload, status) {
        if (payload !== null && typeof payload === "object") {
            const response = payload;
            const message = response.msg ?? response.message ?? response.error_description ?? response.error;
            if (typeof message === "string" && message.trim())
                return message;
        }
        return `O Supabase respondeu com HTTP ${status}.`;
    }
}
