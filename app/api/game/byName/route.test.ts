import { GET } from "./route";
import type { NextRequest } from "next/server";

jest.mock("@/lib/crud", () => ({
  getGamesByName: jest.fn(),
}));

import { getGamesByName } from "@/lib/crud";

describe("GET /api/game/byName", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("returns games matching the search name", async () => {
    const mockGames = [
      { id: 1, name: "The Witcher 3" },
      { id: 2, name: "The Witcher 2" },
    ];
    (getGamesByName as jest.Mock).mockResolvedValue(mockGames);

    const request = new Request(
      "http://localhost:3000/api/game/byName?name=Witcher"
    ) as NextRequest;

    const response = await GET(request);
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.game).toEqual(mockGames);
    expect(getGamesByName).toHaveBeenCalledWith("Witcher");
  });

  it("returns empty array when no games match", async () => {
    (getGamesByName as jest.Mock).mockResolvedValue([]);

    const request = new Request(
      "http://localhost:3000/api/game/byName?name=NonexistentGame"
    ) as NextRequest;

    const response = await GET(request);
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.game).toEqual([]);
    expect(getGamesByName).toHaveBeenCalledWith("NonexistentGame");
  });

  it("searches with empty string when name param is not provided", async () => {
    const mockGames: unknown[] = [];
    (getGamesByName as jest.Mock).mockResolvedValue(mockGames);

    const request = new Request(
      "http://localhost:3000/api/game/byName"
    ) as NextRequest;

    const response = await GET(request);
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.game).toEqual(mockGames);
    expect(getGamesByName).toHaveBeenCalledWith("");
  });

  it("returns 500 error when database fails", async () => {
    const error = new Error("Database connection failed");
    (getGamesByName as jest.Mock).mockRejectedValue(error);

    const request = new Request(
      "http://localhost:3000/api/game/byName?name=Test"
    ) as NextRequest;

    const response = await GET(request);
    expect(response.status).toBe(500);
    const json = await response.json();
    expect(json.message).toContain("Server Error");
    expect(json.message).toContain("Database connection failed");
  });
});
