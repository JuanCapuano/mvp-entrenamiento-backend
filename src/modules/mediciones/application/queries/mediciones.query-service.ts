import {
  ForbiddenException,
  Inject,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { UsuarioToken } from '../../../gestion-usuario/auth/usuario-actual.decorator';
import { RolNombre } from '../../../gestion-usuario/rol/domain/enums/rol-nombre.enum';
import type { IUsuarioRepository } from '../../../gestion-usuario/usuario/domain/interfaces/usuario.repository-interface';
import { IUsuarioRepositoryToken } from '../../../gestion-usuario/usuario/domain/interfaces/usuario.repository-interface';
import type { IMedicionRepository } from '../../domain/interfaces/medicion.repository-interface';
import { IMedicionRepositoryToken } from '../../domain/interfaces/medicion.repository-interface';
import { BuscarMedicionesDto } from '../../dto/buscar-mediciones.dto';
import { MedicionResponseDto } from '../../dto/medicion-response.dto';
import { MedicionMapper } from '../../mappers/medicion.mapper';
import { BuscarMedicionesQueryFactory } from '../factories/buscar-mediciones.query-factory';

// QueryService: consultas de solo lectura que devuelven DTOs. No arma la consulta SQL: se la pide
// al repositorio por su interfaz (la consulta vive en infraestructura) y convierte con el mapper.
@Injectable()
export class MedicionesQueryService {
  constructor(
    @Inject(IMedicionRepositoryToken)
    private readonly repository: IMedicionRepository,

    // El vínculo entrenador–deportista es de usuario: se pregunta por su interfaz
    @Inject(IUsuarioRepositoryToken)
    private readonly usuarios: IUsuarioRepository,
  ) {}

  // CU18: evolución del peso corporal, en orden cronológico (US-21)
  async listarMediciones(
    usuario: UsuarioToken,
    dto: BuscarMedicionesDto,
  ): Promise<MedicionResponseDto[]> {
    const deportistaId = await this.resolverDeportista(usuario, dto);
    const query = BuscarMedicionesQueryFactory.crear(deportistaId, dto);

    const mediciones = await this.repository.buscarMediciones(query);
    return mediciones.map((medicion) => MedicionMapper.aDto(medicion));
  }

  // RN17: el deportista solo ve sus mediciones; el entrenador, las de un deportista vinculado con él
  private async resolverDeportista(
    usuario: UsuarioToken,
    dto: BuscarMedicionesDto,
  ): Promise<number> {
    if (usuario.rol === RolNombre.DEPORTISTA) {
      if (dto.deportista_id !== undefined && dto.deportista_id !== usuario.id) {
        throw new ForbiddenException('Solo podés ver tus propias mediciones.');
      }
      return usuario.id;
    }

    if (dto.deportista_id === undefined) {
      throw new UnprocessableEntityException(
        'El deportista_id es obligatorio.',
      );
    }

    // Un deportista inexistente responde igual que uno no vinculado: no revela qué ids existen
    const deportista = await this.usuarios.buscarPorId(dto.deportista_id);
    if (!deportista?.estaVinculadoCon(usuario.id)) {
      throw new ForbiddenException('El deportista no está vinculado con vos.');
    }
    return deportista.id;
  }
}
