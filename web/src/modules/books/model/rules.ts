import { z } from 'zod';

/** Client-side copy of BookService.SuggestBook validation: all three required. */
const required = (msg: string) => z.string().trim().min(1, msg);

export const suggestSchema = z.object({
  title: required('Qual livro?'),
  author: required('De quem?'),
  reason: required('Conta por que vale a leitura.'),
});

export type SuggestValues = z.infer<typeof suggestSchema>;
