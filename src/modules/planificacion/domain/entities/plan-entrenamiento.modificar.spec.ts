import { DomainException } from '../../../common/exceptions/domain-exceptions';
import { Dosificacion } from '../value-objects/dosificacion.vo';
import { RangoRepeticiones } from '../value-objects/rango-repeticiones.vo';
import { Vigencia } from '../value-objects/vigencia.vo';
import { PlanEntrenamiento } from './plan-entrenamiento.entity';
import { Rutina } from './rutina.entity';

// Datos del Paso 10: hoy es 21/10; plan Fuerza de Laura (1)
const LAURA_ID = 1;
const JUAN_ID = 3;
const SOFIA_ID = 4;
const HOY = '2026-10-21';

const rutina = (nombre: string, ejercicioId = 1) =>
  Rutina.crear(nombre, [
    Dosificacion.crear(ejercicioId, 1, 3, RangoRepeticiones.crear(8, 10), 2),
  ]);

const planFuerza = () =>
  PlanEntrenamiento.crear(LAURA_ID, 'Fuerza', 'Pausa de 2 minutos', [
    rutina('Piernas'),
    rutina('Torso', 4),
  ]);

describe('PlanEntrenamiento.modificar (US-09, RN13)', () => {
  it('reemplaza el nombre, las indicaciones y las rutinas', () => {
    const plan = planFuerza();

    plan.modificar(
      'Fuerza 2',
      'Pausa de 3 minutos',
      [rutina('Piernas'), rutina('Torso', 4), rutina('Hombros', 6)],
      HOY,
    );

    expect(plan.nombre).toBe('Fuerza 2');
    expect(plan.indicaciones).toBe('Pausa de 3 minutos');
    expect(plan.rutinas.map((r) => r.nombre)).toEqual([
      'Piernas',
      'Torso',
      'Hombros',
    ]);
  });

  it('las rutinas nuevas quedan en el orden en que llegan', () => {
    const plan = planFuerza();

    plan.modificar(
      'Fuerza',
      null,
      [rutina('Torso', 4), rutina('Piernas')],
      HOY,
    );

    expect(plan.rutinas.map((r) => [r.nombre, r.orden])).toEqual([
      ['Torso', 1],
      ['Piernas', 2],
    ]);
  });

  it('se puede modificar un plan sin asignar', () => {
    expect(() =>
      planFuerza().modificar('Fuerza', null, [rutina('Piernas')], HOY),
    ).not.toThrow();
  });

  it('se puede modificar si la vigencia de todos los deportistas todavía no empezó', () => {
    const plan = planFuerza();
    plan.agregarAsignacion(JUAN_ID, Vigencia.crear('2026-10-22', '2026-11-30'));

    expect(() =>
      plan.modificar('Fuerza', null, [rutina('Piernas')], HOY),
    ).not.toThrow();
  });

  it.each([
    ['empezó antes', '2026-10-01'],
    ['empieza hoy', HOY],
  ])(
    'E10: no se puede modificar si la vigencia de un deportista %s, y no cambia nada',
    (_caso, desde) => {
      const plan = planFuerza();
      plan.agregarAsignacion(JUAN_ID, Vigencia.crear(desde, '2026-11-30'));

      expect(() =>
        plan.modificar('Fuerza 2', null, [rutina('Piernas')], HOY),
      ).toThrow(
        new DomainException('El plan ya empezó; no se puede modificar.'),
      );
      expect(plan.nombre).toBe('Fuerza');
      expect(plan.rutinas).toHaveLength(2);
    },
  );

  it('alcanza con que un solo deportista haya empezado', () => {
    const plan = planFuerza();
    plan.agregarAsignacion(JUAN_ID, Vigencia.crear('2026-11-01', '2026-11-30'));
    plan.agregarAsignacion(
      SOFIA_ID,
      Vigencia.crear('2026-10-15', '2026-12-15'),
    );

    expect(plan.yaEmpezo(HOY)).toBe(true);
  });

  it('si la vigencia ya terminó, el plan sigue contando como empezado', () => {
    const plan = planFuerza();
    plan.agregarAsignacion(JUAN_ID, Vigencia.crear('2026-09-01', '2026-09-30'));

    expect(plan.yaEmpezo(HOY)).toBe(true);
  });

  describe('el plan modificado cumple las mismas reglas que al crearlo (RN10)', () => {
    it.each([
      [
        'sin nombre',
        '',
        [rutina('Piernas')],
        'El plan tiene que tener un nombre.',
      ],
      [
        'sin rutinas',
        'Fuerza',
        [],
        'El plan tiene que tener al menos una rutina.',
      ],
      [
        'con más de 7 rutinas',
        'Fuerza',
        Array.from({ length: 8 }, (_, i) => rutina(`R${i + 1}`)),
        'El plan puede tener hasta 7 rutinas.',
      ],
    ])(
      'rechaza un plan %s y no cambia nada',
      (_caso, nombre, rutinas, mensaje) => {
        const plan = planFuerza();

        expect(() => plan.modificar(nombre, null, rutinas, HOY)).toThrow(
          new DomainException(mensaje),
        );
        expect(plan.nombre).toBe('Fuerza');
        expect(plan.rutinas.map((r) => r.nombre)).toEqual(['Piernas', 'Torso']);
      },
    );
  });

  it('las indicaciones vacías quedan como null', () => {
    const plan = planFuerza();

    plan.modificar('Fuerza', '   ', [rutina('Piernas')], HOY);

    expect(plan.indicaciones).toBeNull();
  });

  it('modificar no toca las asignaciones', () => {
    const plan = planFuerza();
    plan.agregarAsignacion(JUAN_ID, Vigencia.crear('2026-11-01', '2026-11-30'));

    plan.modificar('Fuerza 2', null, [rutina('Piernas')], HOY);

    expect(plan.asignaciones.map((a) => a.deportistaId)).toEqual([JUAN_ID]);
  });
});
