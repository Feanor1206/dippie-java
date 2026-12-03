const assetRoot = '/assets/dieppie';
const assetRevision = '7b5e2f22';
const wordmarkRevision = '3539289d';

function vector(path: string, width: number, height: number, revision = assetRevision) {
  return { src: `${path}?v=${revision}`, width, height };
}

export const dieppieAssets = {
  brand: {
    logoWordmark: vector(`${assetRoot}/brand/logo-wordmark.svg`, 340, 110, wordmarkRevision),
    logoLockup: vector(`${assetRoot}/brand/logo-lockup.svg`, 420, 104, wordmarkRevision),
    logoMark: vector(`${assetRoot}/brand/logo-mark.svg`, 136, 116),
    favicon: vector('/favicon.svg', 64, 64),
  },
  mascot: {
    mainIdle: vector(`${assetRoot}/mascot/main-idle.svg`, 256, 256),
    mainWave: vector(`${assetRoot}/mascot/main-wave.svg`, 256, 256),
    mainHappy: vector(`${assetRoot}/mascot/main-happy.svg`, 256, 256),
    mainThinking: vector(`${assetRoot}/mascot/main-thinking.svg`, 256, 256),
    mainSleepy: vector(`${assetRoot}/mascot/main-sleepy.svg`, 256, 256),
    mainPopcorn: vector(`${assetRoot}/mascot/main-popcorn.svg`, 256, 256),
    mainTicket: vector(`${assetRoot}/mascot/main-ticket.svg`, 256, 256),
    mainConfused: vector(`${assetRoot}/mascot/main-confused.svg`, 256, 256),
    companionIdle: vector(`${assetRoot}/mascot/companion-idle.svg`, 256, 256),
    companionSleepy: vector(`${assetRoot}/mascot/companion-sleepy.svg`, 256, 256),
    companionHappy: vector(`${assetRoot}/mascot/companion-happy.svg`, 256, 256),
    companionAnnoyed: vector(`${assetRoot}/mascot/companion-annoyed.svg`, 256, 256),
    companionCurious: vector(`${assetRoot}/mascot/companion-curious.svg`, 256, 256),
    companionPopcorn: vector(`${assetRoot}/mascot/companion-popcorn.svg`, 256, 256),
    duoIdle: vector(`${assetRoot}/mascot/duo-idle.svg`, 432, 256),
    duoHappy: vector(`${assetRoot}/mascot/duo-happy.svg`, 432, 256),
    duoCinema: vector(`${assetRoot}/mascot/duo-cinema.svg`, 432, 256),
    duoWelcome: vector(`${assetRoot}/mascot/duo-welcome.svg`, 432, 256),
  },
  stickers: {
    ticket: vector(`${assetRoot}/stickers/ticket.svg`, 128, 128),
    popcorn: vector(`${assetRoot}/stickers/popcorn.svg`, 128, 128),
    sparkle: vector(`${assetRoot}/stickers/sparkle.svg`, 128, 128),
    heart: vector(`${assetRoot}/stickers/heart.svg`, 128, 128),
    search: vector(`${assetRoot}/stickers/search.svg`, 128, 128),
    storybook: vector(`${assetRoot}/stickers/storybook.svg`, 128, 128),
  },
  illustrations: {
    emptySearch: vector(`${assetRoot}/illustrations/empty-search.svg`, 432, 234),
    emptyLibrary: vector(`${assetRoot}/illustrations/empty-library.svg`, 432, 234),
    welcome: vector(`${assetRoot}/illustrations/welcome.svg`, 432, 234),
    error404: vector(`${assetRoot}/illustrations/error-404.svg`, 432, 234),
    cinebot: vector(`${assetRoot}/illustrations/cinebot.svg`, 432, 234),
    loading: vector(`${assetRoot}/illustrations/loading.svg`, 432, 234),
    heroHome: vector(`${assetRoot}/illustrations/hero-home.svg`, 1200, 400),
  },
} as const;
