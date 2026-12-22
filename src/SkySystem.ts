import * as THREE from 'three';

/** Procedural winter sky IBL for PBR reflections (car paint, glass, wet asphalt, river). */
export function buildWinterEnvironment(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  const skyGeo = new THREE.SphereGeometry(50, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: `varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec3 vPos; void main(){
      vec3 d = normalize(vPos);
      vec3 ground = vec3(0.42, 0.47, 0.52);
      vec3 horizon = vec3(0.84, 0.90, 0.95);
      vec3 zenith = vec3(0.28, 0.54, 0.82);
      vec3 col = d.y < 0.0 ? mix(horizon, ground, clamp(-d.y * 2.5, 0.0, 1.0)) : mix(horizon, zenith, smoothstep(0.0, 0.75, d.y));
      vec3 sunDir = normalize(vec3(-0.52, 0.56, 0.34));
      float s = max(0.0, dot(d, sunDir));
      col += vec3(1.4, 1.15, 0.85) * pow(s, 36.0);
      gl_FragColor = vec4(col, 1.0);
    }`,
  });
  envScene.add(new THREE.Mesh(skyGeo, skyMat));
  const rt = pmrem.fromScene(envScene, 0.03);
  skyGeo.dispose();
  skyMat.dispose();
  pmrem.dispose();
  return rt;
}

/** World-locked winter sky dome with afternoon sun, soft clouds, and twilight evening transition. */
export function buildWinterSkyDome(disposables: { dispose(): void }[]): THREE.Mesh {
  const geo = new THREE.SphereGeometry(1400, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uEvening: { value: 0 },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec3 vDir;
      uniform float uTime;
      uniform float uEvening;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
      }
      float fbm(vec2 p){
        float v = 0.0, a = 0.5;
        for(int i=0;i<4;i++){ v += a * noise(p); p *= 2.04; a *= 0.5; }
        return v;
      }
      void main(){
        vec3 d = normalize(vDir);
        vec3 dayHorizon = vec3(0.80, 0.88, 0.94);
        vec3 dayZenith = vec3(0.24, 0.52, 0.80);
        vec3 eveHorizon = vec3(0.27, 0.21, 0.34);
        vec3 eveZenith = vec3(0.035, 0.068, 0.145);
        vec3 horizon = mix(dayHorizon, eveHorizon, uEvening);
        vec3 zenith = mix(dayZenith, eveZenith, uEvening);
        vec3 col = mix(horizon, zenith, smoothstep(-0.02, 0.65, d.y));
        if(uEvening > 0.01){
          float duskBand = exp(-abs(d.y - 0.03) * 7.5);
          float west = max(0.0, dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(-0.78, 0.0, 0.62))));
          col += vec3(0.36, 0.17, 0.13) * duskBand * (0.35 + 0.65 * pow(west, 2.2)) * uEvening;
        }
        if(d.y > 0.03){
          vec2 uv = d.xz / (d.y + 0.16) * 0.85 + vec2(uTime * 0.005, uTime * 0.002);
          float c = smoothstep(0.46, 0.82, fbm(uv));
          float fade = smoothstep(0.03, 0.22, d.y);
          vec3 dayCloud = mix(vec3(0.84, 0.88, 0.92), vec3(0.99, 0.96, 0.92), smoothstep(0.45, 0.85, c));
          vec3 eveCloud = mix(vec3(0.11, 0.14, 0.23), vec3(0.32, 0.22, 0.28), smoothstep(0.45, 0.85, c));
          vec3 cloudCol = mix(dayCloud, eveCloud, uEvening);
          col = mix(col, cloudCol, c * mix(0.58, 0.48, uEvening) * fade);
        }
        vec3 sunDir = normalize(vec3(-0.52, 0.56, 0.34));
        float s = max(0.0, dot(d, sunDir));
        float dayFactor = 1.0 - uEvening;
        col += (vec3(0.32, 0.24, 0.12) * pow(s, 18.0) + vec3(0.65, 0.55, 0.35) * pow(s, 180.0)) * dayFactor;
        if(s > 0.9990 && dayFactor > 0.5) col = vec3(1.0, 0.98, 0.90);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  disposables.push(geo, mat);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -10;
  return mesh;
}

/** GPU-animated falling winter snow particle volume wrapped around the active camera. */
export function buildSnowParticleLayer(
  snowflakeTex: THREE.Texture,
  snowClock: { value: number },
  disposables: { dispose(): void }[],
  count: number,
  span: number,
  height: number,
  size: number,
  opacity: number,
  fallSpeed: number,
  windX: number,
  windZ: number,
): THREE.Points {
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * span;
    positions[i * 3 + 1] = Math.random() * height;
    positions[i * 3 + 2] = (Math.random() - 0.5) * span;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    map: snowflakeTex,
    color: 0xffffff,
    size,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const volume = { value: new THREE.Vector2(span, height) };
  const velocity = { value: new THREE.Vector3(windX, -fallSpeed, windZ) };
  mat.onBeforeCompile = shader => {
    shader.uniforms.snowClock = snowClock;
    shader.uniforms.snowVolume = volume;
    shader.uniforms.snowVelocity = velocity;
    shader.vertexShader =
      `
      uniform float snowClock;
      uniform vec2 snowVolume;
      uniform vec3 snowVelocity;
    ` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      float phase=float(gl_VertexID)*2.1;
      vec3 drift=position+snowClock*snowVelocity;
      drift.x+=sin(snowClock*1.15+phase)*1.1;
      drift.z+=cos(snowClock*.95+phase)*1.1;
      vec3 sizeOfVolume=snowVolume.xyx;
      vec3 volumeOrigin=cameraPosition-vec3(snowVolume.x*.5,4.0,snowVolume.x*.5);
      volumeOrigin.y=max(.15,volumeOrigin.y);
      vec3 transformed=volumeOrigin+mod(drift-volumeOrigin,sizeOfVolume);
    `,
      );
  };
  disposables.push(geo, mat);
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return points;
}
