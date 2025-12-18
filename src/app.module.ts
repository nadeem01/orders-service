import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrdersModule } from './modules/orders/orders.module';
import { RedisModule } from './common/redis/redis.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),

    // PostgreSQL connection
  TypeOrmModule.forRootAsync({
  imports: [ConfigModule],
  inject: [ConfigService],
  useFactory: (config: ConfigService) => ({
    type: 'postgres',
    host: config.get('DB_HOST')!,         // <--- add !
    port: +config.get('DB_PORT')!,        // <--- add !
    username: config.get('DB_USERNAME')!,
    password: config.get('DB_PASSWORD')!,
    database: config.get('DB_DATABASE')!,
    entities: [__dirname + '/**/*.entity{.ts,.js}'],
    synchronize: true,
  }),
}),

    // Redis global module
    RedisModule,

    OrdersModule,
  ],
})
export class AppModule {}
