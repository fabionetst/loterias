import { AdminAuthRepository } from "./AdminAuthRepository.js";
import { HistoryRepository, type HistoryRepositoryConfig } from "./HistoryRepository.js";
import {
  SavedGamesRepository,
  type SavedGamesRepositoryConfig,
} from "./SavedGamesRepository.js";
import {
  errorMessage,
  type DrawRecord,
  type LotteryGameModel,
  type SavedGame,
} from "./Types.js";
import { LotteryView, type LotteryViewConfig } from "./LotteryView.js";

export interface LotteryAppConfig extends HistoryRepositoryConfig {
  numberCount: number;
  prizeTiers: readonly number[];
  rangeLabel: string;
  dataFilePath: string;
  savedGamesStorageKey: string;
  gameSizes?: readonly number[];
  monthOptions?: readonly string[];
  monthPrizeTier?: number;
  mirrorEnabled?: boolean;
}

export class LotteryApp {
  private readonly history: HistoryRepository;
  private readonly adminAuth = new AdminAuthRepository();
  private readonly savedGames: SavedGamesRepository;
  private readonly view: LotteryView;
  private savedGamesStatus = "Nenhum jogo salvo ainda.";
  private savedGamesHasError = false;
  private adminAuthenticated = false;
  private statisticsContestCount: number | null = null;
  private chartsContestCount: number | null = 100;
  private currentGameSize: number;

  constructor(
    private readonly game: LotteryGameModel,
    private readonly config: LotteryAppConfig,
  ) {
    this.currentGameSize = config.gameSize;
    this.history = new HistoryRepository(config);
    this.savedGames = new SavedGamesRepository({
      storageKey: config.savedGamesStorageKey,
      gameSize: config.gameSize,
      maximumGameSize: config.gameSizes ? Math.max(...config.gameSizes) : config.gameSize,
      maximumNumber: config.maximumNumber,
      minimumNumber: config.minimumNumber,
      prizeTiers: config.prizeTiers,
      monthRequired: Boolean(config.monthOptions),
      monthPrizeTier: config.monthPrizeTier,
    } satisfies SavedGamesRepositoryConfig);
    this.view = new LotteryView({
      numberCount: config.numberCount,
      gameSize: config.gameSize,
      gameSizes: config.gameSizes,
      monthOptions: config.monthOptions,
      monthPrizeTier: config.monthPrizeTier,
      minimumNumber: config.minimumNumber,
      maximumNumber: config.maximumNumber,
      prizeTiers: config.prizeTiers,
      rangeLabel: config.rangeLabel,
      dataFilePath: config.dataFilePath,
      mirrorEnabled: config.mirrorEnabled ?? false,
    } satisfies LotteryViewConfig);
  }

  start(): void {
    this.view.bind({
      toggleNumber: (number) => this.toggleNumber(number),
      clearSelection: () => this.clearSelection(),
      generate: () => this.generate(),
      mirror: () => this.mirror(),
      saveCurrent: () => this.saveCurrent(),
      loadSaved: (game) => this.loadSaved(game),
      toggleUsed: (game) => this.toggleUsed(game),
      removeSaved: (game) => this.removeSaved(game),
      downloadHistory: () => this.downloadHistory(),
      logoutAdmin: () => this.logoutAdmin(),
      updateStatistics: (contestCount) => this.updateStatistics(contestCount),
      updateCharts: (contestCount) => this.updateCharts(contestCount),
      updateGameSize: (size) => this.updateGameSize(size),
      selectMonth: (month) => this.selectMonth(month),
    });

    const savedGamesResult = this.savedGames.load();
    this.savedGamesStatus = savedGamesResult.message;
    this.savedGamesHasError = savedGamesResult.hasError;
    this.renderSavedGames();
    this.renderGame();
    this.view.renderCharts([], this.chartsContestCount);
    void this.initializeAdminAccess();
    void this.initializeHistory();
  }

  private async initializeAdminAccess(): Promise<void> {
    try {
      const result = await this.adminAuth.restore();
      this.adminAuthenticated = result.authenticated;
      this.view.setAdminAccess(result.authenticated);
    } catch (error) {
      this.adminAuthenticated = false;
      this.view.setAdminAccess(false);
      console.error(`Não foi possível inicializar o acesso administrativo: ${errorMessage(error)}`);
    }
  }

  private async logoutAdmin(): Promise<void> {
    try {
      this.adminAuth.logout();
      this.adminAuthenticated = false;
      this.view.setAdminAccess(false);
    } catch (error) {
      this.adminAuthenticated = false;
      this.view.setAdminAccess(false);
      console.error(`Não foi possível encerrar a sessão neste dispositivo: ${errorMessage(error)}`);
    }
  }

  private toggleNumber(number: number): void {
    if (!this.game.toggle(number)) {
      this.view.setSelectionHint(`Você já marcou o limite de ${this.currentGameSize} dezenas.`);
      return;
    }

    this.view.clearCopyFeedback();
    this.renderGame();
  }

  private clearSelection(): void {
    this.game.clear();
    this.view.clearCopyFeedback();
    this.renderGame();
  }

  private generate(): void {
    const result = this.game.generate(this.getStatisticsHistory());
    if (!result.success) {
      this.view.setResultMessage(result.message);
      return;
    }

    this.view.clearCopyFeedback();
    this.renderGame();
  }

