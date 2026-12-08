import type { HumanId } from './types';

export interface HumanInfo {
  id: HumanId;
  name: string;
  role: string;
  bonus: string;
  lines: readonly string[];
}

export const HUMANS: Record<HumanId, HumanInfo> = {
  sofia: {
    id: 'sofia',
    name: 'Sofía',
    role: 'Comida y agua',
    bonus: '+10 % de puntos al alimentar y dar agua',
    lines: [
      'El agua fresca siempre tiene que estar disponible.',
      'Mejor porciones medidas que el plato siempre lleno.',
      'La comida de las personas puede hacerle daño: chocolate, uva y cebolla, nunca.',
    ],
  },
  tomas: {
    id: 'tomas',
    name: 'Tomás',
    role: 'Paseos',
    bonus: 'Paseos más largos',
    lines: [
      'Con arnés y correa, el paseo es seguro para todos.',
      'Dejar que olfatee también es parte del paseo: así conoce el mundo.',
      'En días de calor, mejor pasear temprano o al atardecer.',
    ],
  },
  rosa: {
    id: 'rosa',
    name: 'Abuela Rosa',
    role: 'Juego y descanso',
    bonus: 'Pan se duerme más rápido',
    lines: [
      'Un perrito adulto duerme entre 12 y 14 horas al día.',
      'Una camita tranquila y abrigada le ayuda a descansar.',
      'Jugar un rato cada día la mantiene sana y contenta.',
    ],
  },
};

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

export const VET_NOTE =
  'Este juego no reemplaza el consejo de un médico veterinario.';
