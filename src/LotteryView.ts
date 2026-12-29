import {
  formatNumber,
  type SavedGame,
  type SavedGameCard,
  type Statistic,
} from "./Types.js";

export interface LotteryViewConfig {
  numberCount: number;
  gameSize: number;
  minimumNumber?: number;
  prizeTiers: readonly number[];
  rangeLabel: string;
  dataFilePath: string;
  mirrorEnabled: boolean;
}

export interface GameViewState {
  numbers: readonly number[];
  statistics: readonly Statistic[] | null;
  previousContest: number | undefined;
  wasGenerated: boolean;
  isSaved: boolean;
  historyReady: boolean;
  statisticsContestCount: number | null;
  statisticsTotalCount: number;
}

export interface LotteryViewActions {
  toggleNumber(number: number): void;
  clearSelection(): void;
  generate(): void;
  mirror(): void;
  saveCurrent(): void;
  loadSaved(game: SavedGame): void;
  toggleUsed(game: SavedGame): void;
  removeSaved(game: SavedGame): void;
  downloadHistory(): Promise<void>;
  logoutAdmin(): Promise<void>;
  updateStatistics(contestCount: number): void;
}

export class LotteryView {
  private readonly grid = this.requireElement<HTMLDivElement>("#number-grid");
  private readonly picker = this.requireElement<HTMLElement>(".picker-card");
  private readonly count = this.requireElement<HTMLElement>("#selection-count");
  private readonly hint = this.requireElement<HTMLElement>("#selection-hint");
  private readonly message = this.requireElement<HTMLElement>("#result-message");
  private readonly result = this.requireElement<HTMLDivElement>("#result-numbers");
  private readonly statisticsGrid = this.requireElement<HTMLDivElement>("#stats-grid");
  private readonly statisticsWarning = this.requireElement<HTMLElement>("#stats-warning");
  private readonly clearButton = this.requireElement<HTMLButtonElement>("#clear-button");
  private readonly generateButton = this.requireElement<HTMLButtonElement>("#generate-button");
  private readonly saveButton = this.requireElement<HTMLButtonElement>("#save-game-button");
  private readonly mirrorButton = document.querySelector<HTMLButtonElement>("#mirror-button");
  private readonly copyButton = this.requireElement<HTMLButtonElement>("#copy-button");
  private readonly copyFeedback = this.requireElement<HTMLElement>("#copy-feedback");
  private readonly savedCount = this.requireElement<HTMLElement>("#saved-games-count");
  private readonly savedStatus = this.requireElement<HTMLElement>("#saved-games-status");
  private readonly savedList = this.requireElement<HTMLDivElement>("#saved-games-list");
  private readonly pixKey = this.requireElement<HTMLElement>("#donation-pix-key");
  private readonly pixCopyButton = this.requireElement<HTMLButtonElement>("#copy-pix-button");
  private readonly pixCopyFeedback = this.requireElement<HTMLElement>("#pix-copy-feedback");
  private readonly historyStatus = this.requireElement<HTMLElement>("#history-status");
  private readonly adminLogoutButton =
    this.requireElement<HTMLButtonElement>("#admin-logout-button");
  private readonly downloadHistoryButton =
    this.requireElement<HTMLButtonElement>("#download-history-button");
  private readonly statisticsPeriodInput =
    this.requireElement<HTMLInputElement>("#stats-period-input");
  private readonly statisticsUpdateButton =
    this.requireElement<HTMLButtonElement>("#stats-update-button");
  private readonly statisticsPeriodLabel =
    this.requireElement<HTMLElement>("#stats-period-label");

  private actions: LotteryViewActions | null = null;
  private currentNumbers: number[] = [];
  private adminAuthenticated = false;
  private historyReady = false;
  private statisticsContestCount: number | null = null;
  private statisticsTotalCount = 0;

  constructor(private readonly config: LotteryViewConfig) {}

