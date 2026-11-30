/* Atribución de las fotos que la exigen (CC BY, CC BY-SA). El pie la muestra
   sólo si esta lista tiene algo.

   Hoy está vacía: todas las fotos son CC0 y no piden crédito. De dónde salió
   cada una queda registrado en public/img/CREDITOS.json, por si alguna vez
   hay que demostrarlo. Antes de sumar una foto con otra licencia, cargarla
   acá y en ese archivo. */

export type Credito = { autor: string; licencia: string; origen: string }

export const CREDITOS_FOTOS: Credito[] = []
