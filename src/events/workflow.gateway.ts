import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets'
import { Logger } from '@nestjs/common'
import { Server, Socket } from 'socket.io'

@WebSocketGateway({
  cors: { origin: '*', credentials: true },
  namespace: '/workflows',
})
export class WorkflowGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(WorkflowGateway.name)

  @WebSocketServer()
  server!: Server

  private connectedClients = new Map<string, string[]>()

  handleConnection(client: Socket) {
    this.logger.log(`Client connected: ${client.id}`)
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`)
    for (const [instanceId, clients] of this.connectedClients.entries()) {
      const filtered = clients.filter((c) => c !== client.id)
      if (filtered.length === 0) {
        this.connectedClients.delete(instanceId)
      } else {
        this.connectedClients.set(instanceId, filtered)
      }
    }
  }

  @SubscribeMessage('subscribe')
  handleSubscribe(client: Socket, payload: { workflowInstanceId: string }) {
    const workflowInstanceId = payload.workflowInstanceId
    client.join(`workflow:${workflowInstanceId}`)
    const existing = this.connectedClients.get(workflowInstanceId) || []
    existing.push(client.id)
    this.connectedClients.set(workflowInstanceId, existing)
    this.logger.log(`Client ${client.id} subscribed to workflow ${workflowInstanceId}`)
  }

  emitStepUpdate(workflowInstanceId: string, data: {
    step_key: string
    status: string
    output?: Record<string, unknown>
    error?: string
    confidence?: number
    reasoning?: string
    timestamp: string
  }) {
    this.server.to(`workflow:${workflowInstanceId}`).emit('step:update', data)
  }

  emitWorkflowStatus(workflowInstanceId: string, data: {
    status: string
    timestamp: string
  }) {
    this.server.to(`workflow:${workflowInstanceId}`).emit('workflow:status', data)
  }
}
