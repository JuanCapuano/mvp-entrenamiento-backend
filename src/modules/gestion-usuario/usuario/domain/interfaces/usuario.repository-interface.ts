import { Usuario } from '../entities/usuario.entity';

export const IUsuarioRepositoryToken = 'IUsuarioRepository';

// Plan vigente de un deportista, tal como lo necesita la lista del entrenador (US-04).
// Es un dato de lectura: viene de planificación y nunca se modifica desde acá.
export interface PlanVigenteDeDeportista {
  readonly deportistaId: number;
  readonly nombre: string;
  readonly desde: string; // YYYY-MM-DD
  readonly hasta: string; // YYYY-MM-DD
}

export interface IUsuarioRepository {
  buscarPorId(id: number): Promise<Usuario | null>;

  buscarPorEmail(email: string): Promise<Usuario | null>;

  guardar(usuario: Usuario): Promise<Usuario>;

  // US-04 (lo usa UsuarioQueryService): deportistas vinculados al entrenador, por nombre
  buscarDeportistasDelEntrenador(entrenadorId: number): Promise<Usuario[]>;

  // US-04: el plan vigente en esa fecha de cada deportista que tenga uno (RN11: a lo sumo uno)
  buscarPlanesVigentes(
    deportistaIds: number[],
    fecha: string,
  ): Promise<PlanVigenteDeDeportista[]>;
}
