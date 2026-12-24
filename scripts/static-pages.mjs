import { mkdir, writeFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import { projects } from "../src/data/content.ts";
import { addJsonLd, pageJsonLd } from "./seo.mjs";

const dist = new URL("../dist/", import.meta.url);

const render = (component, props) => `<!doctype html>${renderToStaticMarkup(createElement(component, props))}`;

const server = await createServer({ server: { middlewareMode: true }, appType: "custom" });
try {
  const { ResumePage, NotFoundPage, CaseStudyPage } = await server.ssrLoadModule("/src/pages/StaticPages.tsx");
  await mkdir(new URL("resume/", dist), { recursive: true });
  const featured = projects.filter((project) => project.featured);
  await Promise.all(featured.map((project) => mkdir(new URL(`work/${project.id}/`, dist), { recursive: true })));
  await Promise.all([
    ...featured.map((project) =>
      writeFile(new URL(`work/${project.id}/index.html`, dist), addJsonLd(render(CaseStudyPage, { project }), pageJsonLd(`/work/${project.id}/`))),
    ),
    writeFile(new URL("resume/index.html", dist), addJsonLd(render(ResumePage), pageJsonLd("/resume/"))),
    writeFile(new URL("404.html", dist), render(NotFoundPage)),
  ]);
} finally {
  await server.close();
}
