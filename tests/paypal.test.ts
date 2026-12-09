import { describe, it, expect, vi } from "vitest";
vi.mock("@/lib/currency", () => ({ getRates: async () => ({ USD: 1, BHD: 0.376, EUR: 0.92 }) }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/settings", () => ({ getSettings: async () => ({}) }));
import { paypalCharge } from "@/lib/payments";

describe("paypalCharge", () => {
  it("keeps supported currencies as-is", async () => {
    expect(await paypalCharge(10.5, "EUR")).toEqual({ amount: 10.5, currency: "EUR" });
  });
  it("converts BHD orders to USD", async () => {
    expect(await paypalCharge(4.512, "BHD")).toEqual({ amount: 12, currency: "USD" });
  });
});
