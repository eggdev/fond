import type { MotionClip, Pose, PropScene, Vec3 } from '@repo/workout/types/mannequin-core';
import type { ClipFraming } from '@repo/workout/types/mannequin-render';
import type { ArtStageVariant } from '@repo/workout/ui/art-stage-env';
import * as StageGlsl from '@repo/workout/ui/art-stage-glsl-studio';
import * as StageMotion from '@repo/workout/ui/art-stage-motion';
import type { MovementPhaseSnapshot } from '@repo/workout/ui/art-stage-motion';
import * as GlScene from '@repo/workout/ui/art-stage-webgl-scene';
import * as Skeleton from '@repo/workout/ui/mannequin-skeleton';
import * as Vec from '@repo/workout/ui/mannequin-vec';

export type PaintWebGlStageOptions = {
  readonly gl: WebGL2RenderingContext;
  readonly clip: MotionClip;
  readonly framing: ClipFraming | null;
  readonly seconds: number;
  readonly yaw: number;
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
};

type CachedGlProgram = {
  readonly program: WebGLProgram;
  readonly vao: WebGLVertexArrayObject;
  readonly uniforms: ReadonlyMap<string, WebGLUniformLocation>;
};

const UNIFORM_NAMES: ReadonlyArray<string> = [
  'uResolution',
  'uMainResolution',
  'uCamPos',
  'uCamFwd',
  'uCamRight',
  'uCamUp',
  'uTanHalfFov',
  'uSculptStyle',
  'uDarkMode',
  'uWarmAura',
  'uPower',
  'uHingeLoad',
  'uGroundForce',
  'uTime',
  'uGhostPass',
  'uAnchorXZ',
  'uJoints[0]',
  'uTorsoRight',
  'uTorsoUp',
  'uTorsoFwd',
  'uSpineLen',
  'uHeadRight',
  'uHeadUp',
  'uHeadFwd',
  'uFootUpL',
  'uFootRightL',
  'uFootUpR',
  'uFootRightR',
  'uBellCenter[0]',
  'uBellHandle[0]',
  'uBellAxis[0]',
  'uBodyCenter',
  'uBodyBoundR',
  'uBikeState',
  'uMuscleLegs',
  'uMuscleTrunk',
  'uMuscleUpper',
  'uTrail[0]',
  'uTrailCount',
  'uTrailAlpha',
];

const glProgramCache = new WeakMap<WebGL2RenderingContext, CachedGlProgram | null>();

export function isSoftwareWebGl(gl: WebGL2RenderingContext): boolean {
  const base = String(gl.getParameter(gl.RENDERER) ?? '');
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const unmasked = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? '') : '';
  return /swiftshader|llvmpipe|software|basic render/iu.test(`${base} ${unmasked}`);
}

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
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

function getOrCreateProgram(gl: WebGL2RenderingContext): CachedGlProgram | null {
  const existing = glProgramCache.get(gl);
  if (existing !== undefined) {
    return existing;
  }
  const vs = compileShader(gl, gl.VERTEX_SHADER, StageGlsl.ART_STAGE_VERT_GLSL);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, StageGlsl.ART_STAGE_FRAG_GLSL);
  const program = gl.createProgram();
  const vao = gl.createVertexArray();
  if (!vs || !fs || !program || !vao) {
    glProgramCache.set(gl, null);
    return null;
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    glProgramCache.set(gl, null);
    return null;
  }
  const uniforms = new Map<string, WebGLUniformLocation>();
  for (const name of UNIFORM_NAMES) {
    const loc = gl.getUniformLocation(program, name);
    if (loc !== null) {
      uniforms.set(name, loc);
    }
  }
  const entry: CachedGlProgram = { program, vao, uniforms };
  glProgramCache.set(gl, entry);
  return entry;
}

