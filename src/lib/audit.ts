import { supabase } from './supabase';

export type CrudAction = 'create' | 'read' | 'update' | 'delete';

export async function logAction(params: {
  userId: string | null | undefined;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: Record<string, unknown> | null;
}): Promise<void> {
  try {
    await supabase.from('audit_logs').insert({
      user_id: params.userId ?? null,
      action: params.action,
      entity_type: params.entityType,
      entity_id: params.entityId ?? null,
      details: params.details ?? null,
    });
  } catch {
    // audit logging is best-effort; never block user actions
  }
}
