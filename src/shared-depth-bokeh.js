import { DepthTexture, HalfFloatType, NearestFilter, UnsignedIntType, WebGLRenderTarget } from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { BokehShader } from 'three/addons/shaders/BokehShader.js';

// Composer buffer whose depth can be sampled by later passes. EffectComposer
// clones it, depth included, for its second buffer.
export function depthBuffer(width, height) {
  const depthTexture = new DepthTexture(width, height);
  depthTexture.type = UnsignedIntType;
  return new WebGLRenderTarget(width, height, { type: HalfFloatType, depthTexture });
}

// Place directly after the RenderPass, which has already written this view's
// depth. Repack it in one fullscreen draw instead of rendering the town again,
// as BokehPass does. BokehPass writes
// packed RGBA into half floats. Skipping that rounding shifts the focal plane
// noticeably at town-scale distances, even with the same focus and aperture.
export class SharedDepthBokehPass extends ShaderPass {
  constructor(camera) {
    super(BokehShader, 'tColor');
    this.camera = camera;
    this.packedDepth = new WebGLRenderTarget(1, 1, {
      type: HalfFloatType, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false,
    });
    this.uniforms.tDepth.value = this.packedDepth.texture;
    this.pack = new ShaderPass({
      uniforms: { tDepth: { value: null } },
      vertexShader: BokehShader.vertexShader,
      fragmentShader: /* glsl */ `
        #include <packing>
        uniform sampler2D tDepth;
        varying vec2 vUv;
        void main() {
          gl_FragColor = packDepthToRGBA(texture2D(tDepth, vUv).x);
        }
      `,
    });
  }

  setSize(width, height) {
    this.packedDepth.setSize(width, height);
    this.uniforms.aspect.value = width / height;
  }

  render(renderer, writeBuffer, readBuffer) {
    this.pack.uniforms.tDepth.value = readBuffer.depthTexture;
    this.pack.render(renderer, this.packedDepth, readBuffer);
    this.uniforms.nearClip.value = this.camera.near;
    this.uniforms.farClip.value = this.camera.far;
    super.render(renderer, writeBuffer, readBuffer);
  }

  dispose() {
    this.pack.dispose();
    this.packedDepth.dispose();
    super.dispose();
  }
}
