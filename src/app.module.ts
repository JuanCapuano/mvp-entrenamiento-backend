import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './modules/gestion-usuario/auth/auth.module';
import { UsuarioModule } from './modules/gestion-usuario/usuario/usuario.module';
import { RolModule } from './modules/gestion-usuario/rol/rol.module';
import { CatalogoModule } from './modules/catalogo/catalogo.module';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { PlanificacionModule } from './modules/planificacion/planificacion.module';
import { MedicionesModule } from './modules/mediciones/mediciones.module';
import { RegistroModule } from './modules/registro/registro.module';
import { EventosModule } from './modules/common/eventos/eventos.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    TypeOrmModule.forRoot({
      type: (process.env.DB_TYPE as 'mysql') || 'mysql',
      host: process.env.DB_HOST,
      port: parseInt(process.env.DB_PORT || '3306', 10), // Si PORT es undefined, usa 3306
      username: process.env.DB_USERNAME,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_DATABASE,
      timezone: '-03:00',

      // Las entidades se registran automáticamente cuando usás
      // TypeOrmModule.forFeature([Entidad]) en tus módulos
      entities: [__dirname + '/**/*.entity{.ts,.js}'],
      // Dosificacion es un VO (dosificacion.vo.ts) guardado en su tabla: no lo encuentra el glob de arriba
      autoLoadEntities: true,
      // El esquema ya no se crea desde las entidades: todo cambio va con una migración
      synchronize: false,
      ssl: process.env.DB_SSL === 'true',
    }),
    AuthModule,
    UsuarioModule,
    RolModule,
    CatalogoModule,
    EventEmitterModule.forRoot(),
    PlanificacionModule,
    MedicionesModule,
    // Registro necesita el plan vigente (planificación) y el publicador de eventos
    // US-20: y el nombre de los ejercicios (catálogo)
    RegistroModule.conDependencias([
      PlanificacionModule,
      EventosModule,
      CatalogoModule,
      // Y el vínculo entrenador–deportista (asistencia, progreso del deportista)
      UsuarioModule,
    ]),
  ],
})
export class AppModule {}
