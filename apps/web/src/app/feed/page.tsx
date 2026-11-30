import React from 'react';
import { formatBdDate } from '@kinnipaw/utils';
import { createClient } from '@/lib/supabase/server';
import {
  GlassAlert,
  GlassBadge,
  GlassCard,
  GlassEmptyState,
  GlassHero,
  GlassLinkButton,
  GlassPageContainer,
} from '@/components/ui/liquid';
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  CompassIcon,
  LogInIcon,
  PawIcon,
} from '@/components/ui/icons';
import {
  FeedComposer,
  FeedPostCard,
  type FeedPostItem,
} from '@/components/features/FeedInteractive';

interface RawAuthor {
  id: string;
  username: string | null;
  display_name: string | null;
}

interface RawFeedPost {
  id: string;
  body: string | null;
  post_type: string;
  created_at: string;
  author: RawAuthor | RawAuthor[] | null;
  comments: Array<{ count: number }> | null;
  reactions: Array<{ reaction_type: string; user_id: string }> | null;
}

function normalizeAuthor(author: RawAuthor | RawAuthor[] | null): RawAuthor | null {
  if (!author) return null;
  return Array.isArray(author) ? (author[0] ?? null) : author;
}

export default async function FeedPage() {
  const supabase = await createClient();

  const [userRes, postsRes] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from('posts')
      .select(
        'id, body, post_type, created_at, author:profiles(id, username, display_name), comments(count), reactions(reaction_type, user_id)'
      )
      .eq('is_published', true)
      .eq('visibility', 'public')
      .order('created_at', { ascending: false })
      .limit(20),
  ]);

  const user = userRes.data.user;
  const postsError = postsRes.error;
  const rawPosts = (postsRes.data as unknown as RawFeedPost[] | null) ?? [];

  // Strip raw user_id lists from public reactions before passing to client components
  const feedItems: FeedPostItem[] = rawPosts.map((post) => {
    const rawReactions = Array.isArray(post.reactions) ? post.reactions : [];
    const userReaction = user ? rawReactions.find((r) => r.user_id === user.id) : undefined;

    return {
      id: post.id,
      body: post.body,
      post_type: post.post_type,
      created_at: post.created_at,
      formatted_date: formatBdDate(post.created_at),
      author: normalizeAuthor(post.author),
      comment_count: post.comments?.[0]?.count ?? 0,
      reaction_count: rawReactions.length,
      user_reacted: Boolean(userReaction),
      user_reaction_type: userReaction?.reaction_type ?? null,
    };
  });

  return (
    <GlassPageContainer size="narrow" className="space-y-6">
      <GlassHero
        eyebrow={
          <GlassBadge tone="dark" icon={<CompassIcon size={13} />}>
            Public Community Feed • Bangladesh
          </GlassBadge>
        }
        title="Animal Community Feed"
        description="Share daily care updates, rescue milestones, and compassionate advice with guardians and rescuers across Bangladesh."
        actions={
          user ? (
            <GlassLinkButton href="/animals" variant="glass" size="sm">
              <PawIcon size={15} />
              <span>My Animals</span>
            </GlassLinkButton>
          ) : (
            <GlassLinkButton href="/sign-in" variant="glass" size="sm">
              <LogInIcon size={15} />
              <span>Sign In</span>
            </GlassLinkButton>
          )
        }
      />

      {/* Post Creation Box */}
      {user ? (
        <FeedComposer />
      ) : (
        <GlassCard variant="warm" padding="md" className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#D98769] to-[#B86548] text-white shadow-sm">
            <PawIcon size={22} />
          </div>
          <h2 className="mt-3 text-lg font-extrabold text-[#17211D]">
            Join the KINNIPAW Community
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#4E5D55] leading-relaxed">
            Sign in to share care updates, ask questions, or connect with rescuers across
            Bangladesh.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <GlassLinkButton href="/sign-in" variant="primary" size="md">
              <LogInIcon size={15} />
              <span>Sign In</span>
            </GlassLinkButton>
            <GlassLinkButton href="/sign-up" variant="glass" size="md">
              <span>Register</span>
              <ArrowRightIcon size={15} />
            </GlassLinkButton>
          </div>
        </GlassCard>
      )}

      {/* Feed List */}
      <section aria-label="Community posts" className="space-y-5">
        {postsError ? (
          <GlassAlert
            tone="danger"
            icon={<AlertTriangleIcon size={18} className="text-red-700" />}
            title="Could not load community feed"
          >
            We ran into a temporary issue loading public community posts. Please refresh the page
            to try again.
          </GlassAlert>
        ) : feedItems.length === 0 ? (
          <GlassEmptyState
            icon={<PawIcon size={28} />}
            title="No community posts yet"
            description="Be the first guardian or rescuer to share a story with the ecosystem."
          />
        ) : (
          feedItems.map((post) => (
            <FeedPostCard key={post.id} post={post} isAuthenticated={Boolean(user)} />
          ))
        )}
      </section>
    </GlassPageContainer>
  );
}
