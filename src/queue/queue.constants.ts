export const QueueConstants = {
  WORKFLOW_STEP_QUEUE: 'workflow-steps',
}

export interface StepJobPayload {
  workflow_instance_id: string
  step_key: string
  specification_id: string
  organization_id: string
  attempt: number
}
