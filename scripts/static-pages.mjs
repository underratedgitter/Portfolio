import { mkdir, writeFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import { projects } from "../src/data/content.ts";

const dist = new URL("../dist/", import.meta.url);

const server = await createServer({ server: { middlewareMode: true }, appType: "custom" });
try {
  const { ResumePage, NotFoundPage, CaseStudyPage } = await server.ssrLoadModule("/src/pages/StaticPages.tsx");
  await mkdir(new URL("resume/", dist), { recursive: true });
  const featured = projects.filter((project) => project.featured);
  await Promise.all(featured.map((project) => mkdir(new URL(`work/${project.id}/`, dist), { recursive: true })));
  await Promise.all([
    ...featured.map((project) =>
      writeFile(new URL(`work/${project.id}/index.html`, dist), `<!doctype html>${renderToStaticMarkup(createElement(CaseStudyPage, { project }))}`),
    ),
    writeFile(new URL("resume/index.html", dist), `<!doctype html>${renderToStaticMarkup(createElement(ResumePage))}`),
    writeFile(new URL("404.html", dist), `<!doctype html>${renderToStaticMarkup(createElement(NotFoundPage))}`),
  ]);
} finally {
  await server.close();
}
