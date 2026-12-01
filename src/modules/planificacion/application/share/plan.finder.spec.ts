import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PlanRepositoryEnMemoria } from '../../../../../test/repositorios-en-memoria/plan.repository-en-memoria';
import { PlanEntrenamientoFactory } from '../../domain/factories/plan-entrenamiento.factory';
import { PlanFinder } from './plan.finder';

// Datos del Paso 10: Laura (1) armó el plan Fuerza; Martín (2) es otro entrenador
const LAURA_ID = 1;
const MARTIN_ID = 2;

describe('PlanFinder', () => {
  let planes: PlanRepositoryEnMemoria;
  let finder: PlanFinder;
  let fuerzaId: number;

  beforeEach(async () => {
    planes = new PlanRepositoryEnMemoria();
    finder = new PlanFinder(planes);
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
      ],
    });
    fuerzaId = (await planes.guardar(fuerza)).id;
  });

  it('devuelve el plan si existe', async () => {
    const plan = await finder.obtenerOrThrow(fuerzaId);

    expect(plan.nombre).toBe('Fuerza');
  });

  it('404 si el plan no existe', async () => {
    await expect(finder.obtenerOrThrow(999)).rejects.toThrow(
      new NotFoundException('El plan no existe.'),
    );
  });

  it('devuelve el plan si es del entrenador', async () => {
    const plan = await finder.obtenerDelEntrenadorOrThrow(fuerzaId, LAURA_ID);

    expect(plan.id).toBe(fuerzaId);
  });

  it('403 si el plan es de otro entrenador (RN17)', async () => {
    await expect(
      finder.obtenerDelEntrenadorOrThrow(fuerzaId, MARTIN_ID),
    ).rejects.toThrow(new ForbiddenException('El plan no es tuyo.'));
  });

  it('404 antes que 403: un plan inexistente no revela de quién sería', async () => {
    await expect(
      finder.obtenerDelEntrenadorOrThrow(999, MARTIN_ID),
    ).rejects.toThrow(NotFoundException);
  });
});
