import { prisma, type Tx } from "@/lib/db";

/** Records a privileged action or key workflow change (FR-24, NFR-11). Never pass secrets in metadata. */
export async function audit(
  actorId: number | null,
  action: string,
  entityType: string,
  entityId: string | number | null,
  metadata?: Record<string, unknown>,
  tx: Tx = prisma,
) {
  await tx.auditLog.create({
    data: {
      actorId,
      action,
      entityType,
      entityId: entityId == null ? null : String(entityId),
      metadataJson: metadata ? JSON.stringify(metadata) : null,
    },
  });
}
