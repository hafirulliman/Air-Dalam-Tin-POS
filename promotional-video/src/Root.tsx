import '@fontsource-variable/inter'
import { Composition, Still } from 'remotion'
import { Promo } from './Promo'
import { Film3D } from './three/Film3D'
import { FPS, HEIGHT, TOTAL, WIDTH } from './theme'

export function Root() {
  return (
    <>
      <Composition id="PromoFlat" component={Promo} durationInFrames={TOTAL} fps={FPS} width={WIDTH} height={HEIGHT} />
      <Composition id="Promo" component={Film3D} durationInFrames={TOTAL} fps={FPS} width={WIDTH} height={HEIGHT} />
      <Still id="Cover" component={() => <Film3D frame={1190} />} width={WIDTH} height={HEIGHT} />
    </>
  )
}
