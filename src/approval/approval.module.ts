import { Module } from '@nestjs/common'
import { ApprovalController } from './approval.controller'
import { ApprovalService } from './approval.service'
import { ApprovalTaskRepository } from './repositories/approval-task.repository'
import { CommonModule } from '../common/common.module'

@Module({
  imports: [CommonModule],
  controllers: [ApprovalController],
  providers: [ApprovalService, ApprovalTaskRepository],
  exports: [ApprovalService],
})
export class ApprovalModule {}
