import type { CSSProperties, ReactNode } from 'react'

type Tone = 'auto' | 'dark' | 'glacier' | 'ochre' | 'ivory'

const tones: Record<Exclude<Tone, 'auto'>, CSSProperties> = {
  dark: { backgroundColor: '#162440', color: 'rgba(245,241,232,0.7)' },
  glacier: { backgroundColor: '#8fb0c9', color: '#0a0a0a' },
  ochre: { backgroundColor: '#d4a574', color: '#3a2a0f' },
  ivory: { backgroundColor: '#ece6d6', color: '#4a5368' },
}

export default function Placeholder({
  label,
  ratio = '4/5',
  tone = 'auto',
  children,
  style,
  className = '',
}: {
  label?: string
  ratio?: string
  tone?: Tone
  children?: ReactNode
  style?: CSSProperties
  className?: string
}) {
  const toneStyle = tone === 'auto' ? {} : tones[tone]
  return (
    <div className={`ph ${className}`} style={{ aspectRatio: ratio, ...toneStyle, ...style }}>
      {label && <span className="ph__label">{label}</span>}
      {children}
    </div>
  )
}
