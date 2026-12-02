import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsuarioModule } from '../gestion-usuario/usuario/usuario.module';
import { MedicionesController } from './application/controllers/mediciones.controller';
import { MedicionesQueryService } from './application/queries/mediciones.query-service';
import { RegistrarMedicionUseCase } from './application/use-cases/registrar-medicion.use-case';
import { MedicionCorporal } from './domain/entities/medicion-corporal.entity';
import { IMedicionRepositoryToken } from './domain/interfaces/medicion.repository-interface';
import { MedicionRepository } from './infraestructure/repositories/medicion.repository';

@Module({
  imports: [
    TypeOrmModule.forFeature([MedicionCorporal]),
    // IUsuarioRepositoryToken: verificar el vínculo entrenador–deportista (MedicionesQueryService)
    UsuarioModule,
  ],
  controllers: [MedicionesController],
  providers: [
    { provide: IMedicionRepositoryToken, useClass: MedicionRepository },
    RegistrarMedicionUseCase,
    MedicionesQueryService,
  ],
})
export class MedicionesModule {}
