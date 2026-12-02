import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { createMobileApiClient } from '../lib/api';

interface SuggestedAction {
  label: string;
  href: string;
  tone: 'primary' | 'danger' | 'glass';
}

interface CareAssistantResponse {
  answer: string;
  is_emergency: boolean;
  emergency_banner?: string;
  wildlife_notice?: string;
  suggested_actions: SuggestedAction[];
  disclaimer: string;
}

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  isEmergency?: boolean;
  emergencyBanner?: string;
  suggestedActions?: SuggestedAction[];
  disclaimer?: string;
}

const SPECIES_OPTIONS = [
  { value: 'general', label: 'Any animal' },
  { value: 'dog', label: 'Dog' },
  { value: 'cat', label: 'Cat' },
  { value: 'bird', label: 'Domestic bird' },
  { value: 'rabbit', label: 'Rabbit' },
  { value: 'small_mammal', label: 'Small mammal' },
  { value: 'fish', label: 'Ornamental fish' },
  { value: 'reptile', label: 'Reptile' },
  { value: 'farm_animal', label: 'Domestic farm animal' },
] as const;

function getActionPath(href: string): string | null {
  if (href.startsWith('/providers?type=vet')) return '/(tabs)/providers?type=veterinarian';
  if (href.startsWith('/providers')) return '/(tabs)/providers';
  if (href.startsWith('/rescue')) return '/(tabs)/rescue';
  if (href.startsWith('/adoption')) return '/(tabs)/adoption';
  if (href.startsWith('/animals')) return '/profile';
  return null;
}

