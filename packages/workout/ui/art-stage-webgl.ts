import type { MotionClip, Pose, PropScene, Vec3 } from '@repo/workout/types/mannequin-core';
import type { ClipFraming } from '@repo/workout/types/mannequin-render';
import type { StageWebGlContext } from '@repo/workout/ui/art-stage-context';
import * as Cut3dBody from '@repo/workout/ui/art-stage-cut3d-body';
import * as Cut3dRig from '@repo/workout/ui/art-stage-cut3d-rig';
import type { ArtStageVariant } from '@repo/workout/ui/art-stage-env';
import * as MeshGeo from '@repo/workout/ui/art-stage-mesh-geo';
import type { Cut3dMeshBuilder } from '@repo/workout/ui/art-stage-mesh-geo';
import * as MeshGlsl from '@repo/workout/ui/art-stage-mesh-glsl';
import * as MeshProps from '@repo/workout/ui/art-stage-mesh-props';
import type { ScreenCalloutLeader } from '@repo/workout/ui/art-stage-mesh-props';
import * as StageMotion from '@repo/workout/ui/art-stage-motion';
import type { MovementPhaseSnapshot } from '@repo/workout/ui/art-stage-motion';
import * as GlScene from '@repo/workout/ui/art-stage-webgl-scene';
import type { PerspectiveCamera3D } from '@repo/workout/ui/art-stage-webgl-scene';
import * as Cut3dConfig from '@repo/workout/ui/kinetic-cut3d-config';
import type { Cut3dMode, KineticCut3dConfig } from '@repo/workout/ui/kinetic-cut3d-config';
import * as Skeleton from '@repo/workout/ui/mannequin-skeleton';

export type PaintWebGlStageOptions = {
  readonly gl: StageWebGlContext;
  readonly clip: MotionClip;
  readonly framing: ClipFraming | null;
  readonly seconds: number;
  readonly yaw: number;
  readonly pitch?: number;
  readonly zoom?: number;
  readonly width: number;
  readonly height: number;
  readonly dpr: number;
  readonly variant: ArtStageVariant;
  readonly darkMode: boolean;
  readonly warmAura?: boolean;
  readonly ghostClip?: MotionClip | null;
  readonly ghostFraming?: ClipFraming | null;
  readonly transitionFromPose?: Pose | null;
  readonly transitionProgress?: number;
  readonly cut3dConfig?: KineticCut3dConfig;
  readonly onCallout?: (leader: ScreenCalloutLeader | null) => void;
};

type UniformMap = ReadonlyMap<string, WebGLUniformLocation>;

type LinkedGlProg = {
  readonly program: WebGLProgram;
  readonly vao: WebGLVertexArrayObject;
  readonly uniforms: UniformMap;
};

type GlSkinnedPipeline = {
  readonly bg: LinkedGlProg;
  readonly skin: LinkedGlProg;
  readonly skinIndexCount: number;
  readonly prop: LinkedGlProg;
  readonly propBufs: readonly [WebGLBuffer, WebGLBuffer, WebGLBuffer, WebGLBuffer];
  readonly propBuilder: Cut3dMeshBuilder;
  readonly boneRowsScratch: Float32Array;
  readonly heatScratch: Float32Array;
};

const BG_UNIFORMS =
  'uDarkMode uStudioClay uCamPos uCamFwd uCamRight uCamUp uTanHalfFov uAspect uAnchorXZ uShadowPts[0]';
const SKIN_UNIFORMS =
  'uViewProj uBoneRows[0] uChannelHeat[0] uCamPos uDarkMode uFiberStriation uFacetChisel uRimContrast uReserveGap uSliceFreq uCutPhase uCutMode uGhostPass';

const CUT_MODE_INT: globalThis.Record<Cut3dMode, number> = {
  'cut-ecorche': 0,
  'laminae-3d': 1,
  'stabile-3d': 2,
  'dihedral-origami': 3,
  'studio-clay': 4,
};

const pipelineCache = new WeakMap<StageWebGlContext, GlSkinnedPipeline | null>();

function compileShader(gl: StageWebGlContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) {
    return null;
  }
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function linkProgram(
  gl: StageWebGlContext,
  vsSrc: string,
  fsSrc: string,
  uniformSpec: string,
): LinkedGlProg | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const program = gl.createProgram();
  const vao = gl.createVertexArray();
  if (!vs || !fs || !program || !vao) {
    return null;
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  const uniforms = new Map<string, WebGLUniformLocation>();
  for (const name of uniformSpec.split(' ')) {
    const loc = gl.getUniformLocation(program, name);
    if (loc !== null) {
      uniforms.set(name, loc);
    }
  }
  return { program, vao, uniforms };
}

