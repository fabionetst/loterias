import {
  combinationKey,
  errorMessage,
  formatNumber,
  normalizeDraw,
  parseHistory,
  type DrawRecord,
} from "./Types.js";

export interface HistoryInitialization {
  ready: boolean;
  message: string;
}

export interface HistoryRepositoryConfig {
  storageKey: string;
  dataPath: string;
  apiSlug: string;
  gameSize: number;
  drawSize?: number;
  maximumNumber: number;
  minimumNumber?: number;
  includeMonth?: boolean;
}

const HISTORY_API_BASE = "https://loteriascaixa-api.herokuapp.com/api";

export class HistoryRepository {
  private draws: DrawRecord[] = [];
  private drawnCombinations = new Map<string, number>();

  constructor(private readonly config: HistoryRepositoryConfig) {}

  get records(): readonly DrawRecord[] {
    return this.draws;
  }

  get isReady(): boolean {
    return this.draws.length > 0;
  }

  findDrawnContest(numbers: readonly number[], month?: string | null): number | undefined {
    const key = combinationKey(numbers);
    return this.drawnCombinations.get(month ? `${key}|${month}` : key);
  }

  describe(): string {
    const latest = this.draws.at(-1);
    return latest
      ? `${this.draws.length} concursos carregados; último: ${latest.concurso} (${latest.data}); dezenas: ${latest.dezenas.map(formatNumber).join(", ")}.${latest.mesSorte ? ` Mês da Sorte: ${latest.mesSorte}.` : ""}`
      : "Nenhum concurso foi carregado.";
  }

  exportJson(): string {
    return JSON.stringify(this.draws, null, 2);
  }

  async initialize(): Promise<HistoryInitialization> {
    let seedRecords: DrawRecord[] = [];
    let seedError = "";
    try {
      seedRecords = await this.loadSeedHistory();
    } catch (error) {
      seedError = errorMessage(error);
    }

    let cachedRecords: DrawRecord[] = [];
    let cacheError = "";
    try {
      cachedRecords = this.loadCachedHistory();
    } catch (error) {
      cacheError = errorMessage(error);
    }

    this.replaceRecords(this.mergeRecords(seedRecords, cachedRecords));
    if (!this.isReady) {
      return {
        ready: false,
        message: `Não foi possível carregar o histórico. ${seedError} ${cacheError}`.trim(),
      };
    }

    const initialCacheError = this.persistCache();
    const warnings = [
      seedError && `Arquivo local: ${seedError}`,
      cacheError && `Cache: ${cacheError}`,
    ]
      .filter(Boolean)
      .join(" ");

    let updateMessage: string;
    try {
      updateMessage = await this.synchronize();
    } catch (error) {
      updateMessage = `Não foi possível consultar a API pública (${errorMessage(error)}); mantendo os resultados locais.`;
    }

    const cacheWriteError = this.persistCache();
    const cacheWarning = cacheWriteError ?? initialCacheError;
    const messages = [
      updateMessage,
      warnings,
      cacheWarning && `Não foi possível atualizar o armazenamento do navegador: ${cacheWarning}`,
    ].filter(Boolean);

    return { ready: true, message: `${this.describe()} ${messages.join(" ")}` };
  }

  private async loadSeedHistory(): Promise<DrawRecord[]> {
    const response = await fetch(this.config.dataPath, { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Não foi possível carregar ${this.config.dataPath} (HTTP ${response.status}).`);
    }
    return parseHistory(
      await response.json(),
      "O arquivo de histórico",
      this.config.drawSize ?? this.config.gameSize,
      this.config.maximumNumber,
      this.config.minimumNumber ?? 1,
      this.config.includeMonth ?? false,
    );
  }

  private loadCachedHistory(): DrawRecord[] {
    const saved = window.localStorage.getItem(this.config.storageKey);
    return saved
      ? parseHistory(
          JSON.parse(saved) as unknown,
          "O cache do navegador",
          this.config.drawSize ?? this.config.gameSize,
          this.config.maximumNumber,
          this.config.minimumNumber ?? 1,
          this.config.includeMonth ?? false,
        )
      : [];
  }

  private async synchronize(): Promise<string> {
    const historyApiUrl = `${HISTORY_API_BASE}/${this.config.apiSlug}`;
    const latest = normalizeDraw(
      await this.fetchJson(`${historyApiUrl}/latest`),
      this.config.drawSize ?? this.config.gameSize,
      this.config.maximumNumber,
      this.config.minimumNumber ?? 1,
      this.config.includeMonth ?? false,
    );
    if (!latest) throw new Error("A API retornou um resultado mais recente inválido.");

    const currentLatest = this.draws.at(-1);
    if (!currentLatest) throw new Error("Não há resultados locais para comparar.");
    if (latest.concurso < currentLatest.concurso) {
      return `A API está no concurso ${latest.concurso}; mantido o histórico local mais recente (${currentLatest.concurso}).`;
    }

    const incoming: DrawRecord[] = [];
    for (let contest = currentLatest.concurso + 1; contest < latest.concurso; contest += 1) {
      const draw = normalizeDraw(
        await this.fetchJson(`${historyApiUrl}/${contest}`),
        this.config.drawSize ?? this.config.gameSize,
        this.config.maximumNumber,
        this.config.minimumNumber ?? 1,
        this.config.includeMonth ?? false,
      );
      if (!draw || draw.concurso !== contest) {
        throw new Error(`A API não retornou corretamente o concurso ${contest}.`);
      }
      incoming.push(draw);
    }

    incoming.push(latest);
    this.replaceRecords(this.mergeRecords(this.draws, incoming));

    return latest.concurso > currentLatest.concurso
      ? `Histórico atualizado até o concurso ${latest.concurso} (${latest.data}).`
      : `Histórico conferido até o concurso ${latest.concurso} (${latest.data}).`;
  }

  private async fetchJson(url: string): Promise<unknown> {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 10_000);

    try {
      const response = await fetch(url, {
        cache: "no-store",
        credentials: "omit",
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`A API respondeu com HTTP ${response.status}.`);
      return await response.json();
    } finally {
      window.clearTimeout(timeout);
    }
  }

  private mergeRecords(current: DrawRecord[], incoming: DrawRecord[]): DrawRecord[] {
    const byContest = new Map(current.map((draw) => [draw.concurso, draw]));
    for (const draw of incoming) byContest.set(draw.concurso, draw);
    return [...byContest.values()].sort((first, second) => first.concurso - second.concurso);
  }

  private replaceRecords(records: DrawRecord[]): void {
    this.draws = records;
    this.drawnCombinations = new Map();
    for (const draw of records) {
      const key = combinationKey(draw.dezenas);
      if (!this.drawnCombinations.has(key)) this.drawnCombinations.set(key, draw.concurso);
      if (draw.mesSorte) {
        this.drawnCombinations.set(`${key}|${draw.mesSorte}`, draw.concurso);
      }
    }
  }

  private persistCache(): string | null {
    try {
      window.localStorage.setItem(this.config.storageKey, JSON.stringify(this.draws));
      return null;
    } catch (error) {
      return errorMessage(error);
    }
  }
}
