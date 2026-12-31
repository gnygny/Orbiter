import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, Minimize2 } from 'lucide-react';
import {
  STEM_META,
  type AudioTelemetry,
  type LightPalette,
  type StemId,
  type VisualShape,
  type VisualizerConfig,
} from '../synth/types';

interface Visualizer3DProps {
  config: VisualizerConfig;
  getTelemetry: () => AudioTelemetry;
  onChangeConfig: (patch: Partial<VisualizerConfig>) => void;
  onClose: () => void;
}

const PALETTES: Record<
  LightPalette,
  { label: string; bg: number; key: number; fill: number; rim: number; spot1: number; spot2: number; spot3: number; accent: number }
> = {
  ember: {
    label: 'Ember',
    bg: 0x0e0c0a,
    key: 0xffd2b0,
    fill: 0x6f8ca8,
    rim: 0xe06c3f,
    spot1: 0xe06c3f,
    spot2: 0xf4c58c,
    spot3: 0x5d8aa8,
    accent: 0xe06c3f,
  },
  obsidian: {
    label: 'Silver',
    bg: 0x0b0c0f,
    key: 0xf1f5f9,
    fill: 0x7c8ea6,
    rim: 0xcbd5e1,
    spot1: 0xe2e8f0,
    spot2: 0x94a3b8,
    spot3: 0xd97742,
    accent: 0xd97742,
  },
  solstice: {
    label: 'Solstice',
    bg: 0x100b08,
    key: 0xffc878,
    fill: 0x8f6b56,
    rim: 0xd95f30,
    spot1: 0xf59e0b,
    spot2: 0xe06c3f,
    spot3: 0xfae1b0,
    accent: 0xf59e0b,
  },
  aurora: {
    label: 'Aurora',
    bg: 0x070d11,
    key: 0xc7f0db,
    fill: 0x5a7f9e,
    rim: 0x5eead4,
    spot1: 0x2dd4bf,
    spot2: 0x60a5fa,
    spot3: 0xe09f6d,
    accent: 0x2dd4bf,
  },
};

const SHAPES: Array<{ id: VisualShape; label: string }> = [
  { id: 'torus', label: 'Harmonic Torus' },
  { id: 'icosahedron', label: 'FM Core' },
  { id: 'lattice', label: 'Cymatic Rings' },
  { id: 'helix', label: 'Ribbon Helix' },
  { id: 'monolith', label: 'Monolith' },
];

const CAMERA_PRESETS: Record<VisualizerConfig['cameraPreset'], { pos: [number, number, number]; target: [number, number, number] }> = {
  hero: { pos: [0, 3.8, 9.2], target: [0, 0.45, 0] },
  top: { pos: [0, 9.8, 2.2], target: [0, 0.4, 0] },
  orbit: { pos: [7.4, 2.9, 6.2], target: [0, 0.65, 0] },
  macro: { pos: [1.9, 1.9, 3.65], target: [0, 1.15, 0] },
};

