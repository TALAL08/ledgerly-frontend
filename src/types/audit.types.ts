export interface AuditLogDto {
  id: string;
  action: string;
  entity: string;
  entityId: string;
  occurredAt: string;
  actor: string;
}
