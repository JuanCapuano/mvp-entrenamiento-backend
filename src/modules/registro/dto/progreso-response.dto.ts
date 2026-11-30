// snake_case según la convención del contrato (paso 11)

export class MarcaResponseDto {
  peso: number; // kg; 0 = peso corporal
  repeticiones: number;
}

export class RecordPersonalResponseDto extends MarcaResponseDto {
  fecha: string; // YYYY-MM-DD, la primera vez que se logró
}

export class ProgresoPorFechaResponseDto {
  fecha: string; // YYYY-MM-DD
  peso_maximo: number;
  rm_estimado: number; // estimación con Epley (RN16), 1 decimal
  mejor_serie: MarcaResponseDto;
  volumen: number; // kg
}

// GET /api/progreso?ejercicio_id
// Si el deportista nunca hizo el ejercicio: record null y por_fecha [].
export class ProgresoResponseDto {
  record: RecordPersonalResponseDto | null;
  por_fecha: ProgresoPorFechaResponseDto[];
}

// GET /api/deportistas/{id}/progreso/{ejercicio_id} (US-23, CU19): lo que ve el entrenador al armar
// un plan. RN17: solo la fecha y el peso máximo; sin 1RM, mejor serie, volumen ni récord.
export class PesoMaximoPorFechaResponseDto {
  fecha: string; // YYYY-MM-DD
  peso_maximo: number;
}

// GET /api/progreso/ejercicios (CU23): los ejercicios que el deportista registró alguna vez
export class EjercicioConProgresoResponseDto {
  id: number;
  nombre: string;
}

// GET /api/progreso/resumen: la semana de hoy (lunes a domingo), todos los ejercicios juntos.
// Sin series en la semana, todo en 0.
export class ResumenProgresoResponseDto {
  desde: string; // lunes, YYYY-MM-DD
  hasta: string; // domingo, YYYY-MM-DD
  records: number;
  volumen: number; // kg
  volumen_anterior: number; // kg, la semana anterior
  sesiones: number;
  series: number;
}
