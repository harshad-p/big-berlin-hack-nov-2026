import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Home from "../src/app/page";

describe("first-load help fallback", () => {
  it("renders working native help controls before client JavaScript runs", async () => {
    const html = renderToStaticMarkup(await Home({ searchParams: Promise.resolve({}) }));
    expect(html).toContain('id="open-help" action="/" method="get"');
    const document = new DOMParser().parseFromString(html, "text/html");
    const form = document.querySelector<HTMLFormElement>("#open-help")!;
    const launcher = document.querySelector<HTMLButtonElement>('[aria-label="Ask Ramu Kaaka"]')!;
    expect(launcher.form).toBe(form);
    expect(new window.FormData(form, launcher).get("help")).toBe("open");
    expect(html).toMatch(/id="floating-support"[^>]*hidden=""/u);
  });
  it("renders the chat shell open after a native first-click submission", async () => {
    const html = renderToStaticMarkup(await Home({ searchParams: Promise.resolve({ help: "open" }) }));
    expect(html).not.toMatch(/id="floating-support"[^>]*hidden=/u);
    expect(html).toContain("Opening your chat…");
    expect(html).toContain('aria-label="Ramu Kaaka chat"');
    expect(html).toContain('aria-label="Ask Ramu Kaaka"');
  });
  it.each(["chat", "talk"])("preserves the selected %s mode in native first-load navigation", async (help) => {
    const html = renderToStaticMarkup(await Home({ searchParams: Promise.resolve({ help }) }));
    expect(html).not.toMatch(/id="floating-support"[^>]*hidden=/u);
    expect(html).toContain(help === "talk" ? "Voice conversation" : "Chat conversation");
    expect(html).not.toContain('aria-label="Choose how to communicate"');
  });
  it.each([undefined, "closed", ["open", "closed"]])("opens help only for the explicit fallback value: %s", async (help) => {
    const html = renderToStaticMarkup(await Home({ searchParams: Promise.resolve({ help }) }));
    expect(html).toMatch(/id="floating-support"[^>]*hidden=""/u);
  });
});
