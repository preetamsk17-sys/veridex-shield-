import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BrushedTitaniumShieldSvg,
  type ShieldVisualStateProps,
} from './ShieldHeroFrame';
import {
  ENGINE_SEGMENT_ORDER,
  isEngineSegmentActive,
  resolveVerdictSealColor,
} from './shieldState';

const _targetColor = new THREE.Color();
const _mutedColor = new THREE.Color('#94a3b8');
const _lensNeutral = new THREE.Color('#1D5FBF');

function detectSoftwareWebgl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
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

function createBrushedTitaniumTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#d4d0c7';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y++) {
      const grain = 196 + Math.round(Math.sin(y * 0.72) * 16 + (y % 7) * 4);
      ctx.fillStyle = `rgb(${grain},${grain},${grain})`;
      ctx.fillRect(0, y, 256, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function createShieldSegmentGeometry(halfAngle: number): THREE.ExtrudeGeometry {
  const rIn = 0.56;
  const rCorner = 1.2;
  const rMid = 1.34;
  const shape = new THREE.Shape();

  const x1In = Math.cos(-halfAngle) * rIn;
  const y1In = Math.sin(-halfAngle) * rIn;
  const x1Out = Math.cos(-halfAngle) * rCorner;
  const y1Out = Math.sin(-halfAngle) * rCorner;
  const x2Out = Math.cos(halfAngle) * rCorner;
  const y2Out = Math.sin(halfAngle) * rCorner;
  const x2In = Math.cos(halfAngle) * rIn;
  const y2In = Math.sin(halfAngle) * rIn;

  shape.moveTo(x1In, y1In);
  shape.lineTo(x1Out, y1Out);
  shape.lineTo(rMid, 0);
  shape.lineTo(x2Out, y2Out);
  shape.lineTo(x2In, y2In);
  shape.absarc(0, 0, rIn, halfAngle, -halfAngle, true);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.02,
    bevelSegments: 2,
    curveSegments: 12,
  });
  geom.translate(0, 0, -0.07);
  geom.computeVertexNormals();
  return geom;
}

function createSegmentPipGeometry(halfAngle: number): THREE.ExtrudeGeometry {
  const rInner = 0.61;
  const rOuter = 0.68;
  const pipHalf = halfAngle * 0.55;
  const shape = new THREE.Shape();
  shape.absarc(0, 0, rInner, -pipHalf, pipHalf, false);
  shape.absarc(0, 0, rOuter, pipHalf, -pipHalf, true);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.025,
    bevelEnabled: false,
    curveSegments: 8,
  });
  geom.translate(0, 0, 0.088);
  geom.computeVertexNormals();
  return geom;
}

