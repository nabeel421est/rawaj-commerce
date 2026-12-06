import { describe, it, expect, beforeAll } from "vitest";
import { encrypt, decrypt, encryptJson, decryptJson, mask, safeEqual } from "@/lib/crypto";
import { can, ROLE_PERMISSIONS } from "@/lib/rbac";
import { dedupeKey, similarity, slugify, stripHtml } from "@/lib/text";

beforeAll(() => { process.env.ENCRYPTION_KEY = "a".repeat(64); });

describe("encryption", () => {
  it("AES-GCM round-trips and uses random IVs", () => {
    const a = encrypt("secret"), b = encrypt("secret");
    expect(a).not.toBe(b); expect(decrypt(a)).toBe("secret");
    expect(decryptJson(encryptJson({ k: "v" }))).toEqual({ k: "v" });
  });
  it("detects tampering", () => {
    const buf = Buffer.from(encrypt("secret"), "base64"); buf[buf.length - 1] ^= 1;
    expect(() => decrypt(buf.toString("base64"))).toThrow();
  });
  it("masks secrets and compares in constant time", () => {
    expect(mask("sk_live_1234567890")).toBe("sk_l****7890"); expect(safeEqual("a", "a")).toBe(true); expect(safeEqual("a", "b")).toBe(false);
  });
});

describe("RBAC", () => {
  it("restricts roles", () => {
    expect(can("OWNER", "users.manage")).toBe(true);
    expect(can("ADMIN", "users.manage")).toBe(false);
    expect(can("EDITOR", "orders.refund")).toBe(false);
    expect(can("CUSTOMER", "dashboard.view")).toBe(false);
    expect(ROLE_PERMISSIONS.SUPPORT).not.toContain("settings.manage");
    expect(can("MANAGER", "campaigns.approve")).toBe(false); // paid campaigns need explicit approval permission
  });
});

describe("text utils", () => {
  it("detects the same product across suppliers", () => {
    const a = dedupeKey("2025 NEW Wireless Earbuds Bluetooth 5.3 Noise Cancelling - Free Shipping");
    const b = dedupeKey("Wireless Earbuds Noise Cancelling Bluetooth 5.3");
    expect(similarity(a, b)).toBeGreaterThanOrEqual(0.8);
    expect(similarity(a, dedupeKey("Stainless Steel Water Bottle"))).toBeLessThan(0.2);
  });
  it("slugifies Arabic and Latin", () => { expect(slugify("Hello World!")).toBe("hello-world"); expect(slugify("ساعة ذكية")).toBe("ساعة-ذكية"); });
  it("strips scripts from HTML", () => { expect(stripHtml("<p>Hi</p><script>alert(1)</script>")).toBe("Hi"); });
});