function bindAttrBuffer(
  gl: StageWebGlContext,
  loc: number,
  size: number,
  data: Float32Array,
  usage: number,
): WebGLBuffer | null {
  const buf = gl.createBuffer();
  if (!buf) {
    return null;
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, data, usage);
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
  return buf;
}

function bindStaticSkinMesh(gl: StageWebGlContext, skinVao: WebGLVertexArrayObject): number {
  const mesh = Cut3dBody.getSkinnedEcorcheMesh();
  gl.bindVertexArray(skinVao);
  const attrs: ReadonlyArray<readonly [number, number, Float32Array]> = [
    [0, 3, mesh.restPos],
    [1, 3, mesh.restNrm],
    [2, 3, mesh.fiberSeam],
    [3, 2, mesh.aoArmor],
    [4, 4, mesh.boneIdx],
    [5, 4, mesh.boneWgt],
    [6, 3, mesh.musIdx],
    [7, 3, mesh.musWgt],
  ];
  for (const [loc, size, data] of attrs) {
    if (!bindAttrBuffer(gl, loc, size, data, gl.STATIC_DRAW)) {
      return 0;
    }
  }
  const ebo = gl.createBuffer();
  if (!ebo) {
    return 0;
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
  return mesh.indices.length;
}

function getOrCreatePipeline(gl: StageWebGlContext): GlSkinnedPipeline | null {
  const existing = pipelineCache.get(gl);
  if (existing !== undefined) {
    return existing;
  }
  const fail = (): null => {
    pipelineCache.set(gl, null);
    return null;
  };
  try {
    const bg = linkProgram(
      gl,
      MeshGlsl.CUT3D_BG_VERT_GLSL,
      MeshGlsl.CUT3D_BG_FRAG_GLSL,
      BG_UNIFORMS,
    );
    const skin = linkProgram(
      gl,
      MeshGlsl.CUT3D_SKIN_VERT_GLSL,
      MeshGlsl.CUT3D_SKIN_FRAG_GLSL,
      SKIN_UNIFORMS,
    );
    const prop = linkProgram(
      gl,
      MeshGlsl.CUT3D_MESH_VERT_GLSL,
      MeshGlsl.CUT3D_MESH_FRAG_GLSL,
      'uViewProj uCamPos uDarkMode uStudioClay',
    );
    if (!bg || !skin || !prop) {
      return fail();
    }

    const skinIndexCount = bindStaticSkinMesh(gl, skin.vao);
    const propBuilder = new MeshGeo.Cut3dMeshBuilder();
    gl.bindVertexArray(prop.vao);
    const b0 = bindAttrBuffer(gl, 0, 3, propBuilder.positions, gl.DYNAMIC_DRAW);
    const b1 = bindAttrBuffer(gl, 1, 3, propBuilder.normals, gl.DYNAMIC_DRAW);
    const b2 = bindAttrBuffer(gl, 2, 3, propBuilder.fibers, gl.DYNAMIC_DRAW);
    const b3 = bindAttrBuffer(gl, 3, 4, propBuilder.meta, gl.DYNAMIC_DRAW);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    if (skinIndexCount === 0 || !b0 || !b1 || !b2 || !b3) {
      return fail();
    }

    const pipe: GlSkinnedPipeline = {
      bg,
      skin,
      skinIndexCount,
      prop,
      propBufs: [b0, b1, b2, b3],
      propBuilder,
      boneRowsScratch: new Float32Array(Cut3dRig.NUM_BONES * 12),
      heatScratch: new Float32Array(16),
    };
    pipelineCache.set(gl, pipe);
    return pipe;
  } catch {
    return fail();
  }
}

function setU1f(gl: StageWebGlContext, u: UniformMap, name: string, val: number): void {
  const loc = u.get(name);
  if (loc) {
    gl.uniform1f(loc, val);
  }
}

function setU3f(gl: StageWebGlContext, u: UniformMap, name: string, v: Vec3): void {
  const loc = u.get(name);
  if (loc) {
    gl.uniform3f(loc, v[0], v[1], v[2]);
  }
}

function drawBackgroundPass(
  gl: StageWebGlContext,
  pipe: GlSkinnedPipeline,
  cam: PerspectiveCamera3D,
  shadowPts: Float32Array,
  config: KineticCut3dConfig,
  pixelW: number,
  pixelH: number,
): void {
  gl.viewport(0, 0, pixelW, pixelH);
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.BLEND);
  gl.useProgram(pipe.bg.program);
  gl.bindVertexArray(pipe.bg.vao);

  const bu = pipe.bg.uniforms;
  setU1f(gl, bu, 'uDarkMode', config.darkMode ? 1 : 0);
  setU1f(gl, bu, 'uStudioClay', config.mode === 'studio-clay' ? 1 : 0);
  setU3f(gl, bu, 'uCamPos', cam.camPos);
  setU3f(gl, bu, 'uCamFwd', cam.camFwd);
  setU3f(gl, bu, 'uCamRight', cam.camRight);
  setU3f(gl, bu, 'uCamUp', cam.camUp);
  setU1f(gl, bu, 'uTanHalfFov', cam.tanHalfFov);
  setU1f(gl, bu, 'uAspect', cam.aspect);
  const anchorLoc = bu.get('uAnchorXZ');
  if (anchorLoc) {
    gl.uniform2f(anchorLoc, cam.anchorX, cam.anchorZ);
  }
  const shLoc = bu.get('uShadowPts[0]');
  if (shLoc) {
    gl.uniform4fv(shLoc, shadowPts);
  }
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

function drawSkinnedBodyPass(
  gl: StageWebGlContext,
  pipe: GlSkinnedPipeline,
  pose: Pose,
  scene: PropScene | null,
  muscles: MovementPhaseSnapshot['muscles'],
  cam: PerspectiveCamera3D,
  config: KineticCut3dConfig,
  seconds: number,
  isGhost: boolean,
): void {
  const boneRows = Cut3dRig.computeSkinBoneRows(pose, scene, pipe.boneRowsScratch);
  const heat = isGhost
    ? pipe.heatScratch.fill(0)
    : Cut3dRig.mapMuscleChannelHeat(muscles, config, pipe.heatScratch);

  gl.useProgram(pipe.skin.program);
  gl.bindVertexArray(pipe.skin.vao);
  const su = pipe.skin.uniforms;
  const vpLoc = su.get('uViewProj');
  if (vpLoc) {
    gl.uniformMatrix4fv(vpLoc, false, cam.viewProj);
  }
  const boneLoc = su.get('uBoneRows[0]');
  if (boneLoc) {
    gl.uniform4fv(boneLoc, boneRows);
  }
  const heatLoc = su.get('uChannelHeat[0]');
  if (heatLoc) {
    gl.uniform1fv(heatLoc, heat);
  }
  setU3f(gl, su, 'uCamPos', cam.camPos);
  setU1f(gl, su, 'uDarkMode', config.darkMode ? 1 : 0);
  setU1f(gl, su, 'uFiberStriation', config.fiberStriation);
  setU1f(gl, su, 'uFacetChisel', config.facetChisel);
  setU1f(gl, su, 'uRimContrast', config.rimContrast);
  setU1f(gl, su, 'uReserveGap', config.reserveGap);
  setU1f(gl, su, 'uSliceFreq', config.plateThickness);
  setU1f(gl, su, 'uCutPhase', seconds * 0.85 * config.crestScale + (config.seed % 97) * 0.01);
  const modeLoc = su.get('uCutMode');
  if (modeLoc) {
    gl.uniform1i(modeLoc, CUT_MODE_INT[config.mode]);
  }
  setU1f(gl, su, 'uGhostPass', isGhost ? 1 : 0);
  gl.drawElements(gl.TRIANGLES, pipe.skinIndexCount, gl.UNSIGNED_INT, 0);
}

function drawPropsAndWakesPass(
  gl: StageWebGlContext,
  pipe: GlSkinnedPipeline,
  cam: PerspectiveCamera3D,
  config: KineticCut3dConfig,
  opaqueCount: number,
  totalVerts: number,
): void {
  if (totalVerts <= 0) {
    return;
  }
  const { propBuilder, propBufs } = pipe;
  const subs = [
    propBuilder.positions.subarray(0, totalVerts * 3),
    propBuilder.normals.subarray(0, totalVerts * 3),
    propBuilder.fibers.subarray(0, totalVerts * 3),
    propBuilder.meta.subarray(0, totalVerts * 4),
  ] as const;
  for (let i = 0; i < 4; i += 1) {
    const buf = propBufs[i];
    const sub = subs[i];
    if (buf && sub) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, sub);
    }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, null);

  gl.useProgram(pipe.prop.program);
  gl.bindVertexArray(pipe.prop.vao);
  const pu = pipe.prop.uniforms;
  const vpLoc = pu.get('uViewProj');
  if (vpLoc) {
    gl.uniformMatrix4fv(vpLoc, false, cam.viewProj);
  }
  setU3f(gl, pu, 'uCamPos', cam.camPos);
  setU1f(gl, pu, 'uDarkMode', config.darkMode ? 1 : 0);
  setU1f(gl, pu, 'uStudioClay', config.mode === 'studio-clay' ? 1 : 0);

  if (opaqueCount > 0) {
    gl.drawArrays(gl.TRIANGLES, 0, opaqueCount);
  }
  if (totalVerts > opaqueCount) {
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.drawArrays(gl.TRIANGLES, opaqueCount, totalVerts - opaqueCount);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }
}

