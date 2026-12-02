export interface ConversationMessagePreview {
  conversation_id: string;
  sent_at: string;
}

export function getLatestMessageByConversation<T extends ConversationMessagePreview>(
  messages: readonly T[]
): Map<string, T> {
  const latest = new Map<string, T>();

  for (const message of messages) {
    const current = latest.get(message.conversation_id);
    if (!current || Date.parse(message.sent_at) > Date.parse(current.sent_at)) {
      latest.set(message.conversation_id, message);
    }
  }

  return latest;
}
