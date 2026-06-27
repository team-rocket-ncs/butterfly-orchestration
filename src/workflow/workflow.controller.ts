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
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger'
import { WorkflowService } from './workflow.service'
import { WorkflowAgentService } from './workflow-agent.service'
import { TriggerWorkflowDto } from './dto/trigger-workflow.dto'
import { AgentTriggerWorkflowDto } from './dto/agent-trigger-workflow.dto'
import { WorkflowInstanceDto } from './dto/workflow-instance.dto'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { AuthUser } from '../auth/decorators/current-user.decorator'

@ApiTags('workflows')
@ApiBearerAuth()
@Controller('workflows')
export class WorkflowController {
  constructor(
    private readonly workflowService: WorkflowService,
    private readonly workflowAgentService: WorkflowAgentService
  ) {}

  @Post('trigger')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Trigger a new workflow from a template' })
  @ApiResponse({ status: 201, description: 'Workflow triggered successfully', type: WorkflowInstanceDto })
  @ApiResponse({ status: 400, description: 'Invalid input' })
  async trigger(@Body() dto: TriggerWorkflowDto): Promise<WorkflowInstanceDto> {
    return this.workflowService.trigger(dto)
  }

  @Post('agent-trigger')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Trigger a workflow via AI agent — dynamically generates workflow spec' })
  @ApiResponse({ status: 201, description: 'Workflow created and started by agent', type: WorkflowInstanceDto })
  async agentTrigger(
    @CurrentUser() user: AuthUser,
    @Body() dto: AgentTriggerWorkflowDto
  ): Promise<WorkflowInstanceDto> {
    return this.workflowAgentService.createAndTriggerFromAgent(dto, user.sub, user.organizationId)
  }

  @Get()
  @ApiOperation({ summary: 'List all workflow instances' })
  @ApiResponse({ status: 200, description: 'List of workflow instances' })
  async list(): Promise<WorkflowInstanceDto[]> {
    return this.workflowService.list()
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a workflow instance by ID' })
  @ApiResponse({ status: 200, description: 'Workflow instance found' })
  @ApiResponse({ status: 404, description: 'Workflow not found' })
  async getInstance(@Param('id', ParseUUIDPipe) id: string): Promise<WorkflowInstanceDto> {
    return this.workflowService.getInstance(id)
  }

  @Get('templates')
  @ApiOperation({ summary: 'List available workflow templates' })
  @ApiResponse({ status: 200, description: 'List of templates' })
  async listTemplates() {
    return this.workflowService.listTemplates()
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel a running workflow' })
  @ApiResponse({ status: 200, description: 'Workflow cancelled' })
  @ApiResponse({ status: 404, description: 'Workflow not found' })
  async cancel(@Param('id', ParseUUIDPipe) id: string): Promise<WorkflowInstanceDto> {
    return this.workflowService.cancel(id)
  }

  @Get(':id/events')
  @ApiOperation({ summary: 'Get event timeline for a workflow' })
  @ApiResponse({ status: 200, description: 'Event timeline' })
  @ApiResponse({ status: 404, description: 'Workflow not found' })
  async getTimeline(@Param('id', ParseUUIDPipe) id: string) {
    return this.workflowService.getTimeline(id)
  }
}