export default function MobileCareAssistantScreen() {
  const router = useRouter();
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const inFlightRef = useRef(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Ask about everyday animal care in English, Bangla, or Banglish. This educational assistant cannot diagnose illness or prescribe medication. For urgent symptoms, seek veterinary care immediately.',
      disclaimer: 'Educational guidance only; it does not replace licensed veterinary care.',
    },
  ]);
  const [query, setQuery] = useState('');
  const [species, setSpecies] = useState<(typeof SPECIES_OPTIONS)[number]['value']>('general');
  const [loading, setLoading] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [retryQuery, setRetryQuery] = useState<string | null>(null);

  const handleSend = async (question = query, retry = false) => {
    const userText = question.trim();
    if (userText.length < 3 || inFlightRef.current) return;

    inFlightRef.current = true;
    setLoading(true);
    setRequestError(null);
    setRetryQuery(null);
    if (!retry) {
      setMessages((current) => [
        ...current,
        { id: `user-${Date.now()}`, role: 'user', content: userText },
      ]);
      setQuery('');
    }

    try {
      const { data } = await createMobileApiClient().post<CareAssistantResponse>(
        '/ai/care-assistant',
        { query: userText, species }
      );

      setMessages((current) => [
        ...current,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: data.answer,
          isEmergency: data.is_emergency,
          emergencyBanner: data.emergency_banner,
          suggestedActions: data.suggested_actions,
          disclaimer: data.disclaimer,
        },
      ]);
    } catch {
      setRequestError(
        'We could not reach the care service. Check your connection and API configuration, or contact a licensed veterinarian for urgent concerns.'
      );
      setRetryQuery(userText);
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : Platform.OS === 'android' ? 'height' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <View style={styles.disclaimerBanner} accessibilityRole="alert">
        <Text style={styles.disclaimerTitle}>Educational care guidance</Text>
        <Text style={styles.disclaimerText}>
          This assistant cannot diagnose illness or prescribe medication. Contact a licensed veterinarian for medical concerns.
        </Text>
      </View>

      <View style={styles.speciesSection} accessibilityRole="radiogroup">
        <Text style={styles.speciesLabel}>Animal type</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.speciesOptions}>
          {SPECIES_OPTIONS.map((option) => {
            const selected = species === option.value;
            return (
              <TouchableOpacity
                key={option.value}
                style={[styles.speciesOption, selected && styles.speciesOptionSelected]}
                onPress={() => setSpecies(option.value)}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
              >
                <Text style={[styles.speciesOptionText, selected && styles.speciesOptionTextSelected]}>
                  {option.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        ref={scrollViewRef}
        style={styles.chatScroll}
        contentContainerStyle={styles.chatContent}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
      >
        {messages.map((message) => (
          <View
            key={message.id}
            style={[
              styles.messageBubble,
              message.role === 'user' ? styles.userBubble : styles.assistantBubble,
              message.isEmergency && styles.emergencyBubble,
            ]}
          >
            {message.emergencyBanner && (
              <Text style={styles.emergencyLabel} accessibilityRole="alert">
                URGENT VETERINARY CARE
              </Text>
            )}
            <Text
              style={[
                styles.messageText,
                message.role === 'user' ? styles.userText : styles.assistantText,
                message.isEmergency && styles.emergencyText,
              ]}
            >
              {message.emergencyBanner ? `${message.emergencyBanner}\n\n` : ''}{message.content}
            </Text>
            {message.suggestedActions?.map((action) => {
              const path = getActionPath(action.href);
              if (!path) return null;
              const label = action.href === '/rescue/new'
                ? 'View rescue contacts and cases'
                : action.href === '/animals'
                  ? 'View my animals'
                  : action.label;
              return (
                <TouchableOpacity
                  key={`${action.href}-${action.label}`}
                  style={[styles.actionButton, action.tone === 'danger' && styles.dangerActionButton]}
                  onPress={() => router.push(path as never)}
                  accessibilityRole="button"
                >
                  <Text style={[styles.actionButtonText, action.tone === 'danger' && styles.dangerActionText]}>
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
            {message.disclaimer && <Text style={styles.messageDisclaimer}>{message.disclaimer}</Text>}
          </View>
        ))}

        {loading && (
          <View style={styles.loadingContainer} accessibilityRole="progressbar">
            <ActivityIndicator size="small" color="#245B45" />
            <Text style={styles.loadingText}>Checking the care guidance...</Text>
          </View>
        )}

        {requestError && (
          <View style={styles.errorContainer}>
            <Text style={styles.errorText} accessibilityRole="alert">{requestError}</Text>
            {retryQuery && (
              <TouchableOpacity
                style={styles.retryButton}
                onPress={() => void handleSend(retryQuery, true)}
                disabled={loading}
                accessibilityRole="button"
              >
                <Text style={styles.retryButtonText}>Try again</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </ScrollView>

      <View style={styles.inputContainer}>
        <TextInput
          style={styles.textInput}
          placeholder="Ask about animal care..."
          placeholderTextColor="#66856C"
          value={query}
          onChangeText={setQuery}
          editable={!loading}
          multiline
          maxLength={1000}
          accessibilityLabel="Ask an animal care question"
          returnKeyType="send"
          onSubmitEditing={() => void handleSend()}
        />
        <TouchableOpacity
          style={[styles.sendButton, (query.trim().length < 3 || loading) && styles.sendButtonDisabled]}
          onPress={() => void handleSend()}
          disabled={query.trim().length < 3 || loading}
          accessibilityRole="button"
          accessibilityLabel="Send care question"
        >
          {loading ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Text style={styles.sendButtonText}>Send</Text>}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAF9F6' },
  disclaimerBanner: { backgroundColor: '#FEF3C7', borderBottomWidth: 1, borderBottomColor: '#FDE68A', padding: 12 },
  disclaimerTitle: { fontSize: 12, fontWeight: '700', color: '#92400E', marginBottom: 2 },
  disclaimerText: { fontSize: 11, color: '#78350F', lineHeight: 16 },
  speciesSection: { backgroundColor: '#FFFFFF', paddingTop: 10, borderBottomWidth: 1, borderBottomColor: '#E8E6E0' },
  speciesLabel: { paddingHorizontal: 12, color: '#252A27', fontSize: 12, fontWeight: '700' },
  speciesOptions: { paddingHorizontal: 10, paddingVertical: 8, gap: 8 },
  speciesOption: { minHeight: 34, justifyContent: 'center', borderRadius: 18, borderWidth: 1, borderColor: '#66856C', paddingHorizontal: 12 },
  speciesOptionSelected: { backgroundColor: '#245B45', borderColor: '#245B45' },
  speciesOptionText: { color: '#245B45', fontSize: 12, fontWeight: '600' },
  speciesOptionTextSelected: { color: '#FFFFFF' },
  chatScroll: { flex: 1 },
  chatContent: { padding: 16, gap: 12 },
  messageBubble: { maxWidth: '90%', padding: 14, borderRadius: 16 },
  userBubble: { alignSelf: 'flex-end', backgroundColor: '#245B45', borderBottomRightRadius: 4 },
  assistantBubble: { alignSelf: 'flex-start', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E8E6E0', borderBottomLeftRadius: 4 },
  emergencyBubble: { backgroundColor: '#FEE2E2', borderColor: '#EF4444', maxWidth: '100%' },
  emergencyLabel: { fontSize: 11, fontWeight: '800', color: '#991B1B', marginBottom: 6 },
  messageText: { fontSize: 14, lineHeight: 20 },
  userText: { color: '#FAF9F6' },
  assistantText: { color: '#252A27' },
  emergencyText: { color: '#7F1D1D', fontWeight: '600' },
  messageDisclaimer: { marginTop: 8, color: '#66856C', fontSize: 11, fontStyle: 'italic' },
  actionButton: { alignSelf: 'flex-start', marginTop: 10, backgroundColor: '#245B45', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
  actionButtonText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  dangerActionButton: { backgroundColor: '#FEE2E2', borderWidth: 1, borderColor: '#EF4444' },
  dangerActionText: { color: '#991B1B' },
  loadingContainer: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8 },
  loadingText: { fontSize: 12, color: '#66856C', fontStyle: 'italic' },
  errorContainer: { alignSelf: 'stretch', padding: 12, backgroundColor: '#FEE2E2', borderRadius: 10 },
  errorText: { color: '#991B1B', fontSize: 13, lineHeight: 19 },
  retryButton: { alignSelf: 'flex-start', marginTop: 8, backgroundColor: '#245B45', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
  retryButtonText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  inputContainer: { flexDirection: 'row', alignItems: 'flex-end', padding: 12, backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: '#E8E6E0', gap: 8 },
  textInput: { flex: 1, maxHeight: 120, backgroundColor: '#FAF9F6', borderWidth: 1, borderColor: '#E8E6E0', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10, fontSize: 14, color: '#252A27' },
  sendButton: { minWidth: 64, minHeight: 42, backgroundColor: '#245B45', borderRadius: 22, paddingHorizontal: 14, justifyContent: 'center', alignItems: 'center' },
  sendButtonDisabled: { backgroundColor: '#A0B2A6' },
  sendButtonText: { color: '#FAF9F6', fontWeight: '700', fontSize: 14 },
});
