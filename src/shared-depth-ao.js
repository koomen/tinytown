import { DepthTexture, HalfFloatType, UnsignedIntType, WebGLRenderTarget } from 'three';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';

// Composer buffer whose depth can be sampled by later passes. EffectComposer
// clones it, depth included, for its second buffer.
export function depthBuffer(width, height) {
  const depthTexture = new DepthTexture(width, height);
  depthTexture.type = UnsignedIntType;
  return new WebGLRenderTarget(width, height, { type: HalfFloatType, depthTexture });
}

// Ambient occlusion from the depth the color pass has just drawn. GTAOPass on
// its own draws the whole town a second time for depth and normals, which was
// half of all triangles in every frame; normals are rebuilt from depth instead.
export class SharedDepthGTAOPass extends GTAOPass {
  constructor(scene, camera, width, height, depthTexture) {
    // three r180 cannot take `depthTexture` in the constructor: it reads a normal
    // target it has not made yet. The one made here is never drawn or uploaded.
    super(scene, camera, width, height);
    this.setGBuffer(depthTexture);
    this.gtaoMaterial.needsUpdate = this.pdMaterial.needsUpdate = true;
  }

  render(renderer, writeBuffer, readBuffer, ...rest) {
    // The composer's two buffers change roles from frame to frame.
    this.depthTexture = readBuffer.depthTexture;
    this.gtaoMaterial.uniforms.tDepth.value = this.pdMaterial.uniforms.tDepth.value = this.depthTexture;
    super.render(renderer, writeBuffer, readBuffer, ...rest);
  }
}
