import {
  combinationKey,
  type DrawRecord,
  type GenerationResult,
  type LotteryGameModel,
  type Statistic,
} from "./Types.js";

const GAME_SIZE = 50;
const MIN_NUMBER = 0;
const MAX_NUMBER = 99;
const NUMBERS = Array.from({ length: MAX_NUMBER - MIN_NUMBER + 1 }, (_, index) => index);
const PRIME_NUMBERS = new Set([
  2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89,
  97,
]);
const FIBONACCI_NUMBERS = new Set([0, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89]);

interface StatisticDefinition {
  key: string;
  label: string;
  minimum: number;
  maximum: number;
}

// 5th–95th percentile reference bands from 100,000 simulated 50-of-100 tickets.
const STATISTIC_DEFINITIONS = [
  { key: "sum", label: "Soma", minimum: 2236, maximum: 2712 },
  { key: "odd", label: "Ímpares", minimum: 21, maximum: 29 },
  { key: "even", label: "Pares", minimum: 21, maximum: 29 },
  { key: "repeated", label: "Repetidas do último", minimum: 7, maximum: 13 },
  { key: "prime", label: "Primos", minimum: 9, maximum: 16 },
  { key: "fibonacci", label: "Fibonacci", minimum: 3, maximum: 8 },
  { key: "multipleOfThree", label: "Múltiplos de 3", minimum: 13, maximum: 21 },
  { key: "lowerHalf", label: "Dezenas de 00–49", minimum: 21, maximum: 29 },
] as const satisfies readonly StatisticDefinition[];

type StatisticKey = (typeof STATISTIC_DEFINITIONS)[number]["key"];

export class LotomaniaGame implements LotteryGameModel {
  private readonly selected = new Set<number>();
  private readonly generatedCombinations = new Set<string>();

  get numbers(): number[] {
    return [...this.selected].sort((first, second) => first - second);
  }

  toggle(number: number): boolean {
    if (!Number.isInteger(number) || number < MIN_NUMBER || number > MAX_NUMBER) return false;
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

  mirror(): boolean {
    if (this.selected.size !== GAME_SIZE) return false;
    this.select(NUMBERS.filter((number) => !this.selected.has(number)));
    return true;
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
      lowerHalf: numbers.filter((number) => number <= 49).length,
    };

    return STATISTIC_DEFINITIONS.map(({ key, label, minimum, maximum }) => ({
      label,
      value: values[key],
      minimum,
      maximum,
    }));
  }

  generate(history: readonly DrawRecord[]): GenerationResult {
    if (history.length === 0) {
      return { success: false, message: "Aguarde o carregamento do histórico antes de gerar sugestões." };
    }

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
      if (!meetsStatistics || this.generatedCombinations.has(key)) continue;

      this.generatedCombinations.add(key);
      this.select(candidate);
      return { success: true, numbers: candidate };
    }

    return {
      success: false,
      message: "Não foi possível encontrar uma combinação inédita dentro das faixas estatísticas. Tente novamente.",
    };
  }
}
