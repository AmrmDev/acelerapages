import { useState } from 'react';
import { Pencil } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useParams } from 'react-router';
import { errorMessage } from '@/shared/api/errors';
import { list, rise } from '@/shared/motion/presets';
import { Avatar, Button, EmptyState, ErrorNote, Field, IconBookmark, IconFlame, IconTrophy, Input, LeaveGuard, PagesLoader, StatPill, Textarea } from '@/shared/ui';
import { PostCard } from '@/modules/feed';
import { useMe, useUpdateMe, useUserProfile } from '../hooks';
import type { User } from '@/modules/auth';
import type { Profile } from '../model/types';
import { SOCIAL_NETWORKS, isValidHandle, toHandle } from '../model/social';
import { SocialLinks } from '../components/SocialLinks';
import { CurrentlyReading } from '../components/CurrentlyReading';
import { Bookshelf } from '../components/Bookshelf';

/** /me and /users/:id — same layout; only your own profile is editable. */
export function ProfilePage() {
  const { id } = useParams();
  const me = useMe();
  const isMe = !id || id === me.data?.user.id;
  const other = useUserProfile(id ?? '', !isMe);
  const query = isMe ? me : other;

  if (query.isLoading) return <PagesLoader size={64} label="Abrindo o perfil…" className="py-24" />;
  if (query.error) return <ErrorNote>{errorMessage(query.error)}</ErrorNote>;
  if (!query.data) return null;
  return <ProfileView key={query.data.user.id} profile={query.data} editable={isMe} />;
}

function ProfileView({ profile, editable }: { profile: Profile; editable: boolean }) {
  const { user } = profile;
  const [editing, setEditing] = useState(false);

  return (
    <div className="flex flex-col gap-10">
      <motion.section variants={list} initial="hidden" animate="show" className="flex flex-col gap-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end">
          <motion.div
            variants={{ hidden: { scale: 0.6, opacity: 0 }, show: { scale: 1, opacity: 1, transition: { type: 'spring', stiffness: 260, damping: 18 } } }}
            className="relative w-fit"
          >
            <div className="absolute -inset-1 rounded-full bg-gradient-to-br from-accent to-ocean-to" />
            <Avatar name={user.name} src={user.photo_url} size={112} className="relative ring-4 ring-bg" />
          </motion.div>
          <div className="min-w-0 flex-1">
            <motion.h1 variants={rise} className="text-4xl font-bold tracking-tighter sm:text-6xl">
              {user.name}
            </motion.h1>
            <motion.p variants={rise} className="mt-1 text-muted">
              @{user.discord_username}
            </motion.p>
          </div>
          {editable && !editing && (
            <motion.div variants={rise}>
              <Button variant="soft" size="sm" onClick={() => setEditing(true)}>
                <Pencil className="size-3.5" /> Editar perfil
              </Button>
            </motion.div>
          )}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {editing ? (
            <ProfileEditor key="edit" user={user} onDone={() => setEditing(false)} />
          ) : (
            <motion.p key="bio" variants={rise} initial="hidden" animate="show" exit={{ opacity: 0 }} className="max-w-lg text-[15px] leading-relaxed">
              {user.bio || <span className="text-muted">{editable ? 'Conte em uma linha o que você gosta de ler.' : 'Sem bio ainda.'}</span>}
            </motion.p>
          )}
        </AnimatePresence>

        {!editing && <SocialLinks user={user} />}

        <CurrentlyReading user={user} />

        <motion.div variants={list} className="flex flex-wrap gap-3">
          <StatPill tone="flame" value={profile.current_streak} label={profile.current_streak === 1 ? 'dia seguido' : 'dias seguidos'} icon={<IconFlame size={24} />} />
          <StatPill tone="ocean" value={profile.books_read} label={profile.books_read === 1 ? 'livro lido' : 'livros lidos'} icon={<IconBookmark size={22} />} />
          <StatPill tone="violet" value={profile.longest_streak} label="recorde de dias" icon={<IconTrophy size={22} />} />
        </motion.div>
      </motion.section>

      {profile.reviews.length > 0 && (
        <section>
          <h2 className="text-xl font-semibold tracking-tight">Estante</h2>
          <p className="text-[13px] text-muted">Livros que {editable ? 'você resenhou' : 'resenhou'} — passe o mouse.</p>
          <Bookshelf reviews={profile.reviews} />
        </section>
      )}

      <section>
        <h2 className="pb-3 text-xl font-semibold tracking-tight">Resenhas</h2>
        {profile.reviews.length === 0 ? (
          <EmptyState title="Nenhuma resenha ainda" icon={<IconBookmark size={22} />}>
            {editable ? 'Quando você resenhar um livro, ele entra em "livros lidos".' : 'Quando resenhar um livro, aparece aqui.'}
          </EmptyState>
        ) : (
          <motion.div variants={list} initial="hidden" animate="show" className="flex flex-col gap-3">
            {profile.reviews.map((p) => (
              <PostCard key={p.id} post={p} photo={user.photo_url} />
            ))}
          </motion.div>
        )}
      </section>
    </div>
  );
}

