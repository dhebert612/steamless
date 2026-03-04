/**
 * Centralized emoji configuration for reactions
 * Update this file to add, remove, or change reaction emojis
 */

export type EmojiType = 'thumbsUp' | 'heart' | 'fire' | 'laugh' | 'sad';

/** Maps emoji types to their Unicode representations */
export const EMOJI_MAP: Record<EmojiType, string> = {
  thumbsUp: '👍',
  heart: '❤️',
  fire: '🔥',
  laugh: '😂',
  sad: '😢',
};

/** Ordered list of available emoji types */
export const EMOJI_LIST: EmojiType[] = ['thumbsUp', 'heart', 'fire', 'laugh', 'sad'];

/**
 * Gets the emoji string for a given type
 * @param type The emoji type
 * @returns The Unicode emoji string
 */
export function getEmoji(type: EmojiType): string {
  return EMOJI_MAP[type];
}

/**
 * Gets all available emoji types
 * @returns Array of emoji types
 */
export function getAvailableEmojis(): EmojiType[] {
  return [...EMOJI_LIST];
}

/**
 * Checks if a given string is a valid emoji type
 * @param value The value to check
 * @returns True if the value is a valid emoji type
 */
export function isValidEmojiType(value: unknown): value is EmojiType {
  return typeof value === 'string' && value in EMOJI_MAP;
}
