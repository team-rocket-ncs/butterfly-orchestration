import { Module } from '@nestjs/common'
import { HttpModule } from '@nestjs/axios'
import { ConfigModule } from '@nestjs/config'
import { AgentHttpService } from './agent-http.service'

@Module({
  imports: [HttpModule, ConfigModule],
  providers: [AgentHttpService],
  exports: [AgentHttpService],
})
export class AgentModule {}
