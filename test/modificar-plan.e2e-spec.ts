import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource, In } from 'typeorm';
import { AppModule } from '../src/app.module';
import { GlobalExceptionFilter } from '../src/modules/common/filters/global-exception.filters';
import { fechaActual } from '../src/modules/common/helpers/fecha-actual.helper';
import { Usuario } from '../src/modules/gestion-usuario/usuario/domain/entities/usuario.entity';
import { PlanEntrenamiento } from '../src/modules/planificacion/domain/entities/plan-entrenamiento.entity';
import { Rutina } from '../src/modules/planificacion/domain/entities/rutina.entity';
import { Dosificacion } from '../src/modules/planificacion/domain/value-objects/dosificacion.vo';

// US-09: PUT /api/planes/{id} contra la app real y MySQL (antes: levantar la base).
// El test crea sus propios usuarios y planes con emails únicos y los borra al terminar.
// "Hoy" lo pone el servidor: las vigencias se calculan desde la misma fecha.

const sufijo = Date.now();
const CONTRASENA = 'demo1234';
const LAURA = {
  nombre: 'Laura Gómez',
  email: `laura.modificar.${sufijo}@e2e.test`,
  rol: 'ENTRENADOR',
};
const MARTIN = {
  nombre: 'Martín Díaz',
  email: `martin.modificar.${sufijo}@e2e.test`,
  rol: 'ENTRENADOR',
};
const JUAN = {
  nombre: 'Juan Pérez',
  email: `juan.modificar.${sufijo}@e2e.test`,
  rol: 'DEPORTISTA',
};