  bind(actions: LotteryViewActions): void {
    this.actions = actions;
    this.createNumberButtons();
    this.clearButton.addEventListener("click", () => actions.clearSelection());
    this.generateButton.addEventListener("click", () => actions.generate());
    if (this.config.mirrorEnabled) {
      if (!this.mirrorButton) throw new Error("Elemento obrigatório não encontrado: #mirror-button");
      this.mirrorButton.hidden = false;
      this.mirrorButton.addEventListener("click", () => actions.mirror());
    } else if (this.mirrorButton) {
      this.mirrorButton.hidden = true;
    }
    this.saveButton.addEventListener("click", () => actions.saveCurrent());
    this.copyButton.addEventListener("click", () => void this.copyCombination());
    this.pixCopyButton.addEventListener("click", () => void this.copyPixKey());
    this.downloadHistoryButton.addEventListener("click", () => void actions.downloadHistory());
    this.adminLogoutButton.addEventListener("click", () => void actions.logoutAdmin());
    this.statisticsUpdateButton.addEventListener("click", () => {
      const contestCount = Number(this.statisticsPeriodInput.value);
      if (Number.isInteger(contestCount) && contestCount > 0) {
        actions.updateStatistics(contestCount);
      } else {
        this.statisticsPeriodLabel.textContent =
          "Informe uma quantidade inteira maior que zero.";
      }
    });
    this.statisticsPeriodInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        this.statisticsUpdateButton.click();
      }
    });
  }

  renderGame(state: GameViewState): void {
    this.currentNumbers = [...state.numbers].sort((first, second) => first - second);
    this.count.textContent = formatNumber(this.currentNumbers.length);
    this.hint.textContent =
      this.currentNumbers.length === 0
        ? "Nenhuma dezena selecionada"
        : `${this.currentNumbers.length} ${
            this.currentNumbers.length === 1 ? "dezena selecionada" : "dezenas selecionadas"
          }`;

    for (const button of this.grid.querySelectorAll<HTMLButtonElement>(".number-button")) {
      const number = Number(button.dataset.number);
      const isSelected = this.currentNumbers.includes(number);
      button.classList.toggle("is-selected", isSelected);
      button.setAttribute("aria-pressed", String(isSelected));
    }

    this.generateButton.disabled = !state.historyReady;
    this.saveButton.disabled =
      this.currentNumbers.length !== this.config.gameSize || state.isSaved;
    this.saveButton.textContent = state.isSaved ? "Jogo salvo" : "Salvar jogo";
    this.saveButton.classList.toggle("is-saved", state.isSaved);
    this.saveButton.setAttribute("aria-label", state.isSaved ? "Jogo salvo" : "Salvar jogo");
    this.copyButton.disabled = this.currentNumbers.length !== this.config.gameSize;
    if (this.mirrorButton) {
      this.mirrorButton.disabled = this.currentNumbers.length !== this.config.gameSize;
    }
    this.renderSummary(state);
  }

  renderSavedGames(
    cards: readonly SavedGameCard[],
    status: string,
    isError: boolean,
  ): void {
    this.savedCount.textContent = `${cards.length} ${cards.length === 1 ? "jogo salvo" : "jogos salvos"}`;
    this.setSavedGamesStatus(status, isError);
    this.savedList.replaceChildren();

    if (cards.length === 0) {
      const emptyState = document.createElement("p");
      emptyState.className = "saved-games-empty";
      emptyState.textContent = "Seus jogos salvos aparecerão aqui.";
      this.savedList.append(emptyState);
      return;
    }

    for (const cardData of cards) {
      this.savedList.append(this.createSavedGameCard(cardData));
    }
  }

  setSavedGamesStatus(message: string, isError: boolean): void {
    this.savedStatus.classList.toggle("is-error", isError);
    this.savedStatus.textContent = message;
  }

  setHistoryStatus(message: string, ready: boolean): void {
    this.historyStatus.textContent = message;
    this.historyReady = ready;
    this.generateButton.disabled = !ready;
    this.downloadHistoryButton.disabled = !ready || !this.adminAuthenticated;
  }

  setStatisticsPeriod(totalContests: number, selectedContests: number): void {
    this.statisticsTotalCount = totalContests;
    this.statisticsContestCount =
      totalContests > 0 ? Math.min(selectedContests, totalContests) : null;
    this.statisticsPeriodInput.max = String(totalContests);
    this.statisticsPeriodInput.disabled = totalContests === 0;
    this.statisticsUpdateButton.disabled = totalContests === 0;
    this.statisticsPeriodInput.value = String(selectedContests);
    this.statisticsPeriodLabel.textContent =
      totalContests > 0
        ? `Analisar últimos ${this.statisticsContestCount} de ${totalContests} concursos`
        : "Analisar últimos concursos";
  }

  setAdminAccess(authenticated: boolean): void {
    this.adminAuthenticated = authenticated;
    this.adminLogoutButton.hidden = !authenticated;
    this.downloadHistoryButton.hidden = !authenticated;
    this.downloadHistoryButton.disabled = !authenticated || !this.historyReady;
  }

  setSelectionHint(message: string): void {
    this.hint.textContent = message;
  }

  setResultMessage(message: string): void {
    this.message.textContent = message;
  }

  clearCopyFeedback(): void {
    this.copyFeedback.textContent = "";
  }

  scrollToPicker(): void {
    this.grid
      .querySelector<HTMLButtonElement>('.number-button[aria-pressed="true"]')
      ?.focus({ preventScroll: true });
    this.picker.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      block: "center",
    });
  }

  downloadHistory(json: string, description: string): void {
    const objectUrl = URL.createObjectURL(new Blob([json], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = this.config.dataFilePath.split("/").at(-1) ?? "historico.json";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    this.setHistoryStatus(
      `${description} JSON baixado; substitua ${this.config.dataFilePath} manualmente para atualizar a base do projeto.`,
      true,
    );
  }

  private requireElement<T extends Element>(selector: string): T {
    const element = document.querySelector<T>(selector);
    if (!element) throw new Error(`Elemento obrigatório não encontrado: ${selector}`);
    return element;
  }

  private createNumberButtons(): void {
    const firstNumber = this.config.minimumNumber ?? 1;
    for (let number = firstNumber; number < firstNumber + this.config.numberCount; number += 1) {
      const button = document.createElement("button");
      button.className = "number-button";
      button.type = "button";
      button.textContent = formatNumber(number);
      button.dataset.number = String(number);
      button.setAttribute("aria-label", `Dezena ${formatNumber(number)}`);
      button.setAttribute("aria-pressed", "false");
      button.addEventListener("click", () => this.actions?.toggleNumber(number));
      this.grid.append(button);
    }
  }

  private renderSummary(state: GameViewState): void {
    this.result.replaceChildren();
    this.renderStatistics(state.statistics, state.historyReady);

    if (state.numbers.length === 0) {
      this.result.innerHTML = '<span class="result-placeholder">Escolha números no volante</span>';
      this.message.textContent = "Suas dezenas vão aparecer aqui.";
      return;
    }

    for (const number of this.currentNumbers) {
      const ball = document.createElement("span");
      ball.className = "result-ball";
      ball.textContent = formatNumber(number);
      this.result.append(ball);
    }

    if (state.numbers.length < this.config.gameSize) {
      const missing = this.config.gameSize - state.numbers.length;
      this.message.textContent = `Faltam ${missing} ${missing === 1 ? "dezena" : "dezenas"} para completar.`;
      return;
    }

    const outsideStatistics =
      state.statistics?.filter(
        (statistic) => statistic.value < statistic.minimum || statistic.value > statistic.maximum,
      ) ?? [];
    this.message.textContent = state.previousContest
      ? `Essa combinação já saiu no concurso ${state.previousContest}.`
      : state.wasGenerated
        ? "Sugestão inédita dentro das faixas estatísticas."
        : outsideStatistics.length === 0
          ? "Combinação inédita dentro das faixas estatísticas."
          : "Combinação fora de uma ou mais faixas estatísticas.";
  }

  private renderStatistics(statistics: readonly Statistic[] | null, historyReady: boolean): void {
    this.statisticsGrid.replaceChildren();

    if (!statistics) {
      const placeholder = document.createElement("p");
      placeholder.className = "stats-placeholder";
      placeholder.textContent =
        !historyReady
          ? "Carregando o histórico para analisar as dezenas."
          : `Marque ${this.config.gameSize} dezenas para conferir as estatísticas.`;
      this.statisticsGrid.append(placeholder);
      this.statisticsWarning.className = "stats-warning is-neutral";
      this.statisticsWarning.textContent =
        this.statisticsContestCount && this.statisticsContestCount > 0
          ? `Estatísticas atualizadas com os últimos ${this.statisticsContestCount} concursos. Marque ${this.config.gameSize} dezenas para conferir.`
          : `A análise considera jogos completos de ${this.config.gameSize} dezenas.`;
      return;
    }

    const outsideStatistics: Statistic[] = [];
    for (const statistic of statistics) {
      const isWithinRange =
        statistic.value >= statistic.minimum && statistic.value <= statistic.maximum;
      if (!isWithinRange) outsideStatistics.push(statistic);

      const item = document.createElement("div");
      item.className = `stat-item ${isWithinRange ? "is-within-range" : "is-outside-range"}`;

      const label = document.createElement("span");
      label.className = "stat-label";
      label.textContent = statistic.label;

      const value = document.createElement("strong");
      value.textContent = String(statistic.value);

      const target = document.createElement("span");
      target.className = "stat-target";
      target.textContent = `${this.config.rangeLabel} ${statistic.minimum}–${statistic.maximum}`;

      item.append(label, value, target);
      this.statisticsGrid.append(item);
    }

    this.statisticsWarning.className = `stats-warning ${
      outsideStatistics.length === 0 ? "is-within-range" : "is-outside-range"
    }`;
    this.statisticsWarning.textContent =
      `${this.statisticsContestCount ? `Estatísticas recalculadas com os últimos ${this.statisticsContestCount} concursos. ` : ""}${
        outsideStatistics.length === 0
          ? "Todas as estatísticas estão dentro das faixas definidas."
          : `Fora da faixa: ${outsideStatistics
              .map(
                (statistic) =>
                  `${statistic.label} (${statistic.value}; ${this.config.rangeLabel} ${statistic.minimum}–${statistic.maximum})`,
              )
              .join(", ")}.`
      }`;
  }

  private createSavedGameCard(cardData: SavedGameCard): HTMLElement {
    const { game, scores } = cardData;
    const card = document.createElement("article");
    card.className = "saved-game-card";
    card.classList.toggle("is-used", game.usado);

    const date = document.createElement("p");
    date.className = "saved-game-date";
    date.textContent = `Salvo em ${new Date(game.salvoEm).toLocaleString("pt-BR")}`;
    card.append(date);

    const loadButton = document.createElement("button");
    loadButton.className = "saved-game-load";
    loadButton.type = "button";
    loadButton.setAttribute(
      "aria-label",
      `Carregar jogo ${game.dezenas.map(formatNumber).join(", ")} no volante`,
    );

    const numbers = document.createElement("span");
    numbers.className = "saved-game-numbers";
    for (const number of game.dezenas) {
      const ball = document.createElement("span");
      ball.className = "saved-game-number";
      ball.textContent = formatNumber(number);
      numbers.append(ball);
    }

    const loadHint = document.createElement("span");
    loadHint.className = "saved-game-load-hint";
    loadHint.textContent = game.usado
      ? `Jogo usado${game.usadoEm ? ` em ${new Date(game.usadoEm).toLocaleDateString("pt-BR")}` : ""} - carregar novamente`
      : "Carregar no volante";
    loadButton.append(numbers, loadHint);
    loadButton.addEventListener("click", () => this.actions?.loadSaved(game));

    const usedButton = document.createElement("button");
    usedButton.className = "saved-game-used";
    usedButton.type = "button";
    usedButton.textContent = game.usado ? "Desmarcar uso" : "Marcar como usado";
    usedButton.setAttribute(
      "aria-pressed",
      String(game.usado),
    );
    usedButton.addEventListener("click", () => this.actions?.toggleUsed(game));

    const removeButton = document.createElement("button");
    removeButton.className = "saved-game-remove";
    removeButton.type = "button";
    removeButton.textContent = "Remover";
    removeButton.setAttribute(
      "aria-label",
      `Remover jogo ${game.dezenas.map(formatNumber).join(", ")}`,
    );
    removeButton.addEventListener("click", () => this.actions?.removeSaved(game));

    const cardActions = document.createElement("div");
    cardActions.className = "saved-game-actions";
    cardActions.append(loadButton);

    const managementActions = document.createElement("div");
    managementActions.className = "saved-game-management-actions";
    managementActions.append(usedButton, removeButton);
    cardActions.append(managementActions);
    card.append(cardActions);

    const scoreTitle = document.createElement("p");
    scoreTitle.className = "saved-game-score-title";
    scoreTitle.textContent = scores
      ? `Acertos por faixa nos ${cardData.historyCount} concursos`
      : "Aguardando histórico para conferir os acertos";
    card.append(scoreTitle);

    if (scores) {
      const tiers = document.createElement("div");
      tiers.className = "saved-game-tiers";
      for (const tier of this.config.prizeTiers) {
        const tierElement = document.createElement("div");
        tierElement.className = "saved-game-tier";

        const label = document.createElement("span");
        label.textContent = `${tier} acertos`;
        const value = document.createElement("strong");
        value.textContent = String(scores.get(tier) ?? 0);

        tierElement.append(label, value);
        tiers.append(tierElement);
      }
      card.append(tiers);
    }

    return card;
  }

  private async copyCombination(): Promise<void> {
    if (this.currentNumbers.length !== this.config.gameSize) return;

    const combination = this.currentNumbers.map(formatNumber).join(" - ");
    try {
      await navigator.clipboard.writeText(combination);
      this.copyFeedback.textContent = "Dezenas copiadas!";
    } catch {
      this.copyFeedback.textContent = "Não foi possível copiar. Selecione e copie as dezenas manualmente.";
    }
  }

  private async copyPixKey(): Promise<void> {
    const value = this.pixKey.textContent?.trim();
    if (!value) {
      this.pixCopyFeedback.classList.add("is-error");
      this.pixCopyFeedback.textContent = "A chave Pix não está disponível.";
      return;
    }

    this.pixCopyButton.disabled = true;
    this.pixCopyFeedback.classList.remove("is-error");
    this.pixCopyFeedback.textContent = "";

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(value);
      } else if (!this.copyTextWithFallback(value)) {
        throw new Error("O navegador não permitiu copiar a chave.");
      }

      this.pixCopyFeedback.textContent = "Chave Pix copiada. Agora é só colar no app do seu banco.";
    } catch {
      this.pixCopyFeedback.classList.add("is-error");
      this.pixCopyFeedback.textContent =
        "Não foi possível copiar automaticamente. Pressione e segure a chave para copiá-la.";
    } finally {
      this.pixCopyButton.disabled = false;
    }
  }

  private copyTextWithFallback(value: string): boolean {
    const textArea = document.createElement("textarea");
    textArea.value = value;
    textArea.setAttribute("readonly", "");
    textArea.style.position = "fixed";
    textArea.style.opacity = "0";
    document.body.append(textArea);
    textArea.select();
    textArea.setSelectionRange(0, value.length);

    try {
      return document.execCommand("copy");
    } finally {
      textArea.remove();
    }
  }
}
