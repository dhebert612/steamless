import React from 'react';

/* Feed avatars/post images may be arbitrary URLs (not all in next.config remotePatterns). */
/* eslint-disable @next/next/no-img-element */

interface PostCardProps {
    id: string;
    author: string;
    avatar: string;
    timestamp: string;
    createdAt: Date | string;
    content: string;
    image?: string;
    likes: number;
    comments: number;
    shares: number;
    onLike?: () => void;
    onComment?: () => void;
    onShare?: () => void;
}

export const PostCard: React.FC<PostCardProps> = ({
    author,
    avatar,
    createdAt,
    content,
    image,
    likes,
    comments,
    shares,
    onLike,
    onComment,
    onShare,
}) => {
    const formatCreatedAt = (date: Date | string) => {
        const dateObj = typeof date === 'string' ? new Date(date) : date;
        return dateObj.toLocaleString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    return (
        <div className="bg-white rounded-lg shadow p-4 mb-4">
            {/* Header */}
            <div className="flex items-center gap-3 mb-3">
                <img src={avatar} alt={author} className="w-10 h-10 rounded-full" />
                <div>
                    <p className="font-semibold text-sm">{author}</p>
                    <p className="text-xs text-gray-500">{formatCreatedAt(createdAt)}</p>
                </div>
            </div>

            {/* Content */}
            <p className="text-sm mb-3">{content}</p>

            {/* Image */}
            {image && <img src={image} alt="post" className="w-full rounded mb-3" />}

            {/* Actions */}
            <div className="flex gap-4 border-t pt-3">
                <button
                    onClick={onLike}
                    className="flex-1 text-xs text-gray-600 hover:text-blue-500 font-medium"
                >
                    👍 {likes}
                </button>
                <button
                    onClick={onComment}
                    className="flex-1 text-xs text-gray-600 hover:text-blue-500 font-medium"
                >
                    💬 {comments}
                </button>
                <button
                    onClick={onShare}
                    className="flex-1 text-xs text-gray-600 hover:text-blue-500 font-medium"
                >
                    ↗️ {shares}
                </button>
            </div>
        </div>
    );
};