import { ContactShadows, Environment, Lightformer } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { ThreeCanvas } from '@remotion/three'
import { useMemo } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import * as THREE from 'three'
import { C, FONT, HEIGHT, kf, WIDTH } from '../theme'
import { type Images, useImages } from './assets'
import { Phone3D, Tablet3D } from './Devices3D'
import { LogoTile, Printer3D } from './Printer3D'
import * as TL from './timeline'

const FLOOR_Y = -2.32

function CameraRig({ f }: { f: number }) {
  const cam = useThree((s) => s.camera)
  const { az, el, target } = TL.camera(f)
  cam.position.set(
    target[0] + TL.R * Math.sin(az) * Math.cos(el),
    target[1] + TL.R * Math.sin(el),
    target[2] + TL.R * Math.cos(az) * Math.cos(el),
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
      const a = Math.exp(-(dx * dx + dy * dy) / (2 * 0.16)) // Gaussian, sigma 0.4
      const i = (y * 256 + x) * 4
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 0
      img.data[i + 3] = Math.round(255 * a * Math.min(1, (1 - Math.hypot(dx, dy)) * 4))
    }
  g.putImageData(img, 0, 0)
  gaussTex = new THREE.CanvasTexture(c)
  return gaussTex
}

/**
 * The shadow an object throws on the floor: sharper and darker when it is low,
 * wider and softer as it rises, shifted a little away from the key light.
 */
function BlobShadow({ p, ry, w, d, bottom }: { p: [number, number, number]; ry: number; w: number; d: number; bottom: number }) {
  const h = Math.max(0, p[1] - bottom - FLOOR_Y)
  const spread = 1 + h * 0.45
  const op = Math.max(0, 0.85 - h * 0.17)
  if (op <= 0.01) return null
  return (
    <mesh position={[p[0] + h * 0.08, FLOOR_Y + 0.01, p[2] - h * 0.05]} rotation={[-Math.PI / 2, 0, ry]} renderOrder={1}>
      <planeGeometry args={[w * spread, d * spread]} />
      <meshBasicMaterial map={gaussian()} transparent opacity={op} depthWrite={false} toneMapped={false} />
    </mesh>
  )
}

/** Studio floor: a soft pool of light that fades into the dark backdrop. */
function Floor() {
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 512
    const g = c.getContext('2d')!
    const grd = g.createRadialGradient(256, 256, 0, 256, 256, 256)
    grd.addColorStop(0, 'rgba(46,50,58,1)')
    grd.addColorStop(0.45, 'rgba(26,29,34,0.85)')
    grd.addColorStop(1, 'rgba(10,11,13,0)')
    g.fillStyle = grd
    g.fillRect(0, 0, 512, 512)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  return (
    <group position-y={FLOOR_Y}>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[26, 26]} />
        <meshStandardMaterial map={tex} roughness={0.85} metalness={0} transparent depthWrite={false} />
      </mesh>
    </group>
  )
}

function Scene({ f, imgs }: { f: number; imgs: Images }) {
  const L = TL.lights(f)
  const pr = TL.printer(f)
  return (
    <>
      <CameraRig f={f} />
      <ambientLight intensity={0.12} />
      {/* key light, top-left front: casts the soft floor shadows */}
      <directionalLight
        position={[-1.6, 9, 3.2]}
        intensity={L.key}
      />
      {/* rim lights from behind, to draw the metal edges */}
      <spotLight position={[4.5, 3, -5]} angle={0.5} penumbra={1} intensity={L.rim * 25} color="#dbe9ff" />
      <spotLight position={[-4.5, 2, -4]} angle={0.5} penumbra={1} intensity={L.rim * 18} color="#bfe4f7" />
      <Environment resolution={256} frames={1}>
        <color attach="background" args={['#050608']} />
        <Lightformer form="rect" intensity={2.2} position={[0, 6, 2]} scale={[10, 4, 1]} rotation-x={Math.PI / 2} />
        <Lightformer form="rect" intensity={1.6} position={[-6, 1, 1]} scale={[3, 10, 1]} rotation-y={Math.PI / 2} />
        <Lightformer form="rect" intensity={1.6} position={[6, 1, 1]} scale={[3, 10, 1]} rotation-y={-Math.PI / 2} />
        <Lightformer form="rect" intensity={0.8} color="#8CCFF0" position={[0, 0, -6]} scale={[12, 2, 1]} />
        <Lightformer form="ring" intensity={1.2} position={[2, 3, 6]} scale={2} />
      </Environment>

      <Posed pose={TL.logo(f)}>
        <LogoTile imgs={imgs} />
      </Posed>
      <Posed pose={TL.tablet(f)}>
        <Tablet3D f={f} imgs={imgs} />
      </Posed>
      <Posed pose={TL.phone(f)}>
        <Phone3D f={f} imgs={imgs} />
      </Posed>
      {pr.v && (
        <group position={pr.p} rotation={new THREE.Euler(pr.r[0], pr.r[1], pr.r[2], 'YXZ')} scale={pr.s}>
          <group position={[0, -0.225, -0.05]}>
            <Printer3D f={f} imgs={imgs} ledOn={pr.led} paper={pr.paper} />
          </group>
        </group>
      )}

      <Floor />
      {(() => {
        const t = TL.tablet(f)
        const ph = TL.phone(f)
        const lg = TL.logo(f)
        // half of the height each object stands above its centre (upright), roughly
        return (
          <>
            {t.v > 0 && <BlobShadow p={t.p} ry={t.r[1]} w={2.9} d={0.7} bottom={0.84} />}
            {ph.v > 0 && <BlobShadow p={ph.p} ry={ph.r[1]} w={0.95} d={0.45} bottom={0.74} />}
            {lg.v > 0 && <BlobShadow p={lg.p} ry={lg.r[1]} w={1.25 * lg.s} d={0.5 * lg.s} bottom={0.5 * lg.s} />}
            {pr.v && <BlobShadow p={pr.p} ry={pr.r[1]} w={1.75} d={1.9} bottom={0.42} />}
          </>
        )
      })()}
      {/* Soft, Gaussian-blurred floor shadows: a tighter contact shadow plus a
          wide, very soft one, both following the objects as they move */}
      <ContactShadows position={[0, FLOOR_Y + 0.004, 0]} opacity={0.7} scale={12} blur={3} far={3} resolution={1024} color="#000000" />

    </>
  )
}

