import {
  Column,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { DomainException } from '../../../common/exceptions/domain-exceptions';
import { Serie } from './serie.entity';
import { Peso } from '../value-objects/peso.vo';
import { Repeticiones } from '../value-objects/repeticiones.vo';
import { RIR } from '../value-objects/rir.vo';

// RN20: series que se pueden registrar en un ejercicio, además de sus series objetivo
const SERIES_EXTRA_PERMITIDAS = 5;

@Entity('sesion_entrenamiento')
@Index(
  'uq_sesion_deportista_rutina_fecha',
  ['deportistaId', 'rutinaId', 'fecha'],
  { unique: true },
)
export class SesionEntrenamiento {
  @PrimaryGeneratedColumn()
  readonly id: number;

  @Column({ name: 'deportista_id', type: 'int' })
  readonly deportistaId: number;

  @Column({ name: 'plan_id', type: 'int' })
  readonly planId: number;

  @Column({ name: 'rutina_id', type: 'int' })
  readonly rutinaId: number;

  @Column({ type: 'date' })
  readonly fecha: string;

  @OneToMany(() => Serie, (serie) => serie.sesion, {
    cascade: ['insert', 'update'],
  })
  private seriesRegistradas: Serie[];

  get series(): readonly Serie[] {
    return [...this.seriesRegistradas];
  }

  static iniciar(
    deportistaId: number,
    planId: number,
    rutinaId: number,
    hoy: string,
    ejercicioId: number,
    peso: Peso,
    repeticiones: Repeticiones,
    rir: RIR,
  ): SesionEntrenamiento {
    const sesion = new SesionEntrenamiento();
    Object.assign(sesion, {
      deportistaId,
      planId,
      rutinaId,
      fecha: hoy,
      seriesRegistradas: [],
    });
    // La primera serie de la sesión siempre es la número 1: no puede pasar el máximo de RN20
    sesion.agregarSerie(
      deportistaId,
      hoy,
      ejercicioId,
      peso,
      repeticiones,
      rir,
      null,
    );
    return sesion;
  }

  // RN20: además de las series objetivo del ejercicio, se pueden registrar hasta 5 más en la sesión
  registrarSerie(
    deportistaId: number,
    hoy: string,
    ejercicioId: number,
    peso: Peso,
    repeticiones: Repeticiones,
    rir: RIR,
    seriesObjetivo: number,
  ): Serie {
    return this.agregarSerie(
      deportistaId,
      hoy,
      ejercicioId,
      peso,
      repeticiones,
      rir,
      seriesObjetivo + SERIES_EXTRA_PERMITIDAS,
    );
  }

  private agregarSerie(
    deportistaId: number,
    hoy: string,
    ejercicioId: number,
    peso: Peso,
    repeticiones: Repeticiones,
    rir: RIR,
    maximoSeries: number | null,
  ): Serie {
    if (this.deportistaId !== deportistaId) {
      throw new DomainException(
        'Solo el dueño de la sesión puede registrar series.',
      );
    }
    if (this.fecha !== hoy) {
      throw new DomainException(
        'Las series se registran siempre con la fecha del día.',
      );
    }
    const numero =
      this.seriesRegistradas.reduce(
        (maximo, serie) =>
          serie.ejercicioId === ejercicioId
            ? Math.max(maximo, serie.numeroSerie)
            : maximo,
        0,
      ) + 1;
    if (maximoSeries !== null && numero > maximoSeries) {
      throw new DomainException(
        `Ya registraste el máximo de series para este ejercicio (${maximoSeries}).`,
      );
    }
    const serie = new Serie(ejercicioId, numero, peso, repeticiones, rir);
    this.seriesRegistradas.push(serie);
    return serie;
  }

  // US-17: cambia los valores de una serie de esta sesión. La serie conserva su número.
  // RN1: solo el dueño. RN8: solo el mismo día de la sesión; después es inmutable.
  corregirSerie(
    deportistaId: number,
    hoy: string,
    serieId: number,
    peso: Peso,
    repeticiones: Repeticiones,
    rir: RIR,
  ): Serie {
    if (this.deportistaId !== deportistaId) {
      throw new DomainException(
        'Solo el dueño de la sesión puede corregir sus series.',
      );
    }
    if (this.fecha !== hoy) {
      throw new DomainException('Solo se puede corregir el mismo día.');
    }
    const serie = this.seriesRegistradas.find(
      (registrada) => registrada.id === serieId,
    );
    if (!serie) {
      throw new DomainException('La serie no pertenece a esta sesión.');
    }
    serie.corregir(peso, repeticiones, rir);
    return serie;
  }
}