function uploadPoseAndBounds(
  gl: WebGL2RenderingContext,
  u: ReadonlyMap<string, WebGLUniformLocation>,
  pose: Pose,
  scene: PropScene | null,
): void {
  const jointBuf = new Float32Array(GlScene.JOINT_ORDER.length * 3);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (let i = 0; i < GlScene.JOINT_ORDER.length; i += 1) {
    const jName = GlScene.JOINT_ORDER[i] ?? 'pelvis';
    const pt = pose[jName];
    jointBuf[i * 3] = pt[0];
    jointBuf[i * 3 + 1] = pt[1];
    jointBuf[i * 3 + 2] = pt[2];
    minX = Math.min(minX, pt[0]);
    maxX = Math.max(maxX, pt[0]);
    minY = Math.min(minY, pt[1]);
    maxY = Math.max(maxY, pt[1]);
    minZ = Math.min(minZ, pt[2]);
    maxZ = Math.max(maxZ, pt[2]);
  }
  const bikeProp = scene?.props.find((item) => item.type === 'stationary_bike');
  if (bikeProp !== undefined) {
    minX = Math.min(minX, -0.48);
    maxX = Math.max(maxX, 0.68);
    minY = Math.min(minY, 0);
    maxY = Math.max(maxY, 1.12);
    minZ = Math.min(minZ, -0.3);
    maxZ = Math.max(maxZ, 0.3);
  }

  const spineVec = Vec.sub(pose.chest, pose.pelvis);
  const spineLen = Math.max(0.35, Vec.length(spineVec));
  const torsoUp = Vec.normalize(spineVec) ?? [0, 1, 0];
  const shSpan = Vec.sub(pose.shoulder_r, pose.shoulder_l);
  const torsoRight = GlScene.orthogonalUnit(shSpan, torsoUp, [0, 0, 1]);
  const torsoFwd = Vec.normalize(Vec.cross(torsoUp, torsoRight)) ?? [1, 0, 0];

  const headUp = Vec.normalize(Vec.sub(pose.head, pose.chest)) ?? torsoUp;
  const headRight = GlScene.orthogonalUnit(torsoRight, headUp, torsoRight);
  const headFwd = Vec.normalize(Vec.cross(headUp, headRight)) ?? torsoFwd;

  const footL = GlScene.computeFootBasis(pose, 'l');
  const footR = GlScene.computeFootBasis(pose, 'r');
  const props = GlScene.extractPropArrays(pose, scene, torsoRight);

  const center: Vec3 = [(minX + maxX) * 0.5, (minY + maxY) * 0.5, (minZ + maxZ) * 0.5];
  const boundR =
    Math.hypot(maxX - minX, maxY - minY, maxZ - minZ) * 0.5 + (scene?.props.length ? 0.42 : 0.24);

  const set3 = (name: string, v: Vec3) => {
    const loc = u.get(name);
    if (loc) {
      gl.uniform3f(loc, v[0], v[1], v[2]);
    }
  };

  const jointsLoc = u.get('uJoints[0]');
  if (jointsLoc) {
    gl.uniform3fv(jointsLoc, jointBuf);
  }
  set3('uTorsoRight', torsoRight);
  set3('uTorsoUp', torsoUp);
  set3('uTorsoFwd', torsoFwd);
  const spineLoc = u.get('uSpineLen');
  if (spineLoc) {
    gl.uniform1f(spineLoc, spineLen);
  }
  set3('uHeadRight', headRight);
  set3('uHeadUp', headUp);
  set3('uHeadFwd', headFwd);
  set3('uFootUpL', footL.up);
  set3('uFootRightL', footL.right);
  set3('uFootUpR', footR.up);
  set3('uFootRightR', footR.right);
  set3('uBodyCenter', center);
  const boundLoc = u.get('uBodyBoundR');
  if (boundLoc) {
    gl.uniform1f(boundLoc, boundR);
  }

  const bellCLoc = u.get('uBellCenter[0]');
  const bellHLoc = u.get('uBellHandle[0]');
  const bellALoc = u.get('uBellAxis[0]');
  if (bellCLoc) {
    gl.uniform4fv(bellCLoc, props.centers);
  }
  if (bellHLoc) {
    gl.uniform4fv(bellHLoc, props.handles);
  }
  if (bellALoc) {
    gl.uniform4fv(bellALoc, props.axes);
  }
  const bikeLoc = u.get('uBikeState');
  if (bikeLoc) {
    if (bikeProp === undefined) {
      gl.uniform4f(bikeLoc, 0, 0, 0, 0);
    } else {
      const geom = Skeleton.RIDER.geometry;
      gl.uniform4f(bikeLoc, geom.saddleX, geom.saddleTop, bikeProp.crank, 1);
    }
  }
}

