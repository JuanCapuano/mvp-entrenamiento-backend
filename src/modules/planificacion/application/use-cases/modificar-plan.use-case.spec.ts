import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { EjercicioRepositoryEnMemoria } from '../../../../../test/repositorios-en-memoria/ejercicio.repository-en-memoria';
import { PlanRepositoryEnMemoria } from '../../../../../test/repositorios-en-memoria/plan.repository-en-memoria';
import { Ejercicio } from '../../../catalogo/domain/entities/ejercicio.entity';
import { DomainException } from '../../../common/exceptions/domain-exceptions';
import { PlanFinder } from '../share/plan.finder';
import { PlanEntrenamientoFactory } from '../../domain/factories/plan-entrenamiento.factory';
import { Vigencia } from '../../domain/value-objects/vigencia.vo';
import { CrearPlanDto, DosificacionDto } from '../../dto/crear-plan.dto';
import { ModificarPlanUseCase } from './modificar-plan.use-case';

// Datos del Paso 10: hoy es 21/10; Laura (1) armó el plan Fuerza; Martín (2) es otro entrenador
const LAURA_ID = 1;
const MARTIN_ID = 2;
const JUAN_ID = 3;
const HOY = '2026-10-21';

const ejercicio = (id: number) => Object.assign(new Ejercicio(), { id });

const dosificacion = (
  cambios: Partial<DosificacionDto> = {},
): DosificacionDto => ({
  ejercicio_id: 1,
  orden: 1,
  series_objetivo: 3,
  reps_min: 8,
  reps_max: 10,
  rir_objetivo: 2,
  ...cambios,
});

// El cuerpo de PUT: Fuerza 2, con una rutina Piernas de dos ejercicios
const fuerza2 = (): CrearPlanDto => ({
  nombre: 'Fuerza 2',
  indicaciones: 'Pausa de 3 minutos',
  rutinas: [
    {
      nombre: 'Piernas',
      dosificaciones: [
        dosificacion({ ejercicio_id: 1, orden: 1, series_objetivo: 4 }),
        dosificacion({ ejercicio_id: 2, orden: 2 }),
      ],
    },
  ],
});

