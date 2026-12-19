import { HistoryRepository } from "./HistoryRepository.js";
import { LotofacilGame } from "./LotofacilGame.js";
import { SavedGamesRepository } from "./SavedGamesRepository.js";
import { errorMessage, type SavedGame } from "./Types.js";
import { LotofacilView } from "./LotofacilView.js";

export class LotofacilApp {
  private readonly history = new HistoryRepository();
  private readonly game = new LotofacilGame();
  private readonly savedGames = new SavedGamesRepository();
  private readonly view = new LotofacilView();
  private savedGamesStatus = "Nenhum jogo salvo ainda.";
  private savedGamesHasError = false;

  start(): void {
    this.view.bind({
      toggleNumber: (number) => this.toggleNumber(number),
      clearSelection: () => this.clearSelection(),
      generate: () => this.generate(),
      saveCurrent: () => this.saveCurrent(),
      loadSaved: (game) => this.loadSaved(game),
      downloadHistory: () => this.downloadHistory(),
    });

    const savedGamesResult = this.savedGames.load();
    this.savedGamesStatus = savedGamesResult.message;
    this.savedGamesHasError = savedGamesResult.hasError;
    this.renderSavedGames();
    this.renderGame();
    void this.initializeHistory();
  }

  private toggleNumber(number: number): void {
    if (!this.game.toggle(number)) {
      this.view.setSelectionHint("Você já marcou o limite de 15 dezenas.");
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
    const result = this.game.generate(this.history.records);
    if (!result.success) {
      this.view.setResultMessage(result.message);
      return;
    }

    this.view.clearCopyFeedback();
    this.renderGame();
  }

  private saveCurrent(): void {
    const result = this.savedGames.save(this.game.numbers);
    if (result.status === "duplicate") {
      this.view.setSavedGamesStatus("Esse jogo já está salvo na lista.", false);
      return;
    }

    if (result.status === "error") {
      this.view.setSavedGamesStatus(result.message, true);
      return;
    }

    this.savedGamesStatus = "Jogo salvo neste navegador.";
    this.savedGamesHasError = false;
    this.renderSavedGames();
  }

  private loadSaved(game: SavedGame): void {
    this.game.select(game.dezenas);
    this.view.clearCopyFeedback();
    this.renderGame();
    this.view.setSelectionHint("Jogo salvo carregado no volante.");
    this.view.scrollToPicker();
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
  }

  private renderGame(): void {
    const numbers = this.game.numbers;
    this.view.renderGame({
      numbers,
      statistics: this.game.analyze(numbers, this.history.records),
      previousContest: this.history.findDrawnContest(numbers),
      wasGenerated: this.game.wasGenerated(numbers),
      historyReady: this.history.isReady,
    });
  }

  private renderSavedGames(): void {
    const records = this.history.records;
    const cards = this.savedGames.all.map((game) => ({
      game,
      scores: records.length > 0 ? this.savedGames.countPrizeTiers(game.dezenas, records) : null,
      historyCount: records.length,
    }));

    this.view.renderSavedGames(cards, this.savedGamesStatus, this.savedGamesHasError);
  }

  private downloadHistory(): void {
    if (!this.history.isReady) return;
    this.view.downloadHistory(this.history.exportJson(), this.history.describe());
  }
}
