import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Usuario } from './domain/entities/usuario.entity';
import { UsuarioController } from './application/controllers/usuario.controller';
import { UsuarioQueryService } from './application/queries/usuario.query-service';
import { UsuarioRepository } from './infraestructure/repositories/usuario.repository';
import { IUsuarioRepositoryToken } from './domain/interfaces/usuario.repository-interface';
import { DeportistasController } from './application/controllers/deportista.controller';
import { DeportistaUseCase } from './application/uses-cases/deportista.use-case';
import { UsuarioFinder } from './application/share/usuario.finder';
import { Asignacion } from '../../planificacion/domain/entities/asignacion.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Usuario, Asignacion])],
  controllers: [UsuarioController, DeportistasController],
  providers: [
    UsuarioQueryService,
    UsuarioFinder,
    DeportistaUseCase,
    { provide: IUsuarioRepositoryToken, useClass: UsuarioRepository },
  ],
  // Los use cases de auth usan buscarPorEmail y guardar
  exports: [IUsuarioRepositoryToken],
})
export class UsuarioModule {}
