import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function recordAdminAudit(params: {
  actorId: string;
  action: string;
  targetTable: string;
  targetId: string;
  metadata?: Record<string, unknown>;
}) {
  const adminClient = createSupabaseAdminClient();
  const { error } = await adminClient.from("admin_audit_log").insert({
    actor_id: params.actorId,
    action: params.action,
    target_table: params.targetTable,
    target_id: params.targetId,
    metadata: params.metadata ?? {},
  });

  if (error) {
    throw new Error(`Failed to write admin_audit_log: ${error.message}`);
  }
}
