import { describe, expect, it } from "vitest";
import { parseGitHubTrendingHtml } from "../src/integrations/github.js";

describe("parseGitHubTrendingHtml", () => {
  it("extracts unique owner/repo entries and stars today while skipping reserved paths", () => {
    const sampleHtml = `
      <article class="Box-row">
        <h2 class="h3 lh-condensed">
          <a href="/sponsors/someone">Sponsor link</a>
        </h2>
      </article>
      <article class="Box-row">
        <h2 class="h3 lh-condensed">
          <a data-hydro-click="x" href="/ollama/ollama">
            ollama / ollama
          </a>
        </h2>
        <span class="d-inline-block float-sm-right">1,245 stars today</span>
      </article>
      <article class="Box-row">
        <h2 class="h3 lh-condensed">
          <a href="/ollama/ollama">Duplicate entry</a>
        </h2>
      </article>
      <article class="Box-row">
        <h2 class="h3 lh-condensed">
          <a href="/vercel/next.js">vercel / next.js</a>
        </h2>
        <span>842 stars this week</span>
      </article>
    `;

    const parsed = parseGitHubTrendingHtml(sampleHtml, 10);
    expect(parsed).toEqual([
      { owner: "ollama", repo: "ollama", fullName: "ollama/ollama", starsToday: 1245 },
      { owner: "vercel", repo: "next.js", fullName: "vercel/next.js", starsToday: 842 },
    ]);
  });
});
