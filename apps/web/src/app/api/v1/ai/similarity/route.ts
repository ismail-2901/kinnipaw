import { NextRequest } from 'next/server';
import { aiSimilarityCheckSchema } from '@kinnipaw/contracts';
import { createClient } from '@/lib/supabase/server';
import { computeSimilarity } from '@/lib/ai/provider';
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
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return apiError('UNAUTHENTICATED', 'Authentication required.', requestId, 401);
    }

    const limitCheck = enforceRateLimit(
      request,
      'ai:similarity',
      RATE_LIMIT_PRESETS.ai,
      requestId,
      user.id
    );
    if (limitCheck.response) return limitCheck.response;

    const parsed = await parseJsonBody(request, aiSimilarityCheckSchema, requestId);
    if (!parsed.ok) return parsed.response;

    const { lost_post_id, candidate_post_id } = parsed.data;
    if (lost_post_id === candidate_post_id) {
      return apiError(
        'VALIDATION_ERROR',
        'Source and candidate report IDs must be different.',
        requestId,
        422,
        undefined,
        limitCheck.headers
      );
    }

    const [{ data: lostPost }, { data: candidatePost }] = await Promise.all([
      supabase
        .from('lost_found_posts')
        .select('id, report_type, species_id, description, last_seen_area_label, incident_date')
        .eq('id', lost_post_id)
        .single(),
      supabase
        .from('lost_found_posts')
        .select('id, report_type, species_id, description, last_seen_area_label, incident_date')
        .eq('id', candidate_post_id)
        .single(),
    ]);

    if (!lostPost || !candidatePost) {
      return apiError('NOT_FOUND', 'One or both reports were not found.', requestId, 404);
    }

    const result = await computeSimilarity(lostPost, candidatePost);

    if (!result.is_valid_pair) {
      return apiError(
        'VALIDATION_ERROR',
        result.reasons[0] || 'Reports cannot be matched.',
        requestId,
        422,
        result,
        limitCheck.headers
      );
    }

    const { data: job, error: jobErr } = await supabase
      .from('ai_jobs')
      .insert({
        job_type: 'lost_found_match',
        provider: 'kinnipaw-matcher-v2',
        model: 'heuristic-multifactor-v2',
        status: 'completed',
        requested_by: user.id,
        input_summary: `lost:${lost_post_id} candidate:${candidate_post_id} score:${result.score}`,
        tokens_used: 0,
        completed_at: new Date().toISOString(),
      })
      .select('id')
      .single();

    if (jobErr) {
      logServerError('ai/similarity:job', requestId, jobErr);
    }

    if (job) {
      const { error: candErr } = await supabase.from('ai_match_candidates').insert({
        ai_job_id: job.id,
        lost_post_id,
        candidate_post_id,
        confidence_score: result.score,
        reasoning_summary: result.reasons.join('; '),
        candidate_status: 'pending_review',
      });
      if (candErr) {
        logServerError('ai/similarity:candidate', requestId, candErr);
      }
    }

    return apiOk(
      {
        similarity_score: result.score,
        reasoning: result.reasons.join('; '),
        reasons: result.reasons,
        breakdown: result.breakdown,
        disclaimer: 'Advisory match suggestion only. Human confirmation is strictly required.',
      },
      requestId,
      {
        cacheControl: CACHE_PRIVATE_NO_STORE,
        headers: limitCheck.headers,
      }
    );
  } catch (err) {
    logServerError('ai/similarity', requestId, err);
    return apiError(
      'INTERNAL_SERVER_ERROR',
      'Unable to evaluate similarity right now.',
      requestId,
      500
    );
  }
}
