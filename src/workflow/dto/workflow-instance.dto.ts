import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'

export class WorkflowStepExecutionDto {
  @ApiProperty({ description: 'Step execution UUID' })
  id: string

  @ApiProperty({ description: 'Step key within the workflow spec' })
  step_key: string

  @ApiProperty({ description: 'Capability name executed by this step' })
  capability: string

  @ApiProperty({ description: 'Execution status' })
  status: string

  @ApiProperty({ description: 'Step input payload' })
  input: Record<string, unknown> | null

  @ApiProperty({ description: 'Step output payload' })
  output: Record<string, unknown> | null

  @ApiPropertyOptional({ description: 'Error message if step failed' })
  error: string | null

  @ApiPropertyOptional({ description: 'When step execution started' })
  started_at: string | null

  @ApiPropertyOptional({ description: 'When step execution completed' })
  completed_at: string | null
}

export class WorkflowInstanceDto {
  @ApiProperty({ description: 'Workflow instance UUID' })
  id: string

  @ApiProperty({ description: 'Workflow template UUID' })
  template_id: string

  @ApiProperty({ description: 'Workflow specification UUID' })
  specification_id: string

  @ApiProperty({ description: 'Organization UUID' })
  organization_id: string

  @ApiProperty({ description: 'Current instance status' })
  status: string

  @ApiProperty({ description: 'Workflow context payload' })
  context: Record<string, unknown>

  @ApiPropertyOptional({ description: 'When execution started' })
  started_at: string | null

  @ApiPropertyOptional({ description: 'When execution completed' })
  completed_at: string | null

  @ApiProperty({ description: 'When the instance was created' })
  created_at: string

  @ApiPropertyOptional({ description: 'Step execution details', type: [WorkflowStepExecutionDto] })
  steps?: WorkflowStepExecutionDto[]
}
