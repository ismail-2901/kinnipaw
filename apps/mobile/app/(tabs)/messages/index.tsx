import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, FlatList, ActivityIndicator, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { supabase } from '../../../lib/supabase';
import { getConversationPath } from '../../../lib/navigation';
import { getLatestMessageByConversation } from '../../../lib/messages';

interface ConversationListItem {
  id: string;
  conversation_type: string;
  title: string | null;
  updated_at: string;
  members: { user_id: string; profile: { id: string; display_name: string | null; username: string | null } | null }[];
}

interface MessageListItem {
  id: string;
  conversation_id: string;
  body: string | null;
  sent_at: string;
}

export default function MobileMessagesScreen() {
  const router = useRouter();
  const [conversations, setConversations] = useState<any[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let mounted = true;

    async function loadConversations() {
      setLoading(true);
      setError(null);
      setNeedsSignIn(false);
      try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        if (!user) {
          if (mounted) {
            setNeedsSignIn(true);
            setError('Sign in to view your private conversations.');
          }
          return;
        }
        if (mounted) setCurrentUserId(user.id);

        const { data: memberRows, error: memberError } = await supabase
          .from('conversation_members')
          .select('conversation_id')
          .eq('user_id', user.id);
        if (memberError) throw memberError;

        if (memberRows && memberRows.length > 0) {
          const convIds = memberRows.map((m) => m.conversation_id);
          const [conversationResult, messageResult] = await Promise.all([
            supabase
              .from('conversations')
              .select(`
                id,
                conversation_type,
                title,
                updated_at,
                members:conversation_members(
                  user_id,
                  profile:profiles(id, display_name, username)
                )
              `)
              .in('id', convIds)
              .order('updated_at', { ascending: false }),
            supabase
              .from('messages')
              .select('id, conversation_id, body, sent_at')
              .in('conversation_id', convIds)
              .eq('is_deleted', false)
              .order('sent_at', { ascending: false }),
          ]);

          if (conversationResult.error || messageResult.error) {
            throw conversationResult.error || messageResult.error;
          }

          const conversations = conversationResult.data as unknown as ConversationListItem[] | null;
          const messageRows = messageResult.data as unknown as MessageListItem[] | null;
          const latestMessages = getLatestMessageByConversation(messageRows || []);
          const results = (conversations || []).map((conversation) => ({
            ...conversation,
            lastMessage: latestMessages.get(conversation.id) || null,
          }));
          if (mounted) setConversations(results);
        } else if (mounted) {
          setConversations([]);
        }
      } catch {
        if (mounted) setError('We could not load conversations. Check your connection and try again.');
      } finally {
        if (mounted) setLoading(false);
      }
    }
    void loadConversations();
    return () => {
      mounted = false;
    };
  }, [retryKey]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#245B45" />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptySubtitle}>{error}</Text>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={() => needsSignIn ? router.push('/(auth)/login') : setRetryKey((value) => value + 1)}
          accessibilityRole="button"
        >
          <Text style={styles.retryButtonText}>{needsSignIn ? 'Sign in' : 'Try again'}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Messages</Text>
        <Text style={styles.headerSubtitle}>Direct communication between community members</Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#245B45" />
        </View>
      ) : (
        <FlatList
          data={conversations}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyIcon}>💬</Text>
              <Text style={styles.emptyTitle}>No messages yet</Text>
              <Text style={styles.emptySubtitle}>
                Your conversations with adopters and guardians will appear here.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const lastMsg = item.lastMessage;
            const otherMember = item.members?.find((member: any) => member.user_id !== currentUserId);
            return (
              <TouchableOpacity
                style={styles.card}
                onPress={() => router.push(getConversationPath(item.id))}
                accessibilityRole="button"
                accessibilityLabel="Open conversation"
              >
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>🐾</Text>
                </View>
                <View style={styles.cardInfo}>
                  <View style={styles.cardHeader}>
                    <Text style={styles.name}>
                      {item.title || otherMember?.profile?.display_name || 'Conversation'}
                    </Text>
                    {lastMsg && (
                      <Text style={styles.date}>
                        {new Date(lastMsg.sent_at).toLocaleDateString()}
                      </Text>
                    )}
                  </View>
                  <Text style={styles.snippet} numberOfLines={1}>
                    {lastMsg?.body || 'No messages yet'}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAF9F6',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E8E6E0',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#245B45',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#66856C',
    marginTop: 2,
  },
  listContent: {
    padding: 16,
    gap: 8,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E8E6E0',
    gap: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F0F5F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 20,
  },
  cardInfo: {
    flex: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  name: {
    fontSize: 14,
    fontWeight: '700',
    color: '#252A27',
  },
  date: {
    fontSize: 10,
    color: '#9CA3AF',
  },
  snippet: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  emptyContainer: {
    padding: 32,
    alignItems: 'center',
  },
  emptyIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#252A27',
  },
  emptySubtitle: {
    fontSize: 12,
    color: '#71717A',
    textAlign: 'center',
    marginTop: 4,
  },
  retryButton: {
    marginTop: 16,
    backgroundColor: '#245B45',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