export function paintWebGlArtStage(options: PaintWebGlStageOptions): MovementPhaseSnapshot | null {
  const {
    gl,
    clip,
    framing,
    seconds,
    yaw,
    pitch = Skeleton.CAMERA_PITCH,
    zoom = 1,
    width,
    height,
    dpr,
    darkMode,
    ghostClip = null,
    ghostFraming = null,
    transitionFromPose = null,
    transitionProgress = 1,
    cut3dConfig,
    onCallout,
  } = options;

  const pipe = getOrCreatePipeline(gl);
  if (!pipe) {
    return null;
  }

  const config: KineticCut3dConfig = {
    ...(cut3dConfig ?? Cut3dConfig.HARVESTED_CUT3D_CONFIG),
    darkMode,
  };
  const pixelW = Math.max(1, Math.round(width * dpr));
  const pixelH = Math.max(1, Math.round(height * dpr));
  const sample = StageMotion.evaluateRefinedStageSample(clip, seconds);
  const inTransition = transitionFromPose !== null && transitionProgress < 0.999;
  const pose = inTransition
    ? StageMotion.blendTransitionPose(transitionFromPose, sample.pose, transitionProgress)
    : sample.pose;
  const scene = inTransition && transitionProgress < 0.35 ? null : sample.scene;

  const cam = GlScene.buildPerspectiveCamera(
    pose,
    framing,
    Boolean(scene && scene.props.length > 0),
    yaw,
    pitch,
    pixelW / pixelH,
    false,
    zoom,
  );
  drawBackgroundPass(
    gl,
    pipe,
    cam,
    GlScene.buildFloorShadowPoints(pose, scene),
    config,
    pixelW,
    pixelH,
  );

  gl.clearDepth(1);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.depthMask(true);
  drawSkinnedBodyPass(gl, pipe, pose, scene, sample.phase.muscles, cam, config, seconds, false);

  const frame = MeshGeo.computeTorsoFrame(pose);
  const echoes = inTransition
    ? []
    : GlScene.sampleTrailingEchoPoses(clip, seconds, config.wakeBlades);
  pipe.propBuilder.reset();
  MeshProps.emitEquipmentProps3D(pipe.propBuilder, pose, scene);
  const opaqueProps = pipe.propBuilder.vertexCount;
  MeshGeo.emitWakeEchoBlades3D(pipe.propBuilder, pose, frame, echoes, sample.phase.muscles, config);
  drawPropsAndWakesPass(gl, pipe, cam, config, opaqueProps, pipe.propBuilder.vertexCount);

  if (ghostClip !== null && width >= 560) {
    const ghostPose = StageMotion.evaluateRefinedStageSample(ghostClip, seconds * 0.88).pose;
    const subW = Math.round(pixelW * 0.25);
    const subH = Math.round(pixelH * 0.44);
    const ghostCam = GlScene.buildPerspectiveCamera(
      ghostPose,
      ghostFraming,
      false,
      yaw,
      pitch,
      subW / Math.max(1, subH),
      true,
    );
    gl.viewport(Math.round(pixelW * 0.035), Math.round(pixelH * 0.16), subW, subH);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    drawSkinnedBodyPass(
      gl,
      pipe,
      ghostPose,
      null,
      sample.phase.muscles,
      ghostCam,
      config,
      seconds,
      true,
    );
    gl.disable(gl.BLEND);
  }

  gl.bindVertexArray(null);
  if (onCallout) {
    const callout = inTransition
      ? null
      : MeshProps.resolvePrimaryMuscleCallout(
          pose,
          sample.phase.muscles,
          frame,
          cam.camPos,
          config.tensionGain,
        );
    onCallout(MeshProps.projectCalloutLeader(callout, cam.viewProj, width, height));
  }
  return sample.phase;
}
