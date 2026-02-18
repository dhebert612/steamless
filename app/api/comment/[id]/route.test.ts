import type { NextRequest } from "next/server";
import { DELETE } from "./route";

jest.mock("@crud", () => ({
  deleteComment: jest.fn(),
  getCommentById: jest.fn(),
}));

jest.mock("@/lib/session", () => ({
  getSession: jest.fn(),
}));

import { deleteComment, getCommentById } from "@crud";
import { getSession } from "@/lib/session";

function makeRequest() {
  return new Request("http://localhost:3000/api/comment/1") as NextRequest;
}

describe("DELETE /api/comment/[id]", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns 400 when id is not an integer", async () => {
    const response = await DELETE(makeRequest(), {
      params: Promise.resolve({ id: "abc" }),
    });
    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.error).toContain("Invalid commentId");
  });

  it("returns 401 when user is not logged in", async () => {
    (getSession as jest.Mock).mockRejectedValue(new Error("No session"));

    const response = await DELETE(makeRequest(), {
      params: Promise.resolve({ id: "1" }),
    });
    expect(response.status).toBe(401);
    const json = await response.json();
    expect(json.error).toContain("Not authorized");
  });

  it("returns 401 when comment does not exist", async () => {
    (getSession as jest.Mock).mockResolvedValue({ userId: 1 });
    (getCommentById as jest.Mock).mockResolvedValue(null);

    const response = await DELETE(makeRequest(), {
      params: Promise.resolve({ id: "999" }),
    });
    expect(response.status).toBe(401);
    const json = await response.json();
    expect(json.error).toContain("Not authorized");
  });

  it("returns 401 when user is not the comment owner", async () => {
    (getSession as jest.Mock).mockResolvedValue({ userId: 99 });
    (getCommentById as jest.Mock).mockResolvedValue({
      id: 1,
      comment: "Hello",
      UserId: 1,
      GameId: 100,
    });

    const response = await DELETE(makeRequest(), {
      params: Promise.resolve({ id: "1" }),
    });
    expect(response.status).toBe(401);
    const json = await response.json();
    expect(json.error).toContain("Not authorized");
  });

  it("deletes comment and returns 200 on success", async () => {
    (getSession as jest.Mock).mockResolvedValue({ userId: 1 });
    (getCommentById as jest.Mock).mockResolvedValue({
      id: 1,
      comment: "Hello",
      UserId: 1,
      GameId: 100,
    });
    (deleteComment as jest.Mock).mockResolvedValue(undefined);

    const response = await DELETE(makeRequest(), {
      params: Promise.resolve({ id: "1" }),
    });
    const json = await response.json();
    expect(json.status).toBe(200);
    expect(deleteComment).toHaveBeenCalledWith(1);
  });

  it("returns 500 when deleteComment throws", async () => {
    const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    (getSession as jest.Mock).mockResolvedValue({ userId: 1 });
    (getCommentById as jest.Mock).mockResolvedValue({
      id: 1,
      comment: "Hello",
      UserId: 1,
      GameId: 100,
    });
    (deleteComment as jest.Mock).mockRejectedValue(new Error("DB error"));

    const response = await DELETE(makeRequest(), {
      params: Promise.resolve({ id: "1" }),
    });
    expect(response.status).toBe(500);
    const json = await response.json();
    expect(json.error).toContain("Internal server error");
    consoleSpy.mockRestore();
  });
});
