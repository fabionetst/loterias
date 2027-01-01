import {
  combinationKey,
  MONTH_NAMES,
  type DrawRecord,
  type GenerationResult,
  type LotteryGameModel,
  type Statistic,
} from "./Types.js";

const MIN_GAME_SIZE = 7;
const MAX_GAME_SIZE = 15;
const MAX_NUMBER = 31;
const SIMULATION_COUNT = 20_000;
const LOWER_PERCENTILE = 0.05;
const UPPER_PERCENTILE = 0.95;
const NUMBERS = Array.from({ length: MAX_NUMBER }, (_, index) => index + 1);
const PRIME_NUMBERS = new Set([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31]);
const FIBONACCI_NUMBERS = new Set([1, 2, 3, 5, 8, 13, 21]);
const STATISTIC_DEFINITIONS = [
  { key: "sum", label: "Soma" },
  { key: "odd", label: "Ímpares" },
  { key: "even", label: "Pares" },
  { key: "repeated", label: "Repetidas do último" },
  { key: "prime", label: "Primos" },
  { key: "fibonacci", label: "Fibonacci" },
  { key: "multipleOfThree", label: "Múltiplos de 3" },
] as const;

type StatisticKey = (typeof STATISTIC_DEFINITIONS)[number]["key"] | "monthFrequency";

interface HistoricalBand {
  minimum: number;
  maximum: number;
}

export class DiaDeSorteGame implements LotteryGameModel {
  private readonly selected = new Set<number>();
  private readonly generatedCombinations = new Set<string>();
  private readonly historicalBands = new WeakMap<
    readonly DrawRecord[],
    Map<number, ReadonlyMap<StatisticKey, HistoricalBand>>
  >();
  private selectedGameSize = MIN_GAME_SIZE;
  private selectedMonth: string | null = null;

  get numbers(): number[] {
    return [...this.selected].sort((first, second) => first - second);
  }

  get month(): string | null {
    return this.selectedMonth;
  }

  setGameSize(size: number): boolean {
    if (!Number.isInteger(size) || size < MIN_GAME_SIZE || size > MAX_GAME_SIZE) return false;
    this.selectedGameSize = size;
    this.selected.clear();
    return true;
  }

  selectMonth(month: string | null): boolean {
    if (month !== null && !(MONTH_NAMES as readonly string[]).includes(month)) return false;
    this.selectedMonth = month;
    return true;
  }

  toggle(number: number): boolean {
    if (!Number.isInteger(number) || number < 1 || number > MAX_NUMBER) return false;
    if (this.selected.has(number)) {
      this.selected.delete(number);
      return true;
    }

    if (this.selected.size >= this.selectedGameSize) return false;
    this.selected.add(number);
    return true;
  }

  clear(): void {
    this.selected.clear();
    this.selectedMonth = null;
  }

  select(numbers: readonly number[]): void {
    if (numbers.length >= MIN_GAME_SIZE && numbers.length <= MAX_GAME_SIZE) {
      this.selectedGameSize = numbers.length;
    }
    this.selected.clear();
    for (const number of numbers) this.selected.add(number);
  }

  wasGenerated(numbers: readonly number[], month = this.selectedMonth): boolean {
    return month
      ? this.generatedCombinations.has(`${combinationKey(numbers)}|${month}`)
      : false;
  }

  analyze(
    numbers: readonly number[],
    history: readonly DrawRecord[],
    month = this.selectedMonth,
  ): Statistic[] | null {
    if (!history.length || numbers.length !== this.selectedGameSize || !month) return null;

    const latestNumbers = new Set(history.at(-1)?.dezenas ?? []);
    const values: Record<StatisticKey, number> = {
      sum: numbers.reduce((sum, number) => sum + number, 0),
      odd: numbers.filter((number) => number % 2 !== 0).length,
      even: numbers.filter((number) => number % 2 === 0).length,
      repeated: numbers.filter((number) => latestNumbers.has(number)).length,
      prime: numbers.filter((number) => PRIME_NUMBERS.has(number)).length,
      fibonacci: numbers.filter((number) => FIBONACCI_NUMBERS.has(number)).length,
      multipleOfThree: numbers.filter((number) => number % 3 === 0).length,
      monthFrequency: history.filter((draw) => draw.mesSorte === month).length,
    };
    const bands = this.getHistoricalBands(history, this.selectedGameSize);

    return [
      ...STATISTIC_DEFINITIONS.map(({ key, label }) => {
        const band = bands.get(key);
        if (!band) throw new Error(`Faixa estatística ausente: ${key}`);
        return { label, value: values[key], ...band };
      }),
      {
        label: `Frequência de ${month}`,
        value: values.monthFrequency,
        ...(bands.get("monthFrequency") ?? { minimum: 0, maximum: history.length }),
      },
    ];
  }

