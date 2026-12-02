import { Inject, Injectable } from '@nestjs/common';
import { fechaActual } from '../../../../common/helpers/fecha-actual.helper';
import type { IUsuarioRepository } from '../../domain/interfaces/usuario.repository-interface';
import { IUsuarioRepositoryToken } from '../../domain/interfaces/usuario.repository-interface';
import { DeportistaResponseDto } from '../../dto/deportista-response.dto';
import { UsuarioResponseDto } from '../../dto/usuario-response.dto';
import { UsuarioMapper } from '../../mappers/usuario.mapper';
import { UsuarioFinder } from '../share/usuario.finder';

// QueryService: consultas de solo lectura que devuelven DTOs. No arma la consulta SQL: se la pide
// al repositorio por su interfaz (la consulta vive en infraestructura) y convierte con el mapper.
@Injectable()
export class UsuarioQueryService {
  constructor(
    @Inject(IUsuarioRepositoryToken)
    private readonly repository: IUsuarioRepository,

    private readonly finder: UsuarioFinder,
  ) {}

  // US-02: perfil del usuario del token (404 si ya no existe)
  async buscarPerfil(id: number): Promise<UsuarioResponseDto> {
    return UsuarioMapper.aDto(await this.finder.obtenerOrThrow(id));
  }

  // US-04: deportistas vinculados al entrenador del token, con su plan vigente hoy
  async listarDeportistas(
    entrenadorId: number,
  ): Promise<DeportistaResponseDto[]> {
    const deportistas =
      await this.repository.buscarDeportistasDelEntrenador(entrenadorId);
    if (deportistas.length === 0) return [];

    // RN12: "hoy" lo pone el servidor. RN11: a lo sumo un plan vigente por deportista.
    const vigentes = await this.repository.buscarPlanesVigentes(
      deportistas.map((d) => d.id),
      fechaActual(),
    );
    const porDeportista = new Map(vigentes.map((v) => [v.deportistaId, v]));

    return deportistas.map((deportista) => {
      const vigente = porDeportista.get(deportista.id);
      return UsuarioMapper.aDeportistaDto(
        deportista,
        vigente
          ? {
              nombre: vigente.nombre,
              vigencia_desde: vigente.desde,
              vigencia_hasta: vigente.hasta,
            }
          : null,
      );
    });
  }
}