// Suma días a una fecha 'YYYY-MM-DD'
function sumarDias(fecha: string, dias: number): string {
  const d = new Date(`${fecha}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

describe('PUT /api/planes/:id (US-09)', () => {
  let app: INestApplication;
  let tokenLaura: string;
  let tokenMartin: string;
  let tokenJuan: string;
  let juanId: number;
  let ejercicios: number[];
  const planesCreados: number[] = [];
  const hoy = fechaActual();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    // Misma configuración que main.ts
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
        errorHttpStatusCode: 422,
      }),
    );
    app.useGlobalFilters(new GlobalExceptionFilter());
    app.setGlobalPrefix('api');
    await app.init();

    for (const usuario of [LAURA, MARTIN, JUAN]) {
      await http()
        .post('/api/auth/register')
        .send({ ...usuario, contrasena: CONTRASENA })
        .expect(201);
    }
    tokenLaura = (await ingresar(LAURA.email)).access_token;
    tokenMartin = (await ingresar(MARTIN.email)).access_token;
    const juan = await ingresar(JUAN.email);
    tokenJuan = juan.access_token;
    juanId = juan.usuario.id;

    await http()
      .post('/api/deportistas')
      .set(con(tokenLaura))
      .send({ email: JUAN.email })
      .expect(201);

    const catalogo = await http()
      .get('/api/ejercicios')
      .set(con(tokenLaura))
      .expect(200);
    ejercicios = catalogo.body.slice(0, 4).map((e: { id: number }) => e.id);
  }, 30000);

  // La limpieza va directo a las tablas: las interfaces de los repositorios no tienen "borrar"
  afterAll(async () => {
    const dataSource = app.get(DataSource);
    if (planesCreados.length) {
      await dataSource
        .getRepository(PlanEntrenamiento)
        .delete({ id: In(planesCreados) });
    }
    await dataSource.getRepository(Usuario).delete({
      email: In([LAURA.email, MARTIN.email, JUAN.email]),
    });
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const con = (token: string) => ({ Authorization: `Bearer ${token}` });

  async function ingresar(email: string) {
    const respuesta = await http()
      .post('/api/auth/login')
      .send({ email, contrasena: CONTRASENA })
      .expect(200);
    return respuesta.body as {
      access_token: string;
      usuario: { id: number };
    };
  }

  const dosificacion = (ejercicioId: number, orden: number, series = 3) => ({
    ejercicio_id: ejercicioId,
    orden,
    series_objetivo: series,
    reps_min: 8,
    reps_max: 10,
    rir_objetivo: 2,
  });

  // Plan Fuerza del Paso 10: Piernas y Torso
  const cuerpoFuerza = () => ({
    nombre: 'Fuerza',
    indicaciones: 'Pausa de 2 minutos',
    rutinas: [
      {
        nombre: 'Piernas',
        dosificaciones: [
          dosificacion(ejercicios[0], 1),
          dosificacion(ejercicios[1], 2),
        ],
      },
      { nombre: 'Torso', dosificaciones: [dosificacion(ejercicios[2], 1)] },
    ],
  });

  // Lo que manda el entrenador al modificarlo
  const cuerpoFuerza2 = () => ({
    nombre: 'Fuerza 2',
    indicaciones: 'Pausa de 3 minutos',
    rutinas: [
      {
        nombre: 'Piernas pesadas',
        dosificaciones: [
          dosificacion(ejercicios[1], 1, 4),
          dosificacion(ejercicios[3], 2),
        ],
      },
    ],
  });

  async function crearPlan(): Promise<number> {
    const respuesta = await http()
      .post('/api/planes')
      .set(con(tokenLaura))
      .send(cuerpoFuerza())
      .expect(201);
    planesCreados.push(respuesta.body.id);
    return respuesta.body.id;
  }

  function asignar(planId: number, desde: string, hasta: string) {
    return http()
      .post(`/api/planes/${planId}/asignaciones`)
      .set(con(tokenLaura))
      .send({
        deportista_id: juanId,
        vigencia_desde: desde,
        vigencia_hasta: hasta,
      })
      .expect(201);
  }

  // Las asignaciones de Juan no se pueden superponer (RN11): se borran entre casos
  async function desasignarJuan() {
    await app
      .get(DataSource)
      .query('DELETE FROM asignacion WHERE deportista_id = ?', [juanId]);
  }

  beforeEach(desasignarJuan);

  function modificar(token: string, planId: number | string, cuerpo: object) {
    return http().put(`/api/planes/${planId}`).set(con(token)).send(cuerpo);
  }

  function detalle(planId: number) {
    return http().get(`/api/planes/${planId}`).set(con(tokenLaura)).expect(200);
  }

  it('200: reemplaza nombre, indicaciones, rutinas y dosificaciones', async () => {
    const planId = await crearPlan();

    const respuesta = await modificar(
      tokenLaura,
      planId,
      cuerpoFuerza2(),
    ).expect(200);

    expect(respuesta.body).toEqual({ id: planId });
    const plan = (await detalle(planId)).body;
    expect(plan.nombre).toBe('Fuerza 2');
    expect(plan.indicaciones).toBe('Pausa de 3 minutos');
    expect(plan.rutinas).toHaveLength(1);
    expect(plan.rutinas[0].nombre).toBe('Piernas pesadas');
    expect(
      plan.rutinas[0].dosificaciones.map(
        (d: { ejercicio_id: number; series_objetivo: number }) => [
          d.ejercicio_id,
          d.series_objetivo,
        ],
      ),
    ).toEqual([
      [ejercicios[1], 4],
      [ejercicios[3], 3],
    ]);
  });

  it('las rutinas y dosificaciones viejas se borran de la base, no quedan sueltas', async () => {
    const planId = await crearPlan();
    const dataSource = app.get(DataSource);
    const rutinasViejas = (await detalle(planId)).body.rutinas.map(
      (r: { id: number }) => r.id,
    );

    await modificar(tokenLaura, planId, cuerpoFuerza2()).expect(200);

    expect(
      await dataSource.getRepository(Rutina).countBy({ id: In(rutinasViejas) }),
    ).toBe(0);
    expect(
      await dataSource.getRepository(Rutina).countBy({ plan: { id: planId } }),
    ).toBe(1);
    expect(
      await dataSource
        .getRepository(Dosificacion)
        .countBy({ rutina: { id: In(rutinasViejas) } }),
    ).toBe(0);
  });

  it('200 si el plan está asignado pero la vigencia todavía no empezó', async () => {
    const planId = await crearPlan();
    await asignar(planId, sumarDias(hoy, 1), sumarDias(hoy, 30));

    await modificar(tokenLaura, planId, cuerpoFuerza2()).expect(200);
  });

  it('modificarlo no le quita el plan a los deportistas asignados', async () => {
    const planId = await crearPlan();
    await asignar(planId, sumarDias(hoy, 1), sumarDias(hoy, 30));

    await modificar(tokenLaura, planId, cuerpoFuerza2()).expect(200);

    const asignaciones = await app
      .get(DataSource)
      .query('SELECT plan_id FROM asignacion WHERE deportista_id = ?', [
        juanId,
      ]);
    expect(asignaciones).toEqual([{ plan_id: planId }]);
  });

  it('E10: 422 si un deportista ya empezó la vigencia, y no cambia nada', async () => {
    const planId = await crearPlan();
    await asignar(planId, hoy, sumarDias(hoy, 30));

    const respuesta = await modificar(
      tokenLaura,
      planId,
      cuerpoFuerza2(),
    ).expect(422);

    expect(respuesta.body).toEqual({
      error: 'El plan ya empezó; no se puede modificar.',
    });
    const plan = (await detalle(planId)).body;
    expect(plan.nombre).toBe('Fuerza');
    expect(plan.rutinas).toHaveLength(2);
  });

  it('403 si el plan es de otro entrenador, y no cambia nada', async () => {
    const planId = await crearPlan();

    const respuesta = await modificar(
      tokenMartin,
      planId,
      cuerpoFuerza2(),
    ).expect(403);

    expect(respuesta.body).toEqual({ error: 'El plan no es tuyo.' });
    expect((await detalle(planId)).body.nombre).toBe('Fuerza');
  });

  it('404 si el plan no existe', async () => {
    const respuesta = await modificar(
      tokenLaura,
      2147483000,
      cuerpoFuerza2(),
    ).expect(404);

    expect(respuesta.body).toEqual({ error: 'El plan no existe.' });
  });

  it('404 si un ejercicio no está en el catálogo, y no cambia nada', async () => {
    const planId = await crearPlan();
    const cuerpo = cuerpoFuerza2();
    cuerpo.rutinas[0].dosificaciones[1].ejercicio_id = 2147483000;

    await modificar(tokenLaura, planId, cuerpo).expect(404);

    expect((await detalle(planId)).body.nombre).toBe('Fuerza');
  });

  it.each([
    [
      'un ejercicio repetido en la rutina',
      (c: ReturnType<typeof cuerpoFuerza2>) => {
        c.rutinas[0].dosificaciones[1].ejercicio_id =
          c.rutinas[0].dosificaciones[0].ejercicio_id;
      },
      'El ejercicio no puede repetirse dentro de la rutina.',
    ],
    [
      'repeticiones mínimas mayores a las máximas',
      (c: ReturnType<typeof cuerpoFuerza2>) => {
        c.rutinas[0].dosificaciones[0].reps_min = 12;
      },
      'Las repeticiones mínimas no pueden ser mayores a las máximas.',
    ],
  ])(
    '422 con el mismo mensaje que al crear: %s',
    async (_caso, romper, mensaje) => {
      const planId = await crearPlan();
      const cuerpo = cuerpoFuerza2();
      romper(cuerpo);

      const respuesta = await modificar(tokenLaura, planId, cuerpo).expect(422);

      expect(respuesta.body).toEqual({ error: mensaje });
      expect((await detalle(planId)).body.nombre).toBe('Fuerza');
    },
  );

  it('422 si el cuerpo no tiene rutinas', async () => {
    const planId = await crearPlan();

    await modificar(tokenLaura, planId, {
      nombre: 'Fuerza 2',
      rutinas: [],
    }).expect(422);
  });

  it('E13: 401 sin token', async () => {
    await http().put('/api/planes/1').send(cuerpoFuerza2()).expect(401);
  });

  it('403 si lo pide un deportista', async () => {
    const planId = await crearPlan();

    await modificar(tokenJuan, planId, cuerpoFuerza2()).expect(403);
  });
});
