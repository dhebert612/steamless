import { GET, POST } from "./route";
import type { NextRequest } from "next/server";

describe("GET /api/comment", () => {
  it("returns all comments", async () => {
    const mockComments = [
      { id: 1, comment: "Great game!", UserId: 1, GameId: 100 },
      { id: 2, comment: "Not bad", UserId: 2, GameId: 200 },
    ];
    (getComments as jest.Mock).mockResolvedValue(mockComments);

    const response = await GET();
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.comments).toEqual(mockComments);
    expect(getComments).toHaveBeenCalled();
  });

  it("returns empty array when no comments exist", async () => {
    (getComments as jest.Mock).mockResolvedValue([]);

    const response = await GET();
    const json = await response.json();
    expect(json.comments).toEqual([]);
  });
});