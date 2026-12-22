import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { Background } from './components/Background'
import { Scene1Brand } from './scenes/Scene1Brand'
import { Scene2Tablet } from './scenes/Scene2Tablet'
import { Scene3Phone } from './scenes/Scene3Phone'
import { Scene4Features } from './scenes/Scene4Features'
import { Scene5Final } from './scenes/Scene5Final'
import { FONT } from './theme'

/** The whole 40-second film. Every scene reads the same global frame, so hand-overs overlap smoothly. */
export function Promo({ coverFrame }: { coverFrame?: number }) {
  const current = useCurrentFrame()
  const f = coverFrame ?? current
  return (
    <AbsoluteFill style={{ fontFamily: FONT, overflow: 'hidden' }}>
      <Background f={f} />
      <Scene1Brand f={f} />
      <Scene2Tablet f={f} />
      <Scene3Phone f={f} />
      <Scene4Features f={f} />
      <Scene5Final f={f} />
    </AbsoluteFill>
  )
}
