# Orders Service (NestJS) — Practical Exercise

A compact **Orders API** built with NestJS featuring:

- **Idempotent create** (via `Idempotency-Key`)  
- **Optimistic locking** on updates (`If-Match` header)  
- **Keyset pagination** for listing orders  
- **Transactional outbox** pattern on order close  
- **Multi-tenancy** via `X-Tenant-Id` header  
- Redis-backed idempotency key storage  
- Swagger API docs  

---

## Table of Contents

1. [Stack](#stack)  
2. [Prerequisites](#prerequisites)  
3. [Environment Variables](#environment-variables)  
4. [Setup](#setup)  
5. [Docker](#docker)  
6. [Run the App](#run-the-app)  
7. [API Endpoints](#api-endpoints)  
8. [Testing](#testing)  
9. [cURL Examples](#curl-examples)  
10. [Project Structure](#project-structure)  
11. [Notes](#notes)  

---

## Stack

- **NestJS** + **TypeScript**  
- **TypeORM**  
- **PostgreSQL**  
- **Redis**  
- **pnpm** (package manager)  
- **Jest + Supertest** (integration tests)  
- **class-validator / class-transformer**  
- **@nestjs/config**  
- Optional: Apache Pulsar client (mocked if not available)  

---

## Prerequisites

- Node.js >= 20  
- pnpm >= 10  
- Docker & Docker Compose  

---

## Environment Variables

1. Copy `.env.example` to `.env`:

```bash
cp .env.example .env
Edit .env if needed for your environment.

Example .env.example:

env
Copy code
# -------------------------------
# Database configuration
# -------------------------------
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=orders_user
DB_PASSWORD=orders_pass
DB_DATABASE=orders_db

# -------------------------------
# Redis configuration
# -------------------------------
REDIS_HOST=localhost
REDIS_PORT=6379

# -------------------------------
# Application configuration
# -------------------------------
PORT=3000
NODE_ENV=development
Setup
Clone the repository:

bash
Copy code
git clone git@github.com:nadeem01/orders-service.git
cd orders-service
Install dependencies:

bash
Copy code
pnpm install
Ensure .env exists (from .env.example).

Docker
Start PostgreSQL and Redis with Docker Compose:

bash
Copy code
docker compose up -d
Verify containers:

bash
Copy code
docker ps
Run the App
bash
Copy code
pnpm run start:dev
Server will start on http://localhost:3000.

API Endpoints
Create Draft Order (Idempotent)
yaml
Copy code
POST /api/v1/orders
Headers:
  X-Tenant-Id: <tenant>
  Idempotency-Key: <unique-key>
Body: {}
Confirm Order (Optimistic Lock)
yaml
Copy code
PATCH /api/v1/orders/:id/confirm
Headers:
  X-Tenant-Id: <tenant>
  If-Match: <version>
Body: { "totalCents": 1234 }
Close Order (Transactional Outbox)
bash
Copy code
POST /api/v1/orders/:id/close
Headers:
  X-Tenant-Id: <tenant>
List Orders (Keyset Pagination)
bash
Copy code
GET /api/v1/orders?limit=10&cursor=<opaque>
Headers:
  X-Tenant-Id: <tenant>
Health Checks
bash
Copy code
GET /health/liveness
GET /health/readiness
Testing
Run integration tests:

bash
Copy code
pnpm run test:e2e
Tests cover:

Idempotent create

Optimistic locking

Close order + transactional outbox

Pagination

cURL Examples
Create Draft Order:

bash
Copy code
curl -X POST http://localhost:3000/api/v1/orders \
  -H "X-Tenant-Id: tenant_123" \
  -H "Idempotency-Key: key_001" \
  -H "Content-Type: application/json" \
  -d '{}'
Confirm Order:

bash
Copy code
curl -X PATCH http://localhost:3000/api/v1/orders/<ORDER_ID>/confirm \
  -H "X-Tenant-Id: tenant_123" \
  -H "If-Match: 1" \
  -H "Content-Type: application/json" \
  -d '{"totalCents":1234}'
Close Order:

bash
Copy code
curl -X POST http://localhost:3000/api/v1/orders/<ORDER_ID>/close \
  -H "X-Tenant-Id: tenant_123"
Project Structure
bash
Copy code
src/
  modules/orders/     # controller, service, DTOs, entities
  common/            # redis, errors, logging, interceptors, guards
  config/            # database, redis, app configuration
  events/            # publisher, schema
  tenant/            # tenant guard & decorator
test/                # integration tests
.env.example         # environment variables example
docker-compose.yml   # PostgreSQL + Redis
Notes
Multi-tenant: all operations filtered by X-Tenant-Id

Idempotency stored in Redis (TTL 1h)

Versioning via If-Match header

Swagger docs available at /api (if @nestjs/swagger enabled)

Pulsar events mocked for exercise, can be replaced with real client