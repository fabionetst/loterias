import {
  combinationKey,
  errorMessage,
  MONTH_NAMES,
  type DrawRecord,
  type SavedGame,
} from "./Types.js";

export interface SavedGamesRepositoryConfig {
  storageKey: string;
  gameSize: number;
  maximumGameSize?: number;
  maximumNumber: number;
  minimumNumber?: number;
  prizeTiers: readonly number[];
  monthRequired?: boolean;
  monthPrizeTier?: number;
}

export interface SavedGamesLoadResult {
  message: string;
  hasError: boolean;
}

export type SaveGameResult =
  | { status: "saved" }
  | { status: "duplicate" }
  | { status: "error"; message: string };

function savedGameKey(numbers: readonly number[], month?: string): string {
  return `${combinationKey(numbers)}|${month ?? ""}`;
}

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

  has(numbers: readonly number[], month?: string | null): boolean {
    const key = savedGameKey(numbers, month ?? undefined);
    return this.games.some((game) => savedGameKey(game.dezenas, game.mesSorte) === key);
  }

  toggleUsed(game: SavedGame): SaveGameResult {
    const key = savedGameKey(game.dezenas, game.mesSorte);
    const nextGames = this.games.map((savedGame) =>
      savedGameKey(savedGame.dezenas, savedGame.mesSorte) === key
        ? game.usado
          ? { ...savedGame, usado: false, usadoEm: undefined }
          : { ...savedGame, usado: true, usadoEm: new Date().toISOString() }
        : savedGame,
    );

    try {
      window.localStorage.setItem(this.config.storageKey, JSON.stringify(nextGames));
    } catch (error) {
      return { status: "error", message: `Não foi possível marcar este jogo como usado: ${errorMessage(error)}` };
    }

    this.games = nextGames;
    return { status: "saved" };
  }

  remove(game: SavedGame): SaveGameResult {
    const key = savedGameKey(game.dezenas, game.mesSorte);
    const nextGames = this.games.filter(
      (savedGame) => savedGameKey(savedGame.dezenas, savedGame.mesSorte) !== key,
    );

    try {
      window.localStorage.setItem(this.config.storageKey, JSON.stringify(nextGames));
    } catch (error) {
      return { status: "error", message: `Não foi possível remover este jogo: ${errorMessage(error)}` };
    }

    this.games = nextGames;
    return { status: "saved" };
  }

  save(numbers: readonly number[], month?: string | null): SaveGameResult {
    if (this.loadError) {
      return {
        status: "error",
        message: "Não é possível salvar sem antes corrigir o armazenamento local dos jogos.",
      };
    }

    const dezenas = [...numbers].sort((first, second) => first - second);
    if (
      dezenas.length < this.config.gameSize ||
      dezenas.length > (this.config.maximumGameSize ?? this.config.gameSize)
    ) {
      return {
        status: "error",
        message: `Selecione entre ${this.config.gameSize} e ${this.config.maximumGameSize ?? this.config.gameSize} dezenas antes de salvar o jogo.`,
      };
    }
    if (
      (this.config.monthRequired && !month) ||
      (month !== undefined && month !== null && !(MONTH_NAMES as readonly string[]).includes(month))
    ) {
      return { status: "error", message: "Selecione um Mês da Sorte válido antes de salvar o jogo." };
    }

    const key = savedGameKey(dezenas, month ?? undefined);
    if (this.games.some((game) => savedGameKey(game.dezenas, game.mesSorte) === key)) {
      return { status: "duplicate" };
    }

    const nextGames = [
      {
        dezenas,
        ...(month ? { mesSorte: month } : {}),
        salvoEm: new Date().toISOString(),
        usado: false,
      },
      ...this.games,
    ];
    try {
      window.localStorage.setItem(this.config.storageKey, JSON.stringify(nextGames));
    } catch (error) {
      return { status: "error", message: `Não foi possível salvar este jogo: ${errorMessage(error)}` };
    }

    this.games = nextGames;
    return { status: "saved" };
  }

  countPrizeTiers(
    numbers: readonly number[],
    history: readonly DrawRecord[],
    month?: string,
  ): ReadonlyMap<number, number> {
    const counts = new Map<number, number>();
    for (const tier of this.config.prizeTiers) counts.set(tier, 0);

    for (const draw of history) {
      const drawnNumbers = new Set(draw.dezenas);
      const hits = numbers.filter((number) => drawnNumbers.has(number)).length;
      const currentCount = counts.get(hits);
      if (currentCount !== undefined) counts.set(hits, currentCount + 1);
      if (
        month &&
        draw.mesSorte === month &&
        this.config.monthPrizeTier !== undefined
      ) {
        counts.set(this.config.monthPrizeTier, (counts.get(this.config.monthPrizeTier) ?? 0) + 1);
      }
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
      const month = typeof record.mesSorte === "string" ? record.mesSorte : undefined;
      const maximumGameSize = this.config.maximumGameSize ?? this.config.gameSize;
      if (
        dezenas.length < this.config.gameSize ||
        dezenas.length > maximumGameSize ||
        new Set(dezenas).size !== dezenas.length ||
        dezenas.some(
          (number) =>
            !Number.isInteger(number) ||
            number < (this.config.minimumNumber ?? 1) ||
            number > this.config.maximumNumber,
        )
      ) {
        throw new Error(
          `O jogo salvo ${index + 1} não contém entre ${this.config.gameSize} e ${maximumGameSize} dezenas válidas.`,
        );
      }
      if (
        (this.config.monthRequired && !month) ||
        (month !== undefined && !(MONTH_NAMES as readonly string[]).includes(month))
      ) {
        throw new Error(`O jogo salvo ${index + 1} não contém um Mês da Sorte válido.`);
      }

      const usedAt = typeof record.usadoEm === "string" && !Number.isNaN(Date.parse(record.usadoEm))
        ? record.usadoEm
        : undefined;
      const game: SavedGame = {
        dezenas: dezenas.sort((first, second) => first - second),
        ...(month ? { mesSorte: month } : {}),
        salvoEm: record.salvoEm,
        usado: record.usado === true,
        ...(usedAt ? { usadoEm: usedAt } : {}),
      };
      gamesByCombination.set(savedGameKey(game.dezenas, game.mesSorte), game);
    }

    return [...gamesByCombination.values()].sort(
      (first, second) => Date.parse(second.salvoEm) - Date.parse(first.salvoEm),
    );
  }
}
