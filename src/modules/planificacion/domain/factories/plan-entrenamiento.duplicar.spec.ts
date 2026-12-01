import { Vigencia } from '../value-objects/vigencia.vo';
import { PlanEntrenamientoFactory } from './plan-entrenamiento.factory';

// Datos del Paso 10: plan Fuerza de Laura (1), asignado a Juan (3) del 01/10 al 30/11
const LAURA_ID = 1;
const JUAN_ID = 3;

const dosis = (ejercicioId: number, orden: number, seriesObjetivo = 3) => ({
  ejercicioId,
  orden,
  seriesObjetivo,
  repsMin: 8,
  repsMax: 10,
  rirObjetivo: 2,
});

function planFuerza() {
  const plan = PlanEntrenamientoFactory.crear(LAURA_ID, {
    nombre: 'Fuerza',
    indicaciones: 'Pausa de 2 minutos',
    rutinas: [
      { nombre: 'Piernas', dosificaciones: [dosis(1, 1), dosis(2, 2, 4)] },
      { nombre: 'Torso', dosificaciones: [dosis(4, 1)] },
    ],
  });
  // Como si viniera de la base: con ids y una asignación
  plan.id = 7;
  plan.rutinas.forEach((rutina, i) => Object.assign(rutina, { id: 70 + i }));
  plan.agregarAsignacion(JUAN_ID, Vigencia.crear('2026-10-01', '2026-11-30'));
  return plan;
}

// Lo que importa comparar de un plan, sin ids
const contenido = (plan: ReturnType<typeof planFuerza>) => ({
  indicaciones: plan.indicaciones,
  rutinas: plan.rutinasOrdenadas().map((r) => ({
    nombre: r.nombre,
    dosificaciones: r.dosificacionesOrdenadas().map((d) => ({
      ejercicioId: d.ejercicioId,
      orden: d.orden,
      seriesObjetivo: d.seriesObjetivo,
      repsMin: d.rangoRepeticiones.minimo,
      repsMax: d.rangoRepeticiones.maximo,
      rirObjetivo: d.rirObjetivo,
    })),
  })),
});

describe('PlanEntrenamientoFactory.duplicar (US-10)', () => {
  it('la copia tiene las mismas rutinas, ejercicios, dosificación e indicaciones', () => {
    const original = planFuerza();

    const copia = PlanEntrenamientoFactory.duplicar(original);

    expect(contenido(copia)).toEqual(contenido(original));
  });

  it('E15: la copia es un plan nuevo, sin deportistas asignados', () => {
    const copia = PlanEntrenamientoFactory.duplicar(planFuerza());

    expect(copia.id).toBeUndefined();
    expect(copia.asignaciones).toEqual([]);
  });

  it('la copia es del mismo entrenador y se distingue por el nombre', () => {
    const copia = PlanEntrenamientoFactory.duplicar(planFuerza());

    expect(copia.entrenadorId).toBe(LAURA_ID);
    expect(copia.nombre).toBe('Fuerza (copia)');
  });

  it('la copia no comparte rutinas ni dosificaciones con el original', () => {
    const original = planFuerza();

    const copia = PlanEntrenamientoFactory.duplicar(original);

    copia.rutinas.forEach((rutina, i) => {
      expect(rutina.id).toBeUndefined();
      expect(rutina).not.toBe(original.rutinas[i]);
      rutina.dosificaciones.forEach((d, j) =>
        expect(d).not.toBe(original.rutinas[i].dosificaciones[j]),
      );
    });
  });

  it('E15: el plan original y sus deportistas no cambian', () => {
    const original = planFuerza();
    const antes = contenido(original);

    PlanEntrenamientoFactory.duplicar(original);

    expect(contenido(original)).toEqual(antes);
    expect(original.nombre).toBe('Fuerza');
    expect(original.id).toBe(7);
    expect(original.asignaciones.map((a) => a.deportistaId)).toEqual([JUAN_ID]);
  });

  it('respeta el orden de las rutinas y de los ejercicios aunque vengan desordenados de la base', () => {
    const original = planFuerza();
    original.rutinas.reverse();
    original.rutinas[1].dosificaciones.reverse();

    const copia = PlanEntrenamientoFactory.duplicar(original);

    expect(copia.rutinas.map((r) => r.nombre)).toEqual(['Piernas', 'Torso']);
    expect(copia.rutinas[0].dosificaciones.map((d) => d.ejercicioId)).toEqual([
      1, 2,
    ]);
  });

  it('sin indicaciones, la copia tampoco tiene', () => {
    const original = planFuerza();
    original.indicaciones = null;

    expect(PlanEntrenamientoFactory.duplicar(original).indicaciones).toBeNull();
  });
});
