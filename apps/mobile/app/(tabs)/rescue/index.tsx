import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  ActivityIndicator,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { supabase } from '../../../lib/supabase';
import { OFFICIAL_WILDLIFE_EMERGENCY_CONFIG } from '@kinnipaw/config';
import {
  ACTIVE_RESCUE_STATUSES,
  RESCUE_CASE_SELECT,
  RESCUE_URGENCY_FILTERS,
  type RescueUrgencyFilter,
} from '../../../lib/rescue-cases';
import { MobileLoadError } from '../../../components/MobileLoadError';

interface RescueCaseItem {
  id: string;
  species: { common_name: string } | null;
  urgency: 'critical' | 'high' | 'medium' | 'low';
  description: string;
  case_status: string;
  location_area_label: string | null;
  created_at: string;
}

export default function MobileRescueScreen() {
  const [cases, setCases] = useState<RescueCaseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [urgencyFilter, setUrgencyFilter] = useState<RescueUrgencyFilter>('all');
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    async function loadRescueCases() {
      setLoading(true);
      setError(null);
      try {
        let query = supabase
          .from('rescue_cases')
          .select(RESCUE_CASE_SELECT)
          .in('case_status', [...ACTIVE_RESCUE_STATUSES])
          .order('created_at', { ascending: false });

        if (urgencyFilter !== 'all') {
          query = query.eq('urgency', urgencyFilter);
        }

        const { data, error: queryError } = await query;
        if (queryError) throw queryError;
        const formatted = (data || []).map((item: any) => ({
          ...item,
          species: Array.isArray(item.species) ? item.species[0] : item.species,
        }));
        setCases(formatted);
      } catch {
        setError('We could not load rescue cases. Check your connection and try again.');
      } finally {
        setLoading(false);
      }
    }
    loadRescueCases();
  }, [urgencyFilter, retryKey]);

  const getUrgencyBadgeStyle = (level: string) => {
    switch (level) {
      case 'critical':
        return { bg: '#FEE2E2', text: '#991B1B', label: 'CRITICAL' };
      case 'high':
        return { bg: '#FEF3C7', text: '#92400E', label: 'HIGH URGENCY' };
      case 'medium':
        return { bg: '#E0EDE6', text: '#245B45', label: 'MEDIUM' };
      default:
        return { bg: '#F3F4F6', text: '#4B5563', label: 'ROUTINE' };
    }
  };

  return (
    <View style={styles.container}>
      {/* Emergency Hotline Alert Banner */}
      <View style={styles.emergencyBanner} accessibilityRole="alert">
        <Text style={styles.bannerTitle}>🚨 Wildlife Incident Protocol ({OFFICIAL_WILDLIFE_EMERGENCY_CONFIG.authority})</Text>
        <Text style={styles.bannerText}>
          Under the Wildlife (Conservation and Security) Act, 2026, distressed wild fauna must be reported directly to statutory authorities.
          WCCU Hotlines: {OFFICIAL_WILDLIFE_EMERGENCY_CONFIG.hotlines[0]} / {OFFICIAL_WILDLIFE_EMERGENCY_CONFIG.hotlines[1]} | Helpline: {OFFICIAL_WILDLIFE_EMERGENCY_CONFIG.nationalHelpline}
        </Text>
        <Text style={styles.bannerMeta}>
          Source: {OFFICIAL_WILDLIFE_EMERGENCY_CONFIG.sourceUrl} • Verified: {OFFICIAL_WILDLIFE_EMERGENCY_CONFIG.lastVerifiedDate} (Independent community reference; no official partnership claimed)
        </Text>
      </View>

      {/* Urgency Filter Chips */}
      <View style={styles.filterContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll} accessibilityRole="radiogroup">
          {RESCUE_URGENCY_FILTERS.map((level) => (
            <TouchableOpacity
              key={level}
              style={[
                styles.chip,
                urgencyFilter === level && styles.chipActive,
              ]}
              onPress={() => setUrgencyFilter(level)}
              accessibilityRole="radio"
              accessibilityState={{ selected: urgencyFilter === level }}
              accessibilityLabel={`Filter by urgency ${level}`}
            >
              <Text
                style={[
                  styles.chipText,
                  urgencyFilter === level && styles.chipTextActive,
                ]}
              >
                {level.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#245B45" />
        </View>
      ) : error ? (
        <MobileLoadError message={error} onRetry={() => setRetryKey((value) => value + 1)} />
      ) : (
        <FlatList
          data={cases}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyIcon}>🛡️</Text>
              <Text style={styles.emptyTitle}>No active rescue cases</Text>
              <Text style={styles.emptySubtitle}>
                No incidents are currently reported under this filter.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const urgency = getUrgencyBadgeStyle(item.urgency);
            return (
              <View style={styles.card} accessible={true}>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardTitle}>
                    {item.species?.common_name ? `${item.species.common_name} rescue request` : 'Animal rescue request'}
                  </Text>
                  <View style={[styles.badge, { backgroundColor: urgency.bg }]}>
                    <Text style={[styles.badgeText, { color: urgency.text }]}>
                      {urgency.label}
                    </Text>
                  </View>
                </View>

                <Text style={styles.speciesText}>
                  Species: {item.species?.common_name || 'Animal in Distress'}
                </Text>

                <Text style={styles.description} numberOfLines={3}>
                  {item.description}
                </Text>

                <View style={styles.cardFooter}>
                  <Text style={styles.locationText}>
                    📍 {item.location_area_label || 'Area reported'}
                  </Text>
                  <Text style={styles.statusText}>
                    Status: {item.case_status.replace('_', ' ').toUpperCase()}
                  </Text>
                </View>
              </View>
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
  emergencyBanner: {
    backgroundColor: '#FEF2F2',
    borderColor: '#F87171',
    borderBottomWidth: 1,
    padding: 14,
  },
  bannerTitle: {
    color: '#991B1B',
    fontWeight: '700',
    fontSize: 14,
    marginBottom: 4,
  },
  bannerText: {
    color: '#7F1D1D',
    fontSize: 12,
    lineHeight: 18,
  },
  bannerMeta: {
    color: '#991B1B',
    fontSize: 10,
    marginTop: 4,
    fontStyle: 'italic',
  },
  filterContainer: {
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E8E6E0',
  },
  filterScroll: {
    paddingHorizontal: 16,
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
  },
  chipActive: {
    backgroundColor: '#245B45',
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4B5563',
  },
  chipTextActive: {
    color: '#FAF9F6',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    padding: 16,
  },
  emptyContainer: {
    padding: 36,
    alignItems: 'center',
  },
  emptyIcon: {
    fontSize: 36,
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#252A27',
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#66856C',
    textAlign: 'center',
    marginTop: 4,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E8E6E0',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 6,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#252A27',
    flex: 1,
    marginRight: 8,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  speciesText: {
    fontSize: 13,
    color: '#245B45',
    fontWeight: '600',
    marginBottom: 8,
  },
  description: {
    fontSize: 13,
    color: '#4B5563',
    lineHeight: 19,
    marginBottom: 12,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    paddingTop: 8,
  },
  locationText: {
    fontSize: 12,
    color: '#66856C',
    fontWeight: '500',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#245B45',
  },
});
