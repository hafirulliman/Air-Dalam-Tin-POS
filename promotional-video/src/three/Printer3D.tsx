import { useMemo } from 'react'
import * as THREE from 'three'
import type { Images } from './assets'
import { roundedPlane, roundedRect, roundedSlab } from './geometry'
import { roundRect } from './uiScript'

/**
 * The owner's real 58 mm Bluetooth printer, modelled from their photos:
 * a black box (80 x 95 x 45 mm) with a ribbed paper cover at the back, the paper
 * slot across the middle, and a glossy front panel with the printer icon,
 * "Mobile Printer", a green LED, the power button and the paper-feed button.
 * Local axes: x = width, y = up, z = towards the front panel.
 */
const W = 0.8
const D = 0.95
const H = 0.45
const PAPER_W = 0.58
export const RECEIPT_LEN = PAPER_W * ((741 + 345 * 0.08) / (345 * 1.12))

function panelTexture() {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 512
  const g = c.getContext('2d')!
  g.fillStyle = '#0d0e10'
  g.fillRect(0, 0, 1024, 512)
  // printer icon (white)
  g.fillStyle = '#e9ecef'
  g.save()
  g.translate(150, 230)
  roundRect(g, 0, 0, 110, 60, 8); g.fill()
  g.fillStyle = '#0d0e10'; g.fillRect(20, 30, 70, 12)
  g.fillStyle = '#e9ecef'; roundRect(g, 24, -45, 62, 40, 4); g.fill()
  roundRect(g, 24, 50, 62, 42, 4); g.fill()
  g.fillStyle = '#0d0e10'; g.fillRect(34, 62, 42, 6); g.fillRect(34, 74, 42, 6)
  g.restore()
  // label
  g.fillStyle = '#d6dade'
  g.font = '500 70px "Inter Variable", sans-serif'
  g.textBaseline = 'middle'
  g.save()
  g.translate(470, 140)
  g.rotate(0.05)
  g.fillText('Mobile Printer', 0, 0)
  g.restore()
  // LEDs
  g.beginPath(); g.arc(330, 340, 13, 0, Math.PI * 2); g.fillStyle = '#16261a'; g.fill()
  g.beginPath(); g.arc(640, 380, 11, 0, Math.PI * 2); g.fillStyle = '#26282b'; g.fill()
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

function buttonTexture(kind: 'power' | 'feed') {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = '#0b0c0d'
  g.fillRect(0, 0, 256, 256)
  g.beginPath(); g.arc(128, 128, 112, 0, Math.PI * 2)
  g.lineWidth = 16; g.strokeStyle = '#eef0f2'; g.stroke()
  g.strokeStyle = '#2fae5a'; g.lineWidth = 10; g.lineCap = 'round'
  if (kind === 'power') {
    g.beginPath(); g.arc(128, 136, 50, -Math.PI * 0.32, Math.PI * 1.32); g.stroke()
    g.beginPath(); g.moveTo(128, 70); g.lineTo(128, 128); g.stroke()
  } else {
    // paper roll
    g.lineJoin = 'round'
    g.beginPath(); g.moveTo(92, 100); g.lineTo(150, 82); g.lineTo(150, 158); g.lineTo(92, 176); g.closePath(); g.stroke()
    g.beginPath(); g.ellipse(160, 120, 20, 38, 0, 0, Math.PI * 2); g.stroke()
    g.beginPath(); g.ellipse(160, 120, 7, 13, 0, 0, Math.PI * 2); g.stroke()
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

export function Printer3D({ f, imgs, ledOn, paper }: { f: number; imgs: Images; ledOn: number; paper: number }) {
  const geo = useMemo(() => {
    const base = new THREE.ExtrudeGeometry(roundedRect(W - 0.06, D - 0.06, 0.1), {
      depth: H - 0.06,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 6,
      curveSegments: 24,
    })
    base.rotateX(-Math.PI / 2)
    base.translate(0, 0.03, 0)
    base.computeVertexNormals()
    // rear paper cover: a gently domed shell
    const cover = new THREE.CylinderGeometry(1.1, 1.1, W - 0.05, 64, 1, true, -0.21, 0.42)
    cover.rotateZ(-Math.PI / 2)
    cover.rotateX(-Math.PI / 2)
    cover.translate(0, H - 1.1 + 0.035, -0.2)
    return {
      base,
      cover,
      ridge: roundedSlab(0.09, 0.3, 0.02, 0.045, 0.008),
      panel: roundedPlane(W - 0.08, 0.38, 0.05),
      button: new THREE.CylinderGeometry(0.058, 0.06, 0.016, 48),
      slot: new THREE.BoxGeometry(W - 0.1, 0.02, 0.028),
      usb: roundedSlab(0.09, 0.03, 0.01, 0.014, 0.004),
      rib: roundedSlab(0.02, 0.2, 0.012, 0.008, 0.004),
      paper: new THREE.PlaneGeometry(PAPER_W, 1, 1, 48),
    }
  }, [])
  const mats = useMemo(
    () => ({
      body: new THREE.MeshPhysicalMaterial({ color: '#141518', roughness: 0.62, metalness: 0, clearcoat: 0.15, clearcoatRoughness: 0.6 }),
      cover: new THREE.MeshPhysicalMaterial({ color: '#16171a', roughness: 0.35, metalness: 0, clearcoat: 0.5, side: THREE.DoubleSide }),
      dark: new THREE.MeshStandardMaterial({ color: '#050506', roughness: 0.9 }),
      powerBtn: new THREE.MeshPhysicalMaterial({ map: buttonTexture('power'), roughness: 0.2, clearcoat: 1 }),
      feedBtn: new THREE.MeshPhysicalMaterial({ map: buttonTexture('feed'), roughness: 0.2, clearcoat: 1 }),
      side: new THREE.MeshPhysicalMaterial({ color: '#101113', roughness: 0.25, clearcoat: 1 }),
    }),
    [],
  )
  const panelMat = useMemo(() => new THREE.MeshPhysicalMaterial({ map: panelTexture(), roughness: 0.12, clearcoat: 1 }), [])
  const ledMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#0f2a16', emissive: '#2bff66', emissiveIntensity: 0 }), [])
  ledMat.emissiveIntensity = ledOn * 3
  const receiptTex = useMemo(() => {
    // the paper has a white margin either side of the printed area
    const im = imgs.receipt
    const c = document.createElement('canvas')
    c.width = Math.round(im.width * 1.12)
    c.height = im.height + Math.round(im.width * 0.08)
    const g = c.getContext('2d')!
    g.fillStyle = '#f4f3ef'
    g.fillRect(0, 0, c.width, c.height)
    g.globalCompositeOperation = 'multiply'
    g.drawImage(im, Math.round(im.width * 0.06), Math.round(im.width * 0.04))
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    t.needsUpdate = true
    return t
  }, [imgs])
  const paperMat = useMemo(
    () => new THREE.MeshStandardMaterial({ map: receiptTex, emissiveMap: receiptTex, emissive: '#ffffff', emissiveIntensity: 0.32, roughness: 0.75, side: THREE.DoubleSide, color: '#f4f2ec' }),
    [receiptTex],
  )

  // Bend the paper: straight up out of the slot, the tip curling back a little.
  const len = paper * RECEIPT_LEN
  const pos = geo.paper.attributes.position
  const uv = geo.paper.attributes.uv
  const rows = 49
  for (let r = 0; r < rows; r++) {
    const t = r / (rows - 1) // 0 at slot .. 1 at the tip
    const s = t * len
    const curlStart = 0.55
    const bend = Math.max(0, s - curlStart) // only the part above 0.55 curls
    const ang = bend * 0.35
    const y = Math.min(s, curlStart) + (bend > 0 ? Math.sin(ang) / 0.35 : 0)
    const zz = bend > 0 ? -(1 - Math.cos(ang)) / 0.35 : 0
    for (let c = 0; c < 2; c++) {
      const i = r * 2 + c
      // PlaneGeometry rows go top → bottom; flip so row 0 is the slot
      const vi = (rows - 1 - r) * 2 + c
      pos.setXYZ(vi, (c - 0.5) * PAPER_W, y, zz)
      // the top of the receipt comes out first, so it sits at the tip
      uv.setXY(vi, c, 1 - (1 - t) * paper)
      void i
    }
  }
  pos.needsUpdate = true
  uv.needsUpdate = true
  geo.paper.computeVertexNormals()
  geo.paper.computeBoundingSphere()

  const shake = paper > 0 && paper < 1 ? Math.sin(f * 2.3) * 0.0015 : 0
  const slotZ = 0.02
  return (
    <group position-y={shake}>
      <mesh geometry={geo.base} material={mats.body} castShadow receiveShadow />
      <mesh geometry={geo.cover} material={mats.cover} castShadow />
      {[-0.27, -0.09, 0.09, 0.27].map((x) => (
        <mesh key={x} geometry={geo.ridge} material={mats.side} position={[x, H + 0.03, -0.22]} rotation-x={-Math.PI / 2} />
      ))}
      {/* paper slot with the white paper edge */}
      <mesh geometry={geo.slot} material={mats.dark} position={[0, H + 0.005, slotZ]} />
      <mesh position={[0, H + 0.016, slotZ]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[PAPER_W, 0.012]} />
        <meshStandardMaterial color="#f2f2ee" roughness={0.7} />
      </mesh>
      {/* front panel */}
      <mesh geometry={geo.panel} material={panelMat} position={[0, H + 0.002, 0.24]} rotation-x={-Math.PI / 2} />
      {/* green status LED, lit when the printer wakes */}
      <mesh position={[(330 / 1024 - 0.5) * (W - 0.08), H + 0.004, 0.24 - (0.5 - 340 / 512) * 0.38]} material={ledMat}>
        <sphereGeometry args={[0.009, 16, 8]} />
      </mesh>
      {ledOn > 0 && <pointLight position={[(330 / 1024 - 0.5) * (W - 0.08), H + 0.03, 0.24 - (0.5 - 340 / 512) * 0.38]} color="#3dff73" intensity={ledOn * 0.15} distance={0.4} />}
      <mesh geometry={geo.button} material={mats.powerBtn} position={[-0.02, H + 0.01, 0.3]} />
      <mesh geometry={geo.button} material={mats.feedBtn} position={[0.22, H + 0.01, 0.3]} rotation-y={-Math.PI / 2} />
      {/* USB-C on the right side, ribs on the left */}
      <mesh geometry={geo.usb} material={mats.dark} position={[W / 2 + 0.001, 0.2, 0.15]} rotation-y={Math.PI / 2} />
      {[-0.3, -0.2, -0.1, 0].map((zz) => (
        <mesh key={zz} geometry={geo.rib} material={mats.body} position={[-W / 2 - 0.002, 0.16, zz]} rotation-y={Math.PI / 2} />
      ))}
      {/* the receipt */}
      {paper > 0.002 && <mesh geometry={geo.paper} material={paperMat} position={[0, H + 0.016, slotZ]} castShadow />}
    </group>
  )
}

/** A soft diagonal light band for the logo's light sweep. */
function sweepTexture() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 64
  const g = c.getContext('2d')!
  const grd = g.createLinearGradient(0, 0, 512, 0)
  grd.addColorStop(0, 'rgba(255,255,255,0)')
  grd.addColorStop(0.42, 'rgba(255,255,255,0)')
  grd.addColorStop(0.5, 'rgba(255,255,255,0.55)')
  grd.addColorStop(0.58, 'rgba(255,255,255,0)')
  grd.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, 512, 64)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = THREE.ClampToEdgeWrapping
  t.center.set(0.5, 0.5)
  t.rotation = 0.5
  return t
}

/**
 * The app's favicon as a glossy tile: the original artwork on the face, blue
 * rounded body. `extrude` grows its depth from flat; `sweep` runs a light band across.
 */
export function LogoTile({ imgs, extrude = 1, sweep = -1 }: { imgs: Images; extrude?: number; sweep?: number }) {
  const geo = useMemo(
    () => ({ body: roundedSlab(1, 1, 0.16, 0.2, 0.045), face: roundedPlane(0.9, 0.9, 0.16, 24) }),
    [],
  )
  const mats = useMemo(() => {
    const t = new THREE.Texture(imgs.icon)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    t.needsUpdate = true
    return {
      body: new THREE.MeshPhysicalMaterial({ color: '#5a9fc0', roughness: 0.3, metalness: 0.05, clearcoat: 0.8, clearcoatRoughness: 0.12, envMapIntensity: 0.5 }),
      face: new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.15, envMapIntensity: 0.35 }),
      sweepTex: sweepTexture(),
    }
  }, [imgs])
  const sweepMat = useMemo(
    () => new THREE.MeshBasicMaterial({ map: mats.sweepTex, transparent: true, depthWrite: false, toneMapped: false }),
    [mats],
  )
  mats.sweepTex.offset.x = 0.9 - sweep * 1.8
  const z = 0.087 * extrude // clear of the body face, so the two never flicker
  return (
    <group>
      <mesh geometry={geo.body} material={mats.body} castShadow scale-z={extrude} />
      <mesh geometry={geo.face} material={mats.face} position-z={z} />
      {sweep > 0 && sweep < 1 && <mesh geometry={geo.face} material={sweepMat} position-z={z + 0.008} />}
      <mesh geometry={geo.face} material={mats.face} position-z={-z} rotation-y={Math.PI} />
    </group>
  )
}
