import { Injectable, Logger } from '@nestjs/common'
import { HttpService } from '@nestjs/axios'
import { ConfigService } from '@nestjs/config'
import { firstValueFrom, timeout, catchError, throwError } from 'rxjs'

export interface CapabilityRequest {
  workflow_instance_id: string
  step_key: string
  capability: string
  organization_id: string
  department_id?: string
  input: Record<string, unknown>
  context: Record<string, unknown>
}

export interface CapabilityResponse {
  success: boolean
  output: Record<string, unknown>
  confidence: number
  reasoning: string
  supporting_documents: string[]
  metadata: Record<string, unknown>
  error?: string
  error_type?: 'transient' | 'business'
}

export class AgentCallException extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'AgentCallException'
  }
}

@Injectable()
export class AgentHttpService {
  private readonly logger = new Logger(AgentHttpService.name)

  constructor(
    private readonly httpService: HttpService,
    private readonly config: ConfigService
  ) {}

  async callCapability(request: CapabilityRequest): Promise<CapabilityResponse> {
    const baseUrl = this.config.get('AGENT_SERVICE_URL', 'http://localhost:8000')
    const url = `${baseUrl}/capabilities/${request.capability}`

    this.logger.log(`Calling capability ${request.capability} for step ${request.step_key}`)

    const { data } = await firstValueFrom(
      this.httpService.post<CapabilityResponse>(url, request).pipe(
        timeout(30_000),
        catchError((err) => {
          this.logger.error(`Agent call failed: ${err.message}`)
          return throwError(() => new AgentCallException(`Agent call failed: ${err.message}`))
        })
      )
    )

    return data
  }
}
