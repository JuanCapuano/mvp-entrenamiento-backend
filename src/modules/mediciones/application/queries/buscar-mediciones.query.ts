// Criterios de búsqueda de las mediciones de un deportista (US-21, CU18).
// Lo arma BuscarMedicionesQueryFactory y viaja del QueryService al repositorio.
export class BuscarMedicionesQuery {
  // Ya resuelto por el QueryService (RN17): el del token o un deportista vinculado
  deportistaId: number;
  // 'YYYY-MM-DD', extremos incluidos. Sin fecha, no se filtra por ese lado.
  desde?: string;
  hasta?: string;
}
