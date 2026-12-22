import { useMemo } from 'react'
import * as THREE from 'three'
import type { Images } from './assets'
import { roundedPlane, roundedSlab } from './geometry'
import { drawStatusBar, drawUi, PHONE, TABLET } from './uiScript'

/** A canvas texture redrawn every frame (the live app screen). */
function useCanvasTexture(w: number, h: number) {
  return useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 8
    return { canvas, ctx: canvas.getContext('2d')!, tex }
  }, [w, h])
}

const glassReflect = new THREE.MeshPhysicalMaterial({
  color: '#000000',
  roughness: 0.04,
  metalness: 0,
  transparent: true,
  opacity: 1,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  envMapIntensity: 0.55,
})

// ---------------------------------------------------------------------------
// iPhone (portrait). 71.6 x 147.6 x 7.8 mm; 1 unit = 100 mm.
// ---------------------------------------------------------------------------
export const PHONE_SIZE = { w: 0.716, h: 1.476, d: 0.078 }

export function Phone3D({ f, imgs }: { f: number; imgs: Images }) {
  const { w, h, d } = PHONE_SIZE
  const K = 2
  const { ctx, tex } = useCanvasTexture(390 * K, 844 * K)
  drawStatusBar(ctx, K, 390)
  drawUi(ctx, imgs, PHONE, f, K, 47 * K)
  tex.needsUpdate = true

  const geo = useMemo(() => {
    const sw = 0.664
    const sh = (sw * 844) / 390
    return {
      body: roundedSlab(w, h, d, 0.108, 0.016),
      front: roundedPlane(w - 0.012, h - 0.012, 0.103),
      screen: roundedPlane(sw, sh, 0.088),
      back: roundedPlane(w - 0.02, h - 0.02, 0.1),
      bump: roundedSlab(0.3, 0.31, 0.03, 0.075, 0.01),
      lens: new THREE.CylinderGeometry(0.052, 0.054, 0.03, 48),
      lensGlass: new THREE.CircleGeometry(0.04, 48),
      ring: new THREE.TorusGeometry(0.052, 0.006, 16, 48),
      button: roundedSlab(0.01, 0.1, 0.012, 0.004, 0.003),
    }
  }, [w, h, d])
  const mats = useMemo(
    () => ({
      frame: new THREE.MeshPhysicalMaterial({ color: '#8f9398', metalness: 1, roughness: 0.22, clearcoat: 0.4 }),
      black: new THREE.MeshPhysicalMaterial({ color: '#050506', roughness: 0.08, metalness: 0.2, clearcoat: 1 }),
      back: new THREE.MeshPhysicalMaterial({ color: '#3a3f47', roughness: 0.42, metalness: 0.1, clearcoat: 0.6, clearcoatRoughness: 0.5 }),
      lens: new THREE.MeshPhysicalMaterial({ color: '#0b0c10', roughness: 0.05, metalness: 0.4, clearcoat: 1 }),
      ring: new THREE.MeshPhysicalMaterial({ color: '#a7abb0', metalness: 1, roughness: 0.18 }),
      screen: new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }),
    }),
    [tex],
  )
  const z = d / 2
  return (
    <group>
      <mesh geometry={geo.body} material={mats.frame} castShadow />
      <mesh geometry={geo.front} material={mats.black} position-z={z + 0.0008} />
      <mesh geometry={geo.screen} material={mats.screen} position-z={z + 0.0016} />
      <mesh geometry={geo.screen} material={glassReflect} position-z={z + 0.0024} />
      {/* back glass and camera */}
      <mesh geometry={geo.back} material={mats.back} position-z={-z - 0.0008} rotation-y={Math.PI} />
      <group position={[w / 2 - 0.2, h / 2 - 0.2, -z - 0.012]} rotation-y={Math.PI}>
        <mesh geometry={geo.bump} material={mats.back} />
        {[
          [-0.065, 0.065],
          [0.065, -0.065],
        ].map(([x, y], i) => (
          <group key={i} position={[x, y, 0.025]}>
            <mesh geometry={geo.lens} material={mats.ring} rotation-x={Math.PI / 2} />
            <mesh geometry={geo.lensGlass} material={mats.lens} position-z={0.0155} />
            <mesh geometry={geo.ring} material={mats.ring} position-z={0.016} />
          </group>
        ))}
        <mesh position={[0.075, 0.075, 0.018]}>
          <circleGeometry args={[0.018, 32]} />
          <meshStandardMaterial color="#e9e1c8" roughness={0.3} />
        </mesh>
      </group>
      {/* side buttons */}
      <mesh geometry={geo.button} material={mats.frame} position={[-w / 2 - 0.002, 0.28, 0]} />
      <mesh geometry={geo.button} material={mats.frame} position={[-w / 2 - 0.002, 0.15, 0]} />
      <mesh geometry={geo.button} material={mats.frame} position={[w / 2 + 0.002, 0.2, 0]} scale-y={1.5} />
    </group>
  )
}

