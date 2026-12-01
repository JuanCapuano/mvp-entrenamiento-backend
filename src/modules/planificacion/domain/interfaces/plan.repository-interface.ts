import { Asignacion } from '../entities/asignacion.entity';
import { PlanEntrenamiento } from '../entities/plan-entrenamiento.entity';

export const IPlanRepositoryToken = 'IPlanRepository';

// Contrato mínimo requerido por US-15 (registro). El agregado PlanEntrenamiento lo va a cumplir
// cuando tenga asignaciones: debe exponer su id y comprobar la combinación de rutina y ejercicio.
export interface PlanVigenteParaRegistro {
  readonly id: number;
  contieneEjercicio(rutinaId: number, ejercicioId: number): boolean;
  // RN20: series objetivo del ejercicio en esa rutina, para el máximo de series de la sesión
  seriesObjetivo(rutinaId: number, ejercicioId: number): number;
}

// Contrato mínimo requerido por US-16: lo que la dosificación de un ejercicio le pide al deportista.
export interface DosificacionParaRegistro {
  readonly ejercicioId: number;
  readonly orden: number;
  readonly seriesObjetivo: number;
}

// Solo lo que usan los use cases. Lo que se necesita para mostrar va en PlanesQueryService.
export interface IPlanRepository {
  // Devuelve el plan con sus asignaciones cargadas
  buscarPorId(id: number): Promise<PlanEntrenamiento | null>;

  // Las asignaciones del deportista en todos los planes (RN11)
  buscarAsignacionesDelDeportista(deportistaId: number): Promise<Asignacion[]>;

  guardar(plan: PlanEntrenamiento): Promise<PlanEntrenamiento>;

  // --- Lo que usa PlanesQueryService para mostrar ---

  // CU16: planes del entrenador, con sus rutinas, del más viejo al más nuevo
  buscarPlanesDelEntrenador(entrenadorId: number): Promise<PlanEntrenamiento[]>;

  // US-13: el plan vigente del deportista en esa fecha, con rutinas y dosificaciones en orden y
  // solo la asignación vigente (asignaciones[0]); null si no tiene
  buscarPlanVigenteConAsignacion(
    deportistaId: number,
    fecha: string,
  ): Promise<PlanEntrenamiento | null>;

  // --- Lo que usa el módulo registro (ver la tabla "Comunicación entre módulos" del CLAUDE.md) ---

  // US-15 (RN3): plan vigente del deportista en esa fecha; null si no tiene.
  buscarPlanVigenteDelDeportista(
    deportistaId: number,
    fecha: string,
  ): Promise<PlanVigenteParaRegistro | null>;

  // US-16: dosificaciones de una rutina del plan vigente del deportista en esa fecha.
  // null si no tiene plan vigente o la rutina no es de ese plan.
  buscarDosificacionesDeRutinaVigente(
    deportistaId: number,
    rutinaId: number,
    fecha: string,
  ): Promise<DosificacionParaRegistro[] | null>;
}
