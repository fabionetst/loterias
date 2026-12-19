import { copyFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { defineConfig } from "vite";

const projectRoot = import.meta.dirname;

export default defineConfig({
  plugins: [
    {
      name: "copy-lottery-history",
      apply: "build",
      async writeBundle() {
        const outputDirectory = resolve(projectRoot, "dist/data");
        await mkdir(outputDirectory, { recursive: true });
        await copyFile(
          resolve(projectRoot, "data/lotofacil.json"),
          resolve(outputDirectory, "lotofacil.json"),
        );
      },
    },
  ],
  build: {
    rolldownOptions: {
      input: {
        home: resolve(projectRoot, "index.html"),
        lotofacil: resolve(projectRoot, "lotofacil.html"),
        admin: resolve(projectRoot, "admin.html"),
      },
    },
  },
});
