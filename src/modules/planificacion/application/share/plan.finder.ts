import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PlanEntrenamiento } from '../../domain/entities/plan-entrenamiento.entity';
import type { IPlanRepository } from '../../domain/interfaces/plan.repository-interface';
import { IPlanRepositoryToken } from '../../domain/interfaces/plan.repository-interface';

// Finder: "buscar el plan o 404 / 403" en un solo lugar. Lo usan los use cases (asignar,
// modificar, duplicar) y PlanesQueryService, que antes repetían el mismo chequeo cada uno.
@Injectable()
export class PlanFinder {
  constructor(
    @Inject(IPlanRepositoryToken)
    private readonly repository: IPlanRepository,
  ) {}

  // El plan con sus rutinas, dosificaciones y asignaciones; 404 si no existe
  async obtenerOrThrow(id: number): Promise<PlanEntrenamiento> {
    const plan = await this.repository.buscarPorId(id);
    if (!plan) {
      throw new NotFoundException('El plan no existe.');
    }
    return plan;
  }

  // Además, 403 si es de otro entrenador (RN17: cada entrenador ve y cambia solo sus planes)
  async obtenerDelEntrenadorOrThrow(
    id: number,
    entrenadorId: number,
  ): Promise<PlanEntrenamiento> {
    const plan = await this.obtenerOrThrow(id);
    if (plan.entrenadorId !== entrenadorId) {
      throw new ForbiddenException('El plan no es tuyo.');
    }
    return plan;
  }
}
