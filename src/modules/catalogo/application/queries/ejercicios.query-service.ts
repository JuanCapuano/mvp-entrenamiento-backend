import { Inject, Injectable } from '@nestjs/common';
import type { IEjercicioRepository } from '../../domain/interfaces/ejercicio.repository-interface';
import { IEjercicioRepositoryToken } from '../../domain/interfaces/ejercicio.repository-interface';
import { EjercicioResponseDto } from '../../dto/ejercicio-response.dto';
import { EjercicioMapper } from '../../mappers/ejercicio.mapper';
import { BuscarEjerciciosQuery } from './buscar-ejercicios.query';

// QueryService: consultas de solo lectura que devuelven DTOs. No arma la consulta SQL: se la pide
// al repositorio por su interfaz (la consulta vive en infraestructura) y convierte con el mapper.
@Injectable()
export class EjerciciosQueryService {
  constructor(
    @Inject(IEjercicioRepositoryToken)
    private readonly repository: IEjercicioRepository,
  ) {}

  // US-05 (CU2): catálogo, filtrado por grupo muscular y/o subgrupo
  async listarEjercicios(
    query: BuscarEjerciciosQuery,
  ): Promise<EjercicioResponseDto[]> {
    const ejercicios = await this.repository.buscarEjercicios(query);
    return ejercicios.map((ejercicio) => EjercicioMapper.aDto(ejercicio));
  }
}