function sculptStyleFor(variant: ArtStageVariant): number {
  if (variant === 'chrono') {
    return 1;
  }
  if (variant === 'aura') {
    return 2;
  }
  return 0;
}

function setUniform1f(
  gl: WebGL2RenderingContext,
  u: ReadonlyMap<string, WebGLUniformLocation>,
  name: string,
  value: number,
): void {
  const loc = u.get(name);
  if (loc) {
    gl.uniform1f(loc, value);
  }
}

function setUniform1i(
  gl: WebGL2RenderingContext,
  u: ReadonlyMap<string, WebGLUniformLocation>,
  name: string,
  value: number,
): void {
  const loc = u.get(name);
  if (loc) {
    gl.uniform1i(loc, value);
  }
}

function setUniform2f(
  gl: WebGL2RenderingContext,
  u: ReadonlyMap<string, WebGLUniformLocation>,
  name: string,
  x: number,
  y: number,
): void {
  const loc = u.get(name);
  if (loc) {
    gl.uniform2f(loc, x, y);
  }
}

function setUniform3f(
  gl: WebGL2RenderingContext,
  u: ReadonlyMap<string, WebGLUniformLocation>,
  name: string,
  v: Vec3,
): void {
  const loc = u.get(name);
  if (loc) {
    gl.uniform3f(loc, v[0], v[1], v[2]);
  }
}

function setUniform4Tuple(
  gl: WebGL2RenderingContext,
  u: ReadonlyMap<string, WebGLUniformLocation>,
  name: string,
  v: readonly [number, number, number, number],
): void {
  const loc = u.get(name);
  if (loc) {
    gl.uniform4f(loc, v[0], v[1], v[2], v[3]);
  }
}

function renderRearGhostPass(
  gl: WebGL2RenderingContext,
  u: ReadonlyMap<string, WebGLUniformLocation>,
  ghostClip: MotionClip,
  ghostFraming: ClipFraming | null,
  seconds: number,
  yaw: number,
  pixelW: number,
  pixelH: number,
): void {
  const ghostSample = StageMotion.evaluateRefinedStageSample(ghostClip, seconds * 0.88);
  const subX = Math.round(pixelW * 0.045);
  const subY = Math.round(pixelH * 0.19);
  const subW = Math.round(pixelW * 0.24);
  const subH = Math.round(pixelH * 0.42);
  const ghostCam = GlScene.buildPerspectiveCamera(
    ghostSample.pose,
    ghostFraming,
    false,
    yaw,
    Skeleton.CAMERA_PITCH,
    subW / Math.max(1, subH),
    true,
  );

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.viewport(subX, subY, subW, subH);
  setUniform2f(gl, u, 'uResolution', subW, subH);
  setUniform2f(gl, u, 'uAnchorXZ', ghostCam.anchorX, ghostCam.anchorZ);
  setUniform3f(gl, u, 'uCamPos', ghostCam.camPos);
  setUniform3f(gl, u, 'uCamFwd', ghostCam.camFwd);
  setUniform3f(gl, u, 'uCamRight', ghostCam.camRight);
  setUniform3f(gl, u, 'uCamUp', ghostCam.camUp);
  setUniform1f(gl, u, 'uTanHalfFov', ghostCam.tanHalfFov);
  setUniform1f(gl, u, 'uGhostPass', 1);
  setUniform1f(gl, u, 'uTrailAlpha', 0);
  setUniform4Tuple(gl, u, 'uMuscleLegs', [0, 0, 0, 0]);
  setUniform4Tuple(gl, u, 'uMuscleTrunk', [0, 0, 0, 0]);
  setUniform4Tuple(gl, u, 'uMuscleUpper', [0, 0, 0, 0]);
  uploadPoseAndBounds(gl, u, ghostSample.pose, null);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.disable(gl.BLEND);
}

