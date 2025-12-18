// src/modules/orders/orders.module.ts
import { Module } from '@nestjs/common';
import { OrdersService } from './orders.service';
import { OrdersController } from './orders.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Order } from './entities/order.entity';
import { Outbox } from './entities/outbox.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Order, Outbox])],
  controllers: [OrdersController],
  providers: [OrdersService],
})
export class OrdersModule {}
