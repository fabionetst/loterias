import {
  combinationKey,
  type DrawRecord,
  type GenerationResult,
  type LotteryGameModel,
  type Statistic,
} from "./Types.js";

const GAME_SIZE = 5;
const MAX_NUMBER = 80;
const LOWER_PERCENTILE = 0.05;
const UPPER_PERCENTILE = 0.95;
const NUMBERS = Array.from({ length: MAX_NUMBER }, (_, index) => index + 1);
const PRIME_NUMBERS = new Set([
  2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79,
]);
const FIBONACCI_NUMBERS = new Set([1, 2, 3, 5, 8, 13, 21, 34, 55]);

interface HistoricalBand {
  minimum: number;
  maximum: number;
}

const STATISTIC_DEFINITIONS = [
  { key: "sum", label: "Soma" },
  { key: "odd", label: "Ímpares" },
  { key: "even", label: "Pares" },
  { key: "repeated", label: "Repetidas do último" },
  { key: "prime", label: "Primos" },
  { key: "fibonacci", label: "Fibonacci" },
  { key: "multipleOfThree", label: "Múltiplos de 3" },
  { key: "lowerHalf", label: "Dezenas de 01–40" },
] as const;

type StatisticKey = (typeof STATISTIC_DEFINITIONS)[number]["key"];

export class QuinaGame implements LotteryGameModel {
  private readonly selected = new Set<number>();
  private readonly generatedCombinations = new Set<string>();
  private readonly historicalBands = new WeakMap<
    readonly DrawRecord[],
    ReadonlyMap<StatisticKey, HistoricalBand>
  >();

  get numbers(): number[] {
    return [...this.selected].sort((first, second) => first - second);
  }

  toggle(number: number): boolean {
    if (!Number.isInteger(number) || number < 1 || number > MAX_NUMBER) return false;
    if (this.selected.has(number)) {
      this.selected.delete(number);
      return true;
    }

    if (this.selected.size >= GAME_SIZE) return false;
    this.selected.add(number);
    return true;
  }

  clear(): void {
    this.selected.clear();
  }

  select(numbers: readonly number[]): void {
    this.selected.clear();
    for (const number of numbers) this.selected.add(number);
  }

  wasGenerated(numbers: readonly number[]): boolean {
    return this.generatedCombinations.has(combinationKey(numbers));
  }

  analyze(numbers: readonly number[], history: readonly DrawRecord[]): Statistic[] | null {
    const latestDraw = history.at(-1);
    if (!latestDraw || numbers.length !== GAME_SIZE) return null;

    const latestNumbers = new Set(latestDraw.dezenas);
    const values: Record<StatisticKey, number> = {
      sum: numbers.reduce((sum, number) => sum + number, 0),
      odd: numbers.filter((number) => number % 2 !== 0).length,
      even: numbers.filter((number) => number % 2 === 0).length,
      repeated: numbers.filter((number) => latestNumbers.has(number)).length,
      prime: numbers.filter((number) => PRIME_NUMBERS.has(number)).length,
      fibonacci: numbers.filter((number) => FIBONACCI_NUMBERS.has(number)).length,
      multipleOfThree: numbers.filter((number) => number % 3 === 0).length,
      lowerHalf: numbers.filter((number) => number <= 40).length,
    };
    const bands = this.getHistoricalBands(history);

    return STATISTIC_DEFINITIONS.map(({ key, label }) => {
      const band = bands.get(key);
      if (!band) throw new Error(`Faixa estatística ausente: ${key}`);
      return { label, value: values[key], ...band };
    });
  }

  generate(history: readonly DrawRecord[]): GenerationResult {
    if (history.length === 0) {
      return { success: false, message: "Aguarde o carregamento do histórico antes de gerar sugestões." };
    }

    const drawnCombinations = new Set(history.map((draw) => combinationKey(draw.dezenas)));
    for (let attempt = 0; attempt < 10_000; attempt += 1) {
      const shuffled = [...NUMBERS];
      for (let index = shuffled.length - 1; index > 0; index -= 1) {
        const randomIndex = Math.floor(Math.random() * (index + 1));
        [shuffled[index], shuffled[randomIndex]] = [shuffled[randomIndex], shuffled[index]];
      }

      const candidate = shuffled.slice(0, GAME_SIZE).sort((first, second) => first - second);
      const key = combinationKey(candidate);
      const statistics = this.analyze(candidate, history);
      const meetsStatistics =
        statistics?.every(
          (statistic) => statistic.value >= statistic.minimum && statistic.value <= statistic.maximum,
        ) ?? false;
      if (!meetsStatistics || drawnCombinations.has(key) || this.generatedCombinations.has(key)) continue;

      this.generatedCombinations.add(key);
      this.select(candidate);
      return { success: true, numbers: candidate };
    }

    return {
      success: false,
      message: "Não foi possível encontrar uma combinação inédita dentro das faixas históricas. Tente novamente.",
    };
  }

  private getHistoricalBands(history: readonly DrawRecord[]): ReadonlyMap<StatisticKey, HistoricalBand> {
    const cached = this.historicalBands.get(history);
    if (cached) return cached;

    const samples = new Map<StatisticKey, number[]>(
      STATISTIC_DEFINITIONS.map(({ key }) => [key, []]),
    );

    for (let index = 0; index < history.length; index += 1) {
      const numbers = history[index].dezenas;
      samples.get("sum")?.push(numbers.reduce((sum, number) => sum + number, 0));
      samples.get("odd")?.push(numbers.filter((number) => number % 2 !== 0).length);
      samples.get("even")?.push(numbers.filter((number) => number % 2 === 0).length);
      samples.get("prime")?.push(numbers.filter((number) => PRIME_NUMBERS.has(number)).length);
      samples.get("fibonacci")?.push(numbers.filter((number) => FIBONACCI_NUMBERS.has(number)).length);
      samples.get("multipleOfThree")?.push(numbers.filter((number) => number % 3 === 0).length);
      samples.get("lowerHalf")?.push(numbers.filter((number) => number <= 40).length);

      if (index > 0) {
        const previousNumbers = new Set(history[index - 1].dezenas);
        samples
          .get("repeated")
          ?.push(numbers.filter((number) => previousNumbers.has(number)).length);
      }
    }

    const bands = new Map<StatisticKey, HistoricalBand>();
    for (const [key, values] of samples) {
      values.sort((first, second) => first - second);
      const lastIndex = values.length - 1;
      bands.set(
        key,
        values.length === 0
          ? { minimum: 0, maximum: GAME_SIZE }
          : {
              minimum: values[Math.floor(lastIndex * LOWER_PERCENTILE)],
              maximum: values[Math.ceil(lastIndex * UPPER_PERCENTILE)],
            },
      );
    }

    this.historicalBands.set(history, bands);
    return bands;
  }
}
