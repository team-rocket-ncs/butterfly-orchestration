import { IsEmail, IsNotEmpty, IsString, MinLength, IsOptional, IsUUID } from 'class-validator'
import { ApiProperty } from '@nestjs/swagger'

export class RegisterDto {
  @ApiProperty({ example: 'John Doe' })
  @IsString()
  @IsNotEmpty()
  name: string

  @ApiProperty({ example: 'john@demo.com' })
  @IsEmail()
  email: string

  @ApiProperty({ example: 'password123' })
  @IsString()
  @IsNotEmpty()
  @MinLength(6)
  password: string

  @ApiProperty({ required: false, example: 'uuid-of-org' })
  @IsOptional()
  @IsUUID()
  organizationId?: string

  @ApiProperty({ required: false, example: 'uuid-of-dept' })
  @IsOptional()
  @IsUUID()
  departmentId?: string
}
