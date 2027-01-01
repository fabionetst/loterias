import { formatNumber, } from "./Types.js";
export class LotteryView {
    config;
    grid = this.requireElement("#number-grid");
    picker = this.requireElement(".picker-card");
    count = this.requireElement("#selection-count");
    hint = this.requireElement("#selection-hint");
    message = this.requireElement("#result-message");
    result = this.requireElement("#result-numbers");
    statisticsGrid = this.requireElement("#stats-grid");
    statisticsWarning = this.requireElement("#stats-warning");
    clearButton = this.requireElement("#clear-button");
    generateButton = this.requireElement("#generate-button");
    saveButton = this.requireElement("#save-game-button");
    mirrorButton = document.querySelector("#mirror-button");
    copyButton = this.requireElement("#copy-button");
    copyFeedback = this.requireElement("#copy-feedback");
    savedCount = this.requireElement("#saved-games-count");
    savedStatus = this.requireElement("#saved-games-status");
    savedList = this.requireElement("#saved-games-list");
    pixKey = this.requireElement("#donation-pix-key");
    pixCopyButton = this.requireElement("#copy-pix-button");
    pixCopyFeedback = this.requireElement("#pix-copy-feedback");
    historyStatus = this.requireElement("#history-status");
    adminLogoutButton = this.requireElement("#admin-logout-button");
    downloadHistoryButton = this.requireElement("#download-history-button");
    statisticsPeriodInput = this.requireElement("#stats-period-input");
    statisticsUpdateButton = this.requireElement("#stats-update-button");
    statisticsPeriodLabel = this.requireElement("#stats-period-label");
    chartsPeriodSelect = this.requireElement("#charts-period-select");
    chartTypeSelect = this.requireElement("#chart-type-select");
    chartsTitle = this.requireElement("#charts-title");
    chartsSummary = this.requireElement("#charts-summary");
    chartsList = this.requireElement("#charts-list");
    chartsNote = this.requireElement("#charts-note");
    gameSizeSelect = document.querySelector("#game-size-select");
    gameSizeCount = document.querySelector("#game-size-count");
    monthSelect = document.querySelector("#month-select");
    actions = null;
    currentNumbers = [];
    currentGameSize;
    currentMonth = null;
    adminAuthenticated = false;
    historyReady = false;
    statisticsContestCount = null;
    statisticsTotalCount = 0;
    constructor(config) {
        this.config = config;
        this.currentGameSize = config.gameSize;
    }
    bind(actions) {
        this.actions = actions;
        this.createNumberButtons();
        this.clearButton.addEventListener("click", () => actions.clearSelection());
        this.generateButton.addEventListener("click", () => actions.generate());
        if (this.config.mirrorEnabled) {
            if (!this.mirrorButton)
                throw new Error("Elemento obrigatório não encontrado: #mirror-button");
            this.mirrorButton.hidden = false;
            this.mirrorButton.addEventListener("click", () => actions.mirror());
        }
        else if (this.mirrorButton) {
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
            }
            else {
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
        this.chartsPeriodSelect.addEventListener("change", () => {
            const period = this.chartsPeriodSelect.value;
            actions.updateCharts(period === "all" ? null : Number(period));
        });
        this.chartTypeSelect.addEventListener("change", () => {
            const period = this.chartsPeriodSelect.value;
            actions.updateCharts(period === "all" ? null : Number(period));
        });
        if (this.config.gameSizes) {
            if (!this.gameSizeSelect || !this.gameSizeCount) {
                throw new Error("Elementos obrigatórios não encontrados: #game-size-select e #game-size-count");
            }
            this.gameSizeSelect.addEventListener("change", () => {
                actions.updateGameSize(Number(this.gameSizeSelect?.value));
            });
        }
        if (this.config.monthOptions) {
            if (!this.monthSelect)
                throw new Error("Elemento obrigatório não encontrado: #month-select");
            this.monthSelect.addEventListener("change", () => {
                const month = this.monthSelect?.value ?? "";
                actions.selectMonth(month || null);
            });
        }
    }
    renderGame(state) {
        this.currentNumbers = [...state.numbers].sort((first, second) => first - second);
        this.currentGameSize = state.gameSize;
        this.currentMonth = state.month;
        this.count.textContent = formatNumber(this.currentNumbers.length);
        if (this.gameSizeCount)
            this.gameSizeCount.textContent = String(this.currentGameSize);
        if (this.gameSizeSelect)
            this.gameSizeSelect.value = String(this.currentGameSize);
        if (this.monthSelect)
            this.monthSelect.value = this.currentMonth ?? "";
        this.hint.textContent =
            this.currentNumbers.length === 0
                ? "Nenhuma dezena selecionada"
                : `${this.currentNumbers.length} ${this.currentNumbers.length === 1 ? "dezena selecionada" : "dezenas selecionadas"}`;
        for (const button of this.grid.querySelectorAll(".number-button")) {
            const number = Number(button.dataset.number);
            const isSelected = this.currentNumbers.includes(number);
            button.classList.toggle("is-selected", isSelected);
            button.setAttribute("aria-pressed", String(isSelected));
        }
        this.generateButton.disabled = !state.historyReady;
        const gameComplete = this.isCurrentGameComplete();
        this.saveButton.disabled = !gameComplete || state.isSaved;
        this.saveButton.textContent = state.isSaved ? "Jogo salvo" : "Salvar jogo";
        this.saveButton.classList.toggle("is-saved", state.isSaved);
        this.saveButton.setAttribute("aria-label", state.isSaved ? "Jogo salvo" : "Salvar jogo");
        this.copyButton.disabled = !gameComplete;
        if (this.mirrorButton) {
            this.mirrorButton.disabled = this.currentNumbers.length !== this.config.gameSize;
        }
        this.renderSummary(state);
    }
    renderSavedGames(cards, status, isError) {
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
    setSavedGamesStatus(message, isError) {
        this.savedStatus.classList.toggle("is-error", isError);
        this.savedStatus.textContent = message;
    }
    setHistoryStatus(message, ready) {
        this.historyStatus.textContent = message;
        this.historyReady = ready;
        this.generateButton.disabled = !ready;
        this.downloadHistoryButton.disabled = !ready || !this.adminAuthenticated;
    }
    setStatisticsPeriod(totalContests, selectedContests) {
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
    renderCharts(history, requestedContestCount) {
        const chartHistory = requestedContestCount === null
            ? history
            : history.slice(-requestedContestCount);
        const chartType = this.chartTypeSelect.value;
        this.chartsList.replaceChildren();
        this.chartsPeriodSelect.disabled = history.length === 0;
        this.chartTypeSelect.disabled = history.length === 0;
        if (history.length === 0) {
            this.chartsTitle.textContent = "Gráficos do histórico";
            this.chartsSummary.textContent = "Aguardando o carregamento dos resultados.";
            this.chartsNote.textContent = "Os gráficos serão calculados com os concursos disponíveis.";
            return;
        }
        const monthCharts = this.config.monthOptions
            ? {
                monthFrequency: {
                    title: "Meses da Sorte mais sorteados",
                    note: `Frequência de cada mês nos últimos ${chartHistory.length} concursos.`,
                    data: this.getMonthFrequencies(chartHistory),
                },
                monthOverdue: {
                    title: "Meses da Sorte mais atrasados",
                    note: "Atraso calculado desde o concurso mais recente, considerando todo o histórico carregado.",
                    data: this.getMonthDelays(history),
                },
            }
            : {};
        const configurations = {
            frequency: {
                title: "Dezenas mais sorteadas",
                note: `Frequência nos últimos ${chartHistory.length} concursos.`,
                data: this.getNumberFrequencies(chartHistory),
            },
            overdue: {
                title: "Dezenas mais atrasadas",
                note: "Atraso calculado desde o concurso mais recente, considerando todo o histórico carregado.",
                data: this.getNumberDelays(history),
            },
            ranges: {
                title: "Frequência por faixa",
                note: `Distribuição das dezenas por grupos de 10, nos últimos ${chartHistory.length} concursos.`,
                data: this.getRangeFrequencies(chartHistory),
            },
            parity: {
                title: "Ímpares x pares",
                note: `Total de dezenas sorteadas nos últimos ${chartHistory.length} concursos.`,
                data: this.getParityFrequencies(chartHistory),
            },
            ...monthCharts,
        };
        const chart = configurations[chartType] ?? configurations.frequency;
        this.chartsTitle.textContent = chart.title;
        this.chartsSummary.textContent =
            `${chartHistory.length} concursos na amostra · ${history.length} no histórico`;
        this.chartsNote.textContent = chart.note;
        this.renderChartRows(chart.data);
    }
    setAdminAccess(authenticated) {
        this.adminAuthenticated = authenticated;
        this.adminLogoutButton.hidden = !authenticated;
        this.downloadHistoryButton.hidden = !authenticated;
        this.downloadHistoryButton.disabled = !authenticated || !this.historyReady;
    }
    setSelectionHint(message) {
        this.hint.textContent = message;
    }
    setResultMessage(message) {
        this.message.textContent = message;
    }
    clearCopyFeedback() {
        this.copyFeedback.textContent = "";
    }
    scrollToPicker() {
        this.grid
            .querySelector('.number-button[aria-pressed="true"]')
            ?.focus({ preventScroll: true });
        this.picker.scrollIntoView({
            behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
            block: "center",
        });
    }
    downloadHistory(json, description) {
        const objectUrl = URL.createObjectURL(new Blob([json], { type: "application/json" }));
        const link = document.createElement("a");
        link.href = objectUrl;
        link.download = this.config.dataFilePath.split("/").at(-1) ?? "historico.json";
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
        this.setHistoryStatus(`${description} JSON baixado; substitua ${this.config.dataFilePath} manualmente para atualizar a base do projeto.`, true);
    }
    requireElement(selector) {
        const element = document.querySelector(selector);
        if (!element)
            throw new Error(`Elemento obrigatório não encontrado: ${selector}`);
        return element;
    }
    createNumberButtons() {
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
    getNumberFrequencies(history) {
        const counts = new Map();
        for (let number = this.config.minimumNumber ?? 1; number <= this.config.maximumNumber; number += 1) {
            counts.set(number, 0);
        }
        for (const draw of history) {
            for (const number of draw.dezenas)
                counts.set(number, (counts.get(number) ?? 0) + 1);
        }
        return [...counts]
            .map(([number, count]) => ({
            label: formatNumber(number),
            value: count,
            detail: `${count} ${count === 1 ? "concurso" : "concursos"}`,
        }))
            .sort((first, second) => second.value - first.value || first.label.localeCompare(second.label))
            .slice(0, 10);
    }
    getNumberDelays(history) {
        const latestFirst = [...history].reverse();
        const delays = Array.from({ length: this.config.maximumNumber - (this.config.minimumNumber ?? 1) + 1 }, (_, index) => (this.config.minimumNumber ?? 1) + index).map((number) => {
            const delay = latestFirst.findIndex((draw) => draw.dezenas.includes(number));
            return {
                label: formatNumber(number),
                value: delay < 0 ? history.length : delay,
                detail: delay < 0 ? "Nunca sorteada" : `${delay} ${delay === 1 ? "concurso" : "concursos"}`,
            };
        });
        return delays
            .sort((first, second) => second.value - first.value || first.label.localeCompare(second.label))
            .slice(0, 10);
    }
    getRangeFrequencies(history) {
        const firstNumber = this.config.minimumNumber ?? 1;
        const ranges = [];
        for (let start = firstNumber; start <= this.config.maximumNumber; start += 10) {
            const end = Math.min(start + 9, this.config.maximumNumber);
            const value = history.reduce((total, draw) => total + draw.dezenas.filter((number) => number >= start && number <= end).length, 0);
            ranges.push({
                label: `${formatNumber(start)}–${formatNumber(end)}`,
                value,
                detail: `${value} dezenas`,
            });
        }
        return ranges;
    }
    getParityFrequencies(history) {
        const odd = history.reduce((total, draw) => total + draw.dezenas.filter((number) => number % 2 !== 0).length, 0);
        const even = history.reduce((total, draw) => total + draw.dezenas.filter((number) => number % 2 === 0).length, 0);
        return [
            { label: "Ímpares", value: odd, detail: `${odd} dezenas` },
            { label: "Pares", value: even, detail: `${even} dezenas` },
        ];
    }
    getMonthFrequencies(history) {
        return (this.config.monthOptions ?? [])
            .map((month) => {
            const count = history.filter((draw) => draw.mesSorte === month).length;
            return {
                label: month,
                value: count,
                detail: `${count} ${count === 1 ? "concurso" : "concursos"}`,
            };
        })
            .sort((first, second) => second.value - first.value || first.label.localeCompare(second.label));
    }
    getMonthDelays(history) {
        const latestFirst = [...history].reverse();
        return (this.config.monthOptions ?? [])
            .map((month) => {
            const delay = latestFirst.findIndex((draw) => draw.mesSorte === month);
            return {
                label: month,
                value: delay < 0 ? history.length : delay,
                detail: delay < 0 ? "Nunca sorteado" : `${delay} ${delay === 1 ? "concurso" : "concursos"}`,
            };
        })
            .sort((first, second) => second.value - first.value || first.label.localeCompare(second.label));
    }
    isCurrentGameComplete() {
        return this.currentNumbers.length === this.currentGameSize &&
            (!this.config.monthOptions || this.currentMonth !== null);
    }
    renderChartRows(data) {
        const maximum = Math.max(...data.map((item) => item.value), 1);
        for (const item of data) {
            const row = document.createElement("li");
            row.className = "chart-row";
            const label = document.createElement("span");
            label.className = "chart-row-label";
            label.textContent = item.label;
            const track = document.createElement("span");
            track.className = "chart-track";
            track.setAttribute("aria-hidden", "true");
            const bar = document.createElement("span");
            bar.className = "chart-bar";
            bar.style.width = `${(item.value / maximum) * 100}%`;
            track.append(bar);
            const detail = document.createElement("span");
            detail.className = "chart-row-value";
            detail.textContent = item.detail;
            row.setAttribute("aria-label", `${item.label}: ${item.detail}`);
            row.append(label, track, detail);
            this.chartsList.append(row);
        }
    }
    renderSummary(state) {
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
        if (state.numbers.length < this.currentGameSize) {
            const missing = this.currentGameSize - state.numbers.length;
            this.message.textContent = `Faltam ${missing} ${missing === 1 ? "dezena" : "dezenas"} para completar.`;
            return;
        }
        if (this.config.monthOptions && !this.currentMonth) {
            this.message.textContent = "Escolha o Mês da Sorte para completar a aposta.";
            return;
        }
        const outsideStatistics = state.statistics?.filter((statistic) => statistic.value < statistic.minimum || statistic.value > statistic.maximum) ?? [];
        this.message.textContent = state.previousContest
            ? `Essa combinação${this.currentMonth ? ` com ${this.currentMonth} como Mês da Sorte` : ""} já saiu no concurso ${state.previousContest}.`
            : state.wasGenerated
                ? "Sugestão inédita dentro das faixas estatísticas."
                : outsideStatistics.length === 0
                    ? "Combinação inédita dentro das faixas estatísticas."
                    : "Combinação fora de uma ou mais faixas estatísticas.";
    }
    renderStatistics(statistics, historyReady) {
        this.statisticsGrid.replaceChildren();
        if (!statistics) {
            const placeholder = document.createElement("p");
            placeholder.className = "stats-placeholder";
            const needsMonth = this.config.monthOptions !== undefined &&
                this.currentNumbers.length === this.currentGameSize &&
                !this.currentMonth;
            placeholder.textContent =
                !historyReady
                    ? "Carregando o histórico para analisar as dezenas."
                    : needsMonth
                        ? "Escolha o Mês da Sorte para calcular as estatísticas."
                        : `Marque ${this.currentGameSize} dezenas para conferir as estatísticas.`;
            this.statisticsGrid.append(placeholder);
            this.statisticsWarning.className = "stats-warning is-neutral";
            this.statisticsWarning.textContent =
                needsMonth
                    ? "A análise considera as dezenas e o Mês da Sorte escolhidos."
                    : this.statisticsContestCount && this.statisticsContestCount > 0
                        ? `Estatísticas atualizadas com os últimos ${this.statisticsContestCount} concursos. Marque ${this.currentGameSize} dezenas para conferir.`
                        : `A análise considera jogos completos de ${this.currentGameSize} dezenas.`;
            return;
        }
        const outsideStatistics = [];
        for (const statistic of statistics) {
            const isWithinRange = statistic.value >= statistic.minimum && statistic.value <= statistic.maximum;
            if (!isWithinRange)
                outsideStatistics.push(statistic);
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
        this.statisticsWarning.className = `stats-warning ${outsideStatistics.length === 0 ? "is-within-range" : "is-outside-range"}`;
        this.statisticsWarning.textContent =
            `${this.statisticsContestCount ? `Estatísticas recalculadas com os últimos ${this.statisticsContestCount} concursos. ` : ""}${outsideStatistics.length === 0
                ? "Todas as estatísticas estão dentro das faixas definidas."
                : `Fora da faixa: ${outsideStatistics
                    .map((statistic) => `${statistic.label} (${statistic.value}; ${this.config.rangeLabel} ${statistic.minimum}–${statistic.maximum})`)
                    .join(", ")}.`}`;
    }
    createSavedGameCard(cardData) {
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
        loadButton.setAttribute("aria-label", `Carregar jogo ${game.dezenas.map(formatNumber).join(", ")}${game.mesSorte ? `, Mês da Sorte ${game.mesSorte}` : ""} no volante`);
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
        if (game.mesSorte) {
            const month = document.createElement("span");
            month.className = "saved-game-month";
            month.textContent = `Mês da Sorte: ${game.mesSorte}`;
            loadButton.append(month);
        }
        loadButton.addEventListener("click", () => this.actions?.loadSaved(game));
        const usedButton = document.createElement("button");
        usedButton.className = "saved-game-used";
        usedButton.type = "button";
        usedButton.textContent = game.usado ? "Desmarcar uso" : "Marcar como usado";
        usedButton.setAttribute("aria-pressed", String(game.usado));
        usedButton.addEventListener("click", () => this.actions?.toggleUsed(game));
        const removeButton = document.createElement("button");
        removeButton.className = "saved-game-remove";
        removeButton.type = "button";
        removeButton.textContent = "Remover";
        removeButton.setAttribute("aria-label", `Remover jogo ${game.dezenas.map(formatNumber).join(", ")}${game.mesSorte ? `, Mês da Sorte ${game.mesSorte}` : ""}`);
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
                label.textContent = tier === this.config.monthPrizeTier ? "Mês da Sorte" : `${tier} acertos`;
                const value = document.createElement("strong");
                value.textContent = String(scores.get(tier) ?? 0);
                tierElement.append(label, value);
                tiers.append(tierElement);
            }
            card.append(tiers);
        }
        return card;
    }
    async copyCombination() {
        if (!this.isCurrentGameComplete())
            return;
        const combination = [
            this.currentNumbers.map(formatNumber).join(" - "),
            ...(this.currentMonth ? [`Mês da Sorte: ${this.currentMonth}`] : []),
        ].join(" | ");
        try {
            await navigator.clipboard.writeText(combination);
            this.copyFeedback.textContent = "Dezenas copiadas!";
        }
        catch {
            this.copyFeedback.textContent = "Não foi possível copiar. Selecione e copie as dezenas manualmente.";
        }
    }
    async copyPixKey() {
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
            }
            else if (!this.copyTextWithFallback(value)) {
                throw new Error("O navegador não permitiu copiar a chave.");
            }
            this.pixCopyFeedback.textContent = "Chave Pix copiada. Agora é só colar no app do seu banco.";
        }
        catch {
            this.pixCopyFeedback.classList.add("is-error");
            this.pixCopyFeedback.textContent =
                "Não foi possível copiar automaticamente. Pressione e segure a chave para copiá-la.";
        }
        finally {
            this.pixCopyButton.disabled = false;
        }
    }
    copyTextWithFallback(value) {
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
        }
        finally {
            textArea.remove();
        }
    }
}
