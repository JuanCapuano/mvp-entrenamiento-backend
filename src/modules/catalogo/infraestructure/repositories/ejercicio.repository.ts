import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Ejercicio } from '../../domain/entities/ejercicio.entity';
import { IEjercicioRepository } from '../../domain/interfaces/ejercicio.repository-interface';
import type { BuscarEjerciciosQuery } from '../../application/queries/buscar-ejercicios.query';

@Injectable()
export class EjercicioRepository implements IEjercicioRepository {
  constructor(
    @InjectRepository(Ejercicio)
    private readonly repository: Repository<Ejercicio>,
  ) {}

  buscarPorId(id: number): Promise<Ejercicio | null> {
    return this.repository.findOne({ where: { id } });
  }

  existe(id: number): Promise<boolean> {
    return this.repository.exists({ where: { id } });
  }

  buscarPorIds(ids: number[]): Promise<Ejercicio[]> {
    if (ids.length === 0) return Promise.resolve([]);
    return this.repository.find({ where: { id: In(ids) } });
  }

  // US-05: cada filtro que viene con valor agrega su condición. Sin filtros, todo el catálogo.
  buscarEjercicios({
    grupoMuscular,
    subgrupo,
  }: BuscarEjerciciosQuery): Promise<Ejercicio[]> {
    const qb = this.repository.createQueryBuilder('ejercicio');

    if (grupoMuscular) {
      qb.andWhere('ejercicio.grupoMuscular = :grupoMuscular', {
        grupoMuscular,
      });
    }
    if (subgrupo) {
      qb.andWhere('ejercicio.subgrupo = :subgrupo', { subgrupo });
    }

    return qb
      .orderBy('ejercicio.grupoMuscular', 'ASC')
      .addOrderBy('ejercicio.subgrupo', 'ASC')
      .addOrderBy('ejercicio.nombre', 'ASC')
      .getMany();
  }
}
