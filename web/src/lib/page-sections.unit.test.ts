import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { splitPage, joinPage } from "./page-sections";

describe("découpage des pages en sections", () => {
  it("sépare introduction et sections sans rien perdre", () => {
    const md = "Intro\n\n<!-- section: hero -->\n# Titre\n\n<!--section:contact (colonne)-->\nTexte\n";
    const parts = splitPage(md);
    expect(parts.intro).toBe("Intro\n\n");
    expect(parts.sections.map((s) => s.name)).toEqual(["hero", "contact (colonne)"]);
    expect(joinPage(parts)).toBe(md);
  });

  it("une page sans section garde tout son texte en introduction", () => {
    expect(splitPage("Juste du texte")).toEqual({ intro: "Juste du texte", sections: [] });
  });

  it("recompose à l'identique chacune des pages réelles du site", () => {
    const dir = path.resolve("content/pages");
    const files = fs.readdirSync(dir).filter((f) => f.endsWith(".md"));
    expect(files.length).toBeGreaterThan(20);
    for (const f of files) {
      const { content } = matter(fs.readFileSync(path.join(dir, f), "utf8").replace(/\r\n?/g, "\n"));
      expect(joinPage(splitPage(content)), f).toBe(content);
    }
  });
});
