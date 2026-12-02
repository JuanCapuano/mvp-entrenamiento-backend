import { Controller, Get, Query } from '@nestjs/common';
import { EjerciciosQueryService } from '../queries/ejercicios.query-service';
import { BuscarEjerciciosDto } from '../../dto/buscar-ejercicios.dto';
import { BuscarEjerciciosQueryFactory } from '../factories/buscar-ejercicios.query-factory';
import { Roles } from '../../../gestion-usuario/auth/roles.decorator';
import { RolNombre } from '../../../gestion-usuario/rol/domain/enums/rol-nombre.enum';

// Sin use cases: el catálogo no tiene comandos, solo consultas
@Controller('ejercicios')
export class EjerciciosController {
  constructor(private readonly queryService: EjerciciosQueryService) {}

  // GET /api/ejercicios?grupo_muscular&subgrupo → 200 [{ id, nombre, grupo_muscular, subgrupo }]
  @Get()
  @Roles(RolNombre.ENTRENADOR)
  listarEjercicios(@Query() dto: BuscarEjerciciosDto) {
    const query = BuscarEjerciciosQueryFactory.crear(dto);
    return this.queryService.listarEjercicios(query);
  }
}
