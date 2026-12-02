import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import type { IEjercicioRepository } from '../../../catalogo/domain/interfaces/ejercicio.repository-interface';
import { IEjercicioRepositoryToken } from '../../../catalogo/domain/interfaces/ejercicio.repository-interface';
import type { IUsuarioRepository } from '../../../gestion-usuario/usuario/domain/interfaces/usuario.repository-interface';
import { IUsuarioRepositoryToken } from '../../../gestion-usuario/usuario/domain/interfaces/usuario.repository-interface';
import type { ISesionEntrenamientoRepository } from '../../domain/interfaces/sesion-entrenamiento.repository-interface';
import { ISesionEntrenamientoRepositoryToken } from '../../domain/interfaces/sesion-entrenamiento.repository-interface';
import { CalculadoraProgreso } from '../../domain/services/calculadora-progreso.service';
import type { ProgresoDelEjercicio } from '../../domain/services/calculadora-progreso.service';
import type {
  EjercicioConProgresoResponseDto,
  PesoMaximoPorFechaResponseDto,
  ProgresoResponseDto,
} from '../../dto/progreso-response.dto';
import { ProgresoMapper } from '../../mappers/progreso.mapper';

// QueryService del progreso (US-19): consultas de solo lectura que devuelven DTOs. No arma la
// consulta SQL: se la pide al repositorio por su interfaz (la consulta vive en infraestructura).
// Los cálculos (récord, 1RM, volumen) los decide el service de dominio CalculadoraProgreso.
// RN17: el deportista sale del token, así que solo ve lo suyo.
@Injectable()
export class ProgresoQueryService {
  constructor(
    @Inject(ISesionEntrenamientoRepositoryToken)
    private readonly repositorioSesiones: ISesionEntrenamientoRepository,

    // Nombre de cada ejercicio: es del catálogo
    @Inject(IEjercicioRepositoryToken)
    private readonly ejercicios: IEjercicioRepository,

    // US-23: el vínculo entrenador–deportista es de usuario
    @Inject(IUsuarioRepositoryToken)
    private readonly usuarios: IUsuarioRepository,

    private readonly calculadoraProgreso: CalculadoraProgreso,
  ) {}

  // CU11: por fecha, peso máximo, 1RM estimado, mejor serie y volumen; y el récord personal.
  // Incluye todas las sesiones del ejercicio, aunque sean de planes distintos.
  async buscarProgreso(
    deportistaId: number,
    ejercicioId: number,
  ): Promise<ProgresoResponseDto> {
    return ProgresoMapper.aDto(
      await this.calcularProgreso(deportistaId, ejercicioId),
    );
  }

  // US-23 (CU19): el peso máximo por sesión de un deportista en un ejercicio, para que su entrenador
  // decida la carga al armar el plan. Es el mismo progreso que ve el deportista (US-19), recortado.
  // RN17: solo de deportistas vinculados, y sin récord, 1RM, mejor serie ni volumen.
  async buscarPesoMaximoDelDeportista(
    entrenadorId: number,
    deportistaId: number,
    ejercicioId: number,
  ): Promise<PesoMaximoPorFechaResponseDto[]> {
    // Un deportista inexistente responde igual que uno no vinculado: no revela qué ids existen
    const deportista = await this.usuarios.buscarPorId(deportistaId);
    if (!deportista?.estaVinculadoCon(entrenadorId)) {
      throw new ForbiddenException('El deportista no está vinculado con vos.');
    }

    return ProgresoMapper.aPesoMaximoDto(
      await this.calcularProgreso(deportistaId, ejercicioId),
    );
  }

  // CU23: los ejercicios que el deportista registró alguna vez, para elegir cuál ver, por nombre
  async buscarEjerciciosConProgreso(
    deportistaId: number,
  ): Promise<EjercicioConProgresoResponseDto[]> {
    const ids =
      await this.repositorioSesiones.buscarEjerciciosRegistrados(deportistaId);
    const ejercicios = await this.ejercicios.buscarPorIds(ids);

    return ejercicios
      .map((ejercicio) => ({ id: ejercicio.id, nombre: ejercicio.nombre }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }

  // Todas las series del deportista en el ejercicio, aunque sean de planes distintos, y lo que
  // calcula CalculadoraProgreso con ellas. Lo comparten la vista del deportista y la del entrenador.
  private async calcularProgreso(
    deportistaId: number,
    ejercicioId: number,
  ): Promise<ProgresoDelEjercicio> {
    const series = await this.repositorioSesiones.buscarHistorialDelEjercicio(
      deportistaId,
      ejercicioId,
    );

    return this.calculadoraProgreso.calcular(
      series.map((serie) => ({
        fecha: serie.sesion.fecha,
        peso: serie.peso.valor,
        repeticiones: serie.repeticiones.valor,
      })),
    );
  }
}
