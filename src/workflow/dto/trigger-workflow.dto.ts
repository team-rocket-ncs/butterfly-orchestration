import { IsUUID, IsNotEmpty, IsObject, IsOptional, IsString } from 'class-validator'

export class TriggerWorkflowDto {
  @IsUUID()
  @IsNotEmpty()
  template_id: string

  @IsObject()
  context: Record<string, unknown>

  @IsUUID()
  @IsOptional()
  organization_id?: string

  @IsUUID()
  @IsOptional()
  triggered_by?: string
}