// ---------------------------------------------------------------------------
// Android tablet (landscape). 257 x 168.7 x 6.9 mm, 16:10 screen.
// ---------------------------------------------------------------------------
export const TABLET_SIZE = { w: 2.57, h: 1.687, d: 0.069 }

export function Tablet3D({ f, imgs }: { f: number; imgs: Images }) {
  const { w, h, d } = TABLET_SIZE
  const K = 1.5
  const { ctx, tex } = useCanvasTexture(1280 * K, 800 * K)
  drawUi(ctx, imgs, TABLET, f, K)
  tex.needsUpdate = true

  const geo = useMemo(() => {
    const sw = 2.42
    const sh = (sw * 800) / 1280
    return {
      body: roundedSlab(w, h, d, 0.14, 0.014),
      front: roundedPlane(w - 0.012, h - 0.012, 0.134),
      screen: roundedPlane(sw, sh, 0.03),
      back: roundedPlane(w - 0.03, h - 0.03, 0.125),
      bump: roundedSlab(0.11, 0.22, 0.012, 0.05, 0.004),
      lens: new THREE.CylinderGeometry(0.03, 0.03, 0.012, 40),
    }
  }, [w, h, d])
  const mats = useMemo(
    () => ({
      frame: new THREE.MeshPhysicalMaterial({ color: '#a4a8ae', metalness: 1, roughness: 0.3, clearcoat: 0.2 }),
      black: new THREE.MeshPhysicalMaterial({ color: '#050506', roughness: 0.08, metalness: 0.2, clearcoat: 1 }),
      back: new THREE.MeshPhysicalMaterial({ color: '#9a9ea4', metalness: 0.85, roughness: 0.55 }),
      lens: new THREE.MeshPhysicalMaterial({ color: '#0b0c10', roughness: 0.05, metalness: 0.4, clearcoat: 1 }),
      screen: new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }),
    }),
    [tex],
  )
  const z = d / 2
  return (
    <group>
      <mesh geometry={geo.body} material={mats.frame} castShadow />
      <mesh geometry={geo.front} material={mats.black} position-z={z + 0.0008} />
      <mesh geometry={geo.screen} material={mats.screen} position-z={z + 0.0016} />
      <mesh geometry={geo.screen} material={glassReflect} position-z={z + 0.0024} />
      {/* front camera on the long top bezel */}
      <mesh position={[0, h / 2 - 0.042, z + 0.0018]}>
        <circleGeometry args={[0.009, 24]} />
        <meshPhysicalMaterial color="#14161b" roughness={0.1} clearcoat={1} />
      </mesh>
      <mesh geometry={geo.back} material={mats.back} position-z={-z - 0.0008} rotation-y={Math.PI} />
      <group position={[w / 2 - 0.16, h / 2 - 0.2, -z - 0.006]} rotation-y={Math.PI}>
        <mesh geometry={geo.bump} material={mats.black} />
        <mesh geometry={geo.lens} material={mats.lens} rotation-x={Math.PI / 2} position={[0, 0.05, 0.008]} />
        <mesh geometry={geo.lens} material={mats.lens} rotation-x={Math.PI / 2} position={[0, -0.05, 0.008]} scale={0.7} />
      </group>
    </group>
  )
}
