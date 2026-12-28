export function createRenderer(canvas) {
  const gl = canvas.getContext('webgl', {
    alpha: false,
    antialias: false,
    premultipliedAlpha: false
  });
  if (!gl) throw new Error('WebGL not supported');

  const POINT_VS = `
    attribute vec3 a_position;
    attribute float a_size;
    attribute vec3 a_color;
    attribute float a_alpha;

    uniform mat4 u_mvp;
    uniform float u_pointScale;
    uniform float u_globalAlpha;

    varying vec3 v_color;
    varying float v_alpha;

    void main() {
      vec4 pos = u_mvp * vec4(a_position, 1.0);
      gl_Position = pos;
      float size = a_size * u_pointScale / max(pos.w, 0.0001);
      gl_PointSize = clamp(size, 1.0, 360.0);
      v_color = a_color;
      v_alpha = a_alpha * u_globalAlpha;
    }
  `;

  const POINT_FS = `
    precision mediump float;
    varying vec3 v_color;
    varying float v_alpha;

    void main() {
      vec2 uv = gl_PointCoord - 0.5;
      float d = length(uv);
      if (d > 0.5) discard;

      float glow = 1.0 - smoothstep(0.0, 0.5, d);
      float alpha = glow * glow;

      vec3 col = v_color * (1.0 + glow * 0.9);
      gl_FragColor = vec4(col, alpha * v_alpha);
    }
  `;

  const QUAD_VS = `
    attribute vec2 a_pos;
    varying vec2 v_uv;
    void main() {
      v_uv = a_pos * 0.5 + 0.5;
      gl_Position = vec4(a_pos, 0.0, 1.0);
    }
  `;

  const TRAIL_FS = `
    precision mediump float;
    varying vec2 v_uv;
    uniform sampler2D u_scene;
    uniform sampler2D u_prev;
    uniform float u_decay;
    void main() {
      vec3 s = texture2D(u_scene, v_uv).rgb;
      vec3 p = texture2D(u_prev, v_uv).rgb * u_decay;
      gl_FragColor = vec4(max(s, p), 1.0);
    }
  `;

  const BLUR_FS = `
    precision mediump float;
    varying vec2 v_uv;
    uniform sampler2D u_tex;
    uniform vec2 u_texel;
    uniform vec2 u_dir;
    uniform float u_threshold;
    void main() {
      vec2 off = u_texel * u_dir;
      vec3 c = texture2D(u_tex, v_uv).rgb * 0.227027;
      c += (texture2D(u_tex, v_uv + off * 1.0).rgb + texture2D(u_tex, v_uv - off * 1.0).rgb) * 0.1945946;
      c += (texture2D(u_tex, v_uv + off * 2.0).rgb + texture2D(u_tex, v_uv - off * 2.0).rgb) * 0.1216216;
      c += (texture2D(u_tex, v_uv + off * 3.0).rgb + texture2D(u_tex, v_uv - off * 3.0).rgb) * 0.054054;
      c += (texture2D(u_tex, v_uv + off * 4.0).rgb + texture2D(u_tex, v_uv - off * 4.0).rgb) * 0.016216;
      if (u_threshold > 0.0) {
        c = max(c - vec3(u_threshold), vec3(0.0)) * 1.7;
      }
      gl_FragColor = vec4(c, 1.0);
    }
  `;

  const COMPOSITE_FS = `
    precision mediump float;
    varying vec2 v_uv;
    uniform sampler2D u_scene;
    uniform sampler2D u_bloom;
    uniform vec2 u_res;
    uniform float u_bloomStrength;
    uniform float u_chroma;
    uniform float u_exposure;
    uniform float u_time;
    uniform float u_vignette;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 d = v_uv - 0.5;
      vec2 ca = d * u_chroma / u_res;
      vec3 col;
      col.r = texture2D(u_scene, v_uv + ca).r;
      col.g = texture2D(u_scene, v_uv).g;
      col.b = texture2D(u_scene, v_uv - ca).b;
      col += texture2D(u_bloom, v_uv).rgb * u_bloomStrength;

      col *= u_exposure;
      col = col / (1.0 + col * 0.22);

      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(luma), col, 1.12);

      float v = 1.0 - u_vignette * smoothstep(0.34, 0.94, length(d) * 1.18);
      col *= v;

      float n = hash(v_uv * u_res + fract(u_time) * 173.0) - 0.5;
      col += n * 0.020;

      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `;

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error(gl.getShaderInfoLog(s));
    }
    return s;
  }

  function makeProgram(vsSrc, fsSrc, attribs, uniforms) {
    const program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error(gl.getProgramInfoLog(program));
    }
    const locs = {};
    for (const a of attribs) locs[a] = gl.getAttribLocation(program, a);
    for (const u of uniforms) locs[u] = gl.getUniformLocation(program, u);
    return { program, locs };
  }

  const pointProg = makeProgram(
    POINT_VS, POINT_FS,
    ['a_position', 'a_size', 'a_color', 'a_alpha'],
    ['u_mvp', 'u_pointScale', 'u_globalAlpha']
  );
  const trailProg = makeProgram(
    QUAD_VS, TRAIL_FS,
    ['a_pos'],
    ['u_scene', 'u_prev', 'u_decay']
  );
  const blurProg = makeProgram(
    QUAD_VS, BLUR_FS,
    ['a_pos'],
    ['u_tex', 'u_texel', 'u_dir', 'u_threshold']
  );
  const compProg = makeProgram(
    QUAD_VS, COMPOSITE_FS,
    ['a_pos'],
    ['u_scene', 'u_bloom', 'u_res', 'u_bloomStrength', 'u_chroma', 'u_exposure', 'u_time', 'u_vignette']
  );

  const point = pointProg.locs;
  const trailU = trailProg.locs;
  const blurU = blurProg.locs;
  const compU = compProg.locs;

  const quadBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  function drawQuad(progObj) {
    const loc = progObj.locs.a_pos;
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /* ---------------- 离屏目标 ---------------- */

  function createTarget(w, h) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, Math.max(1, w), Math.max(1, h), 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { fb, tex, w, h };
  }

  function destroyTarget(t) {
    if (!t) return;
    gl.deleteFramebuffer(t.fb);
    gl.deleteTexture(t.tex);
  }

  let sceneT = null;
  let trailA = null;
  let trailB = null;
  let bloomA = null;
  let bloomB = null;
  let trailReset = true;

  function ensureTargets() {
    const w = canvas.width;
    const h = canvas.height;
    if (!sceneT || sceneT.w !== w || sceneT.h !== h) {
      destroyTarget(sceneT);
      destroyTarget(trailA);
      destroyTarget(trailB);
      destroyTarget(bloomA);
      destroyTarget(bloomB);
      sceneT = createTarget(w, h);
      trailA = createTarget(w, h);
      trailB = createTarget(w, h);
      const bw = Math.max(1, Math.floor(w / 4));
      const bh = Math.max(1, Math.floor(h / 4));
      bloomA = createTarget(bw, bh);
      bloomB = createTarget(bw, bh);
      trailReset = true;
    }
  }

  function bindTex(unit, tex) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
  }

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
  gl.disable(gl.DEPTH_TEST);

  return {
    gl,

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.floor(window.innerWidth * dpr);
      const h = Math.floor(window.innerHeight * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ensureTargets();
    },

    // 开始向离屏场景绘制
    begin() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, sceneT.fb);
      gl.viewport(0, 0, sceneT.w, sceneT.h);
      gl.clearColor(0.008, 0.004, 0.018, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.disable(gl.DEPTH_TEST);
    },

    clear() {
      this.begin();
    },

    // 后期处理并输出到屏幕
    present(opts = {}) {
      const decay = opts.decay == null ? 0.62 : opts.decay;
      const bloom = opts.bloom == null ? 0.9 : opts.bloom;
      const chroma = opts.chroma == null ? 0.6 : opts.chroma;
      const exposure = opts.exposure == null ? 1.22 : opts.exposure;
      const time = (opts.time == null ? performance.now() : opts.time) * 0.001;

      gl.disable(gl.BLEND);

      /* 1. 残影 / 光轨累积：max(scene, prev * decay) */
      gl.bindFramebuffer(gl.FRAMEBUFFER, trailB.fb);
      gl.viewport(0, 0, trailB.w, trailB.h);
      gl.useProgram(trailProg.program);
      bindTex(0, sceneT.tex);
      bindTex(1, trailA.tex);
      gl.uniform1i(trailU.u_scene, 0);
      gl.uniform1i(trailU.u_prev, 1);
      gl.uniform1f(trailU.u_decay, trailReset ? 0 : decay);
      drawQuad(trailProg);
      trailReset = false;
      const tmp = trailA;
      trailA = trailB;
      trailB = tmp;

      /* 2. Bloom：亮部提取 + 两轮高斯模糊（1/4 分辨率） */
      gl.useProgram(blurProg.program);
      gl.uniform1i(blurU.u_tex, 0);

      // 亮部 + 横向模糊
      gl.bindFramebuffer(gl.FRAMEBUFFER, bloomA.fb);
      gl.viewport(0, 0, bloomA.w, bloomA.h);
      bindTex(0, trailA.tex);
      gl.uniform2f(blurU.u_texel, 1 / trailA.w, 1 / trailA.h);
      gl.uniform2f(blurU.u_dir, 1.0, 0.0);
      gl.uniform1f(blurU.u_threshold, 0.42);
      drawQuad(blurProg);

      // 纵向
      gl.bindFramebuffer(gl.FRAMEBUFFER, bloomB.fb);
      bindTex(0, bloomA.tex);
      gl.uniform2f(blurU.u_texel, 1 / bloomA.w, 1 / bloomA.h);
      gl.uniform2f(blurU.u_dir, 0.0, 1.0);
      gl.uniform1f(blurU.u_threshold, 0.0);
      drawQuad(blurProg);

      // 第二轮：更宽的柔光
      gl.bindFramebuffer(gl.FRAMEBUFFER, bloomA.fb);
      bindTex(0, bloomB.tex);
      gl.uniform2f(blurU.u_texel, 1 / bloomB.w, 1 / bloomB.h);
      gl.uniform2f(blurU.u_dir, 2.0, 0.0);
      drawQuad(blurProg);

      gl.bindFramebuffer(gl.FRAMEBUFFER, bloomB.fb);
      bindTex(0, bloomA.tex);
      gl.uniform2f(blurU.u_texel, 1 / bloomA.w, 1 / bloomA.h);
      gl.uniform2f(blurU.u_dir, 0.0, 2.0);
      drawQuad(blurProg);

      /* 3. 合成到屏幕 */
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(compProg.program);
      bindTex(0, trailA.tex);
      bindTex(1, bloomB.tex);
      gl.uniform1i(compU.u_scene, 0);
      gl.uniform1i(compU.u_bloom, 1);
      gl.uniform2f(compU.u_res, canvas.width, canvas.height);
      gl.uniform1f(compU.u_bloomStrength, bloom);
      gl.uniform1f(compU.u_chroma, chroma);
      gl.uniform1f(compU.u_exposure, exposure);
      gl.uniform1f(compU.u_time, time);
      gl.uniform1f(compU.u_vignette, 0.42);
      drawQuad(compProg);
    },

    createBuffer() {
      return gl.createBuffer();
    },

    upload(buffer, data) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    },

    drawBuffer(buffer, count, mvp, pointScale, globalAlpha = 1.0) {
      if (count === 0) return;
      gl.useProgram(pointProg.program);
      gl.uniformMatrix4fv(point.u_mvp, false, mvp);
      gl.uniform1f(point.u_pointScale, pointScale);
      gl.uniform1f(point.u_globalAlpha, globalAlpha);

      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(point.a_position);
      gl.vertexAttribPointer(point.a_position, 3, gl.FLOAT, false, 32, 0);
      gl.enableVertexAttribArray(point.a_size);
      gl.vertexAttribPointer(point.a_size, 1, gl.FLOAT, false, 32, 12);
      gl.enableVertexAttribArray(point.a_color);
      gl.vertexAttribPointer(point.a_color, 3, gl.FLOAT, false, 32, 16);
      gl.enableVertexAttribArray(point.a_alpha);
      gl.vertexAttribPointer(point.a_alpha, 1, gl.FLOAT, false, 32, 28);

      gl.drawArrays(gl.POINTS, 0, count);
    }
  };
}
