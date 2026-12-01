import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';

// Entrada de GET /api/sesiones/hoy?rutina_id=1 (US-16): solo valida el formato
export class SesionDeHoyDto {
  @Type(() => Number)
  @IsInt({ message: 'La rutina debe ser un identificador entero.' })
  @Min(1, { message: 'La rutina debe ser un identificador positivo.' })
  rutina_id: number;
}
