import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { fechaActual } from '../../../common/helpers/fecha-actual.helper';
import { PlanCreado } from '../../domain/events/plan-creado.event';
import { PlanEntrenamientoFactory } from '../../domain/factories/plan-entrenamiento.factory';
import type { IPlanRepository } from '../../domain/interfaces/plan.repository-interface';
import { IPlanRepositoryToken } from '../../domain/interfaces/plan.repository-interface';
import { PlanCreadoResponseDto } from '../../dto/plan-response.dto';
import { PlanMapper } from '../../mappers/plan.mapper';
import { PlanFinder } from '../share/plan.finder';

// US-10 (CU15): el plan existe y es del entrenador (404/403) → la Factory arma la copia
// (sin deportistas) → guardar la copia → publicar Plan creado. El original no se toca.
@Injectable()
export class DuplicarPlanUseCase {
  constructor(
    @Inject(IPlanRepositoryToken)
    private readonly planRepository: IPlanRepository,

    private readonly eventEmitter: EventEmitter2,

    private readonly finder: PlanFinder,
  ) {}

  async execute(
    entrenadorId: number,
    planId: number,
  ): Promise<PlanCreadoResponseDto> {
    // 404 si no existe; 403 si es de otro entrenador (RN13 / RN17)
    const original = await this.finder.obtenerDelEntrenadorOrThrow(
      planId,
      entrenadorId,
    );

    const copia = PlanEntrenamientoFactory.duplicar(original);
    const guardada = await this.planRepository.guardar(copia);

    // Para el resto del sistema, la copia es un plan nuevo
    this.eventEmitter.emit(
      PlanCreado.name,
      new PlanCreado(guardada.id, entrenadorId, fechaActual()),
    );

    return PlanMapper.aCreadoDto(guardada);
  }
}
