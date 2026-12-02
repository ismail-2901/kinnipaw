import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { supabase } from '../../lib/supabase';

interface LostFoundPost {
  id: string;
  report_type: 'lost' | 'found';
  description: string;
  last_seen_area_label: string | null;
  incident_date: string;
  status: string;
  species: { common_name: string } | null;
  animal: { name: string } | null;
}

export default function LostFoundDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [post, setPost] = useState<LostFoundPost | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let mounted = true;

    async function loadPost() {
      if (!id) {
        setError('This report link is incomplete.');
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const { data, error: queryError } = await supabase
          .from('lost_found_posts')
          .select('id, report_type, description, last_seen_area_label, incident_date, status, species:species(common_name), animal:animals(name)')
          .eq('id', id)
          .eq('status', 'active')
          .maybeSingle();

        if (!mounted) return;
        if (queryError) {
          setError('We could not load this report. Check your connection and try again.');
        } else if (data) {
          const raw = data as unknown as LostFoundPost & {
            species: LostFoundPost['species'] | LostFoundPost['species'][];
            animal: LostFoundPost['animal'] | LostFoundPost['animal'][];
          };
          setPost({
            ...raw,
            species: Array.isArray(raw.species) ? raw.species[0] ?? null : raw.species,
            animal: Array.isArray(raw.animal) ? raw.animal[0] ?? null : raw.animal,
          });
        }
      } catch {
        if (mounted) setError('We could not load this report. Check your connection and try again.');
      } finally {
        if (mounted) setLoading(false);
      }
    }

    void loadPost();
    return () => {
      mounted = false;
    };
  }, [id, retryKey]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#245B45" />
      </View>
    );
  }

  if (error || !post) {
    return (
      <View style={styles.center}>
        <Text style={styles.message}>{error || 'This report is no longer available.'}</Text>
        {error && (
          <TouchableOpacity style={styles.retryButton} onPress={() => setRetryKey((value) => value + 1)}>
            <Text style={styles.retryText}>Try again</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={[styles.badge, post.report_type === 'lost' ? styles.lostBadge : styles.foundBadge]}>
        <Text style={[styles.badgeText, post.report_type === 'lost' ? styles.lostText : styles.foundText]}>
          {post.report_type.toUpperCase()} ANIMAL
        </Text>
      </View>
      <Text style={styles.title}>{post.animal?.name || post.species?.common_name || 'Animal report'}</Text>
      <Text style={styles.location}>{post.last_seen_area_label || 'Area not shared'}</Text>
      <Text style={styles.date}>Reported {new Date(post.incident_date).toLocaleDateString()}</Text>
      <View style={styles.descriptionCard}>
        <Text style={styles.sectionTitle}>Report details</Text>
        <Text style={styles.description}>{post.description}</Text>
      </View>
      <Text style={styles.privacyNote}>
        Location is shown only as a general area to protect guardians and animals.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAF9F6' },
  content: { padding: 20, paddingBottom: 40 },
  center: { flex: 1, backgroundColor: '#FAF9F6', justifyContent: 'center', alignItems: 'center', padding: 24 },
  badge: { alignSelf: 'flex-start', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
  lostBadge: { backgroundColor: '#FEE2E2' },
  foundBadge: { backgroundColor: '#DCFCE7' },
  badgeText: { fontSize: 11, fontWeight: '800' },
  lostText: { color: '#B91C1C' },
  foundText: { color: '#15803D' },
  title: { marginTop: 12, color: '#252A27', fontSize: 24, fontWeight: '800' },
  location: { marginTop: 8, color: '#245B45', fontSize: 15, fontWeight: '600' },
  date: { marginTop: 4, color: '#66856C', fontSize: 13 },
  descriptionCard: { marginTop: 20, padding: 16, borderRadius: 12, borderWidth: 1, borderColor: '#E8E6E0', backgroundColor: '#FFFFFF' },
  sectionTitle: { color: '#252A27', fontSize: 15, fontWeight: '700' },
  description: { marginTop: 8, color: '#4B5563', fontSize: 14, lineHeight: 21 },
  privacyNote: { marginTop: 16, color: '#66856C', fontSize: 12, lineHeight: 18 },
  message: { color: '#252A27', fontSize: 15, lineHeight: 22, textAlign: 'center' },
  retryButton: { marginTop: 16, borderRadius: 8, backgroundColor: '#245B45', paddingHorizontal: 16, paddingVertical: 10 },
  retryText: { color: '#FFFFFF', fontWeight: '700' },
});
