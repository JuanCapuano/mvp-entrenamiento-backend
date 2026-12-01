import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Usuario } from '../../domain/entities/usuario.entity';
import type { IUsuarioRepository } from '../../domain/interfaces/usuario.repository-interface';
import { IUsuarioRepositoryToken } from '../../domain/interfaces/usuario.repository-interface';

// Finder: "buscar o 404" en un solo lugar, para que no se repita en cada consulta o use case
@Injectable()
export class UsuarioFinder {
  constructor(
    @Inject(IUsuarioRepositoryToken)
    private readonly repository: IUsuarioRepository,
  ) {}

  async obtenerOrThrow(id: number): Promise<Usuario> {
    const usuario = await this.repository.buscarPorId(id);
    if (!usuario) {
      throw new NotFoundException('Usuario no encontrado.');
    }
    return usuario;
  }
}
