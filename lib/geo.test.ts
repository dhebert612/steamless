import { getCurrencyFromGeo, getDefaultCurrency, countryCodeToCurrency } from "./geo";

const mockHeadersGet = jest.fn();

jest.mock("next/headers", () => ({
  headers: jest.fn(() =>
    Promise.resolve({
      get: mockHeadersGet,
    })
  ),
}));

describe("lib/geo", () => {
  beforeEach(() => {
    mockHeadersGet.mockReset();
  });

  describe("getCurrencyFromGeo", () => {
    it("returns Steam region code when country maps directly", async () => {
      mockHeadersGet.mockImplementation((name: string) => {
        if (name === "x-vercel-ip-country") return "US";
        return null;
      });

      const result = await getCurrencyFromGeo();
      expect(result).toBe("us");
    });

    it("returns EUR region for EU countries (e.g. France)", async () => {
      mockHeadersGet.mockImplementation((name: string) => {
        if (name === "x-vercel-ip-country") return "FR";
        return null;
      });

      const result = await getCurrencyFromGeo();
      expect(result).toBe("de");
    });

    it("uses cf-ipcountry when x-vercel-ip-country is absent", async () => {
      mockHeadersGet.mockImplementation((name: string) => {
        if (name === "cf-ipcountry") return "GB";
        return null;
      });

      const result = await getCurrencyFromGeo();
      expect(result).toBe("gb");
    });

    it("returns null when country is unknown", async () => {
      mockHeadersGet.mockImplementation((name: string) => {
        if (name === "x-vercel-ip-country") return "XX";
        return null;
      });

      const result = await getCurrencyFromGeo();
      expect(result).toBeNull();
    });

    it("returns null when no geo header is present", async () => {
      mockHeadersGet.mockReturnValue(null);

      const result = await getCurrencyFromGeo();
      expect(result).toBeNull();
    });

    it("returns ca for Canada", async () => {
      mockHeadersGet.mockImplementation((name: string) => {
        if (name === "x-vercel-ip-country") return "CA";
        return null;
      });

      const result = await getCurrencyFromGeo();
      expect(result).toBe("ca");
    });

    it("returns null when country code is not 2 chars", async () => {
      mockHeadersGet.mockImplementation((name: string) => {
        if (name === "x-vercel-ip-country") return "USA";
        return null;
      });

      const result = await getCurrencyFromGeo();
      expect(result).toBeNull();
    });
  });

  describe("getDefaultCurrency", () => {
    it("returns geo result when available", async () => {
      mockHeadersGet.mockImplementation((name: string) => {
        if (name === "x-vercel-ip-country") return "JP";
        return null;
      });

      const result = await getDefaultCurrency();
      expect(result).toBe("jp");
    });

    it("returns USD when geo returns null", async () => {
      mockHeadersGet.mockReturnValue(null);

      const result = await getDefaultCurrency();
      expect(result).toBe("us");
    });
  });

  describe("countryCodeToCurrency", () => {
    it("returns ca for Canada", () => {
      expect(countryCodeToCurrency("CA")).toBe("ca");
    });

    it("returns de for France (Eurozone)", () => {
      expect(countryCodeToCurrency("FR")).toBe("de");
    });

    it("returns null for unknown country", () => {
      expect(countryCodeToCurrency("XX")).toBeNull();
    });
  });
});
