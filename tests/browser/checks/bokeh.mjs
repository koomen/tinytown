import assert from 'node:assert/strict';

// Render both versions synchronously so camera, smoke, wind and grain are
// identical. The reference is Three's original separate mesh depth pass.
export async function checkBokeh(page) {
  const result = await page.evaluate(`(async () => {
    const { BokehPass } = await import('three/addons/postprocessing/BokehPass.js');
    const { scene, camera, renderer, composer, bokeh } = window.__town;
    const gl = renderer.getContext(), { drawingBufferWidth: w, drawingBufferHeight: h } = gl;
    const { focus, aperture, maxblur } = bokeh.uniforms;
    const reference = new BokehPass(scene, camera, {
      focus: focus.value, aperture: aperture.value, maxblur: maxblur.value,
    });
    reference.setSize(w, h);
    const render = reference.render.bind(reference);
    reference.render = (...args) => {
      const mask = camera.layers.mask;
      camera.layers.disable(1);
      try { render(...args); } finally { camera.layers.mask = mask; }
    };
    const index = composer.passes.indexOf(bokeh), autoReset = renderer.info.autoReset;
    function draw(pass) {
      composer.passes[index] = pass;
      renderer.info.reset();
      composer.render();
      const pixels = new Uint8Array(w*h*4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      return { pixels, calls: renderer.info.render.calls };
    }
    try {
      // The last arriving tile can leave a shadow refresh pending. Exclude
      // that one-off work from both draw counts.
      if (renderer.shadowMap.needsUpdate) composer.render();
      renderer.info.autoReset = false;
      const before = draw(reference), after = draw(bokeh);
      let error = 0;
      for (let i=0; i<before.pixels.length; i++) error += Math.abs(before.pixels[i]-after.pixels[i]);
      return { before: before.calls, after: after.calls, meanError: error/(w*h*3) };
    } finally {
      composer.passes[index] = bokeh;
      renderer.info.autoReset = autoReset;
      reference.dispose();
    }
  })()`);
  assert.ok(result.after < result.before * 0.8, 'shared depth must save scene draws');
  assert.ok(result.meanError < 0.1, `depth of field changed by ${result.meanError} levels on average`);
  console.log('PASS shared depth of field', result);
}
