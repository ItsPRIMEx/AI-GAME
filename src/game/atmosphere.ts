import * as THREE from 'three';
import { QualityPreset, WeatherMode } from './types';

const _skyTop = new THREE.Color();
const _skyHorizon = new THREE.Color();
const _fogColor = new THREE.Color();
const _sunColor = new THREE.Color();
const _hemiSky = new THREE.Color();
const _hemiGround = new THREE.Color();
const _dummy = new THREE.Object3D();

export class AtmosphereSystem {
  public sunLight: THREE.DirectionalLight;
  public hemiLight: THREE.HemisphereLight;
  public rimLight: THREE.DirectionalLight;
  public fog: THREE.FogExp2;
  public skyMesh: THREE.Mesh;
  public stars: THREE.Points;
  public lanternLights: THREE.PointLight[] = [];
  public lanternEmissives: THREE.MeshStandardMaterial[] = [];

  private skyMaterial: THREE.ShaderMaterial;
  private starMaterial: THREE.PointsMaterial;
  private weatherMesh: THREE.InstancedMesh;
  private weatherMaterial: THREE.MeshBasicMaterial;
  private weatherPositions: Float32Array;
  private weatherSpeeds: Float32Array;
  private maxWeatherCount = 900;
  private activeWeatherCount = 500;
  private lightningTimer = 6;
  private lightningFlash = 0;

