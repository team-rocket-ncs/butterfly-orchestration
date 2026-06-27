import { NestFactory, Reflector } from '@nestjs/core'
import { ValidationPipe, Logger } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger'
import { AppModule } from './app.module'

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { cors: true })

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    })
  )

  const configService = app.get(ConfigService)

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Butterfly Orchestrator')
    .setDescription('Enterprise AI Workflow Operating System — API Gateway & Workflow Engine')
    .setVersion('0.1.0')
    .addTag('health', 'Service health checks')
    .addTag('workflows', 'Workflow lifecycle: trigger, list, cancel, timeline')
    .addTag('approvals', 'Human-in-the-loop approval tasks')
    .addTag('auth', 'Authentication: register, login, profile')
    .addBearerAuth()
    .build()

  const document = SwaggerModule.createDocument(app, swaggerConfig)
  SwaggerModule.setup('docs', app, document)

  const port = configService.get('PORT', 3001)
  await app.listen(port)
  Logger.log(`Orchestrator running on http://localhost:${port}`, 'Bootstrap')
  Logger.log(`Swagger docs at http://localhost:${port}/docs`, 'Bootstrap')
}

bootstrap()