/**
 * PATCH /me: bio, photo and social networks. The photo starts as the
 * Discord avatar; a custom URL is kept across logins.
 */
function ProfileEditor({ user, onDone }: { user: User; onDone: () => void }) {
  const { bio: initialBio, photo_url: photoUrl } = user;
  const initialSocial = { instagram: user.instagram ?? '', linkedin: user.linkedin ?? '', github: user.github ?? '' };
  const [social, setSocial] = useState(initialSocial);
  const [bio, setBio] = useState(initialBio);
  const [photo, setPhoto] = useState(photoUrl);
  const update = useUpdateMe();
  const photoValid = photo.trim() === '' || /^https?:\/\/\S+$/i.test(photo.trim());
  const handles = {
    instagram: toHandle('instagram', social.instagram),
    linkedin: toHandle('linkedin', social.linkedin),
    github: toHandle('github', social.github),
  };
  const valid = photoValid && SOCIAL_NETWORKS.every((n) => isValidHandle(n.key, handles[n.key]));
  const dirty = bio !== initialBio || photo !== photoUrl || SOCIAL_NETWORKS.some((n) => social[n.key] !== initialSocial[n.key]);
  return (
    <motion.form
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="flex max-w-lg flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        update.mutate({ bio: bio.trim(), photo_url: photo.trim(), ...handles }, { onSuccess: onDone });
      }}
    >
      <LeaveGuard when={dirty && !update.isSuccess} message="As mudanças no perfil ainda não foram salvas." />
      <Field label="Bio">
        <Textarea value={bio} onChange={(e) => setBio(e.target.value)} maxLength={160} className="min-h-20" autoFocus />
        <span className="self-end text-[12px] tabular-nums text-muted">{bio.length}/160</span>
      </Field>
      <Field label="Foto (URL)" error={photoValid ? undefined : 'Use um link que comece com http:// ou https://'}>
        <div className="flex items-center gap-3">
          <Avatar name="?" src={photoValid ? photo : undefined} size={44} />
          <Input type="url" value={photo} onChange={(e) => setPhoto(e.target.value)} placeholder="https://…" aria-invalid={!photoValid} />
        </div>
      </Field>
      {SOCIAL_NETWORKS.map((n) => (
        <Field key={n.key} label={n.label} error={isValidHandle(n.key, handles[n.key]) ? undefined : `Use seu usuário ou o link do seu perfil no ${n.label}`}>
          <Input
            value={social[n.key]}
            onChange={(e) => setSocial((s) => ({ ...s, [n.key]: e.target.value }))}
            placeholder="usuário ou link do perfil"
            autoComplete="off"
            aria-invalid={!isValidHandle(n.key, handles[n.key])}
          />
        </Field>
      ))}
      {update.error && <ErrorNote>{errorMessage(update.error)}</ErrorNote>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" loading={update.isPending} disabled={!valid} title={valid ? undefined : 'Corrija os campos marcados para salvar'}>
          Salvar
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>
          Cancelar
        </Button>
      </div>
    </motion.form>
  );
}
