import type { SesionEntrenamiento } from '../entities/sesion-entrenamiento.entity';
import type { Serie } from '../entities/serie.entity';
import type { BuscarSesionesQuery } from '../../application/queries/buscar-sesiones.query';

export const ISesionEntrenamientoRepositoryToken =
  'ISesionEntrenamientoRepository';

export interface ISesionEntrenamientoRepository {
  buscarDelDia(
    deportistaId: number,
    rutinaId: number,
    fecha: string,
  ): Promise<SesionEntrenamiento | null>;
  // US-17: la sesión (con todas sus series) que contiene esa serie
  buscarPorSerie(serieId: number): Promise<SesionEntrenamiento | null>;
  buscarSeriesDelEjercicio(
    deportistaId: number,
    ejercicioId: number,
  ): Promise<Serie[]>;
  guardar(sesion: SesionEntrenamiento): Promise<SesionEntrenamiento>;
  // US-20 (lo usa SesionesQueryService): sesiones del deportista con sus series, filtradas por
  // query.desde / query.hasta, de la más reciente a la más antigua
  buscarSesiones(query: BuscarSesionesQuery): Promise<SesionEntrenamiento[]>;

  // --- Lo que usan los QueryServices de registro para mostrar ---

  // US-14: la última sesión anterior a esa fecha en la que el deportista hizo el ejercicio, con
  // todas sus series; null si nunca lo hizo antes. Dos el mismo día: la que se empezó última.
  buscarUltimaSesionConEjercicio(
    deportistaId: number,
    ejercicioId: number,
    antesDe: string,
  ): Promise<SesionEntrenamiento | null>;

  // US-19 / US-23: todas las series del deportista en el ejercicio, con su sesión (para la fecha),
  // en el orden en que se hicieron
  buscarHistorialDelEjercicio(
    deportistaId: number,
    ejercicioId: number,
  ): Promise<Serie[]>;

  // CU23: ids de los ejercicios que el deportista registró alguna vez
  buscarEjerciciosRegistrados(deportistaId: number): Promise<number[]>;
}
