import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Roles } from '../../../gestion-usuario/auth/roles.decorator';
import { UsuarioActual } from '../../../gestion-usuario/auth/usuario-actual.decorator';
import type { UsuarioToken } from '../../../gestion-usuario/auth/usuario-actual.decorator';
import { RolNombre } from '../../../gestion-usuario/rol/domain/enums/rol-nombre.enum';
import { ProgresoQueryService } from '../queries/progreso.query-service';

// Progreso de un deportista visto por su entrenador (US-23). El de ProgresoController es el del
// propio deportista del token. Sin lógica: el controlador solo delega.
// Comparte el prefijo "deportistas" con el DeportistaController de gestion-usuario, con otras rutas.
@Controller('deportistas')
export class ProgresoDeportistaController {
  constructor(private readonly queryService: ProgresoQueryService) {}

  // GET /api/deportistas/{id}/progreso/{ejercicio_id} → 200 [{ fecha, peso_maximo }]
  // El entrenador sale del token; el vínculo con el deportista lo verifica el QueryService (RN17)
  @Get(':id/progreso/:ejercicio_id')
  @Roles(RolNombre.ENTRENADOR)
  buscarPesoMaximo(
    @UsuarioActual() usuario: UsuarioToken,
    @Param(
      'id',
      new ParseIntPipe({
        exceptionFactory: () =>
          new UnprocessableEntityException(
            'El deportista debe ser un identificador positivo.',
          ),
      }),
    )
    deportistaId: number,
    @Param(
      'ejercicio_id',
      new ParseIntPipe({
        exceptionFactory: () =>
          new UnprocessableEntityException(
            'El ejercicio debe ser un identificador positivo.',
          ),
      }),
    )
    ejercicioId: number,
  ) {
    return this.queryService.buscarPesoMaximoDelDeportista(
      usuario.id,
      deportistaId,
      ejercicioId,
    );
  }
}
