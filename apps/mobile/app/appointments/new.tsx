import React, { useEffect, useState } from 'react';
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
import { useLocalSearchParams, useRouter } from 'expo-router';
import { createAppointmentSchema } from '@kinnipaw/contracts';
import { createMobileApiClient } from '../../lib/api';
import { supabase } from '../../lib/supabase';

interface ProviderOption {
  id: string;
  public_name: string;
  provider_type: string;
}

interface AnimalOption {
  id: string;
  name: string;
}

export default function NewAppointmentScreen() {
  const router = useRouter();
  const { providerId } = useLocalSearchParams<{ providerId: string }>();
  const [provider, setProvider] = useState<ProviderOption | null>(null);
  const [animals, setAnimals] = useState<AnimalOption[]>([]);
  const [selectedAnimalId, setSelectedAnimalId] = useState('');
  const [requestedAt, setRequestedAt] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function loadForm() {
      if (!providerId) {
        setError('Choose a care provider before requesting an appointment.');
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      setNeedsSignIn(false);
      try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) {
          if (mounted) {
            setNeedsSignIn(true);
            setError('Sign in to request an appointment.');
          }
          return;
        }

        const [providerResult, animalResult] = await Promise.all([
          supabase
            .from('provider_profiles')
            .select('id, public_name, provider_type')
            .eq('id', providerId)
            .eq('verification_status', 'verified')
            .maybeSingle(),
          supabase
            .from('animals')
            .select('id, name')
            .eq('owner_id', user.id)
            .eq('animal_status', 'active')
            .order('name', { ascending: true }),
        ]);

        if (!mounted) return;
        if (providerResult.error || animalResult.error) {
          setError('We could not load appointment details. Check your connection and try again.');
          return;
        }
        if (!providerResult.data) {
          setError('This verified provider is no longer available.');
          return;
        }

        setProvider(providerResult.data);
        setAnimals(animalResult.data || []);
      } catch {
        if (mounted) setError('We could not load appointment details. Check your connection and try again.');
      } finally {
        if (mounted) setLoading(false);
      }
    }

    void loadForm();
    return () => {
      mounted = false;
    };
  }, [providerId]);

  const handleSubmit = async () => {
    if (!provider || !selectedAnimalId) return;
    setError(null);

    const localDate = new Date(requestedAt);
    if (!requestedAt.trim() || Number.isNaN(localDate.getTime())) {
      setError('Enter a valid appointment date and time.');
      return;
    }
    if (localDate.getTime() <= Date.now()) {
      setError('Choose a future date and time.');
      return;
    }

    const payload = {
      provider_profile_id: provider.id,
      animal_id: selectedAnimalId,
      requested_at: localDate.toISOString(),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    };
    const validation = createAppointmentSchema.safeParse(payload);
    if (!validation.success) {
      setError(validation.error.issues[0]?.message || 'Check the appointment details and try again.');
      return;
    }

    setSubmitting(true);
    try {
      await createMobileApiClient().post('/appointments', validation.data);
      setSuccess(true);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : 'We could not send your appointment request. Try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#245B45" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Request an appointment</Text>
        {provider && (
          <View style={styles.providerCard}>
            <Text style={styles.providerName}>{provider.public_name}</Text>
            <Text style={styles.providerType}>{provider.provider_type.replace('_', ' ')}</Text>
          </View>
        )}

        {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        {needsSignIn && (
          <TouchableOpacity style={styles.secondaryButton} onPress={() => router.push('/(auth)/login')}>
            <Text style={styles.secondaryButtonText}>Sign in</Text>
          </TouchableOpacity>
        )}
        {success ? (
          <View style={styles.successCard}>
            <Text style={styles.successTitle}>Request sent</Text>
            <Text style={styles.successText}>
              Your appointment request is pending provider confirmation.
            </Text>
            <TouchableOpacity style={styles.primaryButton} onPress={() => router.back()}>
              <Text style={styles.primaryButtonText}>Done</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <Text style={styles.label}>Animal</Text>
            {animals.length === 0 ? (
              <View>
                <Text style={styles.helperText}>Register an animal profile before requesting an appointment.</Text>
                <TouchableOpacity style={styles.secondaryButton} onPress={() => router.push('/animal/new')}>
                  <Text style={styles.secondaryButtonText}>Register an animal</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.animalOptions} accessibilityRole="radiogroup">
                {animals.map((animal) => {
                  const selected = selectedAnimalId === animal.id;
                  return (
                    <TouchableOpacity
                      key={animal.id}
                      style={[styles.animalOption, selected && styles.animalOptionSelected]}
                      onPress={() => setSelectedAnimalId(animal.id)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                    >
                      <Text style={[styles.animalOptionText, selected && styles.animalOptionTextSelected]}>
                        {animal.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            <Text style={styles.label}>Date and time</Text>
            <Text style={styles.helperText}>Use local time in YYYY-MM-DDTHH:mm format.</Text>
            <TextInput
              style={styles.input}
              value={requestedAt}
              onChangeText={setRequestedAt}
              placeholder="2026-12-04T10:30"
              accessibilityLabel="Appointment date and time"
              autoCapitalize="none"
              autoCorrect={false}
            />

            <Text style={styles.label}>Notes (optional)</Text>
            <TextInput
              style={[styles.input, styles.notesInput]}
              value={notes}
              onChangeText={setNotes}
              placeholder="Share a short note for the provider"
              maxLength={1000}
              multiline
              accessibilityLabel="Optional appointment notes"
            />

            <TouchableOpacity
              style={[styles.primaryButton, (submitting || animals.length === 0) && styles.disabledButton]}
              onPress={handleSubmit}
              disabled={submitting || animals.length === 0}
              accessibilityRole="button"
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryButtonText}>Send request</Text>
              )}
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAF9F6' },
  content: { padding: 20, paddingBottom: 40 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FAF9F6' },
  title: { color: '#252A27', fontSize: 22, fontWeight: '800', marginBottom: 16 },
  providerCard: { backgroundColor: '#FFFFFF', borderRadius: 12, borderWidth: 1, borderColor: '#E8E6E0', padding: 14, marginBottom: 18 },
  providerName: { color: '#245B45', fontSize: 16, fontWeight: '700', textTransform: 'capitalize' },
  providerType: { color: '#66856C', fontSize: 13, marginTop: 4, textTransform: 'capitalize' },
  label: { color: '#252A27', fontSize: 14, fontWeight: '700', marginTop: 16, marginBottom: 6 },
  helperText: { color: '#66856C', fontSize: 12, lineHeight: 18, marginBottom: 8 },
  animalOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  animalOption: { borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E8E6E0', paddingHorizontal: 14, paddingVertical: 9 },
  animalOptionSelected: { backgroundColor: '#245B45', borderColor: '#245B45' },
  animalOptionText: { color: '#252A27', fontSize: 13, fontWeight: '600' },
  animalOptionTextSelected: { color: '#FFFFFF' },
  input: { minHeight: 44, borderRadius: 8, borderWidth: 1, borderColor: '#D8D8D2', backgroundColor: '#FFFFFF', paddingHorizontal: 12, paddingVertical: 10, color: '#252A27', fontSize: 14 },
  notesInput: { minHeight: 90, textAlignVertical: 'top' },
  error: { color: '#991B1B', backgroundColor: '#FEE2E2', borderRadius: 8, padding: 12, fontSize: 13, lineHeight: 18 },
  successCard: { backgroundColor: '#E8F5E9', borderRadius: 12, padding: 16 },
  successTitle: { color: '#245B45', fontSize: 16, fontWeight: '800' },
  successText: { color: '#252A27', fontSize: 13, lineHeight: 19, marginTop: 6, marginBottom: 16 },
  primaryButton: { minHeight: 46, borderRadius: 10, backgroundColor: '#245B45', paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', marginTop: 22 },
  primaryButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  disabledButton: { opacity: 0.55 },
  secondaryButton: { alignSelf: 'flex-start', borderRadius: 8, borderWidth: 1, borderColor: '#245B45', paddingHorizontal: 14, paddingVertical: 9, marginTop: 10 },
  secondaryButtonText: { color: '#245B45', fontWeight: '700' },
});
