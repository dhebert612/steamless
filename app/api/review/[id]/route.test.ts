import { NextRequest } from 'next/server';
import { POST, DELETE } from './route';
import { updateReview, deleteReviewById } from '@crud';
import { getSession, SessionData } from '@/lib/session';

jest.mock('@crud');
jest.mock('@/lib/session');

const mockUpdateReview = updateReview as jest.MockedFunction<typeof updateReview>;
const mockDeleteReviewById = deleteReviewById as jest.MockedFunction<typeof deleteReviewById>;
const mockGetSession = getSession as jest.MockedFunction<typeof getSession>;

const createMockSession = (overrides?: Partial<SessionData>) => ({
    userId: 123,
    username: 'testuser',
    ...overrides,
    save: jest.fn(),
    destroy: jest.fn(),
    updateConfig: jest.fn(),
});

describe('/api/review/[id]', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('POST', () => {
        const reviewId = '456';

        it('should return 400 if review parameter is missing', async () => {
            mockGetSession.mockResolvedValue(createMockSession());

            const request = new NextRequest(new URL('http://localhost:3000/api/review/456'), {
                method: 'POST',
            });

            const response = await POST(request, {
                params: Promise.resolve({ id: reviewId }),
            });

            expect(response.status).toBe(400);
            const data = await response.json();
            expect(data.error).toBe('Missing required parameters');
        });

        it('should return 401 if user is not authenticated (getSession throws)', async () => {
            mockGetSession.mockRejectedValue(new Error('Please login to update review.'));

            const request = new NextRequest(
                new URL('http://localhost:3000/api/review/456?review=1'),
                {
                    method: 'POST',
                }
            );

            const response = await POST(request, {
                params: Promise.resolve({ id: reviewId }),
            });

            expect(response.status).toBe(401);
            const data = await response.json();
            expect(data.error).toBe('Please login to update review.');
        });

        it('should return 401 if currentUser is null', async () => {
            mockGetSession.mockResolvedValue(null as unknown as SessionData);

            const request = new NextRequest(
                new URL('http://localhost:3000/api/review/456?review=1'),
                {
                    method: 'POST',
                }
            );

            const response = await POST(request, {
                params: Promise.resolve({ id: reviewId }),
            });

            expect(response.status).toBe(401);
            const data = await response.json();
            expect(data.error).toBe('Please login to update review.');
        });

        it('should return 401 if userId is missing from session', async () => {
            mockGetSession.mockResolvedValue(createMockSession({ userId: undefined }));

            const request = new NextRequest(
                new URL('http://localhost:3000/api/review/456?review=1'),
                {
                    method: 'POST',
                }
            );

            const response = await POST(request, {
                params: Promise.resolve({ id: reviewId }),
            });

            expect(response.status).toBe(401);
            const data = await response.json();
            expect(data.error).toBe('Not authenticated');
        });

        it('should successfully update a review', async () => {
            mockGetSession.mockResolvedValue(createMockSession());
            mockUpdateReview.mockResolvedValue(undefined);

            const request = new NextRequest(
                new URL('http://localhost:3000/api/review/456?review=1'),
                {
                    method: 'POST',
                }
            );

            const response = await POST(request, {
                params: Promise.resolve({ id: reviewId }),
            });

            expect(response.status).toBe(200);
            const data = await response.json();
            expect(data.success).toBe(true);
            expect(data.message).toBe('Review updated');
            expect(mockUpdateReview).toHaveBeenCalledWith(true, 123, 456);
        });

        it('should handle review=0 as false', async () => {
            mockGetSession.mockResolvedValue(createMockSession());
            mockUpdateReview.mockResolvedValue(undefined);

            const request = new NextRequest(
                new URL('http://localhost:3000/api/review/456?review=0'),
                {
                    method: 'POST',
                }
            );

            const response = await POST(request, {
                params: Promise.resolve({ id: reviewId }),
            });

            expect(response.status).toBe(200);
            expect(mockUpdateReview).toHaveBeenCalledWith(false, 123, 456);
        });

        it('should return 500 if updateReview throws an error', async () => {
            mockGetSession.mockResolvedValue(createMockSession());
            mockUpdateReview.mockRejectedValue(new Error('Database error'));

            const request = new NextRequest(
                new URL('http://localhost:3000/api/review/456?review=1'),
                {
                    method: 'POST',
                }
            );

            const response = await POST(request, {
                params: Promise.resolve({ id: reviewId }),
            });

            expect(response.status).toBe(500);
            const data = await response.json();
            expect(data.error).toBe('Internal server error');
        });

        it('should convert string id to number', async () => {
            mockGetSession.mockResolvedValue(createMockSession());
            mockUpdateReview.mockResolvedValue(undefined);

            const request = new NextRequest(
                new URL('http://localhost:3000/api/review/789?review=1'),
                {
                    method: 'POST',
                }
            );

            await POST(request, {
                params: Promise.resolve({ id: '789' }),
            });

            expect(mockUpdateReview).toHaveBeenCalledWith(true, 123, 789);
        });
    });

    describe('DELETE', () => {
        const reviewId = '456';

        it('should return 401 if user is not authenticated (getSession throws)', async () => {
            mockGetSession.mockRejectedValue(new Error('Please login to delete review.'));

            const request = new NextRequest(new URL('http://localhost:3000/api/review/456'), {
                method: 'DELETE',
            });

            const response = await DELETE(request, {
                params: Promise.resolve({ id: reviewId }),
            });

            expect(response.status).toBe(401);
            const data = await response.json();
            expect(data.error).toBe('Please login to delete review.');
        });

        it('should return 401 if currentUser is null', async () => {
            mockGetSession.mockResolvedValue(null as unknown as SessionData);

            const request = new NextRequest(new URL('http://localhost:3000/api/review/456'), {
                method: 'DELETE',
            });

            const response = await DELETE(request, {
                params: Promise.resolve({ id: reviewId }),
            });

            expect(response.status).toBe(401);
            const data = await response.json();
            expect(data.error).toBe('Please login to delete review.');
        });

        it('should return 401 if userId is missing from session', async () => {
            mockGetSession.mockResolvedValue(createMockSession({ userId: undefined }));

            const request = new NextRequest(new URL('http://localhost:3000/api/review/456'), {
                method: 'DELETE',
            });

            const response = await DELETE(request, {
                params: Promise.resolve({ id: reviewId }),
            });

            expect(response.status).toBe(401);
            const data = await response.json();
            expect(data.error).toBe('Not authenticated');
        });

        it('should successfully delete a review', async () => {
            mockGetSession.mockResolvedValue(createMockSession());
            mockDeleteReviewById.mockResolvedValue(true);

            const request = new NextRequest(new URL('http://localhost:3000/api/review/456'), {
                method: 'DELETE',
            });

            const response = await DELETE(request, {
                params: Promise.resolve({ id: reviewId }),
            });

            expect(response.status).toBe(200);
            const data = await response.json();
            expect(data.success).toBe(true);
            expect(data.message).toBe('Review deleted');
            expect(mockDeleteReviewById).toHaveBeenCalledWith(456, 123);
        });

        it('should return 404 if review not found or not authorized', async () => {
            mockGetSession.mockResolvedValue(createMockSession());
            mockDeleteReviewById.mockResolvedValue(false);

            const request = new NextRequest(new URL('http://localhost:3000/api/review/456'), {
                method: 'DELETE',
            });

            const response = await DELETE(request, {
                params: Promise.resolve({ id: reviewId }),
            });

            expect(response.status).toBe(404);
            const data = await response.json();
            expect(data.success).toBe(false);
            expect(data.message).toBe('No review found or not authorized');
        });

        it('should return 500 if deleteReviewById throws an error', async () => {
            mockGetSession.mockResolvedValue(createMockSession());
            mockDeleteReviewById.mockRejectedValue(new Error('Database error'));

            const request = new NextRequest(new URL('http://localhost:3000/api/review/456'), {
                method: 'DELETE',
            });

            const response = await DELETE(request, {
                params: Promise.resolve({ id: reviewId }),
            });

            expect(response.status).toBe(500);
            const data = await response.json();
            expect(data.error).toBe('Internal server error');
        });

        it('should convert string id to number', async () => {
            mockGetSession.mockResolvedValue(createMockSession());
            mockDeleteReviewById.mockResolvedValue(true);

            const request = new NextRequest(new URL('http://localhost:3000/api/review/789'), {
                method: 'DELETE',
            });

            await DELETE(request, {
                params: Promise.resolve({ id: '789' }),
            });

            expect(mockDeleteReviewById).toHaveBeenCalledWith(789, 123);
        });
    });
});