  constructor(scene: THREE.Scene, isSoftwareGl: boolean) {
    // Horizon-matched fog
    this.fog = new THREE.FogExp2(0x7c93a8, 0.0085);
    scene.fog = this.fog;
    scene.background = new THREE.Color(0x7c93a8);

    // Procedural gradient Sky Dome
    this.skyMaterial = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTopColor: { value: new THREE.Color(0x1f3c66) },
        uHorizonColor: { value: new THREE.Color(0x88a4bd) },
        uSunDir: { value: new THREE.Vector3(0.4, 0.6, 0.3).normalize() },
        uSunGlow: { value: new THREE.Color(0xffd7a3) },
        uSunIntensity: { value: 0.7 },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        uniform vec3 uSunGlow;
        uniform float uSunIntensity;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y * 1.15, 0.0, 1.0);
          vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.62));
          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          col += uSunGlow * pow(sunDot, 22.0) * 0.45 * uSunIntensity;
          col += uSunGlow * pow(sunDot, 280.0) * 1.2 * uSunIntensity;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(210, 32, 20), this.skyMaterial);
    this.skyMesh.frustumCulled = false;
    scene.add(this.skyMesh);

    // Starfield
    const starCount = 450;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.15 + Math.random() * 0.85);
      const r = 185;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starMaterial = new THREE.PointsMaterial({
      color: 0xe6f0ff,
      size: 1.15,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
    });
    this.stars = new THREE.Points(starGeo, this.starMaterial);
    this.stars.frustumCulled = false;
    scene.add(this.stars);

    // 3-Point Outdoor Lighting Rig (max 1 shadow-casting directional light for performance)
    this.hemiLight = new THREE.HemisphereLight(0x9ec4e8, 0x383e32, 0.72);
    scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.1);
    this.sunLight.position.set(35, 48, 25);
    this.sunLight.castShadow = !isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 140;
    const d = 34;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    // Cool subtle rim directional light (no shadow)
    this.rimLight = new THREE.DirectionalLight(0x7ca7d9, 0.45);
    this.rimLight.position.set(-30, 20, -35);
    scene.add(this.rimLight);

    // Instanced Weather Particles (Rain / Snow)
    const particleGeo = new THREE.BoxGeometry(0.03, 0.55, 0.03);
    this.weatherMaterial = new THREE.MeshBasicMaterial({
      color: 0xcbe3ff,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    this.weatherMesh = new THREE.InstancedMesh(particleGeo, this.weatherMaterial, this.maxWeatherCount);
    this.weatherMesh.frustumCulled = false;
    this.weatherMesh.visible = false;
    this.weatherPositions = new Float32Array(this.maxWeatherCount * 3);
    this.weatherSpeeds = new Float32Array(this.maxWeatherCount);

    for (let i = 0; i < this.maxWeatherCount; i++) {
      this.weatherPositions[i * 3] = (Math.random() - 0.5) * 44;
      this.weatherPositions[i * 3 + 1] = Math.random() * 22;
      this.weatherPositions[i * 3 + 2] = (Math.random() - 0.5) * 44;
      this.weatherSpeeds[i] = 0.8 + Math.random() * 0.45;
    }
    scene.add(this.weatherMesh);
  }

  public applyQuality(quality: QualityPreset, isSoftwareGl: boolean) {
    if (isSoftwareGl) {
      this.sunLight.castShadow = false;
      this.activeWeatherCount = 240;
      return;
    }
    if (quality === 'low') {
      this.sunLight.castShadow = false;
      this.activeWeatherCount = 250;
    } else if (quality === 'medium') {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(1024, 1024);
      this.activeWeatherCount = 450;
    } else if (quality === 'high') {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(2048, 2048);
      this.activeWeatherCount = 700;
    } else {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(2048, 2048);
      this.activeWeatherCount = this.maxWeatherCount;
    }
    if (this.sunLight.shadow.map) {
      this.sunLight.shadow.map.dispose();
      this.sunLight.shadow.map = null;
    }
  }

  public update(
    dt: number,
    timeHours: number,
    weather: WeatherMode,
    playerPos: THREE.Vector3,
    scene: THREE.Scene,
  ) {
    // Sun arc from 6:00 (sunrise) to 18:00 (sunset)
    const angle = ((timeHours - 6) / 24) * Math.PI * 2;
    const sunElev = Math.sin(angle);
    const sunHoriz = Math.cos(angle);
    const sunDir = new THREE.Vector3(sunHoriz * 0.85, Math.max(-0.4, sunElev), 0.42).normalize();

    const isDay = sunElev > -0.05;
    const dayFactor = THREE.MathUtils.clamp((sunElev + 0.12) / 0.45, 0, 1);
    const goldenFactor = THREE.MathUtils.clamp(1 - Math.abs(sunElev - 0.14) / 0.25, 0, 1);

    // Follow player with shadow frustum so shadows remain sharp
    const lightDir = isDay ? sunDir : new THREE.Vector3(-sunHoriz * 0.7, 0.55, -0.4).normalize();
    this.sunLight.position.set(
      playerPos.x + lightDir.x * 55,
      Math.max(12, lightDir.y * 60),
      playerPos.z + lightDir.z * 55,
    );
    this.sunLight.target.position.set(playerPos.x, playerPos.y, playerPos.z);
    this.sunLight.target.updateMatrixWorld();

    // Sky & Fog colors
    const nightTop = 0x060b14;
    const dayTop = 0x1e4270;
    const nightHoriz = 0x101928;
    const dayHoriz = 0x89a9c4;
    const goldenHoriz = 0xd98a5b;

    _skyTop.setHex(nightTop).lerp(new THREE.Color(dayTop), dayFactor);
    _skyHorizon.setHex(nightHoriz).lerp(new THREE.Color(dayHoriz), dayFactor);
    if (goldenFactor > 0.05) {
      _skyHorizon.lerp(new THREE.Color(goldenHoriz), goldenFactor * 0.65);
    }

    // Weather overcast tint
    if (weather === 'rain') {
      _skyTop.lerp(new THREE.Color(0x1f2730), 0.68);
      _skyHorizon.lerp(new THREE.Color(0x475563), 0.72);
    } else if (weather === 'mist') {
      _skyTop.lerp(new THREE.Color(0x5d6e7d), 0.45);
      _skyHorizon.lerp(new THREE.Color(0x8899a6), 0.65);
    } else if (weather === 'snow') {
      _skyTop.lerp(new THREE.Color(0x4a5b6e), 0.5);
      _skyHorizon.lerp(new THREE.Color(0xa6b6c4), 0.65);
    }

    // Lightning flash during rain
    if (weather === 'rain') {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningFlash = 1.0;
        this.lightningTimer = 7 + Math.random() * 11;
      }
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 5.2);
    } else {
      this.lightningFlash = 0;
    }

    _fogColor.copy(_skyHorizon);
    this.fog.color.copy(_fogColor);
    const baseFog = weather === 'mist' ? 0.022 : weather === 'rain' ? 0.015 : weather === 'snow' ? 0.016 : 0.0082;
    this.fog.density = THREE.MathUtils.lerp(this.fog.density, baseFog, Math.min(1, dt * 2.5));
    (scene.background as THREE.Color).copy(_fogColor);

    this.skyMaterial.uniforms.uTopColor.value.copy(_skyTop);
    this.skyMaterial.uniforms.uHorizonColor.value.copy(_skyHorizon);
    this.skyMaterial.uniforms.uSunDir.value.copy(sunDir);
    this.skyMaterial.uniforms.uSunIntensity.value = dayFactor * (weather === 'clear' ? 1 : 0.25);

    // Stars at night
    this.starMaterial.opacity = THREE.MathUtils.clamp((0.35 - dayFactor) * 2.4, 0, 0.9) * (weather === 'clear' ? 1 : 0.2);

    // Sun & Hemisphere intensities
    _sunColor.setHex(0x87a8d8).lerp(new THREE.Color(0xfff1d6), dayFactor);
    if (goldenFactor > 0.1) _sunColor.lerp(new THREE.Color(0xffb578), goldenFactor * 0.55);
    this.sunLight.color.copy(_sunColor);

    const weatherLightDim = weather === 'rain' ? 0.52 : weather === 'snow' ? 0.78 : weather === 'mist' ? 0.7 : 1.0;
    this.sunLight.intensity =
      (0.45 + dayFactor * 1.85) * weatherLightDim + this.lightningFlash * 2.8;

    _hemiSky.setHex(0x1e2c44).lerp(new THREE.Color(0x9ac1e6), dayFactor);
    _hemiGround.setHex(0x121614).lerp(new THREE.Color(0x3b4434), dayFactor);
    this.hemiLight.color.copy(_hemiSky);
    this.hemiLight.groundColor.copy(_hemiGround);
    this.hemiLight.intensity = (0.34 + dayFactor * 0.48) * (weather === 'rain' ? 0.8 : 1.0) + this.lightningFlash * 0.9;

    // Lantern ignition at dusk/night or heavy storms
    const nightNeed = THREE.MathUtils.clamp(1 - dayFactor * 1.25 + (weather === 'rain' ? 0.35 : 0), 0, 1);
    for (let i = 0; i < this.lanternLights.length; i++) {
      this.lanternLights[i].intensity = nightNeed * 5.2;
    }
    for (let i = 0; i < this.lanternEmissives.length; i++) {
      this.lanternEmissives[i].emissiveIntensity = 0.25 + nightNeed * 2.2;
    }

    // Keep sky dome centered on player
    this.skyMesh.position.set(playerPos.x, 0, playerPos.z);
    this.stars.position.set(playerPos.x, 0, playerPos.z);

    // Update weather particles
    const showPrecip = weather === 'rain' || weather === 'snow';
    this.weatherMesh.visible = showPrecip;
    if (showPrecip) {
      const isSnow = weather === 'snow';
      this.weatherMaterial.color.setHex(isSnow ? 0xf2f7ff : 0xb8d4f0);
      this.weatherMaterial.opacity = isSnow ? 0.8 : 0.45;
      this.weatherMesh.count = this.activeWeatherCount;

      const fallSpeed = isSnow ? 3.2 : 22.0;
      const windX = isSnow ? Math.sin(performance.now() * 0.001) * 1.4 : -2.6;
      for (let i = 0; i < this.activeWeatherCount; i++) {
        const idx = i * 3;
        this.weatherPositions[idx] += windX * dt;
        this.weatherPositions[idx + 1] -= fallSpeed * this.weatherSpeeds[i] * dt;

        if (this.weatherPositions[idx + 1] < -1.5) {
          this.weatherPositions[idx] = (Math.random() - 0.5) * 44;
          this.weatherPositions[idx + 1] = 19 + Math.random() * 4;
          this.weatherPositions[idx + 2] = (Math.random() - 0.5) * 44;
        }
        if (this.weatherPositions[idx] < -22) this.weatherPositions[idx] += 44;
        if (this.weatherPositions[idx] > 22) this.weatherPositions[idx] -= 44;

        _dummy.position.set(
          playerPos.x + this.weatherPositions[idx],
          playerPos.y + this.weatherPositions[idx + 1],
          playerPos.z + this.weatherPositions[idx + 2],
        );
        if (isSnow) {
          _dummy.scale.set(2.2, 0.16, 2.2);
          _dummy.rotation.set(0, i * 0.4, 0);
        } else {
          _dummy.scale.set(0.85, 1.15, 0.85);
          _dummy.rotation.set(0, 0, -0.12);
        }
        _dummy.updateMatrix();
        this.weatherMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.weatherMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public dispose() {
    this.skyMesh.geometry.dispose();
    this.skyMaterial.dispose();
    this.stars.geometry.dispose();
    this.starMaterial.dispose();
    this.weatherMesh.geometry.dispose();
    this.weatherMaterial.dispose();
  }
}
