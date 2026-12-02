import { IsEnum, IsOptional } from 'class-validator';
import { GrupoMuscular, Subgrupo } from '../domain/entities/ejercicio.entity';

// Entrada de GET /api/ejercicios?grupo_muscular&subgrupo (US-05): los filtros tal como llegan
// por la URL, todos opcionales. Solo valida el formato (422 si no son valores válidos).
// BuscarEjerciciosQueryFactory lo traduce a BuscarEjerciciosQuery.
export class BuscarEjerciciosDto {
  @IsOptional()
  @IsEnum(GrupoMuscular, {
    message: `El grupo muscular debe ser ${Object.values(GrupoMuscular).join(', ')}.`,
  })
  grupo_muscular?: GrupoMuscular;

  @IsOptional()
  @IsEnum(Subgrupo, {
    message: `El subgrupo debe ser ${Object.values(Subgrupo).join(', ')}.`,
  })
  subgrupo?: Subgrupo;
}
