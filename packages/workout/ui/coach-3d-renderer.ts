import * as CoachCharacter from '@repo/workout/types/coach-character';
import type { CoachBaseModel, CoachCharacterConfig } from '@repo/workout/types/coach-character';
import type { MotionClip, Pose, Vec3 } from '@repo/workout/types/mannequin-core';
import * as CoachGuides from '@repo/workout/ui/coach-3d-guides';
import type { StageGuidesHandle } from '@repo/workout/ui/coach-3d-guides';
import * as CoachParts from '@repo/workout/ui/coach-3d-parts';
import type {
  CelPelotonBikeHandle,
  ModularAttachmentsHandle,
} from '@repo/workout/ui/coach-3d-parts';
import { UniversalHumanoidRetargeter } from '@repo/workout/ui/coach-3d-retarget';
import type { CanonBone } from '@repo/workout/ui/coach-3d-rig';
import * as CoachShaders from '@repo/workout/ui/coach-3d-shaders';
import type { ModularBodyUniforms } from '@repo/workout/ui/coach-3d-shaders';
import * as Breath from '@repo/workout/ui/mannequin-breath';
import type { BreathSnapshot, ClipCoachingMeta } from '@repo/workout/ui/mannequin-breath';
import * as Skeleton from '@repo/workout/ui/mannequin-skeleton';
import * as Vec from '@repo/workout/ui/mannequin-vec';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

THREE.Cache.enabled = true;

const toV3 = (v: Vec3) => new THREE.Vector3(v[0], v[1], v[2]);
const UP_Y = new THREE.Vector3(0, 1, 0);

type LoadedModelInstance = {
  readonly modelId: CoachBaseModel;
  readonly root: THREE.Group;
  readonly retargeter: UniversalHumanoidRetargeter;
  readonly modularUniforms: ReadonlyArray<ModularBodyUniforms>;
  readonly outlineMat: THREE.MeshLambertMaterial;
};

export type Coach3DRenderResult = {
  readonly breath: BreathSnapshot;
};

/**
 * Production Option B (Wind Waker / Spider-Verse) Three.js WebGL2 coach renderer.
 * Manages one cached 65-bone skinned humanoid, zero-GC motion trails, breathing halo,
 * floor contact anchors, modular attachments, and real PCF shadow map.
 */
export class Coach3DRenderer {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly pmrem: THREE.PMREMGenerator;
  private readonly envTarget: THREE.WebGLRenderTarget;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly shadowFloorMat: THREE.ShadowMaterial;
  private readonly matDiscMat: THREE.MeshBasicMaterial;
  private readonly charHolder = new THREE.Group();
  private readonly loader = new GLTFLoader();
  private readonly bike: CelPelotonBikeHandle;
  private readonly dbL: THREE.Group;
  private readonly dbR: THREE.Group;
  private readonly attachments: ModularAttachmentsHandle;
  private readonly guides: StageGuidesHandle;

  private config: CoachCharacterConfig;
  private activeModel: LoadedModelInstance | null = null;
  private loadingModelId: CoachBaseModel | null = null;
  private isDark = true;
  private disposed = false;

  constructor(canvas: HTMLCanvasElement, initialConfig: CoachCharacterConfig, isDark: boolean) {
    this.config = initialConfig;
    this.isDark = isDark;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(2, globalThis.devicePixelRatio || 1));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;

    this.scene = new THREE.Scene();
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTarget = this.pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envTarget.texture;
    this.camera = new THREE.PerspectiveCamera(34, 4 / 3, 0.1, 30);

    this.hemiLight = new THREE.HemisphereLight(0xff_f9_f2, 0x9a_a4_bc, 1);
    this.scene.add(this.hemiLight);

