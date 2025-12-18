import { Module, Global } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Global()
@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: 'REDIS_CLIENT',
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        return new Redis({
          host: config.get('REDIS_HOST')!,
          port: +config.get('REDIS_PORT')!,
        });
      },
    },
  ],
  exports: ['REDIS_CLIENT'], // make it available globally
})
export class RedisModule {}
