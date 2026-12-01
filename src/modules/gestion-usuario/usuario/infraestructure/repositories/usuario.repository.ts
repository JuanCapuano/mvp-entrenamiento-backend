import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Asignacion } from '../../../../planificacion/domain/entities/asignacion.entity';
import { Usuario } from '../../domain/entities/usuario.entity';
import type {
  IUsuarioRepository,
  PlanVigenteDeDeportista,
} from '../../domain/interfaces/usuario.repository-interface';

@Injectable()
export class UsuarioRepository implements IUsuarioRepository {
  constructor(
    @InjectRepository(Usuario)
    private readonly repository: Repository<Usuario>,
  ) {}

  buscarPorId(id: number): Promise<Usuario | null> {
    return this.repository.findOne({
      where: { id },
      relations: { rol: true },
    });
  }

  buscarPorEmail(email: string): Promise<Usuario | null> {
    return this.repository.findOne({
      where: { email },
      relations: { rol: true },
    });
  }

  guardar(usuario: Usuario): Promise<Usuario> {
    return this.repository.save(usuario);
  }

  buscarDeportistasDelEntrenador(entrenadorId: number): Promise<Usuario[]> {
    return this.repository.find({
      where: { entrenadorId },
      order: { nombre: 'ASC' },
    });
  }

  // Lectura de una tabla de otro módulo (asignaciones de planificación), solo para mostrar.
  // Va acá, en infraestructura, y no en el QueryService: es SQL. Nunca se escribe en esa tabla.
  // Planificación no se puede usar por su interfaz porque ya depende de este módulo (ciclo).
  async buscarPlanesVigentes(
    deportistaIds: number[],
    fecha: string,
  ): Promise<PlanVigenteDeDeportista[]> {
    if (deportistaIds.length === 0) return [];

    const vigentes = await this.repository.manager
      .createQueryBuilder(Asignacion, 'a')
      .innerJoinAndSelect('a.plan', 'p')
      .where('a.deportista_id IN (:...ids)', { ids: deportistaIds })
      .andWhere('a.vigencia_desde <= :fecha', { fecha })
      .andWhere('a.vigencia_hasta >= :fecha', { fecha })
      .getMany();

    return vigentes.map((asignacion) => ({
      deportistaId: asignacion.deportistaId,
      nombre: asignacion.plan.nombre,
      desde: asignacion.vigencia.desde,
      hasta: asignacion.vigencia.hasta,
    }));
  }
}
