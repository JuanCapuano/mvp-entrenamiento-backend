import { BuscarEjerciciosDto } from '../../dto/buscar-ejercicios.dto';
import { BuscarEjerciciosQuery } from '../queries/buscar-ejercicios.query';

// Traduce los filtros de la URL (BuscarEjerciciosDto, snake_case) al Query del módulo
// (BuscarEjerciciosQuery, camelCase), que es lo que entiende el repositorio.
export class BuscarEjerciciosQueryFactory {
  static crear(dto: BuscarEjerciciosDto): BuscarEjerciciosQuery {
    return {
      grupoMuscular: dto.grupo_muscular,
      subgrupo: dto.subgrupo,
    };
  }
}