  private mirror(): void {
    if (!this.game.mirror?.()) {
      this.view.setResultMessage(`Selecione ${this.config.gameSize} dezenas para gerar o espelho.`);
      return;
    }

    this.view.clearCopyFeedback();
    this.renderGame();
    this.view.setSelectionHint("Jogo espelho carregado no volante.");
  }

  private saveCurrent(): void {
    const result = this.savedGames.save(this.game.numbers, this.game.month);
    if (result.status === "duplicate") {
      this.view.setSavedGamesStatus("Esse jogo já está salvo na lista.", false);
      this.renderGame();
      return;
    }

    if (result.status === "error") {
      this.view.setSavedGamesStatus(result.message, true);
      return;
    }

    this.savedGamesStatus = "Jogo salvo neste navegador.";
    this.savedGamesHasError = false;
    this.renderSavedGames();
    this.renderGame();
  }

  private loadSaved(game: SavedGame): void {
    if (this.config.gameSizes?.includes(game.dezenas.length)) {
      this.currentGameSize = game.dezenas.length;
      this.game.setGameSize?.(game.dezenas.length);
    }
    this.game.select(game.dezenas);
    this.game.selectMonth?.(game.mesSorte ?? null);
    this.view.clearCopyFeedback();
    this.renderGame();
    this.view.setSelectionHint("Jogo salvo carregado no volante.");
    this.view.scrollToPicker();
  }

  private toggleUsed(game: SavedGame): void {
    const result = this.savedGames.toggleUsed(game);
    if (result.status === "error") {
      this.savedGamesStatus = result.message;
      this.savedGamesHasError = true;
    } else {
      this.savedGamesStatus = game.usado
        ? "Jogo desmarcado como usado."
        : "Jogo marcado como usado.";
      this.savedGamesHasError = false;
    }

    this.renderSavedGames();
  }

  private removeSaved(game: SavedGame): void {
    const result = this.savedGames.remove(game);
    if (result.status === "error") {
      this.savedGamesStatus = result.message;
      this.savedGamesHasError = true;
    } else {
      this.savedGamesStatus = "Jogo removido da lista.";
      this.savedGamesHasError = false;
    }

    this.renderSavedGames();
    this.renderGame();
  }

  private async initializeHistory(): Promise<void> {
    try {
      const result = await this.history.initialize();
      this.view.setHistoryStatus(result.message, result.ready);
    } catch (error) {
      this.view.setHistoryStatus(
        `Não foi possível inicializar o histórico: ${errorMessage(error)}`,
        this.history.isReady,
      );
    }

    this.renderGame();
    this.renderSavedGames();
    this.view.renderCharts(this.history.records, this.chartsContestCount);
  }

  private updateStatistics(contestCount: number): void {
    if (!this.history.isReady) return;
    const total = this.history.records.length;
    this.statisticsContestCount =
      Number.isInteger(contestCount) && contestCount > 0
        ? Math.min(contestCount, total)
        : total;
    this.view.setStatisticsPeriod(total, this.statisticsContestCount);
    this.renderGame();
  }

  private getStatisticsHistory(): readonly DrawRecord[] {
    if (this.statisticsContestCount === null) return this.history.records;
    return this.history.records.slice(-this.statisticsContestCount);
  }

  private updateCharts(contestCount: number | null): void {
    this.chartsContestCount = contestCount;
    this.view.renderCharts(this.history.records, contestCount);
  }

  private updateGameSize(size: number): void {
    if (!this.config.gameSizes?.includes(size) || !this.game.setGameSize?.(size)) return;
    this.currentGameSize = size;
    this.view.clearCopyFeedback();
    this.renderGame();
  }

  private selectMonth(month: string | null): void {
    if (!this.game.selectMonth?.(month)) return;
    this.view.clearCopyFeedback();
    this.renderGame();
  }

  private renderGame(): void {
    const numbers = this.game.numbers;
    const month = this.game.month ?? null;
    const statisticsHistory = this.getStatisticsHistory();
    this.view.setStatisticsPeriod(
      this.history.records.length,
      this.statisticsContestCount ?? this.history.records.length,
    );
    this.view.renderGame({
      numbers,
      statistics: this.game.analyze(numbers, statisticsHistory, month),
      previousContest: this.history.findDrawnContest(numbers, month),
      wasGenerated: this.game.wasGenerated(numbers, month),
      isSaved: this.savedGames.has(numbers, month),
      historyReady: this.history.isReady,
      statisticsContestCount: this.statisticsContestCount,
      statisticsTotalCount: this.history.records.length,
      gameSize: this.currentGameSize,
      month,
    });
  }

  private renderSavedGames(): void {
    const records = this.history.records;
    const cards = this.savedGames.all.map((game) => ({
      game,
      scores: records.length > 0
        ? this.savedGames.countPrizeTiers(game.dezenas, records, game.mesSorte)
        : null,
      historyCount: records.length,
    }));

    this.view.renderSavedGames(cards, this.savedGamesStatus, this.savedGamesHasError);
  }

  private async downloadHistory(): Promise<void> {
    if (!this.adminAuthenticated) {
      return;
    }

    try {
      const result = await this.adminAuth.restore();
      this.adminAuthenticated = result.authenticated;
      this.view.setAdminAccess(result.authenticated);
    } catch (error) {
      this.adminAuthenticated = false;
      this.view.setAdminAccess(false);
      console.error(`Não foi possível validar o acesso administrativo: ${errorMessage(error)}`);
      return;
    }

    if (!this.adminAuthenticated) return;
    if (!this.history.isReady) return;
    this.view.downloadHistory(this.history.exportJson(), this.history.describe());
  }
}
