import { Injectable, ConflictException, NotFoundException, Inject } from '@nestjs/common';
import { Repository, DataSource } from 'typeorm';
import { Order, OrderStatus } from './entities/order.entity';
import { Outbox } from './entities/outbox.entity';
import { InjectRepository } from '@nestjs/typeorm';
import Redis from 'ioredis';
import { ConfirmOrderDto } from './dto/confirm-order.dto';

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,

    @InjectRepository(Outbox)
    private readonly outboxRepository: Repository<Outbox>,

    @Inject('REDIS_CLIENT')
    private readonly redis: Redis,

    private readonly dataSource: DataSource,
  ) {}

  // ---------------------------
  // Idempotent create
  // ---------------------------
  async createOrder(tenantId: string, idempotencyKey: string, body: any): Promise<Order> {
    const existing = await this.redis.get(`order:${tenantId}:${idempotencyKey}`);
    if (existing) {
      const saved = JSON.parse(existing);

      // Compare bodies
      if (JSON.stringify(saved.body) !== JSON.stringify(body)) {
        throw new ConflictException('Idempotency key conflict: request body differs');
      }

      return saved.order;
    }

    const order = this.orderRepository.create({
      tenant_id: tenantId,
      status: OrderStatus.DRAFT,
    });

    const savedOrder = await this.orderRepository.save(order);

    await this.redis.set(
      `order:${tenantId}:${idempotencyKey}`,
      JSON.stringify({ body, order: savedOrder }),
      'EX',
      3600,
    );

    return savedOrder;
  }

  // ---------------------------
  // Confirm order — optimistic locking
  // ---------------------------
  async confirmOrder(
    tenantId: string,
    orderId: string,
    dto: ConfirmOrderDto,
    ifMatchVersion: number,
  ): Promise<Order> {
    const order = await this.orderRepository.findOne({
      where: { id: orderId, tenant_id: tenantId },
    });

    if (!order) {
      throw new NotFoundException(`Order with ID ${orderId} not found`);
    }

    if (order.version !== ifMatchVersion) {
      throw new ConflictException('Stale If-Match version');
    }

    if (order.status !== OrderStatus.DRAFT) {
      throw new ConflictException('Only draft orders can be confirmed');
    }

    order.status = OrderStatus.CONFIRMED;
    order.total_cents = dto.totalCents;

    return this.orderRepository.save(order);
  }

  // ---------------------------
  // Close order + insert outbox (transactional)
  // ---------------------------
  async closeOrder(tenantId: string, orderId: string): Promise<Order> {
    return await this.dataSource.transaction(async (manager) => {
      const order = await manager.findOne(Order, { where: { id: orderId, tenant_id: tenantId } });

      if (!order) {
        throw new NotFoundException(`Order with ID ${orderId} not found`);
      }

      if (order.status !== OrderStatus.CONFIRMED) {
        throw new ConflictException('Only confirmed orders can be closed');
      }

      // Update order
      order.status = OrderStatus.CLOSED;
      order.version += 1;
      await manager.save(order);

      // Insert outbox
      const outbox = manager.create(Outbox, {
        event_type: 'orders.closed',
        order_id: order.id,
        tenant_id: tenantId,
        payload: {
          orderId: order.id,
          tenantId,
          totalCents: order.total_cents,
          closedAt: new Date().toISOString(),
        },
      });

      await manager.save(outbox);

      return order;
    });
  }
}
