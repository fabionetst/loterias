import {
  combinationKey,
  errorMessage,
  type DrawRecord,
  type SavedGame,
} from "./Types.js";

export interface SavedGamesRepositoryConfig {
  storageKey: string;
  gameSize: number;
  maximumNumber: number;
  minimumNumber?: number;
  prizeTiers: readonly number[];
}

export interface SavedGamesLoadResult {
  message: string;
  hasError: boolean;
}

export type SaveGameResult =
  | { status: "saved" }
  | { status: "duplicate" }
  | { status: "error"; message: string };

export class SavedGamesRepository {
  private games: SavedGame[] = [];
  private loadError: string | null = null;

  constructor(private readonly config: SavedGamesRepositoryConfig) {}

  get all(): readonly SavedGame[] {
    return this.games;
  }

  load(): SavedGamesLoadResult {
    try {
      const stored = window.localStorage.getItem(this.config.storageKey);
      this.games = stored ? this.parse(JSON.parse(stored) as unknown) : [];
      this.loadError = null;
      return {
        message: this.games.length ? "Seus jogos ficam salvos neste navegador." : "Nenhum jogo salvo ainda.",
        hasError: false,
      };
    } catch (error) {
      this.games = [];
      this.loadError = errorMessage(error);
      return {
        message: `Não foi possível carregar os jogos salvos: ${this.loadError}`,
        hasError: true,
      };
    }
  }

  save(numbers: readonly number[]): SaveGameResult {
    if (this.loadError) {
      return {
        status: "error",
        message: "Não é possível salvar sem antes corrigir o armazenamento local dos jogos.",
      };
    }

    const dezenas = [...numbers].sort((first, second) => first - second);
    if (dezenas.length !== this.config.gameSize) {
      return {
        status: "error",
        message: `Selecione ${this.config.gameSize} dezenas antes de salvar o jogo.`,
      };
    }

    const key = combinationKey(dezenas);
    if (this.games.some((game) => combinationKey(game.dezenas) === key)) {
      return { status: "duplicate" };
    }

    const nextGames = [{ dezenas, salvoEm: new Date().toISOString() }, ...this.games];
    try {
      window.localStorage.setItem(this.config.storageKey, JSON.stringify(nextGames));
    } catch (error) {
      return { status: "error", message: `Não foi possível salvar este jogo: ${errorMessage(error)}` };
    }

    this.games = nextGames;
    return { status: "saved" };
  }

  countPrizeTiers(numbers: readonly number[], history: readonly DrawRecord[]): ReadonlyMap<number, number> {
    const counts = new Map<number, number>();
    for (const tier of this.config.prizeTiers) counts.set(tier, 0);

    for (const draw of history) {
      const drawnNumbers = new Set(draw.dezenas);
      const hits = numbers.filter((number) => drawnNumbers.has(number)).length;
      const currentCount = counts.get(hits);
      if (currentCount !== undefined) counts.set(hits, currentCount + 1);
    }

    return counts;
  }

  private parse(raw: unknown): SavedGame[] {
    if (!Array.isArray(raw)) throw new Error("A lista de jogos salvos está em um formato inválido.");

    const gamesByCombination = new Map<string, SavedGame>();
    for (let index = 0; index < raw.length; index += 1) {
      const entry = raw[index];
      if (entry === null || typeof entry !== "object") {
        throw new Error(`O jogo salvo ${index + 1} está inválido.`);
      }

      const record = entry as Record<string, unknown>;
      if (
        !Array.isArray(record.dezenas) ||
        typeof record.salvoEm !== "string" ||
        Number.isNaN(Date.parse(record.salvoEm))
      ) {
        throw new Error(`O jogo salvo ${index + 1} está incompleto.`);
      }

      const dezenas = record.dezenas.map(Number);
      if (
        dezenas.length !== this.config.gameSize ||
        new Set(dezenas).size !== this.config.gameSize ||
        dezenas.some(
          (number) =>
            !Number.isInteger(number) ||
            number < (this.config.minimumNumber ?? 1) ||
            number > this.config.maximumNumber,
        )
      ) {
        throw new Error(
          `O jogo salvo ${index + 1} não contém ${this.config.gameSize} dezenas válidas.`,
        );
      }

      const game = { dezenas: dezenas.sort((first, second) => first - second), salvoEm: record.salvoEm };
      gamesByCombination.set(combinationKey(game.dezenas), game);
    }

    return [...gamesByCombination.values()].sort(
      (first, second) => Date.parse(second.salvoEm) - Date.parse(first.salvoEm),
    );
  }
}
