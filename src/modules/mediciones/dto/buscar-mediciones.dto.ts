import { Type } from 'class-transformer';
import { IsInt, IsOptional, Matches, Min } from 'class-validator';

const FECHA_ISO = /^\d{4}-\d{2}-\d{2}$/;

// Entrada de GET /api/mediciones?deportista_id&desde&hasta (US-21): los filtros tal como llegan
// por la URL, todos opcionales. Solo valida el formato. BuscarMedicionesQueryFactory lo traduce
// a BuscarMedicionesQuery una vez que el QueryService decidió de quién son las mediciones (RN17).
export class BuscarMedicionesDto {
  // Solo lo manda el entrenador, para ver a un deportista vinculado
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'El deportista_id tiene que ser un número entero.' })
  @Min(1, { message: 'El deportista_id tiene que ser un número entero.' })
  deportista_id?: number;

  @IsOptional()
  @Matches(FECHA_ISO, {
    message: 'La fecha desde tiene que tener el formato AAAA-MM-DD.',
  })
  desde?: string;

  @IsOptional()
  @Matches(FECHA_ISO, {
    message: 'La fecha hasta tiene que tener el formato AAAA-MM-DD.',
  })
  hasta?: string;
}