  generate(history: readonly DrawRecord[]): GenerationResult {
    if (history.length === 0) {
      return { success: false, message: "Aguarde o carregamento do histórico antes de gerar sugestões." };
    }

    const drawnGames = new Set(
      history
        .filter((draw): draw is DrawRecord & { mesSorte: string } => Boolean(draw.mesSorte))
        .map((draw) => `${combinationKey(draw.dezenas)}|${draw.mesSorte}`),
    );
    for (let attempt = 0; attempt < 10_000; attempt += 1) {
      const shuffled = [...NUMBERS];
      for (let index = shuffled.length - 1; index > 0; index -= 1) {
        const randomIndex = Math.floor(Math.random() * (index + 1));
        [shuffled[index], shuffled[randomIndex]] = [shuffled[randomIndex], shuffled[index]];
      }

      const candidate = shuffled
        .slice(0, this.selectedGameSize)
        .sort((first, second) => first - second);
      const month = MONTH_NAMES[Math.floor(Math.random() * MONTH_NAMES.length)];
      const key = `${combinationKey(candidate)}|${month}`;
      const statistics = this.analyze(candidate, history, month);
      const meetsStatistics =
        statistics?.every(
          (statistic) => statistic.value >= statistic.minimum && statistic.value <= statistic.maximum,
        ) ?? false;
      if (!meetsStatistics || drawnGames.has(key) || this.generatedCombinations.has(key)) continue;

      this.generatedCombinations.add(key);
      this.select(candidate);
      this.selectMonth(month);
      return { success: true, numbers: candidate };
    }

    return {
      success: false,
      message: "Não foi possível encontrar uma combinação inédita dentro das faixas estatísticas. Tente novamente.",
    };
  }

  private getHistoricalBands(
    history: readonly DrawRecord[],
    gameSize: number,
  ): ReadonlyMap<StatisticKey, HistoricalBand> {
    let cachedSizes = this.historicalBands.get(history);
    if (!cachedSizes) {
      cachedSizes = new Map();
      this.historicalBands.set(history, cachedSizes);
    }
    const cached = cachedSizes.get(gameSize);
    if (cached) return cached;

    const samples = new Map<StatisticKey, number[]>(
      STATISTIC_DEFINITIONS.map(({ key }) => [key, []]),
    );
    const latestNumbers = new Set(history.at(-1)?.dezenas ?? []);
    for (let sample = 0; sample < SIMULATION_COUNT; sample += 1) {
      const shuffled = [...NUMBERS];
      for (let index = shuffled.length - 1; index > 0; index -= 1) {
        const randomIndex = Math.floor(Math.random() * (index + 1));
        [shuffled[index], shuffled[randomIndex]] = [shuffled[randomIndex], shuffled[index]];
      }
      const numbers = shuffled.slice(0, gameSize);
      samples.get("sum")?.push(numbers.reduce((sum, number) => sum + number, 0));
      samples.get("odd")?.push(numbers.filter((number) => number % 2 !== 0).length);
      samples.get("even")?.push(numbers.filter((number) => number % 2 === 0).length);
      samples.get("repeated")?.push(numbers.filter((number) => latestNumbers.has(number)).length);
      samples.get("prime")?.push(numbers.filter((number) => PRIME_NUMBERS.has(number)).length);
      samples.get("fibonacci")?.push(numbers.filter((number) => FIBONACCI_NUMBERS.has(number)).length);
      samples.get("multipleOfThree")?.push(numbers.filter((number) => number % 3 === 0).length);
    }

    samples.set(
      "monthFrequency",
      MONTH_NAMES.map((month) => history.filter((draw) => draw.mesSorte === month).length),
    );
    const bands = new Map<StatisticKey, HistoricalBand>();
    for (const [key, values] of samples) {
      values.sort((first, second) => first - second);
      const lastIndex = values.length - 1;
      bands.set(
        key,
        values.length === 0
          ? { minimum: 0, maximum: gameSize }
          : {
              minimum: values[Math.floor(lastIndex * LOWER_PERCENTILE)],
              maximum: values[Math.ceil(lastIndex * UPPER_PERCENTILE)],
            },
      );
    }

    cachedSizes.set(gameSize, bands);
    return bands;
  }
}