const ExaminationShield: React.FC<ShieldVisualStateProps> = ({
  isAnalyzing,
  scanPhase,
  scanStage,
  threatEngines,
  activeVerdict,
  activeRiskScore,
  activeUrgency,
}) => {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const stateRef = useRef<ShieldVisualStateProps>({
    isAnalyzing,
    scanPhase,
    scanStage,
    threatEngines,
    activeVerdict,
    activeRiskScore,
    activeUrgency,
  });
  const requestRenderRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    stateRef.current = {
      isAnalyzing,
      scanPhase,
      scanStage,
      threatEngines,
      activeVerdict,
      activeRiskScore,
      activeUrgency,
    };
    requestRenderRef.current?.();
  }, [isAnalyzing, scanPhase, scanStage, threatEngines, activeVerdict, activeRiskScore, activeUrgency]);

  useEffect(() => {
    const container = canvasHostRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebgl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = container.clientWidth || 224;
    const height = container.clientHeight || 224;
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.95;
    renderer.setClearColor(0xfaf9f6, 1);

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(canvas);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    const onContextRestored = () => {
      setWebglFailed(false);
      requestRenderRef.current?.();
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xfaf9f6);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.06).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.52;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 20);
    camera.position.set(0, -0.04, 5.65);
    camera.lookAt(0, 0, 0);

    // Subtle studio lighting rig for brushed silver & cream stone
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.2);
    keyLight.position.set(2.2, 4.6, 2.4);
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xe7e5dc, 0.85);
    scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight(0x1d5fbf, 0.45);
    rimLight.position.set(-2.4, -2.0, -1.8);
    scene.add(rimLight);

    const brushedTex = createBrushedTitaniumTexture();
    brushedTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const rootGroup = new THREE.Group();
    rootGroup.rotation.x = -0.14;
    scene.add(rootGroup);

    const disposables: Array<{ dispose: () => void }> = [envTex, brushedTex];

    // Outer calibration ring
    const outerRingGeom = new THREE.TorusGeometry(1.52, 0.018, 12, 64);
    const outerRingMat = new THREE.MeshStandardMaterial({
      color: 0xb6b2a6,
      metalness: 0.55,
      roughness: 0.36,
    });
    const outerRing = new THREE.Mesh(outerRingGeom, outerRingMat);
    outerRing.position.z = -0.04;
    rootGroup.add(outerRing);
    disposables.push(outerRingGeom, outerRingMat);

    // 8 Radial Brushed-Titanium Shield Segments mapped to ENGINE_SEGMENT_ORDER
    const halfAngle = Math.PI / 8 - 0.055;
    const sharedSegmentGeom = createShieldSegmentGeometry(halfAngle);
    const sharedPipGeom = createSegmentPipGeometry(halfAngle);
    disposables.push(sharedSegmentGeom, sharedPipGeom);

    interface SegmentRig {
      engineId: string;
      angle: number;
      group: THREE.Group;
      plateMat: THREE.MeshPhysicalMaterial;
      pipMat: THREE.MeshStandardMaterial;
      currentOffset: number;
    }

    const segmentRigs: SegmentRig[] = ENGINE_SEGMENT_ORDER.map((engineId, idx) => {
      // Clockwise from 12 o'clock (Math.PI / 2)
      const angle = Math.PI / 2 - idx * (Math.PI / 4);
      const segGroup = new THREE.Group();
      segGroup.rotation.z = angle;

      const plateMat = new THREE.MeshPhysicalMaterial({
        color: 0xd4d0c7,
        metalness: 0.52,
        roughness: 0.34,
        bumpMap: brushedTex,
        bumpScale: 0.02,
        clearcoat: 0.16,
        clearcoatRoughness: 0.38,
      });

      const plateMesh = new THREE.Mesh(sharedSegmentGeom, plateMat);
      segGroup.add(plateMesh);

      const pipMat = new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        emissive: 0x000000,
        emissiveIntensity: 0,
        metalness: 0.35,
        roughness: 0.25,
      });
      const pipMesh = new THREE.Mesh(sharedPipGeom, pipMat);
      segGroup.add(pipMesh);

      const initialOffset = 0.14;
      segGroup.position.set(Math.cos(angle) * initialOffset, Math.sin(angle) * initialOffset, 0);
      rootGroup.add(segGroup);
      disposables.push(plateMat, pipMat);

      return {
        engineId,
        angle,
        group: segGroup,
        plateMat,
        pipMat,
        currentOffset: initialOffset,
      };
    });

    // Central Optical Glass Lens Assembly
    const lensBackGeom = new THREE.CircleGeometry(0.41, 32);
    const lensBackMat = new THREE.MeshStandardMaterial({
      color: 0xf2f0ea,
      metalness: 0.1,
      roughness: 0.75,
    });
    const lensBack = new THREE.Mesh(lensBackGeom, lensBackMat);
    lensBack.position.z = -0.02;
    rootGroup.add(lensBack);
    disposables.push(lensBackGeom, lensBackMat);

    const lensBezelGeom = new THREE.TorusGeometry(0.45, 0.04, 18, 48);
    const lensBezelMat = new THREE.MeshStandardMaterial({
      color: 0x7c7a72,
      metalness: 0.72,
      roughness: 0.22,
    });
    const lensBezel = new THREE.Mesh(lensBezelGeom, lensBezelMat);
    lensBezel.position.z = 0.04;
    rootGroup.add(lensBezel);
    disposables.push(lensBezelGeom, lensBezelMat);

    const lensRimGeom = new THREE.TorusGeometry(0.415, 0.022, 16, 48);
    const lensRimMat = new THREE.MeshStandardMaterial({
      color: 0x1d5fbf,
      emissive: 0x1d5fbf,
      emissiveIntensity: 0.22,
      metalness: 0.25,
      roughness: 0.24,
    });
    const lensRim = new THREE.Mesh(lensRimGeom, lensRimMat);
    lensRim.position.z = 0.072;
    rootGroup.add(lensRim);
    disposables.push(lensRimGeom, lensRimMat);

    const corePupilGeom = new THREE.CircleGeometry(0.11, 24);
    const corePupilMat = new THREE.MeshBasicMaterial({ color: 0x1d5fbf });
    const corePupil = new THREE.Mesh(corePupilGeom, corePupilMat);
    corePupil.position.z = 0.02;
    rootGroup.add(corePupil);
    disposables.push(corePupilGeom, corePupilMat);

    const glassDomeGeom = new THREE.SphereGeometry(0.4, 28, 20);
    const glassDomeMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 0.05,
      roughness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      transmission: isSoftwareGl ? 0 : 0.72,
      transparent: true,
      opacity: isSoftwareGl ? 0.35 : 0.88,
      ior: 1.52,
      depthWrite: false,
    });
    const glassDome = new THREE.Mesh(glassDomeGeom, glassDomeMat);
    glassDome.scale.set(1, 1, 0.34);
    glassDome.position.z = 0.04;
    glassDome.renderOrder = 2;
    rootGroup.add(glassDome);
    disposables.push(glassDomeGeom, glassDomeMat);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let disposed = false;
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    const mountTime = performance.now();
    let lastTickTime = mountTime;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function stepAndCheckNeedsMore(): boolean {
      const now = performance.now();
      const delta = Math.min(0.05, Math.max(0.001, (now - lastTickTime) / 1000));
      const elapsedSec = (now - mountTime) / 1000;
      lastTickTime = now;

      const s = stateRef.current;
      const sealHex = resolveVerdictSealColor(
        s.scanPhase,
        s.isAnalyzing,
        s.activeVerdict,
        s.activeRiskScore,
        s.activeUrgency
      );
      _targetColor.set(sealHex);

      const isSealed = !s.isAnalyzing && s.scanPhase === 'complete';
      const isScanning = s.isAnalyzing || s.scanPhase === 'hashing' || s.scanPhase === 'triage';

      // Settle tilt smoothly (<= 600ms on entry)
      const targetRotX = isScanning ? 0.09 + Math.sin(elapsedSec * 2.0) * 0.025 : 0.05;
      const targetRotY = isScanning ? Math.cos(elapsedSec * 1.4) * 0.045 : 0.0;
      rootGroup.rotation.x = THREE.MathUtils.damp(rootGroup.rotation.x, targetRotX, 10, delta);
      rootGroup.rotation.y = THREE.MathUtils.damp(rootGroup.rotation.y, targetRotY, 10, delta);

      // Tint central optical lens rim & pupil
      lensRimMat.color.lerp(_targetColor, 1 - Math.exp(-16 * delta));
      lensRimMat.emissive.copy(lensRimMat.color);
      lensRimMat.emissiveIntensity = isSealed ? 0.55 : isScanning ? 0.45 : 0.3;
      corePupilMat.color.copy(lensRimMat.color);

      let maxOffsetResidual = 0;
      for (let i = 0; i < segmentRigs.length; i++) {
        const rig = segmentRigs[i];
        const segActive = isEngineSegmentActive(
          i,
          s.isAnalyzing,
          s.scanPhase,
          s.scanStage,
          s.threatEngines
        );

        const targetOffset = isSealed ? -0.016 : isScanning && segActive ? 0.062 : 0.04;
        const dampLambda = isSealed ? 28 : 11; // ~120ms draw-in on verdict seal
        rig.currentOffset = THREE.MathUtils.damp(rig.currentOffset, targetOffset, dampLambda, delta);
        maxOffsetResidual = Math.max(maxOffsetResidual, Math.abs(rig.currentOffset - targetOffset));

        rig.group.position.set(
          Math.cos(rig.angle) * rig.currentOffset,
          Math.sin(rig.angle) * rig.currentOffset,
          0
        );

        const segColor = segActive ? (isSealed ? _targetColor : _lensNeutral) : _mutedColor;
        rig.pipMat.color.lerp(segColor, 1 - Math.exp(-14 * delta));
        rig.pipMat.emissive.copy(segActive ? segColor : _mutedColor);
        rig.pipMat.emissiveIntensity = segActive ? (isScanning ? 0.55 : 0.38) : 0;
      }

      const rotResidual =
        Math.abs(rootGroup.rotation.x - targetRotX) + Math.abs(rootGroup.rotation.y - targetRotY);
      const colorResidual =
        Math.abs(lensRimMat.color.r - _targetColor.r) +
        Math.abs(lensRimMat.color.g - _targetColor.g) +
        Math.abs(lensRimMat.color.b - _targetColor.b);

      // Keep animating while entry settling, scanning, GPU breathing, or sealing transitions are still moving
      if (isScanning) return true;
      if (maxOffsetResidual > 0.0008 || rotResidual > 0.0008 || colorResidual > 0.004) return true;
      return !isSoftwareGl && elapsedSec < 0.7;
    }

    function requestRender() {
      if (disposed || renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const needsMore = stepAndCheckNeedsMore();
        renderer.render(scene, camera);

        const finishFrame = () => {
          renderBusy = false;
          if (disposed) return;
          if (renderDirty || needsMore) {
            requestRender();
          }
        };

        if (isSoftwareGl) {
          afterDraw(finishFrame);
        } else {
          finishFrame();
        }
      });
    }

    requestRenderRef.current = requestRender;
    requestRender();

    const ro = new ResizeObserver(() => {
      if (disposed) return;
      const w = container.clientWidth || 224;
      const h = container.clientHeight || 224;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    ro.observe(container);

    return () => {
      disposed = true;
      requestRenderRef.current = null;
      ro.disconnect();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      for (const item of disposables) {
        item.dispose();
      }
      renderer.dispose();
      container.innerHTML = '';
    };
  }, []);

  if (webglFailed) {
    return (
      <BrushedTitaniumShieldSvg
        isAnalyzing={isAnalyzing}
        scanPhase={scanPhase}
        scanStage={scanStage}
        threatEngines={threatEngines}
        activeVerdict={activeVerdict}
        activeRiskScore={activeRiskScore}
        activeUrgency={activeUrgency}
      />
    );
  }

  const sealHex = resolveVerdictSealColor(
    scanPhase,
    isAnalyzing,
    activeVerdict,
    activeRiskScore,
    activeUrgency
  );

  return (
    <div
      ref={canvasHostRef}
      data-testid="examination-shield-webgl"
      data-shield-mode="webgl"
      data-verdict-color={sealHex}
      aria-label="Interactive 8-segment brushed titanium Veridex Shield"
      className="h-full w-full"
    />
  );
};

export default ExaminationShield;
