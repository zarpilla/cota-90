/**
 * Pinta l'escena amb els halos i el color final, en tan poques passades com es pot: fa el mateix que l'EffectComposer de three amb RenderPass,
 * UnrealBloomPass, OutputPass i el grau, però només l'escena va amb suavitzat (MSAA). Amb el compositor, l'halo i el color també es pintaven sobre
 * una imatge de 4 mostres per píxel, i a les tauletes això és el que més costa: molta memòria amunt i avall a cada fotograma.
 */
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const DX = new THREE.Vector2(1, 0), DY = new THREE.Vector2(0, 1);
/** El que la classe de three té i els seus tipus no diuen. */
interface Dins { highPassUniforms: Record<string, THREE.IUniform>; materialHighPassFilter: THREE.ShaderMaterial; renderTargetBright: THREE.WebGLRenderTarget; renderTargetsHorizontal: THREE.WebGLRenderTarget[]; renderTargetsVertical: THREE.WebGLRenderTarget[]; separableBlurMaterials: THREE.ShaderMaterial[]; compositeMaterial: THREE.ShaderMaterial; nMips: number }

export class Pintor {
  readonly u = { escena: { value: null as THREE.Texture | null }, halo: { value: null as THREE.Texture | null }, hiHa: { value: 1 }, t: { value: 0 }, mal: { value: 0 } };
  readonly bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.42, 0.55, 0.9); ambHalo = true;
  private rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, resolveDepthBuffer: false }); private quad = new FullScreenQuad(); private final: THREE.ShaderMaterial;
  constructor(private r: THREE.WebGLRenderer) {
    this.final = new THREE.ShaderMaterial({ uniforms: this.u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `uniform sampler2D escena, halo; uniform float hiHa, t, mal; varying vec2 u;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + t) * 43758.5453); }
    void main(){
      gl_FragColor = vec4(texture2D(escena, u).rgb + (hiHa > .5 ? texture2D(halo, u).rgb : vec3(0.)), 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      vec3 c = gl_FragColor.rgb;
      float l = dot(c, vec3(.3, .59, .11));
      c = mix(c, c * vec3(.80, 1.02, 1.10), smoothstep(.25, .0, l) * .75);      // ombres fredes, llums càlides
      c = mix(c, c * vec3(1.06, 1., .93), smoothstep(.2, .9, l));
      vec2 q = u - .5; c *= 1. - dot(q, q) * 1.05;
      c = mix(c, vec3(l) * vec3(1.1, .32, .26), mal * .6);
      c += (h(u * 913.) - .5) * .018;
      gl_FragColor = vec4(c, 1.);
    }` });
  }
  mostres(n: number): void { if (this.rt.samples !== n) { this.rt.samples = n; this.rt.dispose(); } }
  mida(w: number, h: number, halo: number): void { this.rt.setSize(Math.round(w), Math.round(h)); this.bloom.setSize(w * halo, h * halo); }
  pinta(escena: THREE.Scene, cam: THREE.Camera): void {
    const { r } = this; r.setRenderTarget(this.rt); r.render(escena, cam); this.u.escena.value = this.rt.texture; this.u.hiHa.value = this.ambHalo ? 1 : 0;
    if (this.ambHalo) this.u.halo.value = this.halo();
    this.passa(this.final, null);
  }
  private passa(m: THREE.Material, a: THREE.WebGLRenderTarget | null): void { this.quad.material = m; this.r.setRenderTarget(a); this.quad.render(this.r); }
  /** El mateix halo que UnrealBloomPass, però sense sumar-lo a l'escena: ho fa la passada final. */
  private halo(): THREE.Texture {
    const b = this.bloom as unknown as Dins; b.highPassUniforms.tDiffuse.value = this.rt.texture; b.highPassUniforms.luminosityThreshold.value = this.bloom.threshold; this.passa(b.materialHighPassFilter, b.renderTargetBright);
    let d = b.renderTargetBright;
    for (let i = 0; i < b.nMips; i++) {
      const m = b.separableBlurMaterials[i]; m.uniforms.colorTexture.value = d.texture; m.uniforms.direction.value = DX; this.passa(m, b.renderTargetsHorizontal[i]);
      m.uniforms.colorTexture.value = b.renderTargetsHorizontal[i].texture; m.uniforms.direction.value = DY; this.passa(m, b.renderTargetsVertical[i]); d = b.renderTargetsVertical[i];
    }
    const c = b.compositeMaterial; c.uniforms.bloomStrength.value = this.bloom.strength; c.uniforms.bloomRadius.value = this.bloom.radius; this.passa(c, b.renderTargetsHorizontal[0]); return b.renderTargetsHorizontal[0].texture;
  }
}
