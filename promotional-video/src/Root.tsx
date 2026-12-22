import '@fontsource-variable/inter'
import { Composition, Still } from 'remotion'
import { Promo } from './Promo'
import { FPS, HEIGHT, TOTAL, WIDTH } from './theme'

export function Root() {
  return (
    <>
      <Composition id="Promo" component={Promo} durationInFrames={TOTAL} fps={FPS} width={WIDTH} height={HEIGHT} />
      <Still id="Cover" component={() => <Promo coverFrame={1150} />} width={WIDTH} height={HEIGHT} />
    </>
  )
}
