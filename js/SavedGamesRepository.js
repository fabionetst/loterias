import { combinationKey, errorMessage, GAME_SIZE, PRIZE_TIERS, } from "./Types.js";
const SAVED_GAMES_STORAGE_KEY = "lotofacil-jogos-salvos-v1";
export class SavedGamesRepository {
    games = [];
    loadError = null;
    get all() {
        return this.games;
    }
    load() {
        try {
            const stored = window.localStorage.getItem(SAVED_GAMES_STORAGE_KEY);
            this.games = stored ? this.parse(JSON.parse(stored)) : [];
            this.loadError = null;
            return {
                message: this.games.length ? "Seus jogos ficam salvos neste navegador." : "Nenhum jogo salvo ainda.",
                hasError: false,
            };
        }
        catch (error) {
            this.games = [];
            this.loadError = errorMessage(error);
            return {
                message: `Não foi possível carregar os jogos salvos: ${this.loadError}`,
                hasError: true,
            };
        }
    }
    save(numbers) {
        if (this.loadError) {
            return {
                status: "error",
                message: "Não é possível salvar sem antes corrigir o armazenamento local dos jogos.",
            };
        }
        const dezenas = [...numbers].sort((first, second) => first - second);
        if (dezenas.length !== GAME_SIZE) {
            return { status: "error", message: "Selecione 15 dezenas antes de salvar o jogo." };
        }
        const key = combinationKey(dezenas);
        if (this.games.some((game) => combinationKey(game.dezenas) === key)) {
            return { status: "duplicate" };
        }
        const nextGames = [{ dezenas, salvoEm: new Date().toISOString() }, ...this.games];
        try {
            window.localStorage.setItem(SAVED_GAMES_STORAGE_KEY, JSON.stringify(nextGames));
        }
        catch (error) {
            return { status: "error", message: `Não foi possível salvar este jogo: ${errorMessage(error)}` };
        }
        this.games = nextGames;
        return { status: "saved" };
    }
    countPrizeTiers(numbers, history) {
        const counts = new Map();
        for (const tier of PRIZE_TIERS)
            counts.set(tier, 0);
        for (const draw of history) {
            const drawnNumbers = new Set(draw.dezenas);
            const hits = numbers.filter((number) => drawnNumbers.has(number)).length;
            const currentCount = counts.get(hits);
            if (currentCount !== undefined)
                counts.set(hits, currentCount + 1);
        }
        return counts;
    }
    parse(raw) {
        if (!Array.isArray(raw))
            throw new Error("A lista de jogos salvos está em um formato inválido.");
        const gamesByCombination = new Map();
        for (let index = 0; index < raw.length; index += 1) {
            const entry = raw[index];
            if (entry === null || typeof entry !== "object") {
                throw new Error(`O jogo salvo ${index + 1} está inválido.`);
            }
            const record = entry;
            if (!Array.isArray(record.dezenas) ||
                typeof record.salvoEm !== "string" ||
                Number.isNaN(Date.parse(record.salvoEm))) {
                throw new Error(`O jogo salvo ${index + 1} está incompleto.`);
            }
            const dezenas = record.dezenas.map(Number);
            if (dezenas.length !== GAME_SIZE ||
                new Set(dezenas).size !== GAME_SIZE ||
                dezenas.some((number) => !Number.isInteger(number) || number < 1 || number > 25)) {
                throw new Error(`O jogo salvo ${index + 1} não contém 15 dezenas válidas.`);
            }
            const game = { dezenas: dezenas.sort((first, second) => first - second), salvoEm: record.salvoEm };
            gamesByCombination.set(combinationKey(game.dezenas), game);
        }
        return [...gamesByCombination.values()].sort((first, second) => Date.parse(second.salvoEm) - Date.parse(first.salvoEm));
    }
}
