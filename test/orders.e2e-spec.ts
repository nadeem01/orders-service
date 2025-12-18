import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { DataSource } from 'typeorm';
import Redis from 'ioredis';
import { OrdersService } from '../src/modules/orders/orders.service';

describe('Orders API (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let redis: Redis;

  const tenantId = 'tenant_test';
  const idempotencyKey = 'key_001';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();

    dataSource = app.get(DataSource);
    redis = app.get('REDIS_CLIENT');
  });

  afterAll(async () => {
    await app.close();
    await redis.quit();
  });

  it('should create a draft order idempotently', async () => {
    const res1 = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('X-Tenant-Id', tenantId)
      .set('Idempotency-Key', idempotencyKey)
      .send({});

    expect(res1.status).toBe(201);
    expect(res1.body).toHaveProperty('id');
    expect(res1.body.status).toBe('draft');

    // same key, same body → replay
    const res2 = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('X-Tenant-Id', tenantId)
      .set('Idempotency-Key', idempotencyKey)
      .send({});

    expect(res2.status).toBe(201);
    expect(res2.body.id).toBe(res1.body.id);

    // same key, different body → 409
    const res3 = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('X-Tenant-Id', tenantId)
      .set('Idempotency-Key', idempotencyKey)
      .send({ foo: 'bar' });

    expect(res3.status).toBe(409);
    expect(res3.body).toHaveProperty('error');
  });

  it('should confirm order with optimistic locking', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('X-Tenant-Id', tenantId)
      .set('Idempotency-Key', 'key_confirm')
      .send({});

    const orderId = createRes.body.id;

    const confirmRes = await request(app.getHttpServer())
      .patch(`/api/v1/orders/${orderId}/confirm`)
      .set('X-Tenant-Id', tenantId)
      .set('If-Match', '1')
      .send({ totalCents: 5000 });

    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.status).toBe('confirmed');
    expect(confirmRes.body.total_cents).toBe(5000);

    // stale If-Match → 409
    const staleRes = await request(app.getHttpServer())
      .patch(`/api/v1/orders/${orderId}/confirm`)
      .set('X-Tenant-Id', tenantId)
      .set('If-Match', '1')
      .send({ totalCents: 6000 });

    expect(staleRes.status).toBe(409);
  });

  it('should close order and create outbox row transactionally', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('X-Tenant-Id', tenantId)
      .set('Idempotency-Key', 'key_close')
      .send({});

    const orderId = createRes.body.id;

    // confirm first
    await request(app.getHttpServer())
      .patch(`/api/v1/orders/${orderId}/confirm`)
      .set('X-Tenant-Id', tenantId)
      .set('If-Match', '1')
      .send({ totalCents: 1000 });

    const closeRes = await request(app.getHttpServer())
      .post(`/api/v1/orders/${orderId}/close`)
      .set('X-Tenant-Id', tenantId);

    expect(closeRes.status).toBe(201);
    expect(closeRes.body.status).toBe('closed');

    // verify outbox
    const outbox = await dataSource
      .getRepository('outbox')
      .findOne({ where: { order_id: orderId } });

    expect(outbox).not.toBeNull();
    expect(outbox!.event_type).toBe('orders.closed');
    expect(outbox!.tenant_id).toBe(tenantId);
  });
});
