import { GET, POST, DELETE } from './route';
import { NextRequest } from 'next/server';

// Mock the dependencies
jest.mock('@/lib/session', () => ({
  getSession: jest.fn(),
}));

jest.mock('@crud', () => ({
  addReaction: jest.fn(),
  removeReaction: jest.fn(),
  getReactionsForComment: jest.fn(),
  getReactionsForGame: jest.fn(),
  getReactionsForProfile: jest.fn(),
}));

import { getSession } from '@/lib/session';
import {
  addReaction,
  removeReaction,
  getReactionsForComment,
  getReactionsForGame,
  getReactionsForProfile,
} from '@crud';

const mockGetSession = getSession as jest.Mock;
const mockAddReaction = addReaction as jest.Mock;
const mockRemoveReaction = removeReaction as jest.Mock;
const mockGetReactionsForComment = getReactionsForComment as jest.Mock;
const mockGetReactionsForGame = getReactionsForGame as jest.Mock;
const mockGetReactionsForProfile = getReactionsForProfile as jest.Mock;

describe('Reaction API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /api/reaction', () => {
    it('should return reactions for a comment', async () => {
      const mockReactions = [{ emoji: 'thumbsUp', count: 5, userReacted: false }];
      mockGetSession.mockResolvedValue({ userId: 1 });
      mockGetReactionsForComment.mockResolvedValue(mockReactions);

      const request = new NextRequest('http://localhost/api/reaction?commentId=123');
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.reactions).toEqual(mockReactions);
      expect(mockGetReactionsForComment).toHaveBeenCalledWith(123, 1);
    });

    it('should return reactions for a game', async () => {
      const mockReactions = [{ emoji: 'heart', count: 10, userReacted: true }];
      mockGetSession.mockResolvedValue({ userId: 2 });
      mockGetReactionsForGame.mockResolvedValue(mockReactions);

      const request = new NextRequest('http://localhost/api/reaction?gameId=456');
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.reactions).toEqual(mockReactions);
      expect(mockGetReactionsForGame).toHaveBeenCalledWith(456, 2);
    });

    it('should return reactions for a profile', async () => {
      const mockReactions = [{ emoji: 'fire', count: 3, userReacted: false }];
      mockGetSession.mockResolvedValue({ userId: 3 });
      mockGetReactionsForProfile.mockResolvedValue(mockReactions);

      const request = new NextRequest('http://localhost/api/reaction?profileUserId=789');
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.reactions).toEqual(mockReactions);
      expect(mockGetReactionsForProfile).toHaveBeenCalledWith(789, 3);
    });

    it('should return 400 when no target specified', async () => {
      const request = new NextRequest('http://localhost/api/reaction');
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('Missing target parameter');
    });

    it('should handle session errors gracefully and continue without user context', async () => {
      const mockReactions = [{ emoji: 'thumbsUp', count: 5, userReacted: false }];
      mockGetSession.mockRejectedValue(new Error('Session error'));
      mockGetReactionsForComment.mockResolvedValue(mockReactions);

      const request = new NextRequest('http://localhost/api/reaction?commentId=123');
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.reactions).toEqual(mockReactions);
      expect(mockGetReactionsForComment).toHaveBeenCalledWith(123, undefined);
    });

    it('should return 500 on internal server error for comment reactions', async () => {
      mockGetSession.mockResolvedValue({ userId: 1 });
      mockGetReactionsForComment.mockRejectedValue(new Error('Database error'));

      const request = new NextRequest('http://localhost/api/reaction?commentId=123');
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data.error).toContain('Internal server error');
    });

    it('should return 500 on internal server error for game reactions', async () => {
      mockGetSession.mockResolvedValue({ userId: 1 });
      mockGetReactionsForGame.mockRejectedValue(new Error('Database error'));

      const request = new NextRequest('http://localhost/api/reaction?gameId=456');
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data.error).toContain('Internal server error');
    });

    it('should return 500 on internal server error for profile reactions', async () => {
      mockGetSession.mockResolvedValue({ userId: 1 });
      mockGetReactionsForProfile.mockRejectedValue(new Error('Database error'));

      const request = new NextRequest('http://localhost/api/reaction?profileUserId=789');
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data.error).toContain('Internal server error');
    });
  });

  describe('POST /api/reaction', () => {
    it('should add a reaction successfully', async () => {
      mockGetSession.mockResolvedValue({ userId: 1 });
      mockAddReaction.mockResolvedValue({ id: 100 });

      const request = new NextRequest('http://localhost/api/reaction?emoji=thumbsUp&commentId=123');
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(201);
      expect(data.success).toBe(true);
      expect(data.reactionId).toBe(100);
      expect(mockAddReaction).toHaveBeenCalledWith(1, 'thumbsUp', { commentId: 123, gameId: undefined, profileUserId: undefined });
    });

    it('should return 401 when not logged in', async () => {
      mockGetSession.mockResolvedValue({});

      const request = new NextRequest('http://localhost/api/reaction?emoji=heart&gameId=456');
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toContain('login');
    });

    it('should return 400 for invalid emoji', async () => {
      mockGetSession.mockResolvedValue({ userId: 1 });

      const request = new NextRequest('http://localhost/api/reaction?emoji=invalid&commentId=123');
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('Invalid emoji');
    });

    it('should return 409 when user already reacted', async () => {
      mockGetSession.mockResolvedValue({ userId: 1 });
      mockAddReaction.mockResolvedValue(null);

      const request = new NextRequest('http://localhost/api/reaction?emoji=thumbsUp&commentId=123');
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(409);
      expect(data.error).toContain('already reacted');
    });

    it('should return 401 when session throws an exception', async () => {
      mockGetSession.mockRejectedValue(new Error('Session error'));

      const request = new NextRequest('http://localhost/api/reaction?emoji=thumbsUp&commentId=123');
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toContain('login');
    });

    it('should return 400 when no target parameter is provided', async () => {
      mockGetSession.mockResolvedValue({ userId: 1 });

      const request = new NextRequest('http://localhost/api/reaction?emoji=thumbsUp');
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('Missing target parameter');
    });

    it('should return 500 on internal server error', async () => {
      mockGetSession.mockResolvedValue({ userId: 1 });
      mockAddReaction.mockRejectedValue(new Error('Database error'));

      const request = new NextRequest('http://localhost/api/reaction?emoji=thumbsUp&commentId=123');
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data.error).toContain('Internal server error');
    });

    it('should add reaction to a game successfully', async () => {
      mockGetSession.mockResolvedValue({ userId: 1 });
      mockAddReaction.mockResolvedValue({ id: 101 });

      const request = new NextRequest('http://localhost/api/reaction?emoji=heart&gameId=456');
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(201);
      expect(data.success).toBe(true);
      expect(mockAddReaction).toHaveBeenCalledWith(1, 'heart', { commentId: undefined, gameId: 456, profileUserId: undefined });
    });

    it('should add reaction to a profile successfully', async () => {
      mockGetSession.mockResolvedValue({ userId: 1 });
      mockAddReaction.mockResolvedValue({ id: 102 });

      const request = new NextRequest('http://localhost/api/reaction?emoji=fire&profileUserId=789');
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(201);
      expect(data.success).toBe(true);
      expect(mockAddReaction).toHaveBeenCalledWith(1, 'fire', { commentId: undefined, gameId: undefined, profileUserId: 789 });
    });
  });

  describe('DELETE /api/reaction', () => {
    it('should remove a reaction successfully', async () => {
      mockGetSession.mockResolvedValue({ userId: 1 });
      mockRemoveReaction.mockResolvedValue(true);

      const request = new NextRequest('http://localhost/api/reaction?emoji=thumbsUp&commentId=123');
      const response = await DELETE(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(mockRemoveReaction).toHaveBeenCalledWith(1, 'thumbsUp', { commentId: 123, gameId: undefined, profileUserId: undefined });
    });

    it('should return 401 when not logged in', async () => {
      mockGetSession.mockResolvedValue({});

      const request = new NextRequest('http://localhost/api/reaction?emoji=heart&profileUserId=789');
      const response = await DELETE(request);
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toContain('login');
    });

    it('should return 401 when session throws an exception', async () => {
      mockGetSession.mockRejectedValue(new Error('Session error'));

      const request = new NextRequest('http://localhost/api/reaction?emoji=thumbsUp&commentId=123');
      const response = await DELETE(request);
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toContain('login');
    });

    it('should return 400 when no target parameter is provided', async () => {
      mockGetSession.mockResolvedValue({ userId: 1 });

      const request = new NextRequest('http://localhost/api/reaction?emoji=thumbsUp');
      const response = await DELETE(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('Missing target parameter');
    });

    it('should return 400 for invalid emoji', async () => {
      mockGetSession.mockResolvedValue({ userId: 1 });

      const request = new NextRequest('http://localhost/api/reaction?emoji=invalid&commentId=123');
      const response = await DELETE(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('Invalid emoji');
    });

    it('should return 400 when emoji is missing', async () => {
      mockGetSession.mockResolvedValue({ userId: 1 });

      const request = new NextRequest('http://localhost/api/reaction?commentId=123');
      const response = await DELETE(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('Invalid emoji');
    });

    it('should return 500 when removeReaction returns false', async () => {
      mockGetSession.mockResolvedValue({ userId: 1 });
      mockRemoveReaction.mockResolvedValue(false);

      const request = new NextRequest('http://localhost/api/reaction?emoji=thumbsUp&commentId=123');
      const response = await DELETE(request);
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data.error).toContain('Failed to remove reaction');
    });

    it('should return 500 on internal server error', async () => {
      mockGetSession.mockResolvedValue({ userId: 1 });
      mockRemoveReaction.mockRejectedValue(new Error('Database error'));

      const request = new NextRequest('http://localhost/api/reaction?emoji=thumbsUp&commentId=123');
      const response = await DELETE(request);
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data.error).toContain('Internal server error');
    });

    it('should remove a reaction from a game successfully', async () => {
      mockGetSession.mockResolvedValue({ userId: 1 });
      mockRemoveReaction.mockResolvedValue(true);

      const request = new NextRequest('http://localhost/api/reaction?emoji=heart&gameId=456');
      const response = await DELETE(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(mockRemoveReaction).toHaveBeenCalledWith(1, 'heart', { commentId: undefined, gameId: 456, profileUserId: undefined });
    });

    it('should remove a reaction from a profile successfully', async () => {
      mockGetSession.mockResolvedValue({ userId: 1 });
      mockRemoveReaction.mockResolvedValue(true);

      const request = new NextRequest('http://localhost/api/reaction?emoji=fire&profileUserId=789');
      const response = await DELETE(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(mockRemoveReaction).toHaveBeenCalledWith(1, 'fire', { commentId: undefined, gameId: undefined, profileUserId: 789 });
    });
  });
});
