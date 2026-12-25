// The shader of the 3D sala: what happens to the picture after the room is drawn.
// Bright things glow, colors look like film, and the corners get a little darker.
// Written for this room, and kept small so that phones stay smooth.

const Look3D = (() => {
  const T = THREE;
  const vertexShader = "varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
  const pass = (uniforms, fragmentShader, more) =>
    new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader: `varying vec2 at;\n${fragmentShader}`, depthTest: false, depthWrite: false, ...more });

  // Draws scenes over each other, straight to the screen. "before" gets each one first.
  function plain(renderer, scenes, camera, before) {
    scenes.forEach((scene, i) => {
      renderer.autoClear = i === 0;
      before?.(scene);
      renderer.render(scene, camera);
    });
    renderer.autoClear = true;
  }

  function make(renderer, isPhone) {
    // Phones draw straight to the screen. Drawing a picture first and then
    // changing it is what slows them down the most.
    if (isPhone) return {
      isOn: false,
      fit() {},
      draw(scenes, camera, before) { plain(renderer, scenes, camera, before); },
      compile: (scene, camera) => renderer.compileAsync(scene, camera)
    };
    const gl = renderer.getContext();
    // Without this, a device cannot keep very bright colors, so there is no glow.
    const works = Boolean(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"));

    const target = (more) => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false, ...more });
    // Only the colors are needed afterwards. Copying depth as well is very slow.
    const picture = target({ depthBuffer: true, stencilBuffer: true, samples: 4, resolveDepthBuffer: false, resolveStencilBuffer: false });
    // While you walk through the door, the sala gets a picture of its own.
    const second = target({ depthBuffer: true, stencilBuffer: true, samples: 4, resolveDepthBuffer: false, resolveStencilBuffer: false });
    const both = target();
    const small = [target(), target()], tiny = [target(), target()];  // for the glow

    // Puts the sala in the doorway of the yard
    const join = pass({ yard: { value: picture.texture }, sala: { value: second.texture } }, `
      uniform sampler2D yard, sala;
      void main() {
        vec4 c = texture2D(yard, at);
        gl_FragColor = vec4(c.rgb + texture2D(sala, at).rgb * (1.0 - c.a), 1.0);
      }`);

    // 1. Keeps only what is very bright
    const bright = pass({ map: { value: picture.texture }, shift: { value: new T.Vector2() } }, `
      uniform sampler2D map; uniform vec2 shift;
      vec3 light(vec2 p) { return min(texture2D(map, p).rgb, vec3(8.0)); }
      void main() {
        vec3 c = (light(at + shift) + light(at - shift) + light(at + shift * vec2(1.0, -1.0)) + light(at - shift * vec2(1.0, -1.0))) * 0.25;
        float power = max(c.r, max(c.g, c.b));
        gl_FragColor = vec4(c * smoothstep(1.0, 2.6, power), 1.0);
      }`);

    // 2. Spreads it, sideways and then up and down
    const blur = pass({ map: { value: null }, shift: { value: new T.Vector2() } }, `
      uniform sampler2D map; uniform vec2 shift;
      void main() {
        vec3 c = texture2D(map, at).rgb * 0.227;
        c += (texture2D(map, at + shift * 1.385).rgb + texture2D(map, at - shift * 1.385).rgb) * 0.316;
        c += (texture2D(map, at + shift * 3.231).rgb + texture2D(map, at - shift * 3.231).rgb) * 0.0703;
        gl_FragColor = vec4(c, 1.0);
      }`);

    // 3. Puts it all together
    const finish = pass({ map: { value: picture.texture }, near: { value: small[0].texture }, wide: { value: tiny[0].texture } }, `
      uniform sampler2D map, near, wide;
      void main() {
        vec3 c = texture2D(map, at).rgb;
        c += texture2D(near, at).rgb * 0.4 + texture2D(wide, at).rgb * 0.55;
        float grey = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = max(vec3(0.0), mix(vec3(grey), c, 1.07));                          // richer colors
        c *= mix(vec3(0.93, 0.98, 1.1), vec3(1.03, 1.0, 0.95), smoothstep(0.0, 0.5, grey));  // cool shadows, warm light
        vec2 far = at - 0.5;
        c *= 1.0 - dot(far, far) * 0.55;
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        // A pinch of grain, so soft shadows have no stripes
        gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 128.0;
      }`);

    const page = new T.Scene();
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2), finish);
    quad.frustumCulled = false;
    page.add(quad);
    const eye = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    function run(material, to) {
      quad.material = material;
      renderer.setRenderTarget(to);
      renderer.render(page, eye);
    }
    function spread([a, b]) {
      blur.uniforms.map.value = a.texture;
      blur.uniforms.shift.value.set(1 / a.width, 0);
      run(blur, b);
      blur.uniforms.map.value = b.texture;
      blur.uniforms.shift.value.set(0, 1 / a.height);
      run(blur, a);
    }

    const look = {
      isOn: works,
      fit(width, height) {
        const size = (part) => [Math.max(4, Math.round(width / part)), Math.max(4, Math.round(height / part))];
        [picture, second, both].forEach((one) => one.setSize(...size(1)));
        small.forEach((one) => one.setSize(...size(4)));
        tiny.forEach((one) => one.setSize(...size(10)));
        bright.uniforms.shift.value.set(1 / width, 1 / height);
      },
      // Gets everything ready to draw a scene, without a pause.
      async compile(scene, camera) {
        renderer.setRenderTarget(look.isOn ? picture : null);
        const wait = renderer.compileAsync(scene, camera);
        renderer.setRenderTarget(null);
        await wait;
      },
      // scenes: just one, or the yard and then the sala
      // door: the part of the picture where the sala shows, or nothing for all of it
      draw(scenes, camera, before, door) {
        if (!look.isOn) {
          renderer.setRenderTarget(null);
          plain(renderer, scenes, camera, before);
          return;
        }
        scenes.forEach((scene, i) => {
          before?.(scene);
          if (i) {
            const [left, bottom, right, top] = door || [0, 0, 1, 1];
            const { width, height } = second;
            second.scissorTest = true;
            second.scissor.set(Math.floor(left * width), Math.floor(bottom * height), Math.ceil((right - left) * width) + 2, Math.ceil((top - bottom) * height) + 2);
          }
          renderer.setRenderTarget(i ? second : picture);
          renderer.render(scene, camera);
        });
        if (scenes.length > 1) run(join, both);
        const drawn = (scenes.length > 1 ? both : picture).texture;
        finish.uniforms.map.value = drawn;
        bright.uniforms.map.value = drawn;
        run(bright, small[0]);
        spread(small);
        bright.uniforms.map.value = small[0].texture;
        run(bright, tiny[0]);
        spread(tiny);
        run(finish, null);
      }
    };
    return look;
  }

  return { make };
})();
