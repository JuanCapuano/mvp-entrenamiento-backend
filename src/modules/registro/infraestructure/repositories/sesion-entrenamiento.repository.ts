import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SesionEntrenamiento } from '../../domain/entities/sesion-entrenamiento.entity';
import { Serie } from '../../domain/entities/serie.entity';
import type { ISesionEntrenamientoRepository } from '../../domain/interfaces/sesion-entrenamiento.repository-interface';
import { RegistroConcurrenteException } from '../../domain/exceptions/registro-concurrente.exception';
import type { BuscarSesionesQuery } from '../../application/queries/buscar-sesiones.query';

@Injectable()
export class SesionEntrenamientoRepository implements ISesionEntrenamientoRepository {
  constructor(
    @InjectRepository(SesionEntrenamiento)
    private readonly sesiones: Repository<SesionEntrenamiento>,
    @InjectRepository(Serie) private readonly series: Repository<Serie>,
  ) {}

  buscarDelDia(
    deportistaId: number,
    rutinaId: number,
    fecha: string,
  ): Promise<SesionEntrenamiento | null> {
    return this.sesiones
      .createQueryBuilder('sesion')
      .leftJoinAndSelect('sesion.seriesRegistradas', 'serie')
      .where('sesion.deportistaId = :deportistaId', { deportistaId })
      .andWhere('sesion.rutinaId = :rutinaId', { rutinaId })
      .andWhere('sesion.fecha = :fecha', { fecha })
      .getOne();
  }

  // Primero ubica la sesión por la serie y después la carga entera, con todas sus series
  async buscarPorSerie(serieId: number): Promise<SesionEntrenamiento | null> {
    const serie = await this.series.findOne({ where: { id: serieId } });
    if (!serie) return null;
    return this.sesiones
      .createQueryBuilder('sesion')
      .leftJoinAndSelect('sesion.seriesRegistradas', 'serie')
      .where('sesion.id = :sesionId', { sesionId: serie.sesionId })
      .getOne();
  }

  buscarSeriesDelEjercicio(
    deportistaId: number,
    ejercicioId: number,
  ): Promise<Serie[]> {
    return this.series.find({
      where: { ejercicioId, sesion: { deportistaId } },
    });
  }

  // US-20: cada filtro que viene con valor agrega su condición (extremos incluidos).
  // Dos sesiones el mismo día (doble turno): primero la que se empezó última.
  buscarSesiones({
    deportistaId,
    desde,
    hasta,
  }: BuscarSesionesQuery): Promise<SesionEntrenamiento[]> {
    const qb = this.sesiones
      .createQueryBuilder('sesion')
      .leftJoinAndSelect('sesion.seriesRegistradas', 'serie')
      .where('sesion.deportistaId = :deportistaId', { deportistaId });

    if (desde) {
      qb.andWhere('sesion.fecha >= :desde', { desde });
    }
    if (hasta) {
      qb.andWhere('sesion.fecha <= :hasta', { hasta });
    }

    return qb
      .orderBy('sesion.fecha', 'DESC')
      .addOrderBy('sesion.id', 'DESC')
      .getMany();
  }

  // US-14: primero ubica cuál es esa sesión y después la carga entera, con todas sus series
  async buscarUltimaSesionConEjercicio(
    deportistaId: number,
    ejercicioId: number,
    antesDe: string,
  ): Promise<SesionEntrenamiento | null> {
    const ultima = await this.sesiones
      .createQueryBuilder('sesion')
      .innerJoin('sesion.seriesRegistradas', 'serie')
      .where('sesion.deportistaId = :deportistaId', { deportistaId })
      .andWhere('serie.ejercicioId = :ejercicioId', { ejercicioId })
      .andWhere('sesion.fecha < :antesDe', { antesDe })
      .orderBy('sesion.fecha', 'DESC')
      .addOrderBy('sesion.id', 'DESC')
      .limit(1)
      .getOne();
    if (!ultima) return null;

    return this.sesiones
      .createQueryBuilder('sesion')
      .leftJoinAndSelect('sesion.seriesRegistradas', 'serie')
      .where('sesion.id = :id', { id: ultima.id })
      .getOne();
  }

  buscarHistorialDelEjercicio(
    deportistaId: number,
    ejercicioId: number,
  ): Promise<Serie[]> {
    return this.series
      .createQueryBuilder('serie')
      .innerJoinAndSelect('serie.sesion', 'sesion')
      .where('sesion.deportistaId = :deportistaId', { deportistaId })
      .andWhere('serie.ejercicioId = :ejercicioId', { ejercicioId })
      .orderBy('sesion.fecha', 'ASC')
      .addOrderBy('sesion.id', 'ASC')
      .addOrderBy('serie.numeroSerie', 'ASC')
      .getMany();
  }

  async buscarEjerciciosRegistrados(deportistaId: number): Promise<number[]> {
    const filas = await this.series
      .createQueryBuilder('serie')
      .innerJoin('serie.sesion', 'sesion')
      .select('serie.ejercicioId', 'ejercicioId')
      .where('sesion.deportistaId = :deportistaId', { deportistaId })
      .distinct(true)
      .getRawMany<{ ejercicioId: number | string }>();

    return filas.map((fila) => Number(fila.ejercicioId));
  }

  async guardar(sesion: SesionEntrenamiento): Promise<SesionEntrenamiento> {
    try {
      // save + cascade usa una transacción para la raíz y todas sus series.
      return await this.sesiones.save(sesion);
    } catch (error) {
      const fallo = error as {
        driverError?: { code?: string; message?: string };
      };
      if (
        fallo.driverError?.code === 'ER_DUP_ENTRY' &&
        /uq_sesion_deportista_rutina_fecha|uq_serie_sesion_ejercicio_numero/.test(
          fallo.driverError.message ?? '',
        )
      ) {
        throw new RegistroConcurrenteException();
      }
      throw error;
    }
  }
}
