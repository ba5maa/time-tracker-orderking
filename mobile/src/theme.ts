/** Design tokens: one place for colour, spacing, radius and type. */
export const colors = {
  bg: '#F5F6FA',
  surface: '#FFFFFF',
  ink: '#1A1A2E',
  muted: '#6B7084',
  border: '#E4E6EE',
  primary: '#E94560',
  primarySoft: '#FDE8EC',
  navy: '#1A1A2E',
  success: '#15803D',
  successSoft: '#DCFCE7',
  warning: '#B45309',
  warningSoft: '#FEF3C7',
  danger: '#B91C1C',
  dangerSoft: '#FEE2E2',
  info: '#1D4ED8',
  infoSoft: '#DBEAFE',
  skeleton: '#E9EBF2',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;

export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

export const shadow = {
  shadowColor: '#1A1A2E',
  shadowOpacity: 0.06,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 2,
} as const;
