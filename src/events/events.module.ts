import { Module, Global } from '@nestjs/common'
import { AuditModule } from '../audit/audit.module'
import { EventPublisherService } from './event-publisher.service'

@Global()
@Module({
  imports: [AuditModule],
  providers: [EventPublisherService],
  exports: [EventPublisherService],
})
export class EventsModule {}
