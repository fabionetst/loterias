import { copyFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { defineConfig } from "vite";

const projectRoot = import.meta.dirname;

export default defineConfig({
  plugins: [
    {
      name: "copy-project-static-files",
      apply: "build",
      async writeBundle() {
        const distDirectory = resolve(projectRoot, "dist");
        const outputDirectory = resolve(projectRoot, "dist/data");
        await mkdir(outputDirectory, { recursive: true });
        await copyFile(
          resolve(projectRoot, "data/lotofacil.json"),
          resolve(outputDirectory, "lotofacil.json"),
        );
        await copyFile(
          resolve(projectRoot, "data/megasena.json"),
          resolve(outputDirectory, "megasena.json"),
        );
        await copyFile(
          resolve(projectRoot, "data/quina.json"),
          resolve(outputDirectory, "quina.json"),
        );
        await copyFile(
          resolve(projectRoot, "data/lotomania.json"),
          resolve(outputDirectory, "lotomania.json"),
        );
        await copyFile(
          resolve(projectRoot, "data/diadesorte.json"),
          resolve(outputDirectory, "diadesorte.json"),
        );
        await copyFile(resolve(projectRoot, "robots.txt"), resolve(distDirectory, "robots.txt"));
        await copyFile(resolve(projectRoot, "sitemap.xml"), resolve(distDirectory, "sitemap.xml"));
      },
    },
  ],
  build: {
    rolldownOptions: {
      input: {
        home: resolve(projectRoot, "index.html"),
        lotofacil: resolve(projectRoot, "lotofacil.html"),
        megasena: resolve(projectRoot, "megasena.html"),
        quina: resolve(projectRoot, "quina.html"),
        lotomania: resolve(projectRoot, "lotomania.html"),
        diadesorte: resolve(projectRoot, "diadesorte.html"),
        admin: resolve(projectRoot, "admin.html"),
      },
    },
  },
});