// Reusable zero-GC math helpers
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createRadialContactTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 12, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBrushedBumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y++) {
    const v = 112 + Math.floor(Math.random() * 32);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, size, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createConeAlphaTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  // Three.js alphaMap samples the green channel, so use opaque grayscale luminance.
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, c.width, c.height);
  const grad = ctx.createLinearGradient(0, 0, 0, c.height);
  grad.addColorStop(0.0, '#000000');
  grad.addColorStop(0.18, '#666666');
  grad.addColorStop(0.58, '#282828');
  grad.addColorStop(1.0, '#000000');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, c.width, c.height);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createStageFloorRingsTexture(): THREE.CanvasTexture {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0c0a09';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = 'rgba(240, 222, 198, 0.16)';
  ctx.lineWidth = 2;
  for (let r = 80; r <= 480; r += 64) {
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(240, 222, 198, 0.065)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    ctx.beginPath();
    ctx.moveTo(size / 2, size / 2);
    ctx.lineTo(size / 2 + Math.cos(a) * 500, size / 2 + Math.sin(a) * 500);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function Visualizer3D({ config, getTelemetry, onChangeConfig, onClose }: Visualizer3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const configRef = useRef(config);
  const telemetryFnRef = useRef(getTelemetry);
  const [dockOpen, setDockOpen] = useState(true);
  const [webglError, setWebglError] = useState<string | null>(null);

  configRef.current = config;
  telemetryFnRef.current = getTelemetry;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL is unavailable on this device.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720);
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('WebGL context lost. Reopen the 3D stage to restore rendering.');
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const scene = new THREE.Scene();
    const initialPal = PALETTES[configRef.current.palette];
    scene.background = new THREE.Color(initialPal.bg);
    scene.fog = new THREE.FogExp2(initialPal.bg, 0.045);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      42,
      (container.clientWidth || 1280) / (container.clientHeight || 720),
      0.1,
      100,
    );
    camera.position.set(...CAMERA_PRESETS[configRef.current.cameraPreset].pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS[configRef.current.cameraPreset].target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.minDistance = 2.6;
    controls.maxDistance = 16;
    controls.update();

    let camTransitionActive = false;
    let lastPresetKey = configRef.current.cameraPreset;
    controls.addEventListener('start', () => {
      camTransitionActive = false;
    });

    // Procedural PBR textures
    const bumpTex = createBrushedBumpTexture();
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    bumpTex.anisotropy = maxAniso;
    const floorRingsTex = createStageFloorRingsTexture();
    floorRingsTex.anisotropy = maxAniso;
    const contactTex = createRadialContactTexture();
    const coneAlphaTex = createConeAlphaTexture();

    // Lighting rig: warm key + cool hemi fill + rim + 3 orbiting sound-mapped spotlights
    const hemi = new THREE.HemisphereLight(initialPal.fill, 0x0c0a08, 0.52);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(initialPal.key, 1.9);
    keyLight.position.set(5, 8, 5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -6;
    keyLight.shadow.camera.right = 6;
    keyLight.shadow.camera.top = 6;
    keyLight.shadow.camera.bottom = -6;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(initialPal.rim, 1.25);
    rimLight.position.set(-4.5, 4.5, -5.5);
    scene.add(rimLight);

    // Three dynamic sound-mapped spotlights (Bass, Mid/FM, Highs)
    const spotLights: THREE.SpotLight[] = [
      new THREE.SpotLight(initialPal.spot1, 12, 18, Math.PI / 5, 0.72, 1.8),
      new THREE.SpotLight(initialPal.spot2, 10, 18, Math.PI / 5, 0.72, 1.8),
      new THREE.SpotLight(initialPal.spot3, 10, 18, Math.PI / 5, 0.72, 1.8),
    ];
    const spotCones: THREE.Mesh[] = [];
    const coneGeo = new THREE.ConeGeometry(1.45, 5.2, 24, 1, true);
    coneGeo.translate(0, -2.6, 0);

    spotLights.forEach((sl, idx) => {
      sl.target.position.set(0, 0.9, 0);
      scene.add(sl.target);
      scene.add(sl);

      const coneMat = new THREE.MeshBasicMaterial({
        color: idx === 0 ? initialPal.spot1 : idx === 1 ? initialPal.spot2 : initialPal.spot3,
        alphaMap: coneAlphaTex,
        transparent: true,
        opacity: 0.14,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const cone = new THREE.Mesh(coneGeo, coneMat);
      scene.add(cone);
      spotCones.push(cone);
    });

    // Studio reflective floor + engraved harmonic rings
    const floorGeo = new THREE.CircleGeometry(18, 64);
    const floorMat = new THREE.MeshPhysicalMaterial({
      color: 0x6a625c,
      map: floorRingsTex,
      roughness: 0.34,
      metalness: 0.48,
      clearcoat: 0.42,
      clearcoatRoughness: 0.28,
      envMapIntensity: 0.22,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = !isSoftwareGl;
    scene.add(floor);

    // Sculpted circular plinth directly under centerpiece
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(2.3, 2.55, 0.16, 48),
      new THREE.MeshStandardMaterial({
        color: 0x1d1a17,
        roughness: 0.62,
        metalness: 0.35,
        bumpMap: bumpTex,
        bumpScale: 0.004,
      }),
    );
    plinth.position.y = 0.08;
    plinth.receiveShadow = !isSoftwareGl;
    plinth.castShadow = !isSoftwareGl;
    scene.add(plinth);

    const plinthTrim = new THREE.Mesh(
      new THREE.TorusGeometry(2.3, 0.025, 12, 64),
      new THREE.MeshStandardMaterial({
        color: initialPal.accent,
        roughness: 0.22,
        metalness: 0.92,
        emissive: initialPal.accent,
        emissiveIntensity: 0.35,
      }),
    );
    plinthTrim.rotation.x = Math.PI / 2;
    plinthTrim.position.y = 0.165;
    scene.add(plinthTrim);

    // Soft radial contact shadow beneath centerpiece
    const contactShadow = new THREE.Mesh(
      new THREE.CircleGeometry(2.1, 48),
      new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, opacity: 0.55, depthWrite: false }),
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.175;
    scene.add(contactShadow);

    // Shared PBR materials for the hero morphing FM sculpture
    const fmCoreMat = new THREE.MeshPhysicalMaterial({
      color: initialPal.accent,
      roughness: 0.18,
      metalness: 0.4,
      emissive: initialPal.accent,
      emissiveIntensity: 0.45,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });
    const brushedMetalMat = new THREE.MeshPhysicalMaterial({
      color: 0xcabfaf,
      roughness: 0.24,
      metalness: 0.94,
      bumpMap: bumpTex,
      bumpScale: 0.006,
      clearcoat: 0.4,
    });
    const matteShellMat = new THREE.MeshStandardMaterial({
      color: 0x26221e,
      roughness: 0.72,
      metalness: 0.25,
    });

    // Inject subtle real-time FM vertex displacement via onBeforeCompile
    const fmUniforms = {
      uTime: { value: 0 },
      uFm: { value: 0.1 },
      uBass: { value: 0.1 },
    };
    fmCoreMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = fmUniforms.uTime;
      shader.uniforms.uFm = fmUniforms.uFm;
      shader.uniforms.uBass = fmUniforms.uBass;
      shader.vertexShader = `uniform float uTime;\nuniform float uFm;\nuniform float uBass;\n` + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float ripple = sin(position.x * 5.0 + uTime * 3.1) * cos(position.y * 4.5 - uTime * 2.4) * sin(position.z * 5.0 + uTime * 1.9);
         float warp = ripple * (0.04 + uFm * 0.32) + sin(length(position) * 4.0 - uTime * 4.0) * (uBass * 0.14);
         transformed += normal * warp;`,
      );
    };

    // Hero composite groups for all 5 customizable shapes
    const heroAnchor = new THREE.Group();
    heroAnchor.position.y = 1.65;
    scene.add(heroAnchor);

    // 1. Harmonic Torus (composite 5-part sculpture)
    const torusGroup = new THREE.Group();
    const torusMain = new THREE.Mesh(new THREE.TorusKnotGeometry(0.72, 0.22, 96, 20, 2, 3), fmCoreMat);
    const torusRing1 = new THREE.Mesh(new THREE.TorusGeometry(1.22, 0.035, 16, 64), brushedMetalMat);
    const torusRing2 = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.02, 12, 64), matteShellMat);
    torusRing2.rotation.x = Math.PI / 3;
    const torusCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 1), brushedMetalMat);
    const torusCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.48, 0.16, 24), matteShellMat);
    torusCollar.position.y = -1.05;
    [torusMain, torusRing1, torusRing2, torusCore, torusCollar].forEach((m) => {
      m.castShadow = !isSoftwareGl;
      m.receiveShadow = !isSoftwareGl;
      torusGroup.add(m);
    });
    heroAnchor.add(torusGroup);

    // 2. FM Core Icosahedron (composite 5-part sculpture)
    const icoGroup = new THREE.Group();
    const icoMain = new THREE.Mesh(new THREE.IcosahedronGeometry(0.86, 2), fmCoreMat);
    const icoCage = new THREE.Mesh(new THREE.IcosahedronGeometry(1.16, 1), brushedMetalMat);
    (icoCage.material as THREE.MeshPhysicalMaterial).wireframe = false;
    const icoWire = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.24, 1),
      new THREE.MeshBasicMaterial({ color: initialPal.key, wireframe: true, transparent: true, opacity: 0.35 }),
    );
    const icoRing = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.03, 12, 64), brushedMetalMat);
    icoRing.rotation.x = Math.PI / 2.2;
    const icoSat = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.04, 12, 32), matteShellMat);
    icoSat.rotation.y = Math.PI / 4;
    [icoMain, icoWire, icoRing, icoSat].forEach((m) => {
      m.castShadow = !isSoftwareGl;
      icoGroup.add(m);
    });
    heroAnchor.add(icoGroup);

    // 3. Cymatic Rings Lattice
    const latticeGroup = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const mat = i % 2 === 0 ? fmCoreMat : brushedMetalMat;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.45 + i * 0.24, 0.045 - i * 0.004, 16, 64), mat);
      ring.rotation.set(i * 0.45, i * 0.65, 0);
      ring.castShadow = !isSoftwareGl;
      latticeGroup.add(ring);
    }
    latticeGroup.add(new THREE.Mesh(new THREE.SphereGeometry(0.28, 24, 24), matteShellMat));
    heroAnchor.add(latticeGroup);

    // 4. Ribbon Helix
    const helixGroup = new THREE.Group();
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 80; i++) {
      const t = (i / 80) * Math.PI * 5;
      pts.push(new THREE.Vector3(Math.cos(t) * 0.85, (i / 80 - 0.5) * 2.2, Math.sin(t) * 0.85));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube1 = new THREE.Mesh(new THREE.TubeGeometry(curve, 96, 0.09, 12, false), fmCoreMat);
    const pts2 = pts.map((p) => new THREE.Vector3(-p.x * 0.72, p.y, -p.z * 0.72));
    const tube2 = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts2), 96, 0.055, 10, false), brushedMetalMat);
    const axisRod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.5, 16), matteShellMat);
    [tube1, tube2, axisRod].forEach((m) => {
      m.castShadow = !isSoftwareGl;
      helixGroup.add(m);
    });
    heroAnchor.add(helixGroup);

    // 5. Acoustic Monolith
    const monoGroup = new THREE.Group();
    const monoOffsets = [-0.66, -0.22, 0.22, 0.66];
    monoOffsets.forEach((ox, idx) => {
      const h = 1.4 + (idx === 1 || idx === 2 ? 0.85 : 0.15);
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, h, 0.56 - Math.abs(ox) * 0.22),
        idx === 1 || idx === 2 ? fmCoreMat : brushedMetalMat,
      );
      bar.position.set(ox, 0, 0);
      bar.castShadow = !isSoftwareGl;
      bar.receiveShadow = !isSoftwareGl;
      monoGroup.add(bar);
    });
    const monoBase = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.18, 0.92), matteShellMat);
    monoBase.position.y = -1.1;
    monoGroup.add(monoBase);
    heroAnchor.add(monoGroup);

    const shapeGroups: Record<VisualShape, THREE.Group> = {
      torus: torusGroup,
      icosahedron: icoGroup,
      lattice: latticeGroup,
      helix: helixGroup,
      monolith: monoGroup,
    };

    // 5 Floating Orbiting Stem Satellites (Cluster I, II, III, Voice 1, Atmosphere)
    const stemIds: StemId[] = ['cluster1', 'cluster2', 'cluster3', 'voice1', 'atmosphere'];
    const satMeshes: THREE.Mesh[] = stemIds.map((id, i) => {
      const m = new THREE.Mesh(
        i === 3 ? new THREE.OctahedronGeometry(0.16, 0) : new THREE.SphereGeometry(0.12 + (i < 3 ? 0.03 : 0), 20, 20),
        new THREE.MeshStandardMaterial({
          color: STEM_META[id].color,
          emissive: STEM_META[id].color,
          emissiveIntensity: 0.6,
          roughness: 0.22,
          metalness: 0.72,
        }),
      );
      m.castShadow = !isSoftwareGl;
      scene.add(m);
      return m;
    });

    // Realistic 64-band InstancedMesh Spectrum Cathedral ring
    const MAX_BARS = 64;
    const barGeo = new THREE.BoxGeometry(0.12, 1, 0.26);
    barGeo.translate(0, 0.5, 0);
    const barMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.34,
      metalness: 0.76,
      emissive: initialPal.accent,
      emissiveIntensity: 0.18,
    });
    const spectrumMesh = new THREE.InstancedMesh(barGeo, barMat, MAX_BARS);
    spectrumMesh.frustumCulled = false;
    spectrumMesh.castShadow = !isSoftwareGl;
    spectrumMesh.receiveShadow = !isSoftwareGl;
    scene.add(spectrumMesh);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    let frameId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;

      const cfg = configRef.current;
      const pal = PALETTES[cfg.palette];
      const tel = telemetryFnRef.current();
      const react = cfg.reactivity;

      // Update palette colors smoothly
      _color.setHex(pal.bg);
      (scene.background as THREE.Color).lerp(_color, 0.12);
      (scene.fog as THREE.FogExp2).color.copy(scene.background as THREE.Color);

      hemi.color.setHex(pal.fill);
      keyLight.color.setHex(pal.key);
      rimLight.color.setHex(pal.rim);
      fmCoreMat.color.setHex(pal.accent);
      fmCoreMat.emissive.setHex(pal.accent);
      fmCoreMat.emissiveIntensity = 0.25 + tel.fmIndex * 1.45 * react;
      plinthTrim.material.color.setHex(pal.accent);
      plinthTrim.material.emissive.setHex(pal.accent);
      barMat.emissive.setHex(pal.accent);
      barMat.emissiveIntensity = 0.08 + tel.midEnergy * 0.45 * react;

      // Toggle reflections smoothly
      floorMat.roughness = cfg.reflections ? 0.34 : 0.85;
      floorMat.clearcoat = cfg.reflections ? 0.42 : 0.0;
      floorMat.metalness = cfg.reflections ? 0.48 : 0.14;
      floorMat.envMapIntensity = cfg.reflections ? 0.22 : 0.08;

      // Toggle visible shapes
      (Object.keys(shapeGroups) as VisualShape[]).forEach((s) => {
        shapeGroups[s].visible = s === cfg.shape;
      });

      // Animate FM shader uniforms & centerpiece kinematics
      fmUniforms.uTime.value = elapsed;
      fmUniforms.uFm.value = Math.min(1.8, tel.fmIndex * react);
      fmUniforms.uBass.value = Math.min(1.6, tel.bassEnergy * react);

      heroAnchor.position.y = 1.68 + Math.sin(elapsed * 1.1) * 0.1 + tel.bassEnergy * 0.18 * react;
      heroAnchor.rotation.y += dt * (0.28 + tel.fmIndex * 0.9 * react);
      torusRing1.rotation.x += dt * (0.55 + tel.midEnergy * 1.2);
      torusRing2.rotation.z -= dt * (0.4 + tel.highEnergy * 1.4);
      icoWire.rotation.y -= dt * 0.5;
      icoRing.rotation.z += dt * (0.35 + tel.midEnergy);
      latticeGroup.children.forEach((child, idx) => {
        child.rotation.x += dt * (0.22 + idx * 0.08 + tel.fmIndex * 0.6);
        child.rotation.y -= dt * (0.18 + idx * 0.06);
      });
      monoGroup.children.forEach((child, idx) => {
        if (idx < 4) {
          const s = 1 + (tel.spectrum[idx * 8] ?? 0) * 0.85 * react;
          child.scale.y = THREE.MathUtils.damp(child.scale.y, s, 9, dt);
        }
      });

      // Orbiting 5 stem satellites mapped directly from 16x16 Spatial Orbiter
      stemIds.forEach((id, i) => {
        const c = tel.stemCoords[id];
        const sat = satMeshes[i];
        sat.position.set(c.x * 2.55, 1.35 + c.z * 0.95 + Math.sin(elapsed * 1.5 + i) * 0.12, c.y * 2.55);
        const lvl = 0.8 + tel.stemLevels[id] * 1.25 * react;
        sat.scale.setScalar(THREE.MathUtils.damp(sat.scale.x, lvl, 10, dt));
      });

      // Dynamic 3-SpotLight choreography mapped to Bass, Mid/FM, and Highs
      const spotColors = [pal.spot1, pal.spot2, pal.spot3];
      const spotEnergies = [tel.bassEnergy, tel.fmIndex, tel.highEnergy];
      spotLights.forEach((sl, idx) => {
        sl.visible = cfg.spotlights;
        const cone = spotCones[idx];
        cone.visible = cfg.spotlights;
        if (!cfg.spotlights) return;

        const angle = elapsed * (0.32 + idx * 0.14) + (idx * Math.PI * 2) / 3;
        const r = 4.6;
        sl.position.set(Math.cos(angle) * r, 4.9, Math.sin(angle) * r);
        sl.color.setHex(spotColors[idx]);
        sl.intensity = 9 + spotEnergies[idx] * 22 * react;

        cone.position.copy(sl.position);
        cone.lookAt(0, 0.9, 0);
        cone.rotateX(-Math.PI / 2);
        const cm = cone.material as THREE.MeshBasicMaterial;
        cm.color.setHex(spotColors[idx]);
        cm.opacity = 0.22 + spotEnergies[idx] * 0.28 * react;
      });

      // Update 64-band InstancedMesh spectrum cathedral ring
      const count = Math.max(16, Math.min(MAX_BARS, cfg.spectrumDensity));
      spectrumMesh.count = count;
      const ringRadius = 3.65;
      for (let i = 0; i < count; i++) {
        const theta = (i / count) * Math.PI * 2;
        const specIdx = Math.min(63, Math.floor((i / count) * 64));
        const amp = Math.max(0.06, tel.spectrum[specIdx] * 2.55 * react);
        _dummy.position.set(Math.cos(theta) * ringRadius, 0.02, Math.sin(theta) * ringRadius);
        _dummy.rotation.set(0, -theta, 0);
        _dummy.scale.set(1, amp, 1);
        _dummy.updateMatrix();
        spectrumMesh.setMatrixAt(i, _dummy.matrix);

        _color.setHex(pal.accent).lerp(new THREE.Color(pal.key), Math.min(1, amp / 2.2));
        spectrumMesh.setColorAt(i, _color);
      }
      spectrumMesh.instanceMatrix.needsUpdate = true;
      if (spectrumMesh.instanceColor) spectrumMesh.instanceColor.needsUpdate = true;

      // Camera preset damping
      if (cfg.cameraPreset !== lastPresetKey) {
        lastPresetKey = cfg.cameraPreset;
        camTransitionActive = true;
      }
      if (camTransitionActive) {
        const preset = CAMERA_PRESETS[cfg.cameraPreset];
        _targetPos.set(...preset.pos);
        _targetLook.set(...preset.target);
        camera.position.lerp(_targetPos, 1 - Math.exp(-5 * dt));
        controls.target.lerp(_targetLook, 1 - Math.exp(-5 * dt));
        if (camera.position.distanceTo(_targetPos) < 0.03) {
          camTransitionActive = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      data-testid="visualizer-3d-stage"
      className="fixed inset-0 z-40 bg-[#0d0c0b] flex flex-col"
    >
      {/* Dedicated WebGL canvas container (zero sibling re-render teardown) */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {webglError && (
        <div className="relative z-10 m-auto p-6 rounded-lg bg-[#181614] border border-white/15 text-sm text-[#f0ece5] max-w-md text-center">
          {webglError}
        </div>
      )}

      {/* Minimal Top-Left Title + Close */}
      <div className="relative z-10 flex items-center justify-between px-5 py-4 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-3 px-3.5 py-2 rounded-lg bg-[#161412]/90 border border-white/10">
          <span className="font-display text-sm font-semibold tracking-wide text-[#f0ece5]">
            Knom 3D Stage
          </span>
          <span className="text-white/25">·</span>
          <span className="text-xs text-[#a69e94]">Real-time FM &amp; Spatial Spectrum</span>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="pointer-events-auto flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#161412]/90 border border-white/15 text-xs font-medium text-[#f0ece5] hover:border-[#e06c3f] transition-colors"
        >
          <Minimize2 className="w-3.5 h-3.5" />
          Back to Console
        </button>
      </div>

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="mt-auto relative z-10 flex flex-col items-center pb-5 px-4 pointer-events-none">
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          className="pointer-events-auto mb-1.5 flex items-center gap-1.5 px-3 py-1 rounded-t-md bg-[#161412]/92 border border-white/12 text-[11px] font-medium text-[#c8bfb4] hover:text-white transition-colors"
        >
          {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          {dockOpen ? 'Hide Controls' : 'Show Controls'}
        </button>

        {dockOpen && (
          <div className="pointer-events-auto w-full max-w-[1240px] px-3.5 py-2.5 rounded-xl bg-[#161412]/95 border border-white/12 flex flex-wrap xl:flex-nowrap items-center justify-between gap-3">
            {/* Shape Picker */}
            <div className="flex flex-col gap-1 shrink-0">
              <span className="text-[9.5px] font-semibold uppercase tracking-[0.07em] text-[#a69e94]">
                FM Shape
              </span>
              <div className="flex items-center gap-1 flex-wrap sm:flex-nowrap">
                {SHAPES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onChangeConfig({ shape: s.id })}
                    className={`px-2 py-1 rounded text-[11px] font-medium border transition-colors whitespace-nowrap ${
                      config.shape === s.id
                        ? 'border-[#e06c3f] bg-[#e06c3f]/20 text-white'
                        : 'border-white/10 text-[#a69e94] hover:text-white'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Light Palette */}
            <div className="flex flex-col gap-1">
              <span className="text-[9.5px] font-semibold uppercase tracking-[0.07em] text-[#a69e94]">
                Lighting
              </span>
              <div className="flex items-center gap-1">
                {(Object.keys(PALETTES) as LightPalette[]).map((pKey) => (
                  <button
                    key={pKey}
                    type="button"
                    onClick={() => onChangeConfig({ palette: pKey })}
                    className={`px-2 py-1 rounded text-[11px] font-medium border transition-colors whitespace-nowrap ${
                      config.palette === pKey
                        ? 'border-[#e06c3f] bg-[#e06c3f]/20 text-white'
                        : 'border-white/10 text-[#a69e94] hover:text-white'
                    }`}
                  >
                    {PALETTES[pKey].label}
                  </button>
                ))}
              </div>
            </div>

            {/* Camera Views */}
            <div className="flex flex-col gap-1">
              <span className="text-[9.5px] font-semibold uppercase tracking-[0.07em] text-[#a69e94]">
                Camera
              </span>
              <div className="flex items-center gap-1">
                {(['hero', 'top', 'orbit', 'macro'] as VisualizerConfig['cameraPreset'][]).map((cam) => (
                  <button
                    key={cam}
                    type="button"
                    onClick={() => onChangeConfig({ cameraPreset: cam })}
                    className={`px-2 py-1 rounded text-[11px] font-medium capitalize border transition-colors whitespace-nowrap ${
                      config.cameraPreset === cam
                        ? 'border-[#e06c3f] bg-[#e06c3f]/20 text-white'
                        : 'border-white/10 text-[#a69e94] hover:text-white'
                    }`}
                  >
                    {cam}
                  </button>
                ))}
              </div>
            </div>

            {/* Toggles & Reactivity */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onChangeConfig({ spotlights: !config.spotlights })}
                className={`px-2.5 py-1 rounded text-[11px] font-medium border transition-colors whitespace-nowrap ${
                  config.spotlights
                    ? 'border-[#e06c3f] text-white'
                    : 'border-white/10 text-[#7a736b]'
                }`}
              >
                Spots
              </button>
              <button
                type="button"
                onClick={() => onChangeConfig({ reflections: !config.reflections })}
                className={`px-2.5 py-1 rounded text-[11px] font-medium border transition-colors whitespace-nowrap ${
                  config.reflections
                    ? 'border-[#e06c3f] text-white'
                    : 'border-white/10 text-[#7a736b]'
                }`}
              >
                Reflect
              </button>
              <label className="flex items-center gap-2 text-[11px] text-[#a69e94]">
                <span>React</span>
                <input
                  type="range"
                  min={0.4}
                  max={2}
                  step={0.1}
                  value={config.reactivity}
                  onChange={(e) => onChangeConfig({ reactivity: Number(e.target.value) })}
                  className="knom-range w-20"
                />
              </label>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
