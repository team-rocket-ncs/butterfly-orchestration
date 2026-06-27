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
import { ApiTags, ApiOperation, ApiResponse, ApiProperty, ApiBearerAuth } from '@nestjs/swagger'
import { ApprovalService } from './approval.service'

export class DecideApprovalDto {
  @ApiProperty({ enum: ['approved', 'rejected'], description: 'Approval decision' })
  decision: 'approved' | 'rejected'

  @ApiProperty({ required: false, description: 'Reason for the decision' })
  reason?: string

  @ApiProperty({ required: false, description: 'Who made the decision' })
  decided_by?: string
}

@ApiTags('approvals')
@ApiBearerAuth()
@Controller('approvals')
export class ApprovalController {
  constructor(private readonly approvalService: ApprovalService) {}

  @Get('pending')
  @ApiOperation({ summary: 'List all pending approval tasks' })
  @ApiResponse({ status: 200, description: 'List of pending approvals' })
  async getPending() {
    return this.approvalService.getPendingTasks()
  }

  @Post(':taskId/decide')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Decide on an approval task (approve/reject)' })
  @ApiResponse({ status: 200, description: 'Decision recorded' })
  @ApiResponse({ status: 404, description: 'Approval task not found' })
  async decide(
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Body() dto: DecideApprovalDto
  ) {
    return this.approvalService.decide(taskId, dto)
  }

  @Get('instance/:instanceId')
  @ApiOperation({ summary: 'Get approval tasks for a workflow instance' })
  @ApiResponse({ status: 200, description: 'List of approval tasks' })
  async getByInstance(@Param('instanceId', ParseUUIDPipe) instanceId: string) {
    return this.approvalService.getTasksByInstance(instanceId)
  }
}
