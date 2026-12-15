import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { createObserveModule } from '@nestjs/observe';
import pg from 'pg';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PersonaModule } from './persona/persona.module.js';
import { RolModule } from './rol/rol.module.js';
import { AuthModule } from './auth/auth.module.js';

// PostgreSQL en Docker trabaja en UTC: las columnas TIMESTAMP (sin zona) se leen
// como UTC para que las fechas no salgan con 5 h de desfase.
pg.types.setTypeParser(pg.types.builtins.TIMESTAMP, (valor: string) =>
  new Date(valor.replace(' ', 'T') + 'Z'),
);

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    // Lee POSTGRES_PASSWORD del .env de la raíz (el mismo que usa docker-compose)
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env', '../.env'] }),

    // Conexión con el contenedor biblioteca-postgres
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get<string>('DB_HOST') ?? 'localhost',
        port: Number(config.get<string>('DB_PORT') ?? 5434),
        username: config.get<string>('DB_USER') ?? 'biblioteca',
        password: config.get<string>('POSTGRES_PASSWORD'),
        database: config.get<string>('DB_NAME') ?? 'biblioteca_db',
        autoLoadEntities: true,
        // Las tablas ya existen (database/01_schema.sql); TypeORM no las modifica
        synchronize: false,
      }),
    }),

    // Telemetría de NestJS (no envía nada hasta ejecutar `npx @nestjs/observe link`)
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'backend',
    }),

    PersonaModule,
    RolModule,
    AuthModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
