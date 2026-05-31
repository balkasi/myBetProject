export const COLORS = {
  // Arka planlar
  bg: '#0D1B2A',
  card: '#141C27',

  // Vurgu
  teal: '#00D4AA',
  amber: '#F5A623',

  // Metin
  textPrimary: '#E8EDF2',
  textSecondary: '#6B7A8D',

  // Durum
  winGreen: '#27AE60',
  lossRed: '#E74C3C',
  pending: '#F39C12',
  locked: '#4A5568',

  // Input border
  borderDefault: '#1E2D3D',
  borderFocused: '#00D4AA',
  borderError: '#E74C3C',
};

export const FONTS = {
  // DM Sans — başlıklar
  h1: { fontSize: 28, fontWeight: '700', color: COLORS.textPrimary },
  h2: { fontSize: 22, fontWeight: '600', color: COLORS.textPrimary },
  h3: { fontSize: 18, fontWeight: '500', color: COLORS.textPrimary },

  // Inter — gövde
  body: { fontSize: 15, fontWeight: '400', color: COLORS.textPrimary },
  caption: { fontSize: 12, fontWeight: '400', color: COLORS.textSecondary },

  // Oran badge
  odds: { fontSize: 20, fontWeight: '700', color: COLORS.teal },
};

export const RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  full: 999,
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};
