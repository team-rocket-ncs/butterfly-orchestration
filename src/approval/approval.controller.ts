import {
  Controller,
  Get,
  Post,
  Param,
  ParseUUIDPipe,
  Body,
  HttpCode,
  HttpStatus,
} from '@nestjs/common'
import { ApprovalService } from './approval.service'

export class DecideApprovalDto {
  decision: 'approved' | 'rejected'
  reason?: string
  decided_by?: string
}

@Controller('approvals')
export class ApprovalController {
  constructor(private readonly approvalService: ApprovalService) {}

  @Get('pending')
  async getPending() {
    return this.approvalService.getPendingTasks()
  }

  @Post(':taskId/decide')
  @HttpCode(HttpStatus.OK)
  async decide(
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Body() dto: DecideApprovalDto
  ) {
    return this.approvalService.decide(taskId, dto)
  }

  @Get('instance/:instanceId')
  async getByInstance(@Param('instanceId', ParseUUIDPipe) instanceId: string) {
    return this.approvalService.getTasksByInstance(instanceId)
  }
}
