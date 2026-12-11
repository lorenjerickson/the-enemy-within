import { Module } from "@nestjs/common";
import { LiveController, LiveGateway } from "./live.gateway.ts";

@Module({ controllers: [LiveController], providers: [LiveGateway] })
export class AppModule {}
