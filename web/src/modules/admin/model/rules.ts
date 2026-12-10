import { isoWeek } from '@/shared/lib/time';
import type { Post } from '@/modules/feed';
import type { BookOfTheWeek, Suggestion } from '@/modules/books';

export interface WeekStats {
  suggestions: number;
  votes: number;
  postsThisWeek: number;
  activeMembers: number;
}

/**
 * Admin overview, from what the API already returns: this week's ballot
 * (GET /suggestions) and the latest posts (GET /feed?limit=100). Weeks are
 * ISO weeks in America/Sao_Paulo, the same rule the backend uses.
 */
export function weekStats(suggestions: Suggestion[], posts: Post[], now = new Date()): WeekStats {
  const week = isoWeek(now);
  const thisWeek = posts.filter((p) => isoWeek(new Date(p.created_at)) === week);
  return {
    suggestions: suggestions.length,
    votes: suggestions.reduce((n, s) => n + s.vote_count, 0),
    postsThisWeek: thisWeek.length,
    activeMembers: new Set(thisWeek.map((p) => p.user_id)).size,
  };
}

export interface MemberActivity {
  user_id: string;
  name: string;
  posts: number;
  lastAt: string;
}

/** Who posted lately, most recent first (from the latest posts). */
export function memberActivity(posts: Post[]): MemberActivity[] {
  const by = new Map<string, MemberActivity>();
  for (const p of posts) {
    const m = by.get(p.user_id);
    if (m) {
      m.posts++;
      if (p.created_at > m.lastAt) m.lastAt = p.created_at;
    } else by.set(p.user_id, { user_id: p.user_id, name: p.user_name, posts: 1, lastAt: p.created_at });
  }
  return [...by.values()].sort((a, b) => b.lastAt.localeCompare(a.lastAt));
}

export type ChecklistItem = { id: string; label: string; done: boolean; hint: string };

/** What the club needs this week, as a checklist the admin can follow. */
export function weekChecklist(suggestions: Suggestion[], botw: BookOfTheWeek | undefined): ChecklistItem[] {
  const book = botw?.suggestion?.book;
  return [
    { id: 'suggest', label: 'Há livros na votação', done: suggestions.length > 0, hint: 'Peça sugestões no Discord se a lista estiver vazia.' },
    { id: 'votes', label: 'A votação recebeu votos', done: (botw?.votes ?? 0) > 0, hint: 'Sem votos, não há livro da semana.' },
    {
      id: 'pdf',
      label: 'O livro da semana tem PDF legal',
      done: !!book?.pdf_url,
      hint: 'Só domínio público ou autorizado. Sem PDF, a página do livro fica sem o botão de leitura.',
    },
    { id: 'cover', label: 'O livro da semana tem capa', done: !!book?.cover_url, hint: 'Sem capa, o app desenha uma capa com o título.' },
  ];
}

/** Admin actions from the discovery that still need a backend route. */
export const pendingRoutes = [
  { action: 'Definir PDF e capa do livro da semana', route: 'rota para editar o livro (pdf_url, cover_url)' },
  { action: 'Remover post', route: 'DELETE /posts/:id para admin' },
  { action: 'Remover membro', route: 'rota de admin para remover usuário' },
  { action: 'Ver denúncias', route: 'POST /reports e listagem para admin' },
] as const;
