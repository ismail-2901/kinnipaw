import { describe, expect, it } from 'vitest';
import { getLatestMessageByConversation } from '../messages';

describe('message previews', () => {
  it('selects the newest message even when rows arrive out of order', () => {
    const latest = getLatestMessageByConversation([
      { id: 'old', conversation_id: 'thread-1', sent_at: '2026-12-01T10:00:00Z' },
      { id: 'newest', conversation_id: 'thread-1', sent_at: '2026-12-01T12:00:00Z' },
      { id: 'other', conversation_id: 'thread-2', sent_at: '2026-12-01T11:00:00Z' },
    ]);

    expect(latest.get('thread-1')?.id).toBe('newest');
    expect(latest.get('thread-2')?.id).toBe('other');
  });
});