    const keyLight = new THREE.DirectionalLight(0xff_f6_ea, 1.55);
    keyLight.position.set(2.4, 4.6, 2.8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 12;
    const sd = 1.9;
    keyLight.shadow.camera.left = -sd;
    keyLight.shadow.camera.right = sd;
    keyLight.shadow.camera.top = sd;
    keyLight.shadow.camera.bottom = -sd;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.radius = 3;
    this.scene.add(keyLight);

    this.shadowFloorMat = new THREE.ShadowMaterial({ opacity: 0.24, color: 0x3b_36_44 });
    const shadowFloor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), this.shadowFloorMat);
    shadowFloor.rotation.x = -Math.PI / 2;
    shadowFloor.receiveShadow = true;
    this.scene.add(shadowFloor);

    this.matDiscMat = new THREE.MeshBasicMaterial({
      color: 0xe0_d8_cc,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const matDisc = new THREE.Mesh(new THREE.CircleGeometry(1.18, 48), this.matDiscMat);
    matDisc.rotation.x = -Math.PI / 2;
    matDisc.position.y = -0.002;
    this.scene.add(matDisc);

    this.scene.add(this.charHolder);
    this.attachments = CoachParts.createModularAttachments(this.scene);

    this.bike = CoachParts.buildCelPelotonBike();
    this.bike.group.visible = false;
    this.scene.add(this.bike.group);

    this.dbL = CoachParts.buildCelDumbbell();
    this.dbR = CoachParts.buildCelDumbbell();
    this.dbL.visible = false;
    this.dbR.visible = false;
    this.scene.add(this.dbL, this.dbR);

    this.guides = CoachGuides.createStageGuides(this.scene);

    this.setTheme(isDark);
    void this.ensureModelLoaded(initialConfig.baseModel);
  }

  setTheme(isDark: boolean): void {
    this.isDark = isDark;
    const inkHex = isDark ? 0x0e_10_19 : 0x26_20_28;
    this.scene.background = new THREE.Color(isDark ? 0x18_1b_25 : 0xf4_ef_e4);
    this.matDiscMat.color.setHex(isDark ? 0x27_2c_3c : 0xe0_d8_cc);
    this.shadowFloorMat.opacity = isDark ? 0.42 : 0.22;
    this.hemiLight.intensity = isDark ? 0.78 : 1.05;
    if (this.activeModel) {
      this.activeModel.outlineMat.emissive.setHex(inkHex);
    }
    this.attachments.sync(this.config, inkHex);
  }

  applyConfig(next: CoachCharacterConfig): void {
    const modelChanged = next.baseModel !== this.config.baseModel;
    this.config = next;
    const inkHex = this.isDark ? 0x0e_10_19 : 0x26_20_28;
    if (this.activeModel && !modelChanged) {
      for (const u of this.activeModel.modularUniforms) {
        CoachShaders.updateModularBodyUniforms(u, next);
      }
      this.attachments.sync(next, inkHex);
    }
    if (modelChanged) {
      void this.ensureModelLoaded(next.baseModel);
    }
  }

  private async ensureModelLoaded(modelId: CoachBaseModel): Promise<void> {
    if (this.disposed) {
      return;
    }
    if (this.activeModel?.modelId === modelId || this.loadingModelId === modelId) {
      return;
    }
    this.loadingModelId = modelId;
    const spec = CoachCharacter.COACH_MODEL_FILES[modelId];
    try {
      const gltf = await this.loader.loadAsync(spec.url);
      if (this.disposed || this.config.baseModel !== modelId) {
        return;
      }

      const root = gltf.scene;
      const retargeter = new UniversalHumanoidRetargeter(root);
      const inkHex = this.isDark ? 0x0e_10_19 : 0x26_20_28;
      const outlineMat = CoachShaders.createInkOutlineMaterial(spec.outlineMeters, inkHex);
      const modularUniforms: ModularBodyUniforms[] = [];
      const skinnedMeshes: THREE.SkinnedMesh[] = [];

      root.traverse((o) => {
        if (o instanceof THREE.SkinnedMesh) {
          skinnedMeshes.push(o);
        }
      });

      for (const sm of skinnedMeshes) {
        sm.castShadow = true;
        sm.receiveShadow = true;
        sm.frustumCulled = false;
        if (spec.modularOutfit) {
          CoachGuides.attachRestPositionAttribute(sm);
          const bundle = CoachShaders.createModularBodyMaterial(
            this.config,
            retargeter.restHeadCenter,
            retargeter.restHeadRadius,
            retargeter.totalHeight,
          );
          sm.material = bundle.material;
          modularUniforms.push(bundle.uniforms);
        } else if (globalThis.Array.isArray(sm.material)) {
          sm.material = sm.material.map((m) => CoachShaders.createCelMaterial(m));
        } else {
          sm.material = CoachShaders.createCelMaterial(sm.material);
        }
        const outline = new THREE.SkinnedMesh(sm.geometry, outlineMat);
        outline.bind(sm.skeleton, sm.bindMatrix);
        outline.frustumCulled = false;
        sm.parent?.add(outline);
      }

      if (this.activeModel) {
        this.charHolder.clear();
        CoachGuides.disposeObjectSubtree(this.activeModel.root);
        this.activeModel.outlineMat.dispose();
      }
      this.activeModel = { modelId, root, retargeter, modularUniforms, outlineMat };
      this.charHolder.add(root);
      this.attachments.sync(this.config, inkHex);
    } finally {
      if (this.loadingModelId === modelId) {
        this.loadingModelId = null;
      }
    }
  }

  resize(width: number, height: number): void {
    const w = Math.max(160, Math.round(width));
    const h = Math.max(160, Math.round(height));
    const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    const canvas = this.renderer.domElement;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      this.renderer.setPixelRatio(dpr);
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
  }

  isReady(): boolean {
    return this.activeModel !== null;
  }

  private updateProps(
    retargeter: UniversalHumanoidRetargeter,
    pose: Pose,
    meta: ClipCoachingMeta,
    crankRad: number,
    sc: number,
  ): void {
    this.bike.group.visible = meta.isRide;
    if (meta.isRide) {
      this.bike.updateCrank(crankRad, sc);
    }

    this.dbL.visible = meta.hasDumbbells;
    this.dbR.visible = meta.hasDumbbells;
    if (!meta.hasDumbbells) {
      return;
    }
    const bodyFwd = toV3(Skeleton.bodyForward(pose)).normalize();
    const pairs: ReadonlyArray<readonly [THREE.Group, CanonBone, CanonBone]> = [
      [this.dbL, 'handL', 'foreArmL'],
      [this.dbR, 'handR', 'foreArmR'],
    ];
    for (const [db, hC, fC] of pairs) {
      const hp = retargeter.getCanonPos(hC);
      const ep = retargeter.getCanonPos(fC);
      const foreDir = hp.clone().sub(ep).normalize();
      const axis = new THREE.Vector3().crossVectors(foreDir, UP_Y);
      if (axis.lengthSq() < 1e-4) {
        axis.set(0, 0, 1);
      }
      axis.normalize();
      db.position.copy(hp).addScaledVector(foreDir, 0.035).addScaledVector(bodyFwd, 0.05);
      db.quaternion.setFromUnitVectors(UP_Y, axis);
    }
  }

  renderFrame(
    clip: MotionClip,
    meta: ClipCoachingMeta,
    elapsedS: number,
    yawDeg: number,
    pitchDeg: number,
  ): Coach3DRenderResult {
    const sampleT = this.config.steppedMotion ? Math.floor(elapsedS * 12) / 12 : elapsedS;
    const breath = Breath.sampleBreathState(clip, sampleT, meta.isRide);
    const pose: Pose = clip.poseAt(sampleT);

    if (!this.activeModel) {
      this.renderer.render(this.scene, this.camera);
      return { breath };
    }

    const { retargeter, modularUniforms } = this.activeModel;
    const sc = retargeter.scaleRatio;
    const blinkCycle = elapsedS % 3.8;
    const blink = blinkCycle > 3.62 ? Math.sin(((blinkCycle - 3.62) / 0.18) * Math.PI) : 0;
    for (const u of modularUniforms) {
      u.uBlink.value = blink;
    }

    const crankRad = (meta.isRide ? clip.stateAt?.(sampleT)?.crank : undefined) ?? sampleT * 8.2;
    const rideTargets = meta.isRide ? this.bike.getTargets(crankRad, sc) : undefined;
    retargeter.applyPose(
      pose,
      this.config.showBreathGuide ? breath.fill : 0,
      meta.handPose,
      rideTargets,
    );
    this.attachments.updateWorld(retargeter);
    this.updateProps(retargeter, pose, meta, crankRad, sc);
    this.guides.update({
      config: this.config,
      retargeter,
      clip,
      pose,
      meta,
      breath,
      sampleT,
      sc,
    });

    const frameScale = Math.max(1, sc);
    const camDist = (meta.isRide ? 3.85 : 4.05) * frameScale;
    const target = new THREE.Vector3(
      meta.anchor[0] * sc,
      meta.isRide ? 0.9 * frameScale : Math.max(0.55, meta.anchor[1] * 0.98),
      meta.anchor[2] * sc,
    );
    const yawRad = Vec.rad(yawDeg);
    const pitchRad = Vec.rad(pitchDeg);
    this.camera.position.set(
      target.x + camDist * Math.sin(yawRad) * Math.cos(pitchRad),
      target.y + camDist * Math.sin(pitchRad),
      target.z + camDist * Math.cos(yawRad) * Math.cos(pitchRad),
    );
    this.camera.lookAt(target);
    this.renderer.render(this.scene, this.camera);
    return { breath };
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    if (this.activeModel) {
      CoachGuides.disposeObjectSubtree(this.activeModel.root);
      this.activeModel.outlineMat.dispose();
      this.activeModel = null;
    }
    this.attachments.dispose();
    this.envTarget.dispose();
    this.pmrem.dispose();
    this.renderer.dispose();
  }
}
