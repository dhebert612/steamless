'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import styles from './ReactionPicker.module.css';
import { EmojiType, EMOJI_MAP, EMOJI_LIST } from '../../../lib/emojiConfig';

interface ReactionData {
  emoji: EmojiType;
  count: number;
  userReacted: boolean;
}

interface ReactionPickerProps {
  /** Target type and ID */
  targetType: 'comment' | 'game' | 'profile';
  targetId: number;
  /** Initial reactions (optional, will fetch if not provided) */
  initialReactions?: ReactionData[];
  /** Called when reactions change */
  onReactionsChange?: (reactions: ReactionData[]) => void;
}

export function ReactionPicker({
  targetType,
  targetId,
  initialReactions,
  onReactionsChange,
}: ReactionPickerProps) {
  const [reactions, setReactions] = useState<ReactionData[]>(initialReactions ?? []);
  const [showPicker, setShowPicker] = useState(false);
  const [loading, setLoading] = useState(false);
  const [userId, setUserId] = useState<number | null>(null);
  const pickerRef = useRef<HTMLDivElement>(null);

  // Build query param based on target type
  const getTargetParam = useCallback(() => {
    switch (targetType) {
      case 'comment':
        return `commentId=${targetId}`;
      case 'game':
        return `gameId=${targetId}`;
      case 'profile':
        return `profileUserId=${targetId}`;
    }
  }, [targetType, targetId]);

  // Fetch current user session
  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => res.json())
      .then((data) => {
        setUserId(data.user?.userId ?? null);
      })
      .catch(() => setUserId(null));
  }, []);

  // Fetch reactions if not provided
  useEffect(() => {
    if (!initialReactions) {
      fetch(`/api/reaction?${getTargetParam()}`)
        .then((res) => res.json())
        .then((data) => {
          setReactions(data.reactions ?? []);
        })
        .catch(() => setReactions([]));
    }
  }, [initialReactions, getTargetParam]);

  // Close picker when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setShowPicker(false);
      }
    };

    if (showPicker) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [showPicker]);

  const handleToggleReaction = async (emoji: EmojiType) => {
    if (!userId || loading) return;

    setLoading(true);
    setShowPicker(false);

    const existingReaction = reactions.find((r) => r.emoji === emoji);
    const isRemoving = existingReaction?.userReacted;

    try {
      const method = isRemoving ? 'DELETE' : 'POST';
      const res = await fetch(`/api/reaction?emoji=${emoji}&${getTargetParam()}`, { method });

      if (res.ok) {
        // Update local state optimistically
        setReactions((prev) => {
          let newReactions: ReactionData[];

          if (isRemoving) {
            // Remove user's reaction
            newReactions = prev
              .map((r) =>
                r.emoji === emoji
                  ? { ...r, count: r.count - 1, userReacted: false }
                  : r
              )
              .filter((r) => r.count > 0);
          } else {
            // Add user's reaction
            const existing = prev.find((r) => r.emoji === emoji);
            if (existing) {
              newReactions = prev.map((r) =>
                r.emoji === emoji
                  ? { ...r, count: r.count + 1, userReacted: true }
                  : r
              );
            } else {
              newReactions = [...prev, { emoji, count: 1, userReacted: true }];
            }
          }

          onReactionsChange?.(newReactions);
          return newReactions;
        });
      }
    } catch (e) {
      console.error('Failed to toggle reaction:', e);
    } finally {
      setLoading(false);
    }
  };

  // Get emojis that the user hasn't reacted with yet
  const availableEmojis = EMOJI_LIST.filter(
    (emoji) => !reactions.find((r) => r.emoji === emoji && r.userReacted)
  );

  return (
    <div className={`${styles['reaction-container']} ${loading ? styles.loading : ''}`}>
      {/* Display existing reactions */}
      {reactions.map((reaction) => (
        <button
          key={reaction.emoji}
          className={`${styles['reaction-badge']} ${reaction.userReacted ? styles['user-reacted'] : ''}`}
          onClick={() => handleToggleReaction(reaction.emoji)}
          disabled={!userId}
          title={
            reaction.userReacted
              ? 'Click to remove your reaction'
              : userId
              ? 'Click to add this reaction'
              : 'Login to react'
          }
        >
          <span className={styles.emoji}>{EMOJI_MAP[reaction.emoji]}</span>
          <span className={styles.count}>{reaction.count}</span>
        </button>
      ))}

      {/* Add reaction button with picker */}
      { availableEmojis.length > 0 && 
        <div className={styles['picker-wrapper']} ref={pickerRef}>
            <button
              className={styles['add-button']}
              onClick={() => setShowPicker(!showPicker)}
              disabled={!userId || availableEmojis.length === 0}
              title={!userId ? 'Login to react' : 'Add reaction'}
            >
              +
            </button>        
            {showPicker &&(
            <div className={styles['emoji-picker']}>
              {availableEmojis.map((emoji) => (
                <button
                  key={emoji}
                  className={styles['emoji-option']}
                  onClick={() => handleToggleReaction(emoji)}
                  title={emoji}
                >
                  {EMOJI_MAP[emoji]}
                </button>
              ))}
            </div>
          )}
        </div>
      }
    </div>
  );
}

export default ReactionPicker;
