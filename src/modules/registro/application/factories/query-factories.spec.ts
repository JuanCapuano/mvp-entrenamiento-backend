import { BuscarAsistenciaQueryFactory } from './buscar-asistencia.query-factory';
import { BuscarSesionesQueryFactory } from './buscar-sesiones.query-factory';

// Las QueryFactory traducen los filtros de la URL al Query del módulo y le suman lo que no
// viene del cliente: el deportista del token (sesiones) o de la ruta (asistencia).
describe('QueryFactories de registro', () => {
  const filtros = { desde: '2026-10-01', hasta: '2026-10-31' };

  it('sesiones: el deportista sale del token, nunca del DTO (RN17)', () => {
    expect(BuscarSesionesQueryFactory.crear(3, filtros)).toEqual({
      deportistaId: 3,
      desde: '2026-10-01',
      hasta: '2026-10-31',
    });
  });

  it('asistencia: el deportista sale de la ruta y arma el mismo Query que las sesiones', () => {
    expect(BuscarAsistenciaQueryFactory.crear(3, filtros)).toEqual(
      BuscarSesionesQueryFactory.crear(3, filtros),
    );
  });

  it('sin filtros, el Query no filtra por fecha', () => {
    expect(BuscarAsistenciaQueryFactory.crear(3, {})).toEqual({
      deportistaId: 3,
      desde: undefined,
      hasta: undefined,
    });
  });
});
