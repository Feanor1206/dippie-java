import { safeImageUrl } from '@/lib/safeUrl';
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { normalizeGenreLabels, resolveRatingSummary } from '@/lib/labels';
import type { CatalogSeriesSummary } from '@/lib/services/catalogService';
import type { SeriesCard } from '@/lib/services/seriesCardService';
import { formatSeriesCounts, formatYearRange, pickSeriesArtwork } from '@/features/series/seriesBrowseUtils';
import { VipBadge } from '@/features/profiles/components/VipBadge';

export type SeriesDetailBannerProps = {
  series: CatalogSeriesSummary;
  card: SeriesCard | null;
  seasonCount: number;
  episodeCount: number;
  nextEpisodeAction: React.ReactNode;
  seriesActions?: React.ReactNode;
  isVipSeries?: boolean;
};

function parseFallbackGenreIds(series: CatalogSeriesSummary): string[] {
  if (typeof series.genreIds === 'string' && series.genreIds.trim()) {
    return series.genreIds.split(',');
  }
  if (typeof series.genreIdsJson === 'string' && series.genreIdsJson.trim()) {
    try {
      const parsed = JSON.parse(series.genreIdsJson);
      if (Array.isArray(parsed)) return parsed.filter((item): item is string => typeof item === 'string');
    } catch {
      return series.genreIdsJson.split(',');
    }
  }
  return [];
}

export function SeriesDetailBanner({
  series,
  card,
  seasonCount,
  episodeCount,
  nextEpisodeAction,
  seriesActions,
  isVipSeries = false,
}: SeriesDetailBannerProps) {
  const artwork = pickSeriesArtwork(card || {}, 'backdrop');
  const [stage, setStage] = useState<0 | 1 | 2>(0);

  useEffect(() => {
    setStage(0);
  }, [artwork.primary, artwork.fallback]);

  const primary = safeImageUrl(artwork.primary);
  const fallback = safeImageUrl(artwork.fallback);
  const activeBackdrop = stage === 0 ? primary || fallback : stage === 1 ? fallback : null;
  const years = formatYearRange(
    card?.releaseYearStart ?? series.releaseYearStart,
    card?.releaseYearEnd ?? series.releaseYearEnd
  );
  const counts = formatSeriesCounts(
    card?.seasonCount ?? (seasonCount > 0 ? seasonCount : null),
    card?.episodeCount ?? (episodeCount > 0 ? episodeCount : null)
  );
  const genreLabels = normalizeGenreLabels(
    card && card.genres.length > 0 ? card.genres : parseFallbackGenreIds(series)
  );
  const synopsis = series.synopsis || card?.synopsis;
  const originalTitle = series.originalTitle || card?.originalTitle;
  const ratingSummary = resolveRatingSummary(card);

  return (
    <header
      data-testid="series-detail-banner"
      data-reveal-section=""
      className={`series-detail-banner ${activeBackdrop ? 'series-detail-banner--art' : ''}`}
    >
      <div className="min-w-0 px-4 pb-4 sm:px-6 sm:pb-5">
        <nav aria-label="Đường dẫn" className="flex flex-wrap items-center gap-x-2 text-xs font-semibold text-muted">
          <Link
            to="/series"
            data-testid="series-breadcrumb-link"
            className="inline-flex min-h-[44px] min-w-[44px] items-center text-brand-dark underline-offset-4 hover:underline"
          >
            Phim bộ
          </Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page" className="truncate">
            {series.title}
          </span>
        </nav>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="page-title">{series.title}</h1>
              {isVipSeries && <VipBadge data-testid="series-banner-vip-badge" />}
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium text-muted">
              {years && (
                <span data-testid="series-banner-years">
                  {years}
                </span>
              )}
              {counts && (
                <span data-testid="series-banner-counts">
                  {counts}
                </span>
              )}
              <span data-testid="series-banner-rating" className="series-genre-pill bg-honey/50">
                {ratingSummary.hasRating ? `★ ${ratingSummary.label}` : ratingSummary.label}
              </span>
            </div>

            {genreLabels.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5" data-testid="series-banner-genres">
                {genreLabels.map((label) => (
                  <span key={label} className="series-genre-pill">
                    {label}
                  </span>
                ))}
              </div>
            )}
          </div>

          {nextEpisodeAction}
        </div>

        {seriesActions}

        {(synopsis || originalTitle || series.studios) && (
          <details className="mt-2 max-w-3xl text-sm text-muted">
            <summary className="min-h-[44px] w-fit cursor-pointer rounded-md py-3 font-semibold text-brand-dark hover:underline">
              Giới thiệu phim bộ
            </summary>
            <div className="motion-details-body space-y-2 border-l-2 border-surface-border pl-3 leading-relaxed">
              {synopsis && <p>{synopsis}</p>}
              {originalTitle && <p className="text-xs opacity-90">Tên gốc: {originalTitle}</p>}
              {series.studios && <p className="text-xs opacity-90">Hãng phim: {series.studios}</p>}
            </div>
          </details>
        )}
      </div>
      {activeBackdrop && (
        <div className="series-detail-art">
          <img
            src={activeBackdrop}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setStage(primary === activeBackdrop && fallback && fallback !== primary ? 1 : 2)}
          />
        </div>
      )}
    </header>
  );
}
