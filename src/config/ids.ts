/**
 * Identificadores y uniones primitivas del juego. Vive en config y no importa nada,
 * porque es la base de la que dependen tanto los tipos como los datos de entidades.
 * Añadir una persona o un perrito empieza aquí (una entrada en el tuple).
 */
export const HUMAN_IDS = ['sofia', 'tomas', 'rosa'] as const;
export type HumanId = (typeof HUMAN_IDS)[number];

export const DOG_IDS = ['toby', 'luna', 'coco', 'coral', 'marea', 'copito', 'canela'] as const;
export type DogId = (typeof DOG_IDS)[number];

export const SOCIAL_KINDS = ['greet', 'play', 'run'] as const;
export type SocialKind = (typeof SOCIAL_KINDS)[number];
