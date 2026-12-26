/** Fechas "AAAA-MM-DD" y horas "HH:MM" en hora local del club. Para calcular se usan minutos. */
export const DIAS = [
  "domingo",
  "lunes",
  "martes",
  "miércoles",
  "jueves",
  "viernes",
  "sábado",
] as const;

/** Tramo en minutos desde medianoche. Incluye el inicio y excluye el fin. */
export interface Tramo {
  desde: number;
  hasta: number;
}

export function seSolapan(a: Tramo, b: Tramo): boolean {
  return a.desde < b.hasta && b.desde < a.hasta;
}

export function aMinutos(hora: string): number {
  return Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5));
}

export function aHora(minutos: number): string {
  return `${String(Math.floor(minutos / 60)).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}`;
}

/** 0 = domingo … 6 = sábado. Se usa UTC para que no dependa de la zona de la máquina. */
export function diaSemana(fecha: string): number {
  return new Date(`${fecha}T00:00:00Z`).getUTCDay();
}

export function sumarDias(fecha: string, dias: number): string {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** "2027-03-24" → "24/3" */
export function diaMes(fecha: string): string {
  return `${Number(fecha.slice(8, 10))}/${Number(fecha.slice(5, 7))}`;
}

/** "2027-03-24" → "miércoles 24/3" */
export function fechaLarga(fecha: string): string {
  return `${DIAS[diaSemana(fecha)] ?? ""} ${diaMes(fecha)}`;
}
