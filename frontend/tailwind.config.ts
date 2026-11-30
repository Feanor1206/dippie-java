import type { Config } from 'tailwindcss';

const color = (token: string) => `rgb(var(--color-${token}) / <alpha-value>)`;

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './features/**/*.{js,ts,jsx,tsx,mdx}',
    './lib/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        ink: color('ink'),
        paper: color('canvas'),
        'paper-white': color('surface'),
        muted: color('muted'),
        sage: color('sage'),
        mint: color('sage-light'),
        honey: color('honey'),
        terracotta: color('terracotta'),
        background: color('canvas'),
        foreground: color('ink'),
        surface: {
          DEFAULT: color('surface'),
          elevated: color('elevated'),
          muted: color('canvas'),
          hover: color('sage-light'),
          border: color('outline'),
        },
        brand: {
          DEFAULT: color('sage'),
          foreground: color('ink'),
          hover: color('sage-hover'),
          active: color('sage-active'),
          dark: color('forest'),
          rose: color('rose'),
          light: color('sage-light'),
          muted: color('sage-light'),
          subtle: 'rgb(var(--color-sage) / 0.18)',
        },
        danger: {
          DEFAULT: '#ef4444',
          hover: '#dc2626',
          muted: '#7f1d1d',
        },
        cinema: { red: color('sage'), 'red-hover': color('sage-active'), 'red-muted': color('sage-light') },
      },
      fontFamily: {
        sans: ['var(--font-body)'],
        display: ['var(--font-display)'],
      },
      boxShadow: {
        brand: 'var(--shadow-card)',
        'brand-sm': 'var(--shadow-press)',
        'brand-lg': 'var(--shadow-panel)',
        'red-sm': 'var(--shadow-press)',
        'red-lg': 'var(--shadow-panel)',
        'card-hover': 'var(--shadow-panel)',
      },
      transitionTimingFunction: {
        'in-out-smooth': 'cubic-bezier(0.65, 0, 0.35, 1)',
        overshoot: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
        'out-smooth': 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
      transitionDuration: {
        fast: '180ms',
        smooth: '220ms',
        reveal: '240ms',
        progress: '240ms',
      },
      animation: {
        'fade-in': 'fadeIn 0.2s cubic-bezier(0.22, 1, 0.36, 1) forwards',
        'slide-up': 'slideUp 0.28s cubic-bezier(0.22, 1, 0.36, 1) forwards',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [],
};

export default config;
