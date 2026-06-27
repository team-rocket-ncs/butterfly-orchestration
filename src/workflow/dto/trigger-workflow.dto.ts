import { IsUUID, IsNotEmpty, IsObject, IsOptional } from 'class-validator'
import { ApiProperty } from '@nestjs/swagger'

export class TriggerWorkflowDto {
  @ApiProperty({ description: 'UUID of the workflow template to trigger' })
  @IsUUID()
  @IsNotEmpty()
  template_id: string

  @ApiProperty({ description: 'Context payload for the workflow execution' })
  @IsObject()
  context: Record<string, unknown>

  @ApiProperty({ required: false, description: 'UUID of the organization' })
  @IsUUID()
  @IsOptional()
  organization_id?: string

  @ApiProperty({ required: false, description: 'UUID of the user who triggered this' })
  @IsUUID()
  @IsOptional()
  triggered_by?: string
}
