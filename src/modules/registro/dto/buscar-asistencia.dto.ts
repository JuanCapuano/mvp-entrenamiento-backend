import { IsDateString, IsOptional } from 'class-validator';

// Entrada de GET /api/deportistas/{id}/asistencia?desde&hasta (US-12): los filtros tal como llegan
// por la URL. Solo valida el formato. BuscarAsistenciaQueryFactory lo traduce a BuscarSesionesQuery.
export class BuscarAsistenciaDto {
  @IsOptional()
  @IsDateString({}, { message: 'Desde debe ser una fecha válida.' })
  desde?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Hasta debe ser una fecha válida.' })
  hasta?: string;
}
