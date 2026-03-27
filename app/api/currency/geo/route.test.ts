import { GET } from "./route";

const mockGetDefaultCurrency = jest.fn();

jest.mock("@/lib/geo", () => ({
  getDefaultCurrency: (...args: unknown[]) => mockGetDefaultCurrency(...args),
}));

describe("GET /api/currency/geo", () => {
  beforeEach(() => {
    mockGetDefaultCurrency.mockReset();
  });

  it("returns currency from IP geo", async () => {
    mockGetDefaultCurrency.mockResolvedValue("ca");

    const res = await GET();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toEqual({ currency: "ca" });
  });

  it("returns us when geo returns null", async () => {
    mockGetDefaultCurrency.mockResolvedValue("us");

    const res = await GET();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toEqual({ currency: "us" });
  });
});
