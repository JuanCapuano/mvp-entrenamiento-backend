import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { IEjercicioRepository } from '../../../catalogo/domain/interfaces/ejercicio.repository-interface';
import { IEjercicioRepositoryToken } from '../../../catalogo/domain/interfaces/ejercicio.repository-interface';
import { fechaActual } from '../../../common/helpers/fecha-actual.helper';
import type { IUsuarioRepository } from '../../../gestion-usuario/usuario/domain/interfaces/usuario.repository-interface';
import { IUsuarioRepositoryToken } from '../../../gestion-usuario/usuario/domain/interfaces/usuario.repository-interface';
import { PlanEntrenamiento } from '../../domain/entities/plan-entrenamiento.entity';
import type { IPlanRepository } from '../../domain/interfaces/plan.repository-interface';
import { IPlanRepositoryToken } from '../../domain/interfaces/plan.repository-interface';
import {
  PlanDetalleResponseDto,
  PlanResumenResponseDto,
  PlanVigenteResponseDto,
} from '../../dto/plan-response.dto';
import { PlanMapper } from '../../mappers/plan.mapper';
import { PlanFinder } from '../share/plan.finder';

// QueryService: consultas de solo lectura que devuelven DTOs. No arma la consulta SQL: se la pide
// a los repositorios por su interfaz (la consulta vive en infraestructura) y convierte con el mapper.
// Lo que es de otros módulos (nombre del ejercicio, nombre del entrenador) también se pide por la
// interfaz que exporta cada uno.
@Injectable()
export class PlanesQueryService {
  constructor(
    @Inject(IPlanRepositoryToken)
    private readonly repository: IPlanRepository,

    private readonly finder: PlanFinder,

    @Inject(IEjercicioRepositoryToken)
    private readonly ejercicios: IEjercicioRepository,

    @Inject(IUsuarioRepositoryToken)
    private readonly usuarios: IUsuarioRepository,
  ) {}

  // CU16: solo los planes del entrenador del token
  async listarMisPlanes(
    entrenadorId: number,
  ): Promise<PlanResumenResponseDto[]> {
    const planes =
      await this.repository.buscarPlanesDelEntrenador(entrenadorId);
    return planes.map((plan) => PlanMapper.aResumenDto(plan));
  }

  // CU22: 404 si no existe; 403 si es de otro entrenador (RN17). Lo resuelve el finder.
  async buscarDetalle(
    id: number,
    entrenadorId: number,
  ): Promise<PlanDetalleResponseDto> {
    const plan = await this.finder.obtenerDelEntrenadorOrThrow(
      id,
      entrenadorId,
    );
    const nombresEjercicios = await this.buscarNombresEjercicios(plan);

    return PlanMapper.aDetalleDto(plan, nombresEjercicios);
  }

  // US-13 (CU6): plan vigente del deportista del token, con su vigencia y el nombre del entrenador
  async buscarPlanVigente(
    deportistaId: number,
  ): Promise<PlanVigenteResponseDto> {
    const plan = await this.repository.buscarPlanVigenteConAsignacion(
      deportistaId,
      fechaActual(), // la fecha la pone el servidor
    );
    if (!plan) {
      throw new NotFoundException('No tenés un plan vigente.');
    }

    const nombres = await this.buscarNombresEjercicios(plan);
    const entrenador = await this.usuarios.buscarPorId(plan.entrenadorId);

    return PlanMapper.aVigenteDto(
      plan,
      plan.asignaciones[0],
      entrenador?.nombre ?? null,
      nombres,
    );
  }

  // Nombre de cada ejercicio de las dosificaciones, en una sola consulta (ejercicioId → nombre)
  private async buscarNombresEjercicios(
    plan: PlanEntrenamiento,
  ): Promise<Map<number, string>> {
    const ids = [
      ...new Set(
        plan.rutinas.flatMap((r) => r.dosificaciones.map((d) => d.ejercicioId)),
      ),
    ];
    const ejercicios = await this.ejercicios.buscarPorIds(ids);

    return new Map(ejercicios.map((e) => [e.id, e.nombre]));
  }
}
