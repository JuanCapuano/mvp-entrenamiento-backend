import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Ejercicio } from '../../../catalogo/domain/entities/ejercicio.entity';
import { Usuario } from '../../../gestion-usuario/usuario/domain/entities/usuario.entity';
import { Serie } from '../../domain/entities/serie.entity';
import { CalculadoraProgreso } from '../../domain/services/calculadora-progreso.service';
import type { ProgresoDelEjercicio } from '../../domain/services/calculadora-progreso.service';
import type {
  EjercicioConProgresoResponseDto,
  PesoMaximoPorFechaResponseDto,
  ProgresoResponseDto,
} from '../../dto/progreso-response.dto';
import { ProgresoMapper } from '../../mappers/progreso.mapper';

// QueryService del progreso (US-19): consultas de solo lectura que devuelven DTOs.
// Los cálculos (récord, 1RM, volumen) los decide el service de dominio CalculadoraProgreso.
// RN17: el deportista sale del token, así que solo ve lo suyo.
@Injectable()
export class ProgresoQueryService {
  constructor(
    @InjectRepository(Serie)
    private readonly series: Repository<Serie>,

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
  // El vínculo se lee de la tabla de usuarios, igual que la asistencia y las mediciones.
  async buscarPesoMaximoDelDeportista(
    entrenadorId: number,
    deportistaId: number,
    ejercicioId: number,
  ): Promise<PesoMaximoPorFechaResponseDto[]> {
    // Un deportista inexistente responde igual que uno no vinculado: no revela qué ids existen
    const vinculado = await this.series.manager.exists(Usuario, {
      where: { id: deportistaId, entrenadorId },
    });
    if (!vinculado) {
      throw new ForbiddenException('El deportista no está vinculado con vos.');
    }

    return ProgresoMapper.aPesoMaximoDto(
      await this.calcularProgreso(deportistaId, ejercicioId),
    );
  }

  // Todas las series del deportista en el ejercicio, aunque sean de planes distintos, y lo que
  // calcula CalculadoraProgreso con ellas. Lo comparten la vista del deportista y la del entrenador.
  private async calcularProgreso(
    deportistaId: number,
    ejercicioId: number,
  ): Promise<ProgresoDelEjercicio> {
    const series = await this.series
      .createQueryBuilder('serie')
      .innerJoinAndSelect('serie.sesion', 'sesion')
      .where('sesion.deportistaId = :deportistaId', { deportistaId })
      .andWhere('serie.ejercicioId = :ejercicioId', { ejercicioId })
      .orderBy('sesion.fecha', 'ASC')
      .addOrderBy('sesion.id', 'ASC')
      .addOrderBy('serie.numeroSerie', 'ASC')
      .getMany();

    return this.calculadoraProgreso.calcular(
      series.map((serie) => ({
        fecha: serie.sesion.fecha,
        peso: serie.peso.valor,
        repeticiones: serie.repeticiones.valor,
      })),
    );
  }

  // CU23: los ejercicios que el deportista registró alguna vez, para elegir cuál ver.
  // El nombre es del catálogo: join de solo lectura con su tabla (permitido en un QueryService).
  async buscarEjerciciosConProgreso(
    deportistaId: number,
  ): Promise<EjercicioConProgresoResponseDto[]> {
    const filas = await this.series
      .createQueryBuilder('serie')
      .innerJoin('serie.sesion', 'sesion')
      .innerJoin(Ejercicio, 'ejercicio', 'ejercicio.id = serie.ejercicioId')
      .select('ejercicio.id', 'id')
      .addSelect('ejercicio.nombre', 'nombre')
      .where('sesion.deportistaId = :deportistaId', { deportistaId })
      .distinct(true)
      .orderBy('ejercicio.nombre', 'ASC')
      .getRawMany<{ id: number | string; nombre: string }>();

    return filas.map((fila) => ({ id: Number(fila.id), nombre: fila.nombre }));
  }
}
