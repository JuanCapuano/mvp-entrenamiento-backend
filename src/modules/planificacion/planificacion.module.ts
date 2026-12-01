import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CatalogoModule } from '../catalogo/catalogo.module';
import { PlanesController } from './application/controllers/planes.controller';
import { PlanesQueryService } from './application/queries/planes.query-service';
import { AsignarPlanUseCase } from './application/use-cases/asignar-plan.use-case';
import { CrearPlanUseCase } from './application/use-cases/crear-plan.use-case';
import { ModificarPlanUseCase } from './application/use-cases/modificar-plan.use-case';
import { DuplicarPlanUseCase } from './application/use-cases/duplicar-plan.use-case';
import { UsuarioModule } from '../gestion-usuario/usuario/usuario.module';
import { Asignacion } from './domain/entities/asignacion.entity';
import { PlanEntrenamiento } from './domain/entities/plan-entrenamiento.entity';
import { Rutina } from './domain/entities/rutina.entity';
import { IPlanRepositoryToken } from './domain/interfaces/plan.repository-interface';
import { VerificadorSuperposicion } from './domain/services/verificador-superposicion.service';
import { Dosificacion } from './domain/value-objects/dosificacion.vo';
import { PlanRepository } from './infraestructure/repositories/plan.repository';
import { PlanFinder } from './application/share/plan.finder';
import { PlanVigenteController } from './application/controllers/plan-vigente.controller';

@Module({
  imports: [
    // Dosificacion es un VO que se guarda en su propia tabla
    TypeOrmModule.forFeature([
      PlanEntrenamiento,
      Rutina,
      Dosificacion,
      Asignacion,
    ]),
    // IEjercicioRepositoryToken: validar los ejercicios de las dosificaciones y mostrar sus nombres
    CatalogoModule,
    // IUsuarioRepositoryToken: verificar el vínculo al asignar (RN14) y el nombre del entrenador
    UsuarioModule,
  ],
  controllers: [PlanesController, PlanVigenteController],
  providers: [
    { provide: IPlanRepositoryToken, useClass: PlanRepository },
    CrearPlanUseCase,
    AsignarPlanUseCase,
    ModificarPlanUseCase,
    DuplicarPlanUseCase,
    VerificadorSuperposicion,
    PlanesQueryService,
    PlanFinder,
  ],
  // Registro usa buscarPlanVigenteDelDeportista y buscarDosificacionesDeRutinaVigente
  exports: [IPlanRepositoryToken],
})
export class PlanificacionModule {}
