import type {
  GrupoMuscular,
  Subgrupo,
} from '../../domain/entities/ejercicio.entity';

// Criterios de búsqueda del catálogo (US-05). Lo arma BuscarEjerciciosQueryFactory y viaja
// del QueryService al repositorio. Sin filtro, no se filtra por ese lado.
export class BuscarEjerciciosQuery {
  grupoMuscular?: GrupoMuscular;
  subgrupo?: Subgrupo;
}
