import { SesionEntrenamiento } from '../../src/modules/registro/domain/entities/sesion-entrenamiento.entity';
import { Serie } from '../../src/modules/registro/domain/entities/serie.entity';
import type { ISesionEntrenamientoRepository } from '../../src/modules/registro/domain/interfaces/sesion-entrenamiento.repository-interface';
import { RegistroConcurrenteException } from '../../src/modules/registro/domain/exceptions/registro-concurrente.exception';
import type { BuscarSesionesQuery } from '../../src/modules/registro/application/queries/buscar-sesiones.query';

function copiar(sesion: SesionEntrenamiento): SesionEntrenamiento {
  return Object.assign(new SesionEntrenamiento(), sesion, {
    seriesRegistradas: sesion.series.map((serie) =>
      Object.assign(new Serie(), serie),
    ),
  });
}

export class SesionEntrenamientoRepositoryEnMemoria implements ISesionEntrenamientoRepository {
  private readonly sesiones = new Map<number, SesionEntrenamiento>();
  private siguienteSesion = 1;
  private siguienteSerie = 1;

  async buscarDelDia(deportistaId: number, rutinaId: number, fecha: string) {
    const sesion = [...this.sesiones.values()].find(
      (sesion) =>
        sesion.deportistaId === deportistaId &&
        sesion.rutinaId === rutinaId &&
        sesion.fecha === fecha,
    );
    return sesion ? copiar(sesion) : null;
  }

  async buscarPorSerie(serieId: number) {
    const sesion = [...this.sesiones.values()].find((sesion) =>
      sesion.series.some((serie) => serie.id === serieId),
    );
    return sesion ? copiar(sesion) : null;
  }

  async buscarSeriesDelEjercicio(deportistaId: number, ejercicioId: number) {
    return [...this.sesiones.values()]
      .filter((sesion) => sesion.deportistaId === deportistaId)
      .flatMap((sesion) =>
        copiar(sesion).series.filter(
          (serie) => serie.ejercicioId === ejercicioId,
        ),
      );
  }

  async buscarSesiones({ deportistaId, desde, hasta }: BuscarSesionesQuery) {
    return [...this.sesiones.values()]
      .filter(
        (sesion) =>
          sesion.deportistaId === deportistaId &&
          (!desde || sesion.fecha >= desde) &&
          (!hasta || sesion.fecha <= hasta),
      )
      .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id)
      .map(copiar);
  }

  async buscarUltimaSesionConEjercicio(
    deportistaId: number,
    ejercicioId: number,
    antesDe: string,
  ) {
    const ultima = [...this.sesiones.values()]
      .filter(
        (sesion) =>
          sesion.deportistaId === deportistaId &&
          sesion.fecha < antesDe &&
          sesion.series.some((serie) => serie.ejercicioId === ejercicioId),
      )
      .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id)[0];
    return ultima ? copiar(ultima) : null;
  }

  async buscarHistorialDelEjercicio(deportistaId: number, ejercicioId: number) {
    return [...this.sesiones.values()]
      .filter((sesion) => sesion.deportistaId === deportistaId)
      .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id - b.id)
      .flatMap((sesion) => {
        const copia = copiar(sesion);
        return copia.series
          .filter((serie) => serie.ejercicioId === ejercicioId)
          .sort((a, b) => a.numeroSerie - b.numeroSerie)
          .map((serie) => Object.assign(serie, { sesion: copia }));
      });
  }

  async buscarEjerciciosRegistrados(deportistaId: number) {
    return [
      ...new Set(
        [...this.sesiones.values()]
          .filter((sesion) => sesion.deportistaId === deportistaId)
          .flatMap((sesion) => sesion.series.map((serie) => serie.ejercicioId)),
      ),
    ];
  }

  async guardar(sesion: SesionEntrenamiento) {
    const existente = [...this.sesiones.values()].find(
      (otra) =>
        otra.deportistaId === sesion.deportistaId &&
        otra.rutinaId === sesion.rutinaId &&
        otra.fecha === sesion.fecha,
    );
    if (existente && existente.id !== sesion.id)
      throw new RegistroConcurrenteException();
    for (const nueva of sesion.series.filter((serie) => !serie.id)) {
      if (
        existente?.series.some(
          (serie) =>
            serie.ejercicioId === nueva.ejercicioId &&
            serie.numeroSerie === nueva.numeroSerie,
        )
      ) {
        throw new RegistroConcurrenteException();
      }
    }
    const guardada = copiar(sesion);
    Object.assign(guardada, { id: sesion.id || this.siguienteSesion++ });
    for (const serie of guardada.series) {
      Object.assign(serie, {
        id: serie.id || this.siguienteSerie++,
        sesionId: guardada.id,
      });
    }
    const ids = new Set(guardada.series.map((serie) => serie.id));
    Object.assign(guardada, {
      seriesRegistradas: [
        ...(existente?.series.filter((serie) => !ids.has(serie.id)) ?? []),
        ...guardada.series,
      ],
    });
    this.sesiones.set(guardada.id, guardada);
    return copiar(guardada);
  }
}
