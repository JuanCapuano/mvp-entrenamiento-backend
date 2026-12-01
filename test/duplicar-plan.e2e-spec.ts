import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource, In } from 'typeorm';
import { AppModule } from '../src/app.module';
import { GlobalExceptionFilter } from '../src/modules/common/filters/global-exception.filters';
import { fechaActual } from '../src/modules/common/helpers/fecha-actual.helper';
import { Usuario } from '../src/modules/gestion-usuario/usuario/domain/entities/usuario.entity';
import { PlanEntrenamiento } from '../src/modules/planificacion/domain/entities/plan-entrenamiento.entity';

// US-10: POST /api/planes/{id}/duplicado contra la app real y MySQL (antes: levantar la base).
// El test crea sus propios usuarios y planes con emails únicos y los borra al terminar.

const sufijo = Date.now();
const CONTRASENA = 'demo1234';
const LAURA = {
  nombre: 'Laura Gómez',
  email: `laura.duplicar.${sufijo}@e2e.test`,
  rol: 'ENTRENADOR',
};
const MARTIN = {
  nombre: 'Martín Díaz',
  email: `martin.duplicar.${sufijo}@e2e.test`,
  rol: 'ENTRENADOR',
};
const JUAN = {
  nombre: 'Juan Pérez',
  email: `juan.duplicar.${sufijo}@e2e.test`,
  rol: 'DEPORTISTA',
};

describe('POST /api/planes/:id/duplicado (US-10)', () => {
  let app: INestApplication;
  let tokenLaura: string;
  let tokenMartin: string;
  let tokenJuan: string;
  let juanId: number;
  let fuerzaId: number;
  let ejercicios: number[];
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
    ejercicios = catalogo.body.slice(0, 3).map((e: { id: number }) => e.id);

    // E15: plan Fuerza asignado a Juan, ya en uso
    const plan = await http()
      .post('/api/planes')
      .set(con(tokenLaura))
      .send({
        nombre: 'Fuerza',
        indicaciones: 'Pausa de 2 minutos',
        rutinas: [
          {
            nombre: 'Piernas',
            dosificaciones: [
              dosificacion(ejercicios[0], 1),
              dosificacion(ejercicios[1], 2, 4),
            ],
          },
          { nombre: 'Torso', dosificaciones: [dosificacion(ejercicios[2], 1)] },
        ],
      })
      .expect(201);
    fuerzaId = plan.body.id;

    await http()
      .post(`/api/planes/${fuerzaId}/asignaciones`)
      .set(con(tokenLaura))
      .send({ deportista_id: juanId, vigencia_desde: hoy, vigencia_hasta: hoy })
      .expect(201);
  }, 30000);

  // La limpieza va directo a las tablas: las interfaces de los repositorios no tienen "borrar"
  afterAll(async () => {
    const dataSource = app.get(DataSource);
    const usuarios = await dataSource
      .getRepository(Usuario)
      .findBy({ email: In([LAURA.email, MARTIN.email, JUAN.email]) });
    await dataSource
      .getRepository(PlanEntrenamiento)
      .delete({ entrenadorId: In(usuarios.map((u) => u.id)) });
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

  function dosificacion(ejercicioId: number, orden: number, series = 3) {
    return {
      ejercicio_id: ejercicioId,
      orden,
      series_objetivo: series,
      reps_min: 8,
      reps_max: 10,
      rir_objetivo: 2,
    };
  }

  function duplicar(token: string, planId: number | string) {
    return http().post(`/api/planes/${planId}/duplicado`).set(con(token));
  }

  function detalle(planId: number) {
    return http().get(`/api/planes/${planId}`).set(con(tokenLaura)).expect(200);
  }

  // El detalle sin los ids de rutina, para comparar contenido
  const sinIds = (plan: {
    indicaciones: string;
    rutinas: { nombre: string; dosificaciones: unknown[] }[];
  }) => ({
    indicaciones: plan.indicaciones,
    rutinas: plan.rutinas.map((r) => ({
      nombre: r.nombre,
      dosificaciones: r.dosificaciones,
    })),
  });

  it('E15: 201 y un plan nuevo con las mismas rutinas, ejercicios, dosificación e indicaciones', async () => {
    const respuesta = await duplicar(tokenLaura, fuerzaId).expect(201);

    expect(respuesta.body).toEqual({ id: expect.any(Number) });
    const copiaId = respuesta.body.id;
    expect(copiaId).not.toBe(fuerzaId);

    const original = (await detalle(fuerzaId)).body;
    const copia = (await detalle(copiaId)).body;
    expect(copia.nombre).toBe('Fuerza (copia)');
    expect(sinIds(copia)).toEqual(sinIds(original));
    // Rutinas nuevas, no las mismas filas
    const idsOriginal = original.rutinas.map((r: { id: number }) => r.id);
    copia.rutinas.forEach((r: { id: number }) =>
      expect(idsOriginal).not.toContain(r.id),
    );
  });

  it('E15: la copia no tiene deportistas y el original sigue asignado a Juan', async () => {
    const copiaId = (await duplicar(tokenLaura, fuerzaId).expect(201)).body.id;

    const asignaciones = await app
      .get(DataSource)
      .query('SELECT plan_id FROM asignacion WHERE plan_id IN (?, ?)', [
        fuerzaId,
        copiaId,
      ]);
    expect(asignaciones).toEqual([{ plan_id: fuerzaId }]);
  });

  it('E15: el plan Fuerza no cambia', async () => {
    const antes = (await detalle(fuerzaId)).body;

    await duplicar(tokenLaura, fuerzaId).expect(201);

    expect((await detalle(fuerzaId)).body).toEqual(antes);
  });

  it('la copia aparece en la lista de planes del entrenador', async () => {
    const copiaId = (await duplicar(tokenLaura, fuerzaId).expect(201)).body.id;

    const lista = await http()
      .get('/api/planes')
      .set(con(tokenLaura))
      .expect(200);

    expect(lista.body.map((p: { id: number }) => p.id)).toContain(copiaId);
  });

  it('403 si el plan es de otro entrenador', async () => {
    const respuesta = await duplicar(tokenMartin, fuerzaId).expect(403);

    expect(respuesta.body).toEqual({ error: 'El plan no es tuyo.' });
  });

  it('404 si el plan no existe', async () => {
    const respuesta = await duplicar(tokenLaura, 2147483000).expect(404);

    expect(respuesta.body).toEqual({ error: 'El plan no existe.' });
  });

  it('E13: 401 sin token', async () => {
    await http().post(`/api/planes/${fuerzaId}/duplicado`).expect(401);
  });

  it('403 si lo pide un deportista', async () => {
    await duplicar(tokenJuan, fuerzaId).expect(403);
  });
});
