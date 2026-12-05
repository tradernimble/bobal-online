import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import * as request from "supertest";
import { HealthController } from "../src/health/health.controller";

describe("Health (e2e)", () => {
  let app: INestApplication;
  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ controllers: [HealthController] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix("api/v1");
    await app.init();
  });
  afterAll(async () => { await app.close(); });
  it("/api/v1/health", () => request(app.getHttpServer()).get("/api/v1/health").expect(200).expect((res) => {
    if (res.body.status !== "ok") throw new Error("health check is not ok");
  }));
});
