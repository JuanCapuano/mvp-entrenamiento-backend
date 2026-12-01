import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
} from '@nestjs/common';
import { Roles } from '../../../gestion-usuario/auth/roles.decorator';
import { UsuarioActual } from '../../../gestion-usuario/auth/usuario-actual.decorator';
import type { UsuarioToken } from '../../../gestion-usuario/auth/usuario-actual.decorator';
import { RolNombre } from '../../../gestion-usuario/rol/domain/enums/rol-nombre.enum';
import { AsignarPlanDto } from '../../dto/asignar-plan.dto';
import { CrearPlanDto } from '../../dto/crear-plan.dto';
import { PlanesQueryService } from '../queries/planes.query-service';
import { AsignarPlanUseCase } from '../use-cases/asignar-plan.use-case';
import { CrearPlanUseCase } from '../use-cases/crear-plan.use-case';
import { ModificarPlanUseCase } from '../use-cases/modificar-plan.use-case';
import { DuplicarPlanUseCase } from '../use-cases/duplicar-plan.use-case';

// Rutas según el contrato (Paso 11): /api/planes. Sin lógica: el controlador solo delega.
@Controller('planes')
@Roles(RolNombre.ENTRENADOR)
export class PlanesController {
  constructor(
    private readonly crearPlanUseCase: CrearPlanUseCase,
    private readonly asignarPlanUseCase: AsignarPlanUseCase,
    private readonly modificarPlanUseCase: ModificarPlanUseCase,
    private readonly duplicarPlanUseCase: DuplicarPlanUseCase,
    private readonly queryService: PlanesQueryService,
  ) {}

  @Post()
  crearPlan(@Body() dto: CrearPlanDto, @UsuarioActual() usuario: UsuarioToken) {
    return this.crearPlanUseCase.execute(usuario.id, dto);
  }

  // US-10: duplicar un plan (aunque ya esté en uso) → 201 { id } del plan nuevo
  @Post(':id/duplicado')
  duplicarPlan(
    @Param('id', ParseIntPipe) id: number,
    @UsuarioActual() usuario: UsuarioToken,
  ) {
    return this.duplicarPlanUseCase.execute(usuario.id, id);
  }

  // US-09: modificar un plan que nadie empezó. Mismo cuerpo que POST /api/planes → 200 { id }
  @Put(':id')
  modificarPlan(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CrearPlanDto,
    @UsuarioActual() usuario: UsuarioToken,
  ) {
    return this.modificarPlanUseCase.execute(usuario.id, id, dto);
  }

  // US-08: asignar el plan a un deportista vinculado, con su vigencia
  @Post(':id/asignaciones')
  asignarPlan(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AsignarPlanDto,
    @UsuarioActual() usuario: UsuarioToken,
  ) {
    return this.asignarPlanUseCase.execute(usuario.id, id, dto);
  }

  @Get()
  listarMisPlanes(@UsuarioActual() usuario: UsuarioToken) {
    return this.queryService.listarMisPlanes(usuario.id);
  }

  @Get(':id')
  buscarDetalle(
    @Param('id', ParseIntPipe) id: number,
    @UsuarioActual() usuario: UsuarioToken,
  ) {
    return this.queryService.buscarDetalle(id, usuario.id);
  }
}
