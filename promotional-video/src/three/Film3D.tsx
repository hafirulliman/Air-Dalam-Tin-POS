import { ContactShadows, Environment, Lightformer } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { ThreeCanvas } from '@remotion/three'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import * as THREE from 'three'
import { FONT, HEIGHT, kf, WIDTH } from '../theme'
import { type Images, useImages } from './assets'
import { Phone3D, Tablet3D } from './Devices3D'
import { LogoTile, Printer3D } from './Printer3D'
import * as TL from './timeline'

const FLOOR_Y = -2.0
const INK = '#1C2128'
const INK2 = '#5E6875'
const BLUE = '#3E9FD3'

function CameraRig({ f }: { f: number }) {
  const cam = useThree((s) => s.camera)
  const { dist, az, el, target } = TL.camera(f)
  cam.position.set(
    target[0] + dist * Math.sin(az) * Math.cos(el),
    target[1] + dist * Math.sin(el),
    target[2] + dist * Math.cos(az) * Math.cos(el),
  )
  cam.lookAt(target[0], target[1], target[2])
  return null
}

function Posed({ pose, children }: { pose: TL.Pose; children: React.ReactNode }) {
  if (pose.v <= 0) return null
  return (
    <group position={pose.p} rotation={new THREE.Euler(pose.r[0], pose.r[1], pose.r[2], 'YXZ')} scale={pose.s}>
      {children}
    </group>
  )
}

/** A soft Gaussian falloff, used for every shadow on the floor. */
let gaussTex: THREE.Texture | null = null
function gaussian() {
  if (gaussTex) return gaussTex
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  const img = g.createImageData(256, 256)
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 256; x++) {
      const dx = (x - 127.5) / 128
      const dy = (y - 127.5) / 128
      const a = Math.exp(-(dx * dx + dy * dy) / (2 * 0.16))
      const i = (y * 256 + x) * 4
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 20
      img.data[i + 3] = Math.round(255 * a * Math.min(1, (1 - Math.hypot(dx, dy)) * 4))
    }
  g.putImageData(img, 0, 0)
  gaussTex = new THREE.CanvasTexture(c)
  return gaussTex
}

/** Soft floor shadow: tighter and darker when low, wider and lighter when high. */
function BlobShadow({ p, ry, w, d, bottom, strength = 1 }: { p: [number, number, number]; ry: number; w: number; d: number; bottom: number; strength?: number }) {
  const h = Math.max(0, p[1] - bottom - FLOOR_Y)
  const spread = 1 + h * 0.4
  const op = Math.max(0, 0.5 - h * 0.08) * strength
  if (op <= 0.01) return null
  return (
    <mesh position={[p[0] + h * 0.06, FLOOR_Y, p[2] - h * 0.05]} rotation={[-Math.PI / 2, 0, ry]}>
      <planeGeometry args={[w * spread, d * spread]} />
      <meshBasicMaterial map={gaussian()} transparent opacity={op} depthWrite={false} toneMapped={false} />
    </mesh>
  )
}

function Scene({ f, imgs }: { f: number; imgs: Images }) {
  const L = TL.lights(f)
  const pr = TL.printer(f)
  const lg = TL.logo(f)
  const t = TL.tablet(f)
  const ph = TL.phone(f)
  return (
    <>
      <CameraRig f={f} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[-2, 6, 5]} intensity={L.key} />
      <directionalLight position={[3, 2, 4]} intensity={0.5} color="#eef4ff" />
      <spotLight position={[4, 3, -5]} angle={0.6} penumbra={1} intensity={L.rim * 14} color="#ffffff" />
      <spotLight position={[-4, 2.5, -4]} angle={0.6} penumbra={1} intensity={L.rim * 10} color="#dff2fb" />
      {/* a bright, soft studio for reflections */}
      <Environment resolution={256} frames={1}>
        <color attach="background" args={['#bfc5cd']} />
        <Lightformer form="rect" intensity={3} position={[0, 6, 2]} scale={[12, 5, 1]} rotation-x={Math.PI / 2} />
        <Lightformer form="rect" intensity={2} position={[-6, 1, 2]} scale={[4, 10, 1]} rotation-y={Math.PI / 2} />
        <Lightformer form="rect" intensity={2} position={[6, 1, 2]} scale={[4, 10, 1]} rotation-y={-Math.PI / 2} />
        <Lightformer form="rect" intensity={1.2} position={[0, 1, 7]} scale={[10, 4, 1]} />
        <Lightformer form="rect" intensity={0.8} color="#8CCFF0" position={[0, -1, -6]} scale={[12, 2, 1]} />
      </Environment>

      <Posed pose={lg}>
        <LogoTile imgs={imgs} extrude={lg.extrude} sweep={lg.sweep} />
      </Posed>
      <Posed pose={t}>
        <Tablet3D f={f} imgs={imgs} />
      </Posed>
      <Posed pose={ph}>
        <Phone3D f={f} imgs={imgs} />
      </Posed>
      {pr.v && (
        <group position={pr.p} rotation={new THREE.Euler(pr.r[0], pr.r[1], pr.r[2], 'YXZ')} scale={pr.s}>
          <group position={[0, -0.225, -0.05]}>
            <Printer3D f={f} imgs={imgs} ledOn={pr.led} paper={pr.paper} />
          </group>
        </group>
      )}

      {lg.v > 0 && <BlobShadow p={lg.p} ry={lg.r[1]} w={1.3 * lg.s} d={0.55 * lg.s} bottom={0.5 * lg.s} />}
      {t.v > 0 && <BlobShadow p={t.p} ry={t.r[1]} w={3 * t.s} d={0.8 * t.s} bottom={0.84 * t.s} />}
      {ph.v > 0 && <BlobShadow p={ph.p} ry={ph.r[1]} w={1 * ph.s} d={0.45 * ph.s} bottom={0.74 * ph.s} />}
      {pr.v && <BlobShadow p={[pr.p[0], pr.p[1], pr.p[2]]} ry={pr.r[1]} w={1.2 * pr.s} d={1.3 * pr.s} bottom={0.2 * pr.s} strength={1.4} />}
      <ContactShadows position={[0, FLOOR_Y + 0.004, 0]} opacity={0.35} scale={12} blur={3} far={2.5} resolution={1024} color="#1b2330" />
    </>
  )
}

