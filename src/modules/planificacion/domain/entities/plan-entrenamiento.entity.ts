import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { DomainException } from '../../../common/exceptions/domain-exceptions';
import { Dosificacion } from '../value-objects/dosificacion.vo';
import { Vigencia } from '../value-objects/vigencia.vo';
import { Asignacion } from './asignacion.entity';
import { Rutina } from './rutina.entity';

// Raíz del agregado: las rutinas y sus dosificaciones se guardan con ella (cascade).
// Todo cambio entra por acá.
@Entity('plan_entrenamiento')
export class PlanEntrenamiento {
  @PrimaryGeneratedColumn()
  id: number;

  // Referencia al usuario (otro contexto) por id
  @Column({ name: 'entrenador_id', type: 'int' })
  entrenadorId: number;

  @Column()
  nombre: string;

  // Pautas generales; no se registran ni se calculan. Opcionales.
  @Column({ type: 'text', nullable: true })
  indicaciones: string | null;

  @OneToMany(() => Rutina, (rutina) => rutina.plan, { cascade: true })
  rutinas: Rutina[];

  // Cada deportista que sigue el plan, con sus fechas. Se guardan con el plan (cascade).
  @OneToMany(() => Asignacion, (asignacion) => asignacion.plan, {
    cascade: true,
  })
  asignaciones: Asignacion[];

  // RN10: todo plan tiene nombre y al menos una rutina (que a su vez tiene dosificaciones)
  static crear(
    entrenadorId: number,
    nombre: string,
    indicaciones: string | null,
    rutinas: Rutina[],
  ): PlanEntrenamiento {
    const plan = new PlanEntrenamiento();
    plan.entrenadorId = entrenadorId;
    plan.asignarContenido(nombre, indicaciones, rutinas);
    plan.asignaciones = [];
    return plan;
  }

  // US-09 (RN13): se modifica solo si ningún deportista empezó la vigencia de este plan.
  // El plan modificado cumple las mismas reglas que al crearlo (RN10, RN15).
  // Las rutinas se reemplazan enteras, igual que las dosificaciones (se guardan en cascada).
  modificar(
    nombre: string,
    indicaciones: string | null,
    rutinas: Rutina[],
    hoy: string,
  ): void {
    this.asegurarQueSePuedeModificar(hoy);
    this.asignarContenido(nombre, indicaciones, rutinas);
  }

  // RN13: alguna asignación ya empezó (su vigencia arranca hoy o antes)
  yaEmpezo(hoy: string): boolean {
    return (this.asignaciones ?? []).some((asignacion) =>
      asignacion.yaEmpezo(hoy),
    );
  }

  asegurarQueSePuedeModificar(hoy: string): void {
    if (this.yaEmpezo(hoy)) {
      throw new DomainException('El plan ya empezó; no se puede modificar.');
    }
  }

  // Reglas del contenido, compartidas por crear y modificar
  private asignarContenido(
    nombre: string,
    indicaciones: string | null,
    rutinas: Rutina[],
  ): void {
    if (!nombre || nombre.trim() === '') {
      throw new DomainException('El plan tiene que tener un nombre.');
    }
    if (rutinas.length === 0) {
      throw new DomainException('El plan tiene que tener al menos una rutina.');
    }
    // RN10: máximo 7 rutinas por plan (una por día de la semana)
    if (rutinas.length > 7) {
      throw new DomainException('El plan puede tener hasta 7 rutinas.');
    }

    this.nombre = nombre.trim();
    this.indicaciones = indicaciones?.trim() ? indicaciones.trim() : null;
    // El orden de las rutinas es el orden en que llegan (1..n); lo decide la raíz
    rutinas.forEach((rutina, indice) => {
      rutina.orden = indice + 1;
    });
    this.rutinas = rutinas;
  }

  // Siempre en el orden definido, sin depender de cómo las cargue la base
  rutinasOrdenadas(): Rutina[] {
    return [...this.rutinas].sort((a, b) => a.orden - b.orden);
  }

  // US-15 (RN3): solo se registran series de ejercicios que pertenecen a una rutina del plan.
  // Con este método el plan cumple PlanVigenteParaRegistro, el contrato que usa registro.
  contieneEjercicio(rutinaId: number, ejercicioId: number): boolean {
    return (this.dosificacionesDeRutina(rutinaId) ?? []).some(
      (d) => d.ejercicioId === ejercicioId,
    );
  }

  // RN20: series objetivo del ejercicio en la rutina (también es parte de PlanVigenteParaRegistro).
  // Registro lo pide después de verificar con contieneEjercicio; si no está, devuelve 0.
  seriesObjetivo(rutinaId: number, ejercicioId: number): number {
    return (
      (this.dosificacionesDeRutina(rutinaId) ?? []).find(
        (d) => d.ejercicioId === ejercicioId,
      )?.seriesObjetivo ?? 0
    );
  }

  // US-16: lo que la rutina le pide al deportista hoy, en orden. null si la rutina no es del plan.
  dosificacionesDeRutina(rutinaId: number): Dosificacion[] | null {
    const rutina = (this.rutinas ?? []).find((r) => r.id === rutinaId);
    return rutina ? rutina.dosificacionesOrdenadas() : null;
  }

  // US-08: el plan se asigna a un deportista con su vigencia. Un mismo plan puede tener varias
  // asignaciones, aunque otros deportistas ya lo estén haciendo. Que la vigencia no se superponga
  // con otras del deportista (RN11) lo verifica antes el VerificadorSuperposicion.
  agregarAsignacion(deportistaId: number, vigencia: Vigencia): Asignacion {
    const asignacion = Asignacion.crear(deportistaId, vigencia);
    this.asignaciones = [...(this.asignaciones ?? []), asignacion];
    return asignacion;
  }
}
