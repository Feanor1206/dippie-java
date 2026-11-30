import { YouTubeLink } from '@/components/ui/YouTubeLink';
import { useOptionalAuth } from '@/lib/context/AuthContext';
import React from 'react';
import { Link } from 'react-router';
import { Bookmark, Heart, Loader2, RefreshCw, Star } from 'lucide-react';
import { ArtworkImage } from '@/features/series/components/ArtworkImage';
import {
  cleanMediaTitle,
  formatGenreList,
  formatRuntime,
  formatYear,
  resolveRatingSummary,
  toCompactCardArtworkUrl,
} from '@/lib/labels';
import { buildMediaItemHref } from '@/lib/services/mediaRouting';
import { isMediaExternalOnly, resolveExternalYoutubeWatchUrl } from '@/lib/services/playbackSource';
import type { Movie } from '@/types/movie';
import { useWatchlist } from '@/lib/context/WatchlistContext';

type MovieCardProps = {
  movie: Movie;
  fluid?: boolean;
  actionMode?: 'watchlist' | 'favorite';
};

export function MovieCard({ movie, fluid = false, actionMode = 'watchlist' }: MovieCardProps) {
  const {
    isWatchlisted,
    toggleWatchlist,
    isFavorite,
    toggleFavorite,
    isActionPending,
    isActionUnconfirmed,
    getActionIntent,
  } = useWatchlist();
  const auth = typeof useOptionalAuth === 'function' ? useOptionalAuth() : null;
  const isKidMode = Boolean(auth?.isKidMode);

  const displayTitle = cleanMediaTitle(movie.title);
  const isFavoriteMode = actionMode === 'favorite';
  const actionKey = isFavoriteMode ? 'favorite' : 'watchlist';
  const isSaved = isFavoriteMode
    ? typeof isFavorite === 'function' && isFavorite(movie.id)
    : isWatchlisted(movie.id);
  const isPending = isActionPending(movie.id, actionKey);
  const isUnconfirmed = isActionUnconfirmed(movie.id, actionKey);
  const unconfirmedIntent = isUnconfirmed ? getActionIntent(movie.id, actionKey) : null;

  const buttonAriaLabel = isPending
    ? `Đang cập nhật ${isFavoriteMode ? 'Yêu thích' : 'Xem sau'} cho ${displayTitle}…`
    : isFavoriteMode
    ? isUnconfirmed
      ? unconfirmedIntent === 'add'
        ? `Chưa thêm được ${displayTitle} vào Yêu thích, nhấn để thử lại`
        : `Chưa bỏ được ${displayTitle} khỏi Yêu thích, nhấn để thử lại`
      : isSaved
      ? `Bỏ ${displayTitle} khỏi Yêu thích`
      : `Thêm ${displayTitle} vào Yêu thích`
    : isUnconfirmed
    ? unconfirmedIntent === 'add'
      ? `Chưa lưu được ${displayTitle} vào Xem sau, nhấn để thử lại`
      : `Chưa bỏ được ${displayTitle} khỏi Xem sau, nhấn để thử lại`
    : isSaved
    ? `Bỏ ${displayTitle} khỏi Xem sau`
    : `Thêm ${displayTitle} vào Xem sau`;

  const buttonTitle = isUnconfirmed
    ? unconfirmedIntent === 'add'
      ? isFavoriteMode
        ? 'Chưa thêm được vào Yêu thích, nhấn để thử lại'
        : 'Chưa lưu được vào Xem sau, nhấn để thử lại'
      : isFavoriteMode
      ? 'Chưa bỏ được khỏi Yêu thích, nhấn để thử lại'
      : 'Chưa bỏ được khỏi Xem sau, nhấn để thử lại'
    : undefined;

  const compactPoster =
    typeof toCompactCardArtworkUrl === 'function' ? toCompactCardArtworkUrl(movie.poster) : movie.poster;
  const ratingSummary = resolveRatingSummary(movie);
  const metaLine = [formatYear(movie.year), formatRuntime(movie.runtime)].filter(Boolean).join(' · ');
  const genresText = formatGenreList(movie.genres);
  const externalOnly =
    typeof isMediaExternalOnly === 'function'
      ? isMediaExternalOnly(movie)
      : Boolean(movie.externalOnly || movie.external_only || movie.canEmbed === false || movie.can_embed === false);
  const externalYoutubeUrl = externalOnly
    ? typeof resolveExternalYoutubeWatchUrl === 'function'
      ? resolveExternalYoutubeWatchUrl(movie)
      : movie.youtubeWatchUrl || movie.youtube_watch_url || null
    : null;
  const mediaHref = buildMediaItemHref(movie);

  return (
    <div
      data-reveal-item=""
      className={`group min-w-0 ${
        fluid ? 'w-full' : 'w-[155px] shrink-0 sm:w-[185px] md:w-[205px]'
      }`}
    >
      <article className="movie-card h-full">
        <ArtworkImage src={compactPoster} alt="" title={displayTitle} seed={movie.id} aspectClassName="aspect-[4/5]">
          <span
            data-testid="movie-rating-badge"
            className="film-art-badge film-label inline-flex items-center gap-1"
          >
            {ratingSummary.hasRating ? (
              <>
                <Star size={12} className="fill-current" aria-hidden="true" />
                {ratingSummary.compactLabel}
              </>
            ) : (
              <span>{ratingSummary.compactLabel}</span>
            )}
          </span>

          {isUnconfirmed && (
            <span
              data-testid="unconfirmed-badge"
              className="absolute bottom-2 left-2 flex items-center gap-1 rounded bg-honey px-2 py-1 text-xs font-semibold text-ink"
            >
              <RefreshCw size={10} className="stroke-[2.5]" />
              {unconfirmedIntent === 'add' ? 'Chưa lưu' : 'Chưa bỏ'}
            </span>
          )}

        </ArtworkImage>

        <div className="movie-card-body">
          <h3 className="movie-card-title">
            <Link to={mediaHref} className="movie-card-link">
              {displayTitle}
            </Link>
          </h3>
          <button
            type="button"
            data-testid={isFavoriteMode ? 'movie-card-favorite-btn' : 'movie-card-watchlist-btn'}
            aria-label={buttonAriaLabel}
            aria-pressed={isSaved}
            title={buttonTitle}
            disabled={isPending}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (isFavoriteMode) void toggleFavorite(movie.id, displayTitle, movie.poster);
              else void toggleWatchlist(movie.id, displayTitle, movie.poster);
            }}
            className={`movie-card-actions icon-button disabled:opacity-60 ${
              isUnconfirmed
                ? 'border-ink bg-honey text-ink'
                : isSaved
                ? isFavoriteMode ? 'bg-brand-rose/45 text-ink' : 'bg-mint text-ink'
                : 'bg-paper-white text-ink'
            }`}
          >
            {isPending ? (
              <Loader2 size={15} className="animate-spin" />
            ) : isUnconfirmed ? (
              <RefreshCw size={15} className="stroke-[2.5]" />
            ) : isFavoriteMode ? (
              <Heart size={15} className={isSaved ? 'fill-current' : ''} />
            ) : (
              <Bookmark size={15} className={isSaved ? 'fill-current' : ''} />
            )}
          </button>
          {externalOnly && !isKidMode && (
            <span
              data-testid="movie-external-badge"
              className="mt-1 inline-flex items-center rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-[0.625rem] font-semibold text-amber-900"
            >
              Chỉ mở trên YouTube
            </span>
          )}

          {metaLine && (
            <div className="mt-1 flex items-center justify-between text-xs text-muted">
              <span>{metaLine}</span>
            </div>
          )}

          {genresText && (
            <p className="mt-1 truncate text-xs text-muted" data-testid="movie-card-genres">
              {genresText}
            </p>
          )}

          {externalOnly && !isKidMode && externalYoutubeUrl && (
            <YouTubeLink
              url={externalYoutubeUrl}
              testId="movie-open-youtube-link"
              className="relative z-20 inline-flex min-h-[44px] items-center text-xs font-semibold text-brand-dark underline underline-offset-4"
            >
              Mở trên YouTube
            </YouTubeLink>
          )}
        </div>
      </article>
    </div>
  );
}
