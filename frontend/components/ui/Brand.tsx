import React, { useState } from 'react';
import { dieppieAssets } from '@/lib/dieppieAssets';

const slots = {
  wordmark: dieppieAssets.brand.logoWordmark,
  lockup: dieppieAssets.brand.logoLockup,
  home: dieppieAssets.illustrations.heroHome,
  cinema: dieppieAssets.mascot.duoCinema,
  family: dieppieAssets.mascot.duoWelcome,
  library: dieppieAssets.illustrations.emptyLibrary,
  search: dieppieAssets.illustrations.emptySearch,
  notFound: dieppieAssets.illustrations.error404,
  welcome: dieppieAssets.illustrations.welcome,
  cineBot: dieppieAssets.illustrations.cinebot,
  thinking: dieppieAssets.mascot.mainThinking,
  loading: dieppieAssets.illustrations.loading,
  ticket: dieppieAssets.stickers.ticket,
  storybook: dieppieAssets.stickers.storybook,
} as const;

type IllustrationProps = Omit<React.ComponentProps<'img'>, 'src' | 'onError' | 'width' | 'height'> & {
  slot: keyof typeof slots;
  fallback?: React.ReactNode;
};

export function MascotIllustration({ slot, alt = '', fallback = null, ...props }: IllustrationProps) {
  const asset = slots[slot];
  const [failedSrc, setFailedSrc] = useState<string>();
  if (asset.src === failedSrc) return fallback;
  return <img alt={alt} decoding="async" {...asset} {...props} onError={() => setFailedSrc(asset.src)} />;
}

export function BrandWordmark({ variant = 'wordmark' }: { variant?: 'wordmark' | 'lockup' }) {
  return (
    <MascotIllustration
      slot={variant}
      alt="Dieppie"
      className={variant === 'lockup' ? 'brand-wordmark brand-wordmark--lockup' : 'brand-wordmark'}
      fallback={<span className="comic-wordmark">Dieppie</span>}
    />
  );
}

export function BrandLoading({ children }: { children: string }) {
  return (
    <div className="brand-loading" role="status">
      <MascotIllustration slot="loading" className="loading-illustration" />
      <span>{children}</span>
    </div>
  );
}