/** Headline + one line, near the top inside the social-media safe area. */
function Caption({ f, from, to, title, sub }: { f: number; from: number; to: number; title: React.ReactNode; sub: string }) {
  if (f < from || f > to) return null
  const a = kf(f, [[from, 0], [from + 16, 1], [to - 12, 1], [to, 0]])
  const b = kf(f, [[from + 5, 0], [from + 22, 1], [to - 12, 1], [to, 0]])
  return (
    <div style={{ position: 'absolute', top: 200, left: 70, right: 70, textAlign: 'center', fontFamily: FONT }}>
      <div style={{ fontSize: 64, fontWeight: 800, letterSpacing: -1.8, color: INK, lineHeight: 1.08, opacity: a, transform: `translateY(${(1 - a) * 22}px)` }}>
        {title}
      </div>
      <div style={{ fontSize: 31, fontWeight: 500, color: INK2, marginTop: 16, opacity: b, transform: `translateY(${(1 - b) * 16}px)` }}>{sub}</div>
    </div>
  )
}
const Hi = ({ children }: { children: React.ReactNode }) => <span style={{ color: BLUE }}>{children}</span>

export function Film3D({ frame }: { frame?: number }) {
  const cur = useCurrentFrame()
  const f = frame ?? cur
  const imgs = useImages()
  const S = TL.SC
  const word = kf(f, [[1112, 0], [1140, 1]])
  const tag = kf(f, [[1126, 0], [1154, 1]])
  return (
    <AbsoluteFill style={{ background: '#e9ecf0' }}>
      {/* seamless light studio sweep */}
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 90% 60% at 50% 42%, #ffffff 0%, #f5f6f8 40%, #e4e7eb 80%, #dcdfe4 100%)' }} />
      {imgs && (
        <ThreeCanvas
          width={WIDTH}
          height={HEIGHT}
          camera={{ fov: 30, near: 0.1, far: 60, position: [0, 0, 9] }}
          gl={{ antialias: true, alpha: true, toneMapping: THREE.NeutralToneMapping, preserveDrawingBuffer: true }}
          dpr={1}
        >
          <Scene f={f} imgs={imgs} />
        </ThreeCanvas>
      )}
      <Caption f={f} from={S.intro + 20} to={S.pos - 4} title={<>Your POS, <Hi>on a tablet</Hi></>} sub="Air Dalam Tin Point of Sale" />
      <Caption f={f} from={S.pos + 6} to={436} title={<>Tap a <Hi>category</Hi></>} sub="Add drinks to the order in a tap." />
      <Caption f={f} from={440} to={S.sales - 2} title={<>Checkout in <Hi>seconds</Hi></>} sub="Cash received, change shown." />
      <Caption f={f} from={S.sales + 40} to={S.phone + 6} title={<>Sales at a <Hi>glance</Hi></>} sub="Today and this month, as you sell." />
      <Caption f={f} from={S.phone + 78} to={S.print - 4} title={<>Monitor from <Hi>anywhere</Hi></>} sub="Sales and orders on the owner's phone." />
      <Caption f={f} from={S.print + 24} to={S.hero - 4} title={<>Print the <Hi>receipt</Hi></>} sub="On your 58 mm Bluetooth printer." />
      {/* final brand */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 540, textAlign: 'center', fontFamily: FONT, opacity: word, transform: `translateY(${(1 - word) * 18}px)` }}>
        <div style={{ fontSize: 76, fontWeight: 800, fontStyle: 'italic', letterSpacing: -2, color: INK, lineHeight: 1 }}>
          Air Dalam <span style={{ color: BLUE }}>Tin</span>
        </div>
        <div style={{ marginTop: 14, fontSize: 21, fontWeight: 600, letterSpacing: '0.22em', color: INK2 }}>POINT OF SALE</div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1600, textAlign: 'center', fontFamily: FONT, fontSize: 34, fontWeight: 600, color: INK, letterSpacing: -0.4, opacity: tag, transform: `translateY(${(1 - tag) * 14}px)` }}>
        Sell on a tablet. <span style={{ color: BLUE }}>Track on your phone.</span>
      </div>
    </AbsoluteFill>
  )
}
