/** "1 voto", "2 votos", "0 votos": Portuguese uses the singular only for 1. */
export const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
