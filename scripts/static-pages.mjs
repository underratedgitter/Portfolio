import { mkdir, writeFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const server = await createServer({ server: { middlewareMode: true }, appType: "custom" });
try {
  const { ResumePage, NotFoundPage } = await server.ssrLoadModule("/src/pages/StaticPages.tsx");
  await mkdir("dist/resume", { recursive: true });
  await Promise.all([
    writeFile("dist/resume/index.html", `<!doctype html>${renderToStaticMarkup(createElement(ResumePage))}`),
    writeFile("dist/404.html", `<!doctype html>${renderToStaticMarkup(createElement(NotFoundPage))}`),
  ]);
} finally {
  await server.close();
}
