import { BuscarMedicionesDto } from '../../dto/buscar-mediciones.dto';
import { BuscarMedicionesQuery } from '../queries/buscar-mediciones.query';

// Traduce los filtros de la URL (BuscarMedicionesDto) al Query del módulo (BuscarMedicionesQuery).
// El deportista no se toma del DTO: lo decide el QueryService según el rol y el vínculo (RN17).
export class BuscarMedicionesQueryFactory {
  static crear(
    deportistaId: number,
    dto: BuscarMedicionesDto,
  ): BuscarMedicionesQuery {
    return {
      deportistaId,
      desde: dto.desde,
      hasta: dto.hasta,
    };
  }
}
