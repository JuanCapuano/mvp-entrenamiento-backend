import {
  ForbiddenException,
  Inject,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { IUsuarioRepository } from '../../../gestion-usuario/usuario/domain/interfaces/usuario.repository-interface';
import { IUsuarioRepositoryToken } from '../../../gestion-usuario/usuario/domain/interfaces/usuario.repository-interface';
import type { IPlanRepository } from '../../../planificacion/domain/interfaces/plan.repository-interface';
import { IPlanRepositoryToken } from '../../../planificacion/domain/interfaces/plan.repository-interface';
import type { IEjercicioRepository } from '../../../catalogo/domain/interfaces/ejercicio.repository-interface';
import { IEjercicioRepositoryToken } from '../../../catalogo/domain/interfaces/ejercicio.repository-interface';
import { SesionEntrenamiento } from '../../domain/entities/sesion-entrenamiento.entity';
import type { ISesionEntrenamientoRepository } from '../../domain/interfaces/sesion-entrenamiento.repository-interface';
import { ISesionEntrenamientoRepositoryToken } from '../../domain/interfaces/sesion-entrenamiento.repository-interface';
import { CalculadoraCumplimiento } from '../../domain/services/calculadora-cumplimiento.service';
import { DetectorRecordPersonal } from '../../domain/services/detector-record-personal.service';
import { AsistenciaResponseDto } from '../../dto/asistencia-response.dto';
import { SesionDeHoyResponseDto } from '../../dto/sesion-de-hoy-response.dto';
import { SesionHistorialResponseDto } from '../../dto/sesion-historial-response.dto';
import { UltimasSeriesResponseDto } from '../../dto/ultimas-series-response.dto';
import { AsistenciaMapper } from '../../mappers/asistencia.mapper';
import { SesionDeHoyMapper } from '../../mappers/sesion-de-hoy.mapper';
import {
  SesionHistorialMapper,
  type RutinaDeLaSesion,
} from '../../mappers/sesion-historial.mapper';
import { UltimasSeriesMapper } from '../../mappers/ultimas-series.mapper';
import { FECHA_ACTUAL_REGISTRO } from '../use-cases/registrar-serie.use-case';
import { BuscarSesionesQuery } from './buscar-sesiones.query';

// QueryService: consultas de solo lectura que devuelven DTOs. No arma la consulta SQL: se la pide
// a los repositorios por su interfaz (la consulta vive en infraestructura) y convierte con los
// mappers. Lo que es de otros módulos (plan, catálogo, vínculo) se pide por la interfaz que
// exporta cada uno. Los cálculos los hacen los services de dominio (cumplimiento, récord).
@Injectable()
export class SesionesQueryService {
  constructor(
    @Inject(ISesionEntrenamientoRepositoryToken)
    private readonly repositorioSesiones: ISesionEntrenamientoRepository,

    // La fecha de hoy la pone el servidor; se inyecta para poder fijarla en los tests
    @Inject(FECHA_ACTUAL_REGISTRO)
    private readonly fechaActual: () => string,

    // Lo prescripto (rutinas, series objetivo) es de planificación
    @Inject(IPlanRepositoryToken)
    private readonly planes: IPlanRepository,

    // Nombre de cada ejercicio: es del catálogo
    @Inject(IEjercicioRepositoryToken)
    private readonly ejercicios: IEjercicioRepository,

    // US-12: el vínculo entrenador–deportista es de usuario
    @Inject(IUsuarioRepositoryToken)
    private readonly usuarios: IUsuarioRepository,

    private readonly calculadoraCumplimiento: CalculadoraCumplimiento,

    // US-20: marcar las series que fueron récord personal (RN9), con la misma regla que al registrar
    private readonly detectorRecord: DetectorRecordPersonal,
  ) {}

  // US-20 (CU10): sesiones del deportista de la más reciente a la más antigua, con la rutina,
  // las series agrupadas por ejercicio y el cumplimiento de la sesión y de cada ejercicio.
  // RN17: el deportista viene en el query (lo pone BuscarSesionesQueryFactory desde el token).
  async buscarSesiones(
    query: BuscarSesionesQuery,
  ): Promise<SesionHistorialResponseDto[]> {
    const sesiones = await this.repositorioSesiones.buscarSesiones(query);
    if (sesiones.length === 0) return [];

    const rutinas = await this.buscarRutinasDeLasSesiones(sesiones);
    const nombresEjercicios = await this.buscarNombresEjercicios([
      ...rutinas.values(),
    ]);
    const seriesRecord = await this.buscarSeriesRecord(
      query.deportistaId,
      sesiones,
    );

    return sesiones.map((sesion) =>
      SesionHistorialMapper.aDto(
        sesion,
        rutinas.get(sesion.rutinaId) ?? null,
        nombresEjercicios,
        this.calculadoraCumplimiento,
        seriesRecord,
      ),
    );
  }

  // US-16: series que el deportista lleva hoy en cada ejercicio de la rutina, frente a las
  // series objetivo, y el cumplimiento de la sesión. Si hoy no registró nada, 0 % y sin series.
  // RN17: el deportista sale del token y la rutina tiene que ser de su plan vigente (403 si no).
  async buscarSesionDeHoy(
    deportistaId: number,
    rutinaId: number,
  ): Promise<SesionDeHoyResponseDto> {
    const hoy = this.fechaActual();

    const dosificaciones =
      await this.planes.buscarDosificacionesDeRutinaVigente(
        deportistaId,
        rutinaId,
        hoy,
      );
    if (!dosificaciones) {
      throw new ForbiddenException('La rutina no es de tu plan vigente.');
    }

    const sesion = await this.repositorioSesiones.buscarDelDia(
      deportistaId,
      rutinaId,
      hoy,
    );
    const series = sesion?.series ?? [];

    return SesionDeHoyMapper.aDto(
      dosificaciones,
      series,
      this.calculadoraCumplimiento.calcularSesion(dosificaciones, series),
    );
  }

  // US-14 (CU9): series de la última sesión anterior a hoy en la que el deportista hizo el ejercicio.
  // Las de hoy no entran: el front las muestra aparte, con la sesión del día.
  // RN17: el deportista sale del token, así que solo ve lo suyo.
  async buscarUltimasSeries(
    deportistaId: number,
    ejercicioId: number,
  ): Promise<UltimasSeriesResponseDto> {
    const ultima =
      await this.repositorioSesiones.buscarUltimaSesionConEjercicio(
        deportistaId,
        ejercicioId,
        this.fechaActual(),
      );
    if (!ultima) return UltimasSeriesMapper.sinHistorial();

    return UltimasSeriesMapper.aDto(
      ultima.fecha,
      ultima.series.filter((serie) => serie.ejercicioId === ejercicioId),
    );
  }

  // US-12 (CU14): asistencia de un deportista para su entrenador. Por sesión: fecha, rutina y
  // cumplimiento, de la más reciente a la más antigua. RN17: sin pesos ni repeticiones, y solo
  // de deportistas vinculados con el entrenador del token.
  // El query lo arma BuscarAsistenciaQueryFactory: son las mismas sesiones que ve el deportista.
  async buscarAsistencia(
    entrenadorId: number,
    query: BuscarSesionesQuery,
  ): Promise<AsistenciaResponseDto[]> {
    if (query.desde && query.hasta && query.desde > query.hasta) {
      throw new UnprocessableEntityException(
        'La fecha desde no puede ser posterior a la fecha hasta.',
      );
    }

    // Un deportista inexistente responde igual que uno no vinculado: no revela qué ids existen
    const deportista = await this.usuarios.buscarPorId(query.deportistaId);
    if (!deportista?.estaVinculadoCon(entrenadorId)) {
      throw new ForbiddenException('El deportista no está vinculado con vos.');
    }

    const sesiones = await this.repositorioSesiones.buscarSesiones(query);
    if (sesiones.length === 0) return [];

    // Rutina (nombre y series objetivo) de cada sesión, aunque sea de un plan que ya terminó.
    // RN13 garantiza que esas dosificaciones no cambiaron desde la sesión.
    const rutinas = await this.buscarRutinasDeLasSesiones(sesiones);

    return sesiones.map((sesion) => {
      const rutina = rutinas.get(sesion.rutinaId);
      // Mismo cálculo que la sesión de hoy (US-16): series registradas frente a objetivo, tope 100 %
      const cumplimiento = this.calculadoraCumplimiento.calcularSesion(
        rutina?.dosificaciones ?? [],
        sesion.series,
      );
      return AsistenciaMapper.aDto(sesion, rutina?.nombre ?? '', cumplimiento);
    });
  }

  // Ids de las series que fueron récord personal cuando se registraron (RN9, lo decide
  // DetectorRecordPersonal). Se mira todo el historial de cada ejercicio, no solo el rango pedido:
  // una serie del rango puede haber superado una marca de antes.
  private async buscarSeriesRecord(
    deportistaId: number,
    sesiones: SesionEntrenamiento[],
  ): Promise<Set<number>> {
    const ejercicioIds = [
      ...new Set(
        sesiones.flatMap((sesion) =>
          sesion.series.map((serie) => serie.ejercicioId),
        ),
      ),
    ];
    const historiales = await Promise.all(
      ejercicioIds.map((ejercicioId) =>
        this.repositorioSesiones.buscarSeriesDelEjercicio(
          deportistaId,
          ejercicioId,
        ),
      ),
    );

    return this.detectorRecord.seriesRecord(historiales.flat());
  }

  // Rutina (nombre y dosificaciones) de cada sesión, por id de rutina. Puede ser de un plan que
  // ya no está vigente, así que se busca por el plan de la sesión (un pedido por plan).
  private async buscarRutinasDeLasSesiones(
    sesiones: SesionEntrenamiento[],
  ): Promise<Map<number, RutinaDeLaSesion>> {
    const planIds = [...new Set(sesiones.map((sesion) => sesion.planId))];
    const planes = await Promise.all(
      planIds.map((planId) => this.planes.buscarPorId(planId)),
    );

    const rutinas = new Map<number, RutinaDeLaSesion>();
    for (const rutina of planes.flatMap((plan) => plan?.rutinas ?? [])) {
      rutinas.set(rutina.id, {
        nombre: rutina.nombre,
        dosificaciones: rutina.dosificacionesOrdenadas(),
      });
    }
    return rutinas;
  }

  // ejercicioId → nombre, en una sola consulta al catálogo
  private async buscarNombresEjercicios(
    rutinas: RutinaDeLaSesion[],
  ): Promise<Map<number, string>> {
    const ids = [
      ...new Set(
        rutinas.flatMap((rutina) =>
          rutina.dosificaciones.map((d) => d.ejercicioId),
        ),
      ),
    ];
    const ejercicios = await this.ejercicios.buscarPorIds(ids);

    return new Map(
      ejercicios.map((ejercicio) => [ejercicio.id, ejercicio.nombre]),
    );
  }
}
