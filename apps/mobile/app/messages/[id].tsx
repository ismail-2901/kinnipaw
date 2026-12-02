import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { createMobileApiClient } from '../../lib/api';
import { supabase } from '../../lib/supabase';

interface ConversationMessage {
  id: string;
  sender_id: string;
  body: string | null;
  sent_at: string;
  is_deleted?: boolean;
}

export default function ConversationDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const listRef = useRef<FlatList<ConversationMessage>>(null);
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let mounted = true;

    async function loadMessages() {
      if (!id) {
        setError('This conversation link is incomplete.');
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) throw authError || new Error('Authentication required');
        const result = await createMobileApiClient().get<ConversationMessage[]>(
          `/conversations/${encodeURIComponent(id)}/messages?limit=50`
        );
        if (mounted) {
          setCurrentUserId(user.id);
          setMessages(result.data);
        }
      } catch {
        if (mounted) setError('Could not load this private conversation. Check access or try again.');
      } finally {
        if (mounted) setLoading(false);
      }
    }

    void loadMessages();
    return () => {
      mounted = false;
    };
  }, [id, retryKey]);

  const handleSend = async () => {
    const body = draft.trim();
    if (!body || sending || !id) return;

    setSending(true);
    setError(null);
    try {
      const result = await createMobileApiClient().post<ConversationMessage>(
        `/conversations/${encodeURIComponent(id)}/messages`,
        { body }
      );
      setMessages((current) => [...current, result.data]);
      setDraft('');
    } catch {
      setError('Your message was not sent. Check your connection and try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#245B45" />
        </View>
      ) : error && messages.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={() => setRetryKey((value) => value + 1)}>
            <Text style={styles.retryText}>Try again</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={<Text style={styles.emptyText}>No messages in this conversation yet.</Text>}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
            renderItem={({ item }) => (
              <View style={[styles.messageRow, item.sender_id === currentUserId && styles.ownMessageRow]}>
                <View style={[styles.messageBubble, item.sender_id === currentUserId && styles.ownMessageBubble]}>
                  <Text style={[styles.messageText, item.sender_id === currentUserId && styles.ownMessageText]}>
                    {item.is_deleted ? 'Message removed' : item.body || ''}
                  </Text>
                  <Text style={styles.messageDate}>{new Date(item.sent_at).toLocaleTimeString()}</Text>
                </View>
              </View>
            )}
          />
          {error && <Text accessibilityRole="alert" style={styles.inlineError}>{error}</Text>}
          <View style={styles.composer}>
            <TextInput
              style={styles.input}
              value={draft}
              onChangeText={setDraft}
              placeholder="Write a message"
              maxLength={5000}
              multiline
              accessibilityLabel="Message text"
            />
            <TouchableOpacity
              style={[styles.sendButton, (!draft.trim() || sending) && styles.disabledButton]}
              onPress={handleSend}
              disabled={!draft.trim() || sending}
              accessibilityRole="button"
              accessibilityLabel="Send message"
            >
              {sending ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.sendText}>Send</Text>}
            </TouchableOpacity>
          </View>
        </>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAF9F6' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  listContent: { padding: 16, paddingBottom: 24, flexGrow: 1, justifyContent: 'flex-end' },
  messageRow: { alignItems: 'flex-start', marginBottom: 10 },
  ownMessageRow: { alignItems: 'flex-end' },
  messageBubble: { maxWidth: '88%', borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E8E6E0', paddingHorizontal: 12, paddingVertical: 9 },
  ownMessageBubble: { backgroundColor: '#245B45', borderColor: '#245B45' },
  messageText: { color: '#252A27', fontSize: 14, lineHeight: 20 },
  ownMessageText: { color: '#FFFFFF' },
  messageDate: { color: '#66856C', fontSize: 10, marginTop: 5, textAlign: 'right' },
  emptyText: { color: '#66856C', fontSize: 13, textAlign: 'center', marginVertical: 24 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: 12, borderTopWidth: 1, borderTopColor: '#E8E6E0', backgroundColor: '#FFFFFF' },
  input: { flex: 1, maxHeight: 120, minHeight: 42, borderWidth: 1, borderColor: '#D8D8D2', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, color: '#252A27', fontSize: 14, textAlignVertical: 'center' },
  sendButton: { minHeight: 42, borderRadius: 10, backgroundColor: '#245B45', paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  disabledButton: { opacity: 0.55 },
  sendText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  errorText: { color: '#991B1B', fontSize: 14, lineHeight: 21, textAlign: 'center' },
  inlineError: { color: '#991B1B', fontSize: 12, paddingHorizontal: 14, paddingTop: 8 },
  retryButton: { marginTop: 16, backgroundColor: '#245B45', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 10 },
  retryText: { color: '#FFFFFF', fontWeight: '700' },
});
