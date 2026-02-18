import { GET } from "./route";

jest.mock("@/lib/crud", () => ({
  getTopReviewedGame: jest.fn(),
}));

import { getTopReviewedGame } from "@/lib/crud";

describe("GET /api/game/topReviewed", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("returns the top reviewed game", async () => {
    const mockGame = {
      id: 570,
      name: "Dota 2",
      price: 0,
      reviewCount: 5000,
    };
    (getTopReviewedGame as jest.Mock).mockResolvedValue(mockGame);

    const response = await GET();
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.game).toEqual(mockGame);
    expect(getTopReviewedGame).toHaveBeenCalled();
  });

  it("returns null when no reviewed games exist", async () => {
    (getTopReviewedGame as jest.Mock).mockResolvedValue(null);

    const response = await GET();
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.game).toBeNull();
  });

  it("returns 500 error when database fails", async () => {
    const error = new Error("Database connection failed");
    (getTopReviewedGame as jest.Mock).mockRejectedValue(error);

    const response = await GET();
    expect(response.status).toBe(500);
    const json = await response.json();
    expect(json.message).toContain("Server Error");
    expect(json.message).toContain("Database connection failed");
  });
});
