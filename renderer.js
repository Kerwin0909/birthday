export function createRenderer(canvas) {
  const gl = canvas.getContext('webgl', {
    alpha: false,
    antialias: false,
    premultipliedAlpha: false
  });
  if (!gl) throw new Error('WebGL not supported');

  const VS = `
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
      gl_PointSize = clamp(size, 1.0, 120.0);
      v_color = a_color;
      v_alpha = a_alpha * u_globalAlpha;
    }
  `;

  const FS = `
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

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error(gl.getShaderInfoLog(s));
    }
    return s;
  }

  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VS));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error(gl.getProgramInfoLog(program));
  }

  const posLoc = gl.getAttribLocation(program, 'a_position');
  const sizeLoc = gl.getAttribLocation(program, 'a_size');
  const colorLoc = gl.getAttribLocation(program, 'a_color');
  const alphaLoc = gl.getAttribLocation(program, 'a_alpha');
  const mvpLoc = gl.getUniformLocation(program, 'u_mvp');
  const pointScaleLoc = gl.getUniformLocation(program, 'u_pointScale');
  const globalAlphaLoc = gl.getUniformLocation(program, 'u_globalAlpha');

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
  gl.disable(gl.DEPTH_TEST);

  return {
    gl,
    resize() {
      const dpr = window.devicePixelRatio || 1;
      const w = Math.floor(window.innerWidth * dpr);
      const h = Math.floor(window.innerHeight * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
    },
    clear() {
      gl.clearColor(0.008, 0.004, 0.018, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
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
      gl.useProgram(program);
      gl.uniformMatrix4fv(mvpLoc, false, mvp);
      gl.uniform1f(pointScaleLoc, pointScale);
      gl.uniform1f(globalAlphaLoc, globalAlpha);

      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 3, gl.FLOAT, false, 32, 0);
      gl.enableVertexAttribArray(sizeLoc);
      gl.vertexAttribPointer(sizeLoc, 1, gl.FLOAT, false, 32, 12);
      gl.enableVertexAttribArray(colorLoc);
      gl.vertexAttribPointer(colorLoc, 3, gl.FLOAT, false, 32, 16);
      gl.enableVertexAttribArray(alphaLoc);
      gl.vertexAttribPointer(alphaLoc, 1, gl.FLOAT, false, 32, 28);

      gl.drawArrays(gl.POINTS, 0, count);
    }
  };
}