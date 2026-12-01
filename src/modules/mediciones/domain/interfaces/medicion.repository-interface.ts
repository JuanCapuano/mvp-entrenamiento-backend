import { MedicionCorporal } from '../entities/medicion-corporal.entity';
import type { BuscarMedicionesQuery } from '../../application/queries/buscar-mediciones.query';

export const IMedicionRepositoryToken = 'IMedicionRepository';

// Lo usan RegistrarMedicionUseCase (buscarDelDia, guardar) y MedicionesQueryService (buscarMediciones)
export interface IMedicionRepository {
  buscarDelDia(
    deportistaId: number,
    fecha: string,
  ): Promise<MedicionCorporal | null>;

  guardar(medicion: MedicionCorporal): Promise<MedicionCorporal>;

  // CU18: mediciones del deportista en el rango (extremos incluidos), de la más vieja a la más nueva
  buscarMediciones(query: BuscarMedicionesQuery): Promise<MedicionCorporal[]>;
}
