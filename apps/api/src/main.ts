import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.ts";

/** The live-play API (productization Phase 3): the WebSocket gateway play pages listen on. Port API_PORT (3001). */
async function main() {
  const app = await NestFactory.create(AppModule, { logger: ["error", "warn"] });
  const port = Number(process.env.API_PORT ?? 3001);
  await app.listen(port);
  console.log(`Live-play API listening on port ${port}`);
}
void main();