export function paintWebGlArtStage(options: PaintWebGlStageOptions): MovementPhaseSnapshot | null {
  const {
    gl,
    clip,
    framing,
    seconds,
    yaw,
    width,
    height,
    dpr,
    variant,
    darkMode,
    warmAura = false,
    ghostClip = null,
    ghostFraming = null,
    transitionFromPose = null,
    transitionProgress = 1,
  } = options;

  const prog = getOrCreateProgram(gl);
  if (!prog) {
    return null;
  }

  const pixelW = Math.round(width * dpr);
  const pixelH = Math.round(height * dpr);
  const sample = StageMotion.evaluateRefinedStageSample(clip, seconds);
  const inTransition = transitionFromPose !== null && transitionProgress < 0.999;
  const pose = inTransition
    ? StageMotion.blendTransitionPose(transitionFromPose, sample.pose, transitionProgress)
    : sample.pose;
  const scene = inTransition && transitionProgress < 0.35 ? null : sample.scene;

  const torsoRise = Math.max(0.05, pose.chest[1] - pose.pelvis[1]);
  const hingeLoad = Vec.clamp(1 - (torsoRise - 0.18) / 0.28, 0.18, 0.95);
  const trail = GlScene.sampleWorldTrailBuffer(clip, seconds);
  const trailAlpha = inTransition ? Vec.clamp((transitionProgress - 0.35) / 0.65, 0, 1) : 1;

  gl.useProgram(prog.program);
  gl.bindVertexArray(prog.vao);
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.BLEND);
  gl.viewport(0, 0, pixelW, pixelH);

  const u = prog.uniforms;
  const cam = GlScene.buildPerspectiveCamera(
    pose,
    framing,
    Boolean(scene && scene.props.length > 0),
    yaw,
    Skeleton.CAMERA_PITCH,
    pixelW / Math.max(1, pixelH),
    false,
  );

  setUniform2f(gl, u, 'uResolution', pixelW, pixelH);
  setUniform2f(gl, u, 'uMainResolution', pixelW, pixelH);
  setUniform2f(gl, u, 'uAnchorXZ', cam.anchorX, cam.anchorZ);
  setUniform3f(gl, u, 'uCamPos', cam.camPos);
  setUniform3f(gl, u, 'uCamFwd', cam.camFwd);
  setUniform3f(gl, u, 'uCamRight', cam.camRight);
  setUniform3f(gl, u, 'uCamUp', cam.camUp);
  setUniform1f(gl, u, 'uTanHalfFov', cam.tanHalfFov);
  setUniform1i(gl, u, 'uSculptStyle', sculptStyleFor(variant));
  setUniform1f(gl, u, 'uDarkMode', darkMode ? 1 : 0);
  setUniform1f(gl, u, 'uWarmAura', warmAura ? 1 : 0);
  setUniform1f(gl, u, 'uPower', sample.phase.power);
  setUniform1f(gl, u, 'uHingeLoad', hingeLoad);
  setUniform1f(gl, u, 'uGroundForce', sample.phase.groundForce);
  setUniform1f(gl, u, 'uTime', seconds);
  setUniform1f(gl, u, 'uGhostPass', 0);
  setUniform4Tuple(gl, u, 'uMuscleLegs', sample.phase.muscles.legs);
  setUniform4Tuple(gl, u, 'uMuscleTrunk', sample.phase.muscles.trunk);
  setUniform4Tuple(gl, u, 'uMuscleUpper', sample.phase.muscles.upper);

  uploadPoseAndBounds(gl, u, pose, scene);

  const trailLoc = u.get('uTrail[0]');
  if (trailLoc) {
    gl.uniform4fv(trailLoc, trail.buf);
  }
  setUniform1i(gl, u, 'uTrailCount', trail.count);
  setUniform1f(gl, u, 'uTrailAlpha', trailAlpha);

  gl.drawArrays(gl.TRIANGLES, 0, 3);

  if (ghostClip !== null && width >= 560) {
    renderRearGhostPass(gl, u, ghostClip, ghostFraming, seconds, yaw, pixelW, pixelH);
  }

  gl.bindVertexArray(null);
  return sample.phase;
}
