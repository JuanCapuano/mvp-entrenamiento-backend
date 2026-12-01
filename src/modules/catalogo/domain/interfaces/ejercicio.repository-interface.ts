import { Ejercicio } from '../entities/ejercicio.entity';
import type { BuscarEjerciciosQuery } from '../../application/queries/buscar-ejercicios.query';

export const IEjercicioRepositoryToken = 'IEjercicioRepository';

// Lo usan el catálogo (EjerciciosQueryService) y, por el token exportado, Planificación y Registro
export interface IEjercicioRepository {
  buscarPorId(id: number): Promise<Ejercicio | null>;

  existe(id: number): Promise<boolean>;

  // Varios ejercicios por id, en una sola consulta (por ejemplo, para mostrar sus nombres).
  // Los ids que no existen no vienen.
  buscarPorIds(ids: number[]): Promise<Ejercicio[]>;

  // US-05: el catálogo filtrado, ordenado por grupo muscular, subgrupo y nombre
  buscarEjercicios(query: BuscarEjerciciosQuery): Promise<Ejercicio[]>;
}
