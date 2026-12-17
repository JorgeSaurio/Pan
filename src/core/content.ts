import type { HumanEntity } from '../config/entities';

// El contenido de las personas ahora vive en config/entities (fuente única). Se re-exporta
// desde aquí para no romper los imports existentes que esperan `HUMANS` en core/content.
export { HUMANS } from '../config/entities';
export type HumanInfo = HumanEntity;

/** Consejos reales de cuidado animal para el resumen de sesión. */
export const CARE_TIPS: readonly string[] = [
  'Lleva a tu perro al veterinario al menos una vez al año, aunque se vea sano.',
  'Mantén al día sus vacunas y desparasitaciones.',
  'Una placa con tus datos de contacto ayuda a encontrarlo si se pierde.',
  'La esterilización previene enfermedades y camadas no deseadas.',
  'Cepillar sus dientes o darle juguetes dentales cuida su salud bucal.',
  'Los perros aprenden mejor con premios y paciencia que con retos.',
  'Adoptar es un compromiso de muchos años: piénsalo con calma y en familia.',
  'Nunca lo dejes dentro de un auto al sol, ni siquiera por unos minutos.',
];
