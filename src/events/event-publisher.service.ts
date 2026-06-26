import { Injectable, Logger } from '@nestjs/common'
import { v4 as uuidv4 } from 'uuid'
import { AuditEventRepository } from '../audit/repositories/audit-event.repository'

export interface AuditEvent {
  id: string
  organization_id: string
  instance_id?: string
  event_type: string
  actor_id?: string
  actor_type: 'user' | 'system' | 'agent'
  payload: Record<string, unknown>
  occurred_at: string
}

@Injectable()
export class EventPublisherService {
  private readonly logger = new Logger(EventPublisherService.name)

  constructor(private readonly auditRepository: AuditEventRepository) {}

  async publish(event: Omit<AuditEvent, 'id' | 'occurred_at'>): Promise<void> {
    const record: AuditEvent = {
      ...event,
      id: uuidv4(),
      occurred_at: new Date().toISOString(),
    }

    await this.auditRepository.insert(record)
    this.logger.debug(`Event published: ${event.event_type}`)
  }
}
