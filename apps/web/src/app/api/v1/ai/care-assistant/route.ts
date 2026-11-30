import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
import { aiCareAssistantSchema } from '@kinnipaw/contracts';
import { sanitizeInput } from '@kinnipaw/utils';
import { createClient } from '@/lib/supabase/server';
import { askPetCareAssistant } from '@/lib/ai/provider';
import {
  apiError,
  apiOk,
  CACHE_PRIVATE_NO_STORE,
  createRequestId,
  enforceRateLimit,
  logServerError,
  parseJsonBody,
} from '@/lib/api/http';
import { RATE_LIMIT_PRESETS } from '@/lib/security/rate-limit';

export async function POST(request: NextRequest) {
  const requestId = createRequestId();

  try {
    const parsed = await parseJsonBody(request, aiCareAssistantSchema, requestId);
    if (!parsed.ok) return parsed.response;

    let userId: string | null = null;
    let supabase: Awaited<ReturnType<typeof createClient>> | null = null;
    try {
      supabase = await createClient();
      const { data } = await supabase.auth.getUser();
      userId = data.user?.id ?? null;
    } catch {
      // Allow educational care companion to operate safely even when local auth is unreachable
    }

    const limitCheck = enforceRateLimit(
      request,
      'ai:care-assistant',
      RATE_LIMIT_PRESETS.ai,
      requestId,
      userId
    );
    if (limitCheck.response) return limitCheck.response;

    const cleanQuery = sanitizeInput(parsed.data.query);
    const cleanSpecies = parsed.data.species ? sanitizeInput(parsed.data.species) : undefined;

    if (cleanQuery.length < 3) {
      return apiError(
        'VALIDATION_ERROR',
        'Please enter a care question of at least 3 characters.',
        requestId,
        422,
        undefined,
        limitCheck.headers
      );
    }

    const aiResponse = await askPetCareAssistant(cleanQuery, cleanSpecies);

    // Log privacy-preserving provenance when authenticated (hash only, never raw PII prompt)
    if (supabase && userId) {
      const promptHash = crypto.createHash('sha256').update(cleanQuery).digest('hex').slice(0, 32);
      const { error: jobErr } = await supabase.from('ai_jobs').insert({
        job_type: 'care_tip',
        provider: aiResponse.provider_used,
        model: 'rules-knowledge-v2',
        status: 'completed',
        requested_by: userId,
        input_summary: `sha256:${promptHash} species:${aiResponse.resolved_species} lang:${aiResponse.detected_language} emergency:${aiResponse.is_emergency}`,
        tokens_used: 0,
        completed_at: new Date().toISOString(),
      });
      if (jobErr) {
        logServerError('ai/care-assistant:audit', requestId, jobErr);
      }
    }

    return apiOk(aiResponse, requestId, {
      cacheControl: CACHE_PRIVATE_NO_STORE,
      headers: limitCheck.headers,
    });
  } catch (err) {
    logServerError('ai/care-assistant', requestId, err);
    return apiError(
      'INTERNAL_SERVER_ERROR',
      'Unable to process your care question right now. Please try again shortly.',
      requestId,
      500
    );
  }
}
