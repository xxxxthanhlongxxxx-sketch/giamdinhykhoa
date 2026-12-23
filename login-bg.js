(function initRibbedGlassBackground() {
  const canvas = document.getElementById('bg-canvas');
  if (!canvas) return;
  const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
  if (!gl) return;

  const vsSource = `attribute vec2 position; void main() { gl_Position = vec4(position, 0.0, 1.0); }`;
  const fsSource = `
    precision highp float;
    uniform vec2 u_resolution;
    uniform float u_time;
    uniform vec2 u_mouse;
    void main() {
      vec2 uv = gl_FragCoord.xy / u_resolution.xy;
      float aspect = u_resolution.x / u_resolution.y;
      float slats = 38.0;
      float slatIndex = floor(uv.x * slats);
      float slatLocal = fract(uv.x * slats) - 0.5;
      vec2 distortedUV = uv;
      distortedUV.x = (slatIndex + 0.5 + slatLocal * 0.45) / slats;

      vec2 p = distortedUV; p.x *= aspect;
      vec2 mouse = u_mouse; mouse.x *= aspect;

      float distToMouse = length(p - mouse);
      float mouseWave = sin(distToMouse * 8.0 - u_time * 1.2) * exp(-distToMouse * 2.2);
      float wave1 = sin(p.x * 2.2 + u_time * 0.28 + sin(p.y * 2.6 - u_time * 0.22));
      float wave2 = cos(p.y * 3.0 - u_time * 0.25 + wave1 * 1.4);
      float combinedWave = wave1 * 0.5 + wave2 * 0.5 + mouseWave * 0.9;

      float ribbon = pow(1.0 - abs(sin(combinedWave * 4.2)), 3.5);
      vec3 deepBlue = vec3(0.03, 0.25, 0.58);
      vec3 skyBlue = vec3(0.12, 0.65, 0.96);
      vec3 glowCyan = vec3(0.82, 0.97, 1.0);

      vec3 color = mix(deepBlue, skyBlue, smoothstep(-0.5, 0.8, combinedWave));
      color = mix(color, glowCyan, ribbon * 0.85);
      color *= 1.0 - pow(abs(slatLocal) * 1.8, 2.0) * 0.18;
      gl_FragColor = vec4(color, 1.0);
    }`;

  const createShader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, createShader(gl.VERTEX_SHADER, vsSource));
  gl.attachShader(prog, createShader(gl.FRAGMENT_SHADER, fsSource));
  gl.linkProgram(prog); gl.useProgram(prog);

  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, -1,1, 1,-1, 1,1]), gl.STATIC_DRAW);
  const pos = gl.getAttribLocation(prog, 'position'); gl.enableVertexAttribArray(pos); gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);

  const resLoc = gl.getUniformLocation(prog, 'u_resolution');
  const timeLoc = gl.getUniformLocation(prog, 'u_time');
  const mouseLoc = gl.getUniformLocation(prog, 'u_mouse');

  let tMouse = { x: 0.5, y: 0.5 }, cMouse = { x: 0.5, y: 0.5 };
  window.addEventListener('mousemove', e => { tMouse.x = e.clientX / window.innerWidth; tMouse.y = 1.0 - (e.clientY / window.innerHeight); });
  window.addEventListener('touchmove', e => { if (e.touches[0]) { tMouse.x = e.touches[0].clientX / window.innerWidth; tMouse.y = 1.0 - (e.touches[0].clientY / window.innerHeight); } });

  const resize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; gl.viewport(0, 0, canvas.width, canvas.height); };
  window.addEventListener('resize', resize); resize();

  const render = (t) => {
    cMouse.x += (tMouse.x - cMouse.x) * 0.035; cMouse.y += (tMouse.y - cMouse.y) * 0.035;
    gl.uniform2f(resLoc, canvas.width, canvas.height); gl.uniform1f(timeLoc, t * 0.001); gl.uniform2f(mouseLoc, cMouse.x, cMouse.y);
    gl.drawArrays(gl.TRIANGLES, 0, 6); requestAnimationFrame(render);
  };
  requestAnimationFrame(render);
})();