describe('ModificarPlanUseCase (US-09)', () => {
  let planes: PlanRepositoryEnMemoria;
  let useCase: ModificarPlanUseCase;
  let planId: number;

  beforeEach(async () => {
    // La fecha del día sale del reloj del servidor: se fija al mediodía de Argentina
    jest.useFakeTimers().setSystemTime(new Date(`${HOY}T12:00:00-03:00`));
    planes = new PlanRepositoryEnMemoria();
    useCase = new ModificarPlanUseCase(
      planes,
      new EjercicioRepositoryEnMemoria([1, 2, 3, 4].map(ejercicio)),
      new PlanFinder(planes),
    );

    const fuerza = PlanEntrenamientoFactory.crear(LAURA_ID, {
      nombre: 'Fuerza',
      rutinas: [
        {
          nombre: 'Piernas',
          dosificaciones: [
            {
              ejercicioId: 1,
              orden: 1,
              seriesObjetivo: 3,
              repsMin: 8,
              repsMax: 10,
              rirObjetivo: 2,
            },
          ],
        },
        {
          nombre: 'Torso',
          dosificaciones: [
            {
              ejercicioId: 3,
              orden: 1,
              seriesObjetivo: 3,
              repsMin: 8,
              repsMax: 10,
              rirObjetivo: 2,
            },
          ],
        },
      ],
    });
    planId = (await planes.guardar(fuerza)).id;
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  const guardado = () => planes.planes.find((p) => p.id === planId)!;

  it('guarda el plan con el contenido nuevo y devuelve su id', async () => {
    const respuesta = await useCase.execute(LAURA_ID, planId, fuerza2());

    expect(respuesta).toEqual({ id: planId });
    expect(planes.planes).toHaveLength(1);
    expect(guardado().nombre).toBe('Fuerza 2');
    expect(guardado().indicaciones).toBe('Pausa de 3 minutos');
    expect(guardado().rutinas.map((r) => r.nombre)).toEqual(['Piernas']);
    const [sentadilla, pesoMuerto] = guardado().rutinas[0].dosificaciones;
    expect(sentadilla.seriesObjetivo).toBe(4);
    expect(pesoMuerto.ejercicioId).toBe(2);
  });

  it('se puede modificar si la asignación todavía no empezó', async () => {
    guardado().agregarAsignacion(
      JUAN_ID,
      Vigencia.crear('2026-11-01', '2026-11-30'),
    );

    await expect(useCase.execute(LAURA_ID, planId, fuerza2())).resolves.toEqual(
      { id: planId },
    );
  });

  it('E10: 422 si un deportista ya empezó la vigencia, y no cambia nada', async () => {
    guardado().agregarAsignacion(
      JUAN_ID,
      Vigencia.crear('2026-10-01', '2026-11-30'),
    );

    await expect(useCase.execute(LAURA_ID, planId, fuerza2())).rejects.toThrow(
      new DomainException('El plan ya empezó; no se puede modificar.'),
    );
    expect(guardado().nombre).toBe('Fuerza');
    expect(guardado().rutinas).toHaveLength(2);
  });

  it('E10: si el plan ya empezó, avisa eso aunque el cuerpo nuevo sea inválido', async () => {
    guardado().agregarAsignacion(
      JUAN_ID,
      Vigencia.crear('2026-10-01', '2026-11-30'),
    );
    const invalido = fuerza2();
    invalido.rutinas[0].dosificaciones[1].ejercicio_id = 1; // ejercicio repetido

    await expect(useCase.execute(LAURA_ID, planId, invalido)).rejects.toThrow(
      'El plan ya empezó; no se puede modificar.',
    );
  });

  it('solo el entrenador que armó el plan lo puede modificar (403)', async () => {
    await expect(useCase.execute(MARTIN_ID, planId, fuerza2())).rejects.toThrow(
      new ForbiddenException('El plan no es tuyo.'),
    );
    expect(guardado().nombre).toBe('Fuerza');
  });

  it('404 si el plan no existe', async () => {
    await expect(useCase.execute(LAURA_ID, 999, fuerza2())).rejects.toThrow(
      new NotFoundException('El plan no existe.'),
    );
  });

  it('404 si un ejercicio no está en el catálogo, y no cambia nada', async () => {
    const dto = fuerza2();
    dto.rutinas[0].dosificaciones[1].ejercicio_id = 999;

    await expect(useCase.execute(LAURA_ID, planId, dto)).rejects.toThrow(
      new NotFoundException('El ejercicio 999 no existe en el catálogo.'),
    );
    expect(guardado().nombre).toBe('Fuerza');
  });

  it.each([
    [
      'un ejercicio repetido en la rutina (RN15)',
      (dto: CrearPlanDto) => {
        dto.rutinas[0].dosificaciones[1].ejercicio_id = 1;
      },
      'El ejercicio no puede repetirse dentro de la rutina.',
    ],
    [
      'un rango de repeticiones invertido (RN15)',
      (dto: CrearPlanDto) => {
        dto.rutinas[0].dosificaciones[0].reps_min = 12;
      },
      'Las repeticiones mínimas no pueden ser mayores a las máximas.',
    ],
    [
      'una rutina sin ejercicios (RN10)',
      (dto: CrearPlanDto) => {
        dto.rutinas[0].dosificaciones = [];
      },
      'La rutina tiene que tener al menos un ejercicio.',
    ],
  ])(
    'el plan modificado cumple las mismas reglas que al crearlo: rechaza %s',
    async (_caso, romper, mensaje) => {
      const dto = fuerza2();
      romper(dto);

      await expect(useCase.execute(LAURA_ID, planId, dto)).rejects.toThrow(
        new DomainException(mensaje),
      );
      expect(guardado().nombre).toBe('Fuerza');
    },
  );
});
