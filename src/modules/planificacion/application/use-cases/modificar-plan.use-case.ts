import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { IEjercicioRepository } from '../../../catalogo/domain/interfaces/ejercicio.repository-interface';
import { IEjercicioRepositoryToken } from '../../../catalogo/domain/interfaces/ejercicio.repository-interface';
import { fechaActual } from '../../../common/helpers/fecha-actual.helper';
import { PlanEntrenamientoFactory } from '../../domain/factories/plan-entrenamiento.factory';
import type { IPlanRepository } from '../../domain/interfaces/plan.repository-interface';
import { IPlanRepositoryToken } from '../../domain/interfaces/plan.repository-interface';
import { CrearPlanDto } from '../../dto/crear-plan.dto';
import { PlanCreadoResponseDto } from '../../dto/plan-response.dto';
import { PlanMapper } from '../../mappers/plan.mapper';

// US-09 (CU5): el plan existe y es del entrenador (404/403) → nadie empezó su vigencia (RN13, 422)
// → la Factory arma las rutinas nuevas (RN10, RN15) → los ejercicios existen (404)
// → la raíz reemplaza su contenido → guardar
@Injectable()
export class ModificarPlanUseCase {
  constructor(
    @Inject(IPlanRepositoryToken)
    private readonly planRepository: IPlanRepository,

    @Inject(IEjercicioRepositoryToken)
    private readonly ejercicioRepository: IEjercicioRepository,
  ) {}

  async execute(
    entrenadorId: number,
    planId: number,
    dto: CrearPlanDto,
  ): Promise<PlanCreadoResponseDto> {
    const plan = await this.planRepository.buscarPorId(planId);
    if (!plan) {
      throw new NotFoundException('El plan no existe.');
    }
    // RN13: solo el entrenador que armó el plan lo puede modificar
    if (plan.entrenadorId !== entrenadorId) {
      throw new ForbiddenException('El plan no es tuyo.');
    }

    const hoy = fechaActual(); // la fecha la pone el servidor
    // E10: si el plan ya empezó se avisa eso primero, antes de revisar el contenido nuevo.
    // La entidad lo vuelve a verificar en modificar().
    plan.asegurarQueSePuedeModificar(hoy);

    const rutinas = PlanEntrenamientoFactory.crearRutinas(
      dto.rutinas.map((rutina) => ({
        nombre: rutina.nombre,
        dosificaciones: rutina.dosificaciones.map((d) => ({
          ejercicioId: d.ejercicio_id,
          orden: d.orden,
          seriesObjetivo: d.series_objetivo,
          repsMin: d.reps_min,
          repsMax: d.reps_max,
          rirObjetivo: d.rir_objetivo,
        })),
      })),
    );

    const ejercicioIds = new Set(
      rutinas.flatMap((r) => r.dosificaciones.map((d) => d.ejercicioId)),
    );
    for (const ejercicioId of ejercicioIds) {
      if (!(await this.ejercicioRepository.existe(ejercicioId))) {
        throw new NotFoundException(
          `El ejercicio ${ejercicioId} no existe en el catálogo.`,
        );
      }
    }

    plan.modificar(dto.nombre, dto.indicaciones ?? null, rutinas, hoy);
    const guardado = await this.planRepository.guardar(plan);

    return PlanMapper.aCreadoDto(guardado);
  }
}
