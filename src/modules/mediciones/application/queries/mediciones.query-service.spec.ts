import {
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { MedicionRepositoryEnMemoria } from '../../../../../test/repositorios-en-memoria/medicion.repository-en-memoria';
import { UsuarioRepositorioEnMemoria } from '../../../../../test/repositorios-en-memoria/usuario.repositorio-en-memoria';
import { Rol } from '../../../gestion-usuario/rol/domain/entities/rol.entity';
import { RolNombre } from '../../../gestion-usuario/rol/domain/enums/rol-nombre.enum';
import { Usuario } from '../../../gestion-usuario/usuario/domain/entities/usuario.entity';
import { MedicionCorporal } from '../../domain/entities/medicion-corporal.entity';
import { Altura } from '../../domain/value-objects/altura.vo';
import { PesoCorporal } from '../../domain/value-objects/peso-corporal.vo';
import { MedicionesQueryService } from './mediciones.query-service';

// Datos del Paso 10: Laura (1) entrena a Juan (3); Martín (2) es otro entrenador; Sofía (4) sin entrenador
const LAURA = { id: 1, rol: RolNombre.ENTRENADOR };
const MARTIN = { id: 2, rol: RolNombre.ENTRENADOR };
const JUAN = { id: 3, rol: RolNombre.DEPORTISTA };
const SOFIA_ID = 4;

const deportista = (id: number, entrenadorId: number | null) =>
  Object.assign(new Usuario(), {
    id,
    nombre: `Deportista ${id}`,
    rol: Object.assign(new Rol(), { nombre: RolNombre.DEPORTISTA }),
    entrenadorId,
  });

const medicion = (deportistaId: number, fecha: string, peso: number) =>
  MedicionCorporal.registrar(
    deportistaId,
    PesoCorporal.crear(peso),
    Altura.crear(1.76),
    fecha,
  );

// El QueryService ya no arma SQL: pide las mediciones al repositorio por su interfaz.
// Con repositorios en memoria se prueba la regla de acceso (RN17) sin base.
describe('MedicionesQueryService (US-21, RN17)', () => {
  let queryService: MedicionesQueryService;

  beforeEach(() => {
    queryService = new MedicionesQueryService(
      new MedicionRepositoryEnMemoria([
        medicion(JUAN.id, '2026-10-11', 78),
        medicion(JUAN.id, '2026-10-01', 78.4),
        medicion(SOFIA_ID, '2026-10-01', 60),
      ]),
      new UsuarioRepositorioEnMemoria([
        deportista(JUAN.id, LAURA.id),
        deportista(SOFIA_ID, null),
      ]),
    );
  });

  it('el deportista ve sus mediciones, en orden cronológico', async () => {
    expect(await queryService.listarMediciones(JUAN, {})).toEqual([
      { fecha: '2026-10-01', peso_corporal: 78.4, altura: 1.76 },
      { fecha: '2026-10-11', peso_corporal: 78, altura: 1.76 },
    ]);
  });

  it('filtra por rango de fechas', async () => {
    const respuesta = await queryService.listarMediciones(JUAN, {
      desde: '2026-10-05',
    });

    expect(respuesta.map((m) => m.fecha)).toEqual(['2026-10-11']);
  });

  it('el deportista no puede pedir las mediciones de otro (403)', async () => {
    await expect(
      queryService.listarMediciones(JUAN, { deportista_id: SOFIA_ID }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('el entrenador ve las de un deportista vinculado', async () => {
    const respuesta = await queryService.listarMediciones(LAURA, {
      deportista_id: JUAN.id,
    });

    expect(respuesta).toHaveLength(2);
  });

  it.each([
    ['no vinculado', MARTIN, JUAN.id],
    ['sin entrenador', LAURA, SOFIA_ID],
    ['que no existe', LAURA, 999],
  ])(
    'el entrenador no ve a un deportista %s (403)',
    async (_caso, entrenador, deportistaId) => {
      await expect(
        queryService.listarMediciones(entrenador, {
          deportista_id: deportistaId,
        }),
      ).rejects.toThrow(
        new ForbiddenException('El deportista no está vinculado con vos.'),
      );
    },
  );

  it('el entrenador tiene que indicar el deportista (422)', async () => {
    await expect(queryService.listarMediciones(LAURA, {})).rejects.toThrow(
      UnprocessableEntityException,
    );
  });
});
