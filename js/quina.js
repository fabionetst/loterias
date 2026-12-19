import { LotteryApp } from "./LotteryApp.js";
import { QuinaGame } from "./QuinaGame.js";
new LotteryApp(new QuinaGame(), {
    numberCount: 80,
    gameSize: 5,
    maximumNumber: 80,
    prizeTiers: [5, 4, 3, 2],
    rangeLabel: "faixa histórica",
    dataFilePath: "data/quina.json",
    storageKey: "quina-historico-v1",
    dataPath: "./data/quina.json",
    apiSlug: "quina",
    savedGamesStorageKey: "quina-jogos-salvos-v1",
}).start();
