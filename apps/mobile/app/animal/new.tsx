import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { createMobileApiClient } from '../../lib/api';
import { supabase } from '../../lib/supabase';

interface SpeciesOption {
  id: string;
  common_name: string;
  is_domestic: boolean;
}

const SEX_OPTIONS = [
  { value: 'unknown', label: 'Unknown' },
  { value: 'female', label: 'Female' },
  { value: 'male', label: 'Male' },
] as const;

export default function NewAnimalScreen() {
  const router = useRouter();
  const [speciesOptions, setSpeciesOptions] = useState<SpeciesOption[]>([]);
  const [speciesId, setSpeciesId] = useState('');
  const [name, setName] = useState('');
  const [sex, setSex] = useState<(typeof SEX_OPTIONS)[number]['value']>('unknown');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let mounted = true;

    async function loadSpecies() {
      setLoading(true);
      setError(null);
      setNeedsSignIn(false);
      try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) {
          if (mounted) {
            setNeedsSignIn(true);
            setError('Sign in to register an animal.');
          }
          return;
        }

        const { data, error: speciesError } = await supabase
          .from('species')
          .select('id, common_name, is_domestic')
          .eq('is_active', true)
          .order('common_name', { ascending: true });

        if (!mounted) return;
        if (speciesError) {
          setError('We could not load the animal species list. Check your connection and try again.');
          return;
        }
        const options = (data || []) as SpeciesOption[];
        setSpeciesOptions(options);
        setSpeciesId((current) => current || options[0]?.id || '');
      } catch {
        if (mounted) setError('We could not load the animal species list. Check your connection and try again.');
      } finally {
        if (mounted) setLoading(false);
      }
    }

    void loadSpecies();
    return () => {
      mounted = false;
    };
  }, [retryKey]);

  const selectedSpecies = speciesOptions.find((species) => species.id === speciesId) || null;

  const handleSubmit = async () => {
    const trimmedName = name.trim();
    if (trimmedName.length < 1 || trimmedName.length > 60) {
      setError('Animal name must be between 1 and 60 characters.');
      return;
    }
    if (!speciesId) {
      setError('Choose a species first.');
      return;
    }
    if (dateOfBirth.trim()) {
      const date = new Date(dateOfBirth);
      if (Number.isNaN(date.getTime()) || date.getTime() > Date.now()) {
        setError('Enter a valid past date of birth, or leave it blank.');
        return;
      }
    }

    setSubmitting(true);
    setError(null);
    try {
      const result = await createMobileApiClient().post<{ id: string }>('/animals', {
        name: trimmedName,
        species_id: speciesId,
        sex,
        date_of_birth: dateOfBirth.trim() || null,
        visibility: 'private',
      });
      router.replace(`/animal/${result.data.id}`);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : 'We could not register this animal. Check your connection and try again.'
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
    <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Register an animal</Text>
      {error && (
        <View>
          <Text accessibilityRole="alert" style={styles.error}>{error}</Text>
          {needsSignIn ? (
            <TouchableOpacity style={styles.retryButton} onPress={() => router.push('/(auth)/login')}>
              <Text style={styles.retryText}>Sign in</Text>
            </TouchableOpacity>
          ) : speciesOptions.length === 0 ? (
            <TouchableOpacity style={styles.retryButton} onPress={() => setRetryKey((value) => value + 1)}>
              <Text style={styles.retryText}>Try again</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      )}

      {speciesOptions.length === 0 ? (
        <Text style={styles.helperText}>The species list is not available right now.</Text>
      ) : (
        <>
          <Text style={styles.label}>Animal name</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="Enter a name"
            maxLength={60}
            accessibilityLabel="Animal name"
          />

          <Text style={styles.label}>Species</Text>
          <View style={styles.options} accessibilityRole="radiogroup">
            {speciesOptions.map((species) => {
              const selected = species.id === speciesId;
              return (
                <TouchableOpacity
                  key={species.id}
                  style={[styles.option, selected && styles.optionSelected]}
                  onPress={() => setSpeciesId(species.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={species.common_name}
                >
                  <Text style={[styles.optionText, selected && styles.optionTextSelected]}>
                    {species.common_name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          {selectedSpecies && !selectedSpecies.is_domestic && (
            <Text style={styles.safetyNote}>
              This animal profile will stay private. Protected wildlife cannot be listed for sale or transfer.
            </Text>
          )}

          <Text style={styles.label}>Sex</Text>
          <View style={styles.options} accessibilityRole="radiogroup">
            {SEX_OPTIONS.map((option) => {
              const selected = sex === option.value;
              return (
                <TouchableOpacity
                  key={option.value}
                  style={[styles.option, selected && styles.optionSelected]}
                  onPress={() => setSex(option.value)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                >
                  <Text style={[styles.optionText, selected && styles.optionTextSelected]}>{option.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.label}>Date of birth (optional)</Text>
          <TextInput
            style={styles.input}
            value={dateOfBirth}
            onChangeText={setDateOfBirth}
            placeholder="YYYY-MM-DD"
            keyboardType="numbers-and-punctuation"
            accessibilityLabel="Date of birth"
          />
          <Text style={styles.helperText}>This profile is private by default. You can change visibility later.</Text>

          <TouchableOpacity
            style={[styles.submitButton, submitting && styles.disabledButton]}
            onPress={handleSubmit}
            disabled={submitting || !speciesId}
            accessibilityRole="button"
          >
            {submitting ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.submitText}>Register animal</Text>}
          </TouchableOpacity>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAF9F6' },
  content: { padding: 20, paddingBottom: 40 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FAF9F6' },
  title: { color: '#252A27', fontSize: 22, fontWeight: '800', marginBottom: 16 },
  label: { color: '#252A27', fontSize: 14, fontWeight: '700', marginTop: 18, marginBottom: 7 },
  input: { minHeight: 46, borderRadius: 8, borderWidth: 1, borderColor: '#D8D8D2', backgroundColor: '#FFFFFF', paddingHorizontal: 12, paddingVertical: 10, color: '#252A27', fontSize: 14 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: { borderRadius: 20, borderWidth: 1, borderColor: '#E8E6E0', backgroundColor: '#FFFFFF', paddingHorizontal: 13, paddingVertical: 9 },
  optionSelected: { backgroundColor: '#245B45', borderColor: '#245B45' },
  optionText: { color: '#252A27', fontSize: 13, fontWeight: '600' },
  optionTextSelected: { color: '#FFFFFF' },
  helperText: { color: '#66856C', fontSize: 12, lineHeight: 18, marginTop: 8 },
  safetyNote: { color: '#7F1D1D', backgroundColor: '#FEF2F2', borderRadius: 8, padding: 10, marginTop: 10, fontSize: 12, lineHeight: 18 },
  error: { color: '#991B1B', backgroundColor: '#FEE2E2', borderRadius: 8, padding: 12, fontSize: 13, lineHeight: 18 },
  retryButton: { alignSelf: 'flex-start', marginTop: 10, backgroundColor: '#245B45', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 9 },
  retryText: { color: '#FFFFFF', fontWeight: '700' },
  submitButton: { minHeight: 46, borderRadius: 10, backgroundColor: '#245B45', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, marginTop: 24 },
  submitText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  disabledButton: { opacity: 0.55 },
});
