import { z } from 'zod';

/**
 * Client-side copy of domain/post.go Post.Validate, for instant feedback.
 * The API stays the source of truth and validates again.
 *   - review:  text + rating 1..5
 *   - reading: text + page or chapter
 *   - always:  a book (title + author; the API creates it if unknown)
 */
const blank = (s: string | undefined) => !s || s.trim() === '';

export const postFormSchema = z
  .object({
    type: z.enum(['review', 'reading']),
    title: z.string(),
    author: z.string(),
    text: z.string(),
    rating: z.number().int().min(1).max(5).optional(),
    page: z.number().int().positive().optional(),
    chapter: z.string().optional(),
  })
  .superRefine((v, ctx) => {
    if (blank(v.title)) ctx.addIssue({ code: 'custom', path: ['title'], message: 'Qual livro?' });
    if (blank(v.author)) ctx.addIssue({ code: 'custom', path: ['author'], message: 'De quem?' });
    if (blank(v.text)) ctx.addIssue({ code: 'custom', path: ['text'], message: 'Escreva alguma coisa.' });
    if (v.type === 'review' && v.rating === undefined)
      ctx.addIssue({ code: 'custom', path: ['rating'], message: 'Dê uma nota de 1 a 5.' });
    if (v.type === 'reading' && v.page === undefined && blank(v.chapter))
      ctx.addIssue({ code: 'custom', path: ['page'], message: 'Informe a página ou o capítulo.' });
  });

export type PostFormValues = z.infer<typeof postFormSchema>;

/**
 * Client-side copy of domain/comment.go PostComment.Validate: a comment
 * needs a non-blank body of at most 1000 characters. The API validates
 * again (and rejects comments on unknown posts).
 */
export const commentSchema = z.object({
  body: z.string().trim().min(1, 'Escreva alguma coisa.').max(1000, 'Máximo de 1000 caracteres.'),
});

export type CommentValues = z.infer<typeof commentSchema>;
