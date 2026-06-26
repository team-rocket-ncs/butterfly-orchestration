import { Injectable } from '@nestjs/common'
import { PrismaService } from '../../common/prisma.service'
import { AuditEvent } from '../../events/event-publisher.service'

@Injectable()
export class AuditEventRepository {
  constructor(private readonly prisma: PrismaService) {}

  async insert(event: AuditEvent): Promise<void> {
    await this.prisma.auditEvent.create({
      data: {
        id: event.id,
        organizationId: event.organization_id,
        instanceId: event.instance_id,
        eventType: event.event_type,
        actorId: event.actor_id,
        actorType: event.actor_type as any,
        payload: event.payload as any,
        occurredAt: new Date(event.occurred_at),
      },
    })
  }

  async findByInstanceId(instanceId: string): Promise<AuditEvent[]> {
    const rows = await this.prisma.auditEvent.findMany({
      where: { instanceId },
      orderBy: { occurredAt: 'asc' },
    })
    return rows.map((r) => ({
      id: r.id,
      organization_id: r.organizationId,
      instance_id: r.instanceId ?? undefined,
      event_type: r.eventType,
      actor_id: r.actorId ?? undefined,
      actor_type: r.actorType as 'user' | 'system' | 'agent',
      payload: r.payload as Record<string, unknown>,
      occurred_at: r.occurredAt.toISOString(),
    }))
  }
}
