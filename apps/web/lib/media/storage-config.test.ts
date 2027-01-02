import { afterEach, describe, expect, it, vi } from "vitest";
import { resolveStorageConfig } from "./storage-config";

describe("stockage local : secret de signature", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("production : refuse de démarrer sans vrai secret (celui de développement est public)", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("STORAGE_PROVIDER", "");
    vi.stubEnv("LOCAL_STORAGE_SIGNING_SECRET", "");
    expect(() => resolveStorageConfig()).toThrow(/LOCAL_STORAGE_SIGNING_SECRET/);
    vi.stubEnv("LOCAL_STORAGE_SIGNING_SECRET", "trop-court");
    expect(() => resolveStorageConfig()).toThrow(/32 caractères/);
  });

  it("production : utilise le secret configuré", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("STORAGE_PROVIDER", "");
    vi.stubEnv("LOCAL_STORAGE_SIGNING_SECRET", "a".repeat(64));
    const c = resolveStorageConfig();
    expect(c.kind === "local" && c.local?.signingSecret).toBe("a".repeat(64));
  });

  it("développement : secret de développement accepté", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("STORAGE_PROVIDER", "");
    vi.stubEnv("LOCAL_STORAGE_SIGNING_SECRET", "");
    expect(() => resolveStorageConfig()).not.toThrow();
  });
});
