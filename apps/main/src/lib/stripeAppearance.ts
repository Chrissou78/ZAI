import type { Appearance } from '@stripe/stripe-js'

// Tokens from src/styles/tokens.css: --ink, --paper, --btn-fill (burgundy), --line, --fg-2, Montserrat, square corners.
export const stripeAppearance: Appearance = {
  theme: 'flat',
  variables: {
    colorPrimary: '#0a0a0a', colorBackground: '#ffffff', colorText: '#0a0a0a', colorTextSecondary: '#4a5368', colorDanger: '#7D1E2C',
    fontFamily: 'Montserrat, system-ui, sans-serif', borderRadius: '0px', spacingUnit: '4px',
  },
  rules: { '.Input': { border: '1px solid #d9d0bb' }, '.Label': { textTransform: 'uppercase', letterSpacing: '0.12em', fontSize: '11px' } },
}

export const stripeFonts = [{ cssSrc: 'https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600&display=swap' }]
