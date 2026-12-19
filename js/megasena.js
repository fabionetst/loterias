import { LotteryApp } from "./LotteryApp.js";
import { MegaSenaGame } from "./MegaSenaGame.js";
new LotteryApp(new MegaSenaGame(), {
    numberCount: 60,
    gameSize: 6,
    maximumNumber: 60,
    prizeTiers: [6, 5, 4],
    rangeLabel: "faixa histórica",
    dataFilePath: "data/megasena.json",
    storageKey: "megasena-historico-v1",
    dataPath: "./data/megasena.json",
    apiSlug: "megasena",
    savedGamesStorageKey: "megasena-jogos-salvos-v1",
}).start();
