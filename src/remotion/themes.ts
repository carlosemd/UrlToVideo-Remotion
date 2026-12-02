import type {ThemeName} from './schema';

export type ThemeConfig = {
  label: string;
  background: string;
  backgroundAccent: string;
  foreground: string;
  muted: string;
  accent: string;
  accentText: string;
  headlineFont: string;
  bodyFont: string;
  kickerSpacing: number;
};

export const themes: Record<ThemeName, ThemeConfig> = {
  editorial: {
    label: 'Editorial',
    background: '#f4efe6',
    backgroundAccent: '#e4d8c4',
    foreground: '#1c1a17',
    muted: '#6d6558',
    accent: '#c4462c',
    accentText: '#ffffff',
    headlineFont: "'Archivo Black', sans-serif",
    bodyFont: "'Inter Variable', sans-serif",
    kickerSpacing: 10,
  },
  neon: {
    label: 'Neon',
    background: '#080b1a',
    backgroundAccent: '#1b1f45',
    foreground: '#f7f8ff',
    muted: '#98a1c4',
    accent: '#5cf2d0',
    accentText: '#062019',
    headlineFont: "'Archivo Black', sans-serif",
    bodyFont: "'Inter Variable', sans-serif",
    kickerSpacing: 12,
  },
  minimal: {
    label: 'Minimal',
    background: '#101115',
    backgroundAccent: '#20232c',
    foreground: '#fafafa',
    muted: '#a4a8b2',
    accent: '#f4cf70',
    accentText: '#1a1608',
    headlineFont: "'Inter Variable', sans-serif",
    bodyFont: "'Inter Variable', sans-serif",
    kickerSpacing: 14,
  },
  lime: {
    label: 'Lima',
    background: '#3f4a3c',
    backgroundAccent: '#2a3228',
    foreground: '#ffffff',
    muted: '#a3af9e',
    accent: '#23ed1e',
    accentText: '#0b1409',
    headlineFont: "'Archivo Black', sans-serif",
    bodyFont: "'Inter Variable', sans-serif",
    kickerSpacing: 8,
  },
  ember: {
    label: 'Brasa',
    background: '#1a1210',
    backgroundAccent: '#3a1e17',
    foreground: '#fff7ef',
    muted: '#c3a79b',
    accent: '#ff6b35',
    accentText: '#1a0a05',
    headlineFont: "'Archivo Black', sans-serif",
    bodyFont: "'Inter Variable', sans-serif",
    kickerSpacing: 9,
  },
  ocean: {
    label: 'Oceano',
    background: '#081a2b',
    backgroundAccent: '#123c56',
    foreground: '#f0f9ff',
    muted: '#8fb4c9',
    accent: '#35d0ff',
    accentText: '#03222f',
    headlineFont: "'Archivo Black', sans-serif",
    bodyFont: "'Inter Variable', sans-serif",
    kickerSpacing: 11,
  },
  sunset: {
    label: 'Pôr do sol',
    background: '#fdf0f3',
    backgroundAccent: '#f6d8e3',
    foreground: '#2a1230',
    muted: '#8a6072',
    accent: '#d6336c',
    accentText: '#ffffff',
    headlineFont: "'Inter Variable', sans-serif",
    bodyFont: "'Inter Variable', sans-serif",
    kickerSpacing: 16,
  },
  cyber: {
    label: 'Cyber',
    background: '#0d0718',
    backgroundAccent: '#2a1240',
    foreground: '#f7efff',
    muted: '#b09ac6',
    accent: '#c84dff',
    accentText: '#170425',
    headlineFont: "'Archivo Black', sans-serif",
    bodyFont: "'Inter Variable', sans-serif",
    kickerSpacing: 15,
  },
  cobalt: {
    label: 'Cobalto',
    background: '#eef2ff',
    backgroundAccent: '#dbe4ff',
    foreground: '#101a3a',
    muted: '#5c6890',
    accent: '#2f4fff',
    accentText: '#ffffff',
    headlineFont: "'Archivo Black', sans-serif",
    bodyFont: "'Inter Variable', sans-serif",
    kickerSpacing: 6,
  },
  matcha: {
    label: 'Matcha',
    background: '#eef3e8',
    backgroundAccent: '#d9e6cc',
    foreground: '#1c2b17',
    muted: '#62735a',
    accent: '#4c8c3f',
    accentText: '#ffffff',
    headlineFont: "'Inter Variable', sans-serif",
    bodyFont: "'Inter Variable', sans-serif",
    kickerSpacing: 13,
  },
};

export const themeNames = Object.keys(themes) as ThemeName[];
