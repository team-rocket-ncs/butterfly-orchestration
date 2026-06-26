export interface WorkflowInstanceDto {
  id: string
  template_id: string
  specification_id: string
  organization_id: string
  status: string
  context: Record<string, unknown>
  started_at: string | null
  completed_at: string | null
  created_at: string
  steps?: WorkflowStepExecutionDto[]
}

export interface WorkflowStepExecutionDto {
  id: string
  step_key: string
  capability: string
  status: string
  input: Record<string, unknown> | null
  output: Record<string, unknown> | null
  error: string | null
  started_at: string | null
  completed_at: string | null
}
