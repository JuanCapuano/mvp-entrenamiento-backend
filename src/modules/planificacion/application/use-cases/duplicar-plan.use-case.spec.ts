import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PlanRepositoryEnMemoria } from '../../../../../test/repositorios-en-memoria/plan.repository-en-memoria';
import { PlanCreado } from '../../domain/events/plan-creado.event';
import { PlanFinder } from '../share/plan.finder';
import { PlanEntrenamientoFactory } from '../../domain/factories/plan-entrenamiento.factory';
import { Vigencia } from '../../domain/value-objects/vigencia.vo';
import { DuplicarPlanUseCase } from './duplicar-plan.use-case';

// Datos del Paso 10: Laura (1) armó Fuerza y se lo asignó a Juan (3); Martín (2) es otro entrenador
const LAURA_ID = 1;
const MARTIN_ID = 2;
const JUAN_ID = 3;

describe('DuplicarPlanUseCase (US-10)', () => {
  let planes: PlanRepositoryEnMemoria;
  let eventEmitter: { emit: jest.Mock };
  let useCase: DuplicarPlanUseCase;
  let fuerzaId: number;

  beforeEach(async () => {
    planes = new PlanRepositoryEnMemoria();
    eventEmitter = { emit: jest.fn() };
    useCase = new DuplicarPlanUseCase(
      planes,
      eventEmitter as unknown as EventEmitter2,
      new PlanFinder(planes),
    );

    const fuerza = PlanEntrenamientoFactory.crear(LAURA_ID, {
      nombre: 'Fuerza',
      indicaciones: 'Pausa de 2 minutos',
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
    fuerza.agregarAsignacion(
      JUAN_ID,
      Vigencia.crear('2026-10-01', '2026-11-30'),
    );
    fuerzaId = (await planes.guardar(fuerza)).id;
  });

  const plan = (id: number) => planes.planes.find((p) => p.id === id)!;

  it('E15: guarda un plan nuevo sin deportistas y devuelve su id', async () => {
    const respuesta = await useCase.execute(LAURA_ID, fuerzaId);

    expect(respuesta.id).not.toBe(fuerzaId);
    expect(planes.planes).toHaveLength(2);
    const copia = plan(respuesta.id);
    expect(copia.nombre).toBe('Fuerza (copia)');
    expect(copia.indicaciones).toBe('Pausa de 2 minutos');
    expect(copia.entrenadorId).toBe(LAURA_ID);
    expect(copia.asignaciones).toEqual([]);
    expect(copia.rutinas[0].dosificaciones[0].ejercicioId).toBe(1);
  });

  it('E15: el plan original y su deportista no cambian', async () => {
    await useCase.execute(LAURA_ID, fuerzaId);

    expect(plan(fuerzaId).nombre).toBe('Fuerza');
    expect(plan(fuerzaId).asignaciones.map((a) => a.deportistaId)).toEqual([
      JUAN_ID,
    ]);
  });

  it('se puede duplicar un plan que ya está en uso', async () => {
    // Fuerza está asignado a Juan desde el 01/10: duplicarlo es justamente para no tocarlo
    await expect(useCase.execute(LAURA_ID, fuerzaId)).resolves.toHaveProperty(
      'id',
    );
  });

  it('publica Plan creado con el id de la copia', async () => {
    const respuesta = await useCase.execute(LAURA_ID, fuerzaId);

    expect(eventEmitter.emit).toHaveBeenCalledTimes(1);
    const [nombre, evento] = eventEmitter.emit.mock.calls[0];
    expect(nombre).toBe('PlanCreado');
    expect(evento).toBeInstanceOf(PlanCreado);
    expect(evento.planId).toBe(respuesta.id);
    expect(evento.entrenadorId).toBe(LAURA_ID);
  });

  it('403 si el plan es de otro entrenador, y no crea nada', async () => {
    await expect(useCase.execute(MARTIN_ID, fuerzaId)).rejects.toThrow(
      new ForbiddenException('El plan no es tuyo.'),
    );
    expect(planes.planes).toHaveLength(1);
    expect(eventEmitter.emit).not.toHaveBeenCalled();
  });

  it('404 si el plan no existe', async () => {
    await expect(useCase.execute(LAURA_ID, 999)).rejects.toThrow(
      new NotFoundException('El plan no existe.'),
    );
    expect(planes.planes).toHaveLength(1);
  });
});