/** Small caption near the top, inside the social-media safe area. */
function Caption({ f, from, to, title, sub }: { f: number; from: number; to: number; title: React.ReactNode; sub: string }) {
  if (f < from || f > to) return null
  const a = kf(f, [[from, 0], [from + 18, 1], [to - 14, 1], [to, 0]])
  return (
    <div style={{ position: 'absolute', top: 210, left: 60, right: 60, textAlign: 'center', fontFamily: FONT, opacity: a, transform: `translateY(${(1 - a) * 18}px)` }}>
      <div style={{ fontSize: 58, fontWeight: 800, letterSpacing: -1.6, color: '#F4F6F8' }}>{title}</div>
      <div style={{ fontSize: 30, fontWeight: 500, color: '#9AA4B2', marginTop: 12 }}>{sub}</div>
    </div>
  )
}
const Hi = ({ children }: { children: React.ReactNode }) => <span style={{ color: C.blue }}>{children}</span>

export function Film3D({ frame }: { frame?: number }) {
  const cur = useCurrentFrame()
  const f = frame ?? cur
  const imgs = useImages()
  const L = TL.lights(f)
  const word = kf(f, [[1135, 0], [1165, 1]])
  return (
    <AbsoluteFill style={{ background: '#050608' }}>
      {/* backdrop: a soft light falling on a dark studio wall */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 80% 55% at 50% 38%, rgba(58,66,78,${0.85 * L.bg}) 0%, rgba(22,25,30,${L.bg}) 45%, #050608 85%)`,
        }}
      />
      {imgs && (
        <ThreeCanvas
          width={WIDTH}
          height={HEIGHT}
          camera={{ fov: 30, near: 0.1, far: 60, position: [0, 0, TL.R] }}
          gl={{ antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping, preserveDrawingBuffer: true }}
          dpr={1}
        >
          <Scene f={f} imgs={imgs} />
        </ThreeCanvas>
      )}
      <Caption f={f} from={TL.SC.dash + 6} to={TL.SC.cats - 2} title={<>Owner <Hi>dashboard</Hi></>} sub="Sales, today and this month, on tablet and phone." />
      <Caption f={f} from={TL.SC.cats + 4} to={TL.SC.print - 6} title={<>Pick a <Hi>category</Hi></>} sub="Tap drinks into the order, then check Sales." />
      <Caption f={f} from={TL.SC.print + 10} to={TL.SC.hero - 8} title={<>Bluetooth <Hi>receipts</Hi></>} sub="Prints on your 58 mm Bluetooth printer." />
      {/* finale wordmark under the logo */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 905, textAlign: 'center', fontFamily: FONT, opacity: word, transform: `translateY(${(1 - word) * 20}px)` }}>
        <div style={{ fontSize: 78, fontWeight: 800, fontStyle: 'italic', letterSpacing: -2, color: '#F4F6F8', lineHeight: 1 }}>
          Air Dalam <span style={{ color: C.blue }}>Tin</span>
        </div>
        <div style={{ marginTop: 16, fontSize: 22, fontWeight: 600, letterSpacing: '0.22em', color: '#9AA4B2' }}>POINT OF SALE</div>
      </div>
    </AbsoluteFill>
  )
}
