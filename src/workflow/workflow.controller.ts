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
import { WorkflowService } from './workflow.service'
import { TriggerWorkflowDto } from './dto/trigger-workflow.dto'
import { WorkflowInstanceDto } from './dto/workflow-instance.dto'

@Controller('workflows')
export class WorkflowController {
  constructor(private readonly workflowService: WorkflowService) {}

  @Post('trigger')
  @HttpCode(HttpStatus.CREATED)
  async trigger(@Body() dto: TriggerWorkflowDto): Promise<WorkflowInstanceDto> {
    return this.workflowService.trigger(dto)
  }

  @Get()
  async list(): Promise<WorkflowInstanceDto[]> {
    return this.workflowService.list()
  }

  @Get(':id')
  async getInstance(@Param('id', ParseUUIDPipe) id: string): Promise<WorkflowInstanceDto> {
    return this.workflowService.getInstance(id)
  }

  @Get('templates')
  async listTemplates() {
    return this.workflowService.listTemplates()
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  async cancel(@Param('id', ParseUUIDPipe) id: string): Promise<WorkflowInstanceDto> {
    return this.workflowService.cancel(id)
  }

  @Get(':id/events')
  async getTimeline(@Param('id', ParseUUIDPipe) id: string) {
    return this.workflowService.getTimeline(id)
  }
}
