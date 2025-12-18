import { Controller, Post, Patch, Body, Headers, Param } from '@nestjs/common';
import { OrdersService } from './orders.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { ConfirmOrderDto } from './dto/confirm-order.dto';
import { Order } from './entities/order.entity';

@Controller('api/v1/orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  // ---------------------------
  // POST /api/v1/orders — Idempotent create
  // ---------------------------
  @Post()
  async createOrder(
    @Headers('x-tenant-id') tenantId: string,
    @Headers('idempotency-key') idempotencyKey: string,
    @Body() body: CreateOrderDto,
  ): Promise<Order> {
    if (!tenantId) throw new Error('X-Tenant-Id header is required');
    if (!idempotencyKey) throw new Error('Idempotency-Key header is required');

    return this.ordersService.createOrder(tenantId, idempotencyKey, body);
  }

  // ---------------------------
  // PATCH /api/v1/orders/:id/confirm — Optimistic lock
  // ---------------------------
  @Patch(':id/confirm')
  async confirmOrder(
    @Param('id') orderId: string,
    @Headers('x-tenant-id') tenantId: string,
    @Headers('if-match') ifMatch: string,
    @Body() body: ConfirmOrderDto,
  ): Promise<Order> {
    if (!tenantId) throw new Error('X-Tenant-Id header is required');
    if (!ifMatch) throw new Error('If-Match header is required');

    const version = parseInt(ifMatch, 10);
    return this.ordersService.confirmOrder(tenantId, orderId, body, version);
  }

  // ---------------------------
  // POST /api/v1/orders/:id/close
  // ---------------------------
  @Post(':id/close')
  async closeOrder(@Param('id') orderId: string, @Headers('x-tenant-id') tenantId: string) {
    if (!tenantId) throw new Error('X-Tenant-Id header is required');

    return this.ordersService.closeOrder(tenantId, orderId);
  }
}
