import { type NextRequest } from 'next/server';
import { updateContentReportSchema } from '@kinnipaw/contracts';
import { sanitizeInput } from '@kinnipaw/utils';
import { createClient } from '@/lib/supabase/server';
import {
  apiError,
  apiOk,
  CACHE_PRIVATE_NO_STORE,
  createRequestId,
  enforceRateLimit,
  logServerError,
  parseJsonBody,
  parseUuidParam,
} from '@/lib/api/http';
import { requireStaffApi } from '@/lib/auth/guards';
import { RATE_LIMIT_PRESETS } from '@/lib/security/rate-limit';

interface AuditLogEntry {
  actor_id: string;
  action: string;
  subject_type: string;
  subject_id: string;
  payload: Record<string, unknown>;
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const requestId = createRequestId();

  try {
    const supabase = await createClient();
    const auth = await requireStaffApi(supabase, requestId, ['moderator', 'admin', 'super_admin']);
    if (!auth.ok) return auth.response;

    const rl = enforceRateLimit(
      request,
      'admin.reports.patch',
      RATE_LIMIT_PRESETS.mutation,
      requestId,
      auth.user.id
    );
    if (rl.response) return rl.response;

    const { id } = await params;
    const idParam = parseUuidParam(id, 'report id', requestId);
    if (!idParam.ok) return idParam.response;

    const parsed = await parseJsonBody(request, updateContentReportSchema, requestId);
    if (!parsed.ok) return parsed.response;

    const { data: existingReport, error: fetchError } = await supabase
      .from('content_reports')
      .select(
        'id, post_id, comment_id, profile_id, listing_id, rescue_case_id, lost_found_post_id, report_status'
      )
      .eq('id', idParam.value)
      .maybeSingle();

    if (fetchError) {
      logServerError('admin.reports.patch.fetch', requestId, fetchError);
      return apiError(
        'DATABASE_ERROR',
        'Failed to load content report.',
        requestId,
        500,
        undefined,
        rl.headers
      );
    }

    if (!existingReport) {
      return apiError(
        'NOT_FOUND',
        'Content report not found.',
        requestId,
        404,
        undefined,
        rl.headers
      );
    }

    const sanitizedNotes = parsed.data.notes ? sanitizeInput(parsed.data.notes) : null;
    const auditEntries: AuditLogEntry[] = [];
    const executedActions: Array<{ type: string; target_type: string; target_id: string }> = [];

    if (parsed.data.action === 'delete_content') {
      if (existingReport.post_id) {
        const { error: postError } = await supabase
          .from('posts')
          .update({ is_published: false })
          .eq('id', existingReport.post_id);

        if (postError) {
          logServerError('admin.reports.patch.delete_post', requestId, postError);
          return apiError(
            'DATABASE_ERROR',
            'Failed to unpublish reported post.',
            requestId,
            500,
            undefined,
            rl.headers
          );
        }

        executedActions.push({
          type: 'delete_content',
          target_type: 'post',
          target_id: existingReport.post_id,
        });
        auditEntries.push({
          actor_id: auth.user.id,
          action: 'post.unpublished',
          subject_type: 'post',
          subject_id: existingReport.post_id,
          payload: {
            report_id: idParam.value,
            notes: sanitizedNotes,
          },
        });
      } else if (existingReport.comment_id) {
        const { error: commentError } = await supabase
          .from('comments')
          .update({ is_visible: false })
          .eq('id', existingReport.comment_id);

        if (commentError) {
          logServerError('admin.reports.patch.hide_comment', requestId, commentError);
          return apiError(
            'DATABASE_ERROR',
            'Failed to hide reported comment.',
            requestId,
            500,
            undefined,
            rl.headers
          );
        }

        executedActions.push({
          type: 'delete_content',
          target_type: 'comment',
          target_id: existingReport.comment_id,
        });
        auditEntries.push({
          actor_id: auth.user.id,
          action: 'comment.hidden',
          subject_type: 'comment',
          subject_id: existingReport.comment_id,
          payload: {
            report_id: idParam.value,
            notes: sanitizedNotes,
          },
        });
      } else {
        return apiError(
          'VALIDATION_ERROR',
          'Content deletion is only supported for reported posts or comments.',
          requestId,
          422,
          undefined,
          rl.headers
        );
      }
    }

    if (parsed.data.action === 'suspend_user') {
      let targetProfileId: string | null = existingReport.profile_id ?? null;

      if (!targetProfileId && existingReport.post_id) {
        const { data: postRow, error: postLookupError } = await supabase
          .from('posts')
          .select('author_id')
          .eq('id', existingReport.post_id)
          .maybeSingle();

        if (postLookupError) {
          logServerError('admin.reports.patch.post_author', requestId, postLookupError);
          return apiError(
            'DATABASE_ERROR',
            'Failed to resolve reported content author.',
            requestId,
            500,
            undefined,
            rl.headers
          );
        }
        targetProfileId = postRow?.author_id ?? null;
      } else if (!targetProfileId && existingReport.comment_id) {
        const { data: commentRow, error: commentLookupError } = await supabase
          .from('comments')
          .select('author_id')
          .eq('id', existingReport.comment_id)
          .maybeSingle();

        if (commentLookupError) {
          logServerError('admin.reports.patch.comment_author', requestId, commentLookupError);
          return apiError(
            'DATABASE_ERROR',
            'Failed to resolve reported comment author.',
            requestId,
            500,
            undefined,
            rl.headers
          );
        }
        targetProfileId = commentRow?.author_id ?? null;
      }

      if (!targetProfileId) {
        return apiError(
          'VALIDATION_ERROR',
          'No target user profile could be resolved for suspension.',
          requestId,
          422,
          undefined,
          rl.headers
        );
      }

      const { error: suspendError } = await supabase
        .from('profiles')
        .update({ account_status: 'suspended' })
        .eq('id', targetProfileId);

      if (suspendError) {
        logServerError('admin.reports.patch.suspend_user', requestId, suspendError);
        return apiError(
          'DATABASE_ERROR',
          'Failed to suspend reported user.',
          requestId,
          500,
          undefined,
          rl.headers
        );
      }

      executedActions.push({
        type: 'suspend_user',
        target_type: 'profile',
        target_id: targetProfileId,
      });
      auditEntries.push({
        actor_id: auth.user.id,
        action: 'user.suspended',
        subject_type: 'profile',
        subject_id: targetProfileId,
        payload: {
          report_id: idParam.value,
          notes: sanitizedNotes,
        },
      });
    }

    const { data: report, error: reportError } = await supabase
      .from('content_reports')
      .update({
        report_status: parsed.data.report_status,
        reviewed_by: auth.user.id,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', idParam.value)
      .select()
      .maybeSingle();

    if (reportError) {
      logServerError('admin.reports.patch.update', requestId, reportError);
      return apiError(
        'DATABASE_ERROR',
        'Failed to update content report.',
        requestId,
        500,
        undefined,
        rl.headers
      );
    }

    if (!report) {
      return apiError(
        'NOT_FOUND',
        'Content report not found.',
        requestId,
        404,
        undefined,
        rl.headers
      );
    }

    auditEntries.unshift({
      actor_id: auth.user.id,
      action: `report.${parsed.data.report_status}`,
      subject_type: 'content_report',
      subject_id: idParam.value,
      payload: {
        action: parsed.data.action,
        notes: sanitizedNotes,
        executed_actions: executedActions,
      },
    });

    const { error: auditError } = await supabase.from('audit_logs').insert(auditEntries);
    if (auditError) {
      logServerError('admin.reports.patch.audit', requestId, auditError);
    }

    return apiOk(
      {
        ...report,
        executed_actions: executedActions,
      },
      requestId,
      {
        cacheControl: CACHE_PRIVATE_NO_STORE,
        headers: rl.headers,
      }
    );
  } catch (err: unknown) {
    logServerError('admin.reports.patch', requestId, err);
    return apiError('INTERNAL_ERROR', 'An unexpected error occurred.', requestId, 500);
  }
}
