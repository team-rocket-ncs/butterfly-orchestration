import { IsString, IsNotEmpty, IsBoolean, IsOptional, IsObject } from 'class-validator'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'

export class AgentTriggerWorkflowDto {
  @ApiProperty({ enum: ['generic', 'department'] })
  @IsString()
  @IsNotEmpty()
  type: 'generic' | 'department'

  @ApiProperty()
  @IsBoolean()
  isDepartmentSpecific: boolean

  @ApiPropertyOptional({ example: 'HR' })
  @IsOptional()
  @IsString()
  department?: string

  @ApiProperty({ example: 'Annual Leave Request - John Doe' })
  @IsString()
  @IsNotEmpty()
  title: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  fields?: Record<string, unknown>
}
