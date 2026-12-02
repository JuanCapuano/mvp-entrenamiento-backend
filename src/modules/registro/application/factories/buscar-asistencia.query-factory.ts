import { BuscarAsistenciaDto } from '../../dto/buscar-asistencia.dto';
import { BuscarSesionesQuery } from '../queries/buscar-sesiones.query';

// Traduce los filtros de la URL de la asistencia (BuscarAsistenciaDto) al mismo Query que usan las
// sesiones (BuscarSesionesQuery): la asistencia son las sesiones del deportista, vistas por su
// entrenador. El deportista sale de la ruta; que esté vinculado lo verifica el QueryService (RN17).
export class BuscarAsistenciaQueryFactory {
  static crear(
    deportistaId: number,
    dto: BuscarAsistenciaDto,
  ): BuscarSesionesQuery {
    return {
      deportistaId,
      desde: dto.desde,
      hasta: dto.hasta,
    };
  }
}
