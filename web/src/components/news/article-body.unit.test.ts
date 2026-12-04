import { describe, it, expect } from "vitest";
import { prepareBody } from "./article-body";

const p = (src: string) => `<p><img src="${src}" alt=""></p>`;

describe("corps d'article", () => {
  it("ne répète plus la couverture dans le texte", () => {
    const { html, gallery } = prepareBody(
      `${p("/media/affiche.jpeg")}<p>Texte de l'article</p>`,
      ["/media/affiche.jpeg"],
      "/media/affiche.jpeg",
    );
    expect(html).not.toContain("affiche.jpeg");
    expect(html).toContain("Texte de l'article");
    expect(gallery).toEqual([]);
  });

  it("garde le déplacement des photos quand l'article en a plusieurs", () => {
    const { html, gallery } = prepareBody(
      `${p("/media/a.jpg")}${p("/media/b.jpg")}<p>Texte</p>`,
      ["/media/a.jpg", "/media/b.jpg"],
      "/media/a.jpg",
    );
    expect(html).toBe("<p>Texte</p>");
    expect(gallery).toEqual(["/media/b.jpg"]);
  });

  it("laisse intact un article qui n'est qu'une image", () => {
    const source = p("/media/affiche.jpeg");
    const { html } = prepareBody(source, ["/media/affiche.jpeg"]);
    expect(html).toBe(source);
  });
});
