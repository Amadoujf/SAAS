import { describe, expect, it, vi, beforeEach } from "vitest";
import { render } from "@testing-library/react";
import { FxScope } from "./fx-scope";
import { HeroOrb } from "./hero-orb";
import { readColor } from "./orb-shader";

function mockMatchMedia(matches: (q: string) => boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: matches(query),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

describe("readColor", () => {
  it("lit #rgb, #rrggbb et rgb(), sinon renvoie la valeur de repli", () => {
    expect(readColor("#fff", [0, 0, 0])).toEqual([1, 1, 1]);
    expect(readColor(" #ff8000 ", [0, 0, 0])).toEqual([1, 128 / 255, 0]);
    expect(readColor("rgb(0, 51, 255)", [0, 0, 0])).toEqual([0, 0.2, 1]);
    expect(readColor("", [0.1, 0.2, 0.3])).toEqual([0.1, 0.2, 0.3]);
  });
});

describe("FxScope", () => {
  beforeEach(() => mockMatchMedia(() => false));

  it("niveau dynamique : effets actifs (barre de progression, halo)", () => {
    const { container } = render(<FxScope level="dynamic"><main><p>contenu</p></main></FxScope>);
    expect(container.querySelector("[data-fx]")?.getAttribute("data-fx")).toBe("on");
    expect(container.querySelector(".fx-progress")).not.toBeNull();
    expect(container.textContent).toContain("contenu");
  });

  it("niveau discret : aucun effet ajouté, le contenu reste intact", () => {
    const { container } = render(<FxScope level="discreet"><main><p>contenu</p></main></FxScope>);
    expect(container.querySelector("[data-fx]")?.getAttribute("data-fx")).toBe("off");
    expect(container.querySelector(".fx-progress")).toBeNull();
    expect(container.querySelector(".fx-glow")).toBeNull();
  });

  it("mouvement réduit demandé par le visiteur : tout est coupé, même en « immersif »", () => {
    mockMatchMedia((q) => q.includes("prefers-reduced-motion"));
    const { container } = render(<FxScope level="immersive"><main /></FxScope>);
    expect(container.querySelector("[data-fx]")?.getAttribute("data-fx")).toBe("off");
  });
});

describe("HeroOrb", () => {
  beforeEach(() => mockMatchMedia(() => false));

  it("décoratif (aria-hidden, aucun clic) et repli CSS sans WebGL", () => {
    HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue(null) as never;
    const { container } = render(<HeroOrb className="right-0" />);
    const frame = container.firstElementChild as HTMLElement;
    expect(frame.getAttribute("aria-hidden")).toBe("true");
    expect(frame.className).toContain("pointer-events-none");
    expect(container.querySelector(".fx-orb-fallback")).not.toBeNull();
    expect(container.querySelector("canvas")).toBeNull();
  });
});
