import { buildBus } from './mesh.ts'
import { frameFor, type Frame } from './orbit.ts'
import { raster } from './raster.ts'

interface Driver {
  draw(frame: Frame, w: number, h: number): void
  close(): void
}

// All coordinates use the same pinhole camera as the CPU fallback. WebGL
// performs depth testing, perspective correction and mipmap filtering.
function graphics(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  mesh: Float32Array,
): Driver | null {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })
  if (!gl) return null
  const program = gl.createProgram()!
  const compile = (type: number, src: string) => {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, src)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  compile(
    gl.VERTEX_SHADER,
    `#version 300 es
 layout(location=0) in vec3 point;
 layout(location=1) in vec3 surface;
 uniform vec4 orbit;
 uniform vec4 screen;
 out vec3 material;
 void main() {
   float x=dot(point.xz,orbit.xy);
   float depth=orbit.z+point.x*orbit.y-point.z*orbit.x;
   vec2 projected=vec2(x,orbit.w-point.y)*screen.xy+screen.zw*depth;
   gl_Position=vec4(projected,depth-7.0,depth);
   material=surface;
 }`,
  )
  compile(
    gl.FRAGMENT_SHADER,
    `#version 300 es
 precision highp float;
 in vec3 material;
 uniform sampler2D paint;
 out vec4 outColor;
 void main() {
   vec3 col=material.x < 0.0 ? abs(material) : texture(paint, material.xy).rgb*material.z;
   outColor=vec4(col,1.0);
 }`,
  )
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program)
    return null
  }
  gl.useProgram(program)
  gl.enable(gl.DEPTH_TEST)
  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW)
  for (const attr of [0, 1]) {
    gl.enableVertexAttribArray(attr)
    gl.vertexAttribPointer(attr, 3, gl.FLOAT, false, 24, attr * 12)
  }
  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  gl.generateMipmap(gl.TEXTURE_2D)
  const orbit = gl.getUniformLocation(program, 'orbit')
  const screen = gl.getUniformLocation(program, 'screen')
  return {
    draw(f, w, h) {
      gl.viewport(0, 0, w, h)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.uniform4f(orbit, f.cos, f.sin, f.distance, f.eye)
      gl.uniform4f(screen, (2 * f.scale) / w, (-2 * f.scale) / h, (2 * f.x) / w - 1, 1 - (2 * f.y) / h)
      gl.drawArrays(gl.TRIANGLES, 0, mesh.length / 6)
    },
    close() {
      gl.deleteTexture(texture)
      gl.deleteBuffer(buffer)
      gl.deleteProgram(program)
    },
  }
}

function software(canvas: HTMLCanvasElement, image: HTMLImageElement, mesh: Float32Array): Driver {
  const ctx = canvas.getContext('2d')!
  const sampler = document.createElement('canvas')
  const tw = (sampler.width = image.naturalWidth),
    th = (sampler.height = image.naturalHeight)
  const tex = sampler.getContext('2d', { willReadFrequently: true })!
  tex.drawImage(image, 0, 0)
  const rgba = tex.getImageData(0, 0, tw, th)
  sampler.width = sampler.height = 0
  let target: ImageData, depth: Float32Array
  return {
    draw(f, w, h) {
      if (!target || target.width !== w || target.height !== h) {
        target = ctx.createImageData(w, h)
        depth = new Float32Array(w * h)
      }
      raster(mesh, f, rgba.data, tw, th, target.data, depth, w, h)
      ctx.putImageData(target, 0, 0)
    },
    close() {
      canvas.width = canvas.height = 0
    },
  }
}

export function renderer(
  host: HTMLElement,
  image: HTMLImageElement,
  index: number,
  refresh: () => void,
) {
  const mesh = buildBus(index)
  let canvas = document.createElement('canvas')
  let driver = graphics(canvas, image, mesh)
  let accelerated = !!driver
  function fallback() {
    canvas.removeEventListener('webglcontextlost', fallback)
    driver?.close()
    canvas = document.createElement('canvas')
    driver = software(canvas, image, mesh)
    accelerated = false
    host.replaceChildren(canvas)
    refresh()
  }
  if (!driver) fallback()
  else {
    host.replaceChildren(canvas)
    canvas.addEventListener('webglcontextlost', fallback)
  }
  return {
    draw(degrees: number, moving: boolean) {
      const factor = accelerated ? Math.min(2, window.devicePixelRatio) : moving ? 1 : 1.6
      const limit = accelerated ? 2400 : moving ? 720 : 1550
      const width = host.clientWidth,
        height = host.clientHeight
      if (!width || !height) return
      const ratio = Math.min(factor, limit / Math.max(width, height))
      const w = Math.max(1, Math.round(width * ratio)),
        h = Math.max(1, Math.round(height * ratio))
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      const f = frameFor(index, degrees, w, h)
      driver!.draw(f, w, h)
      host.style.setProperty('--ground-width', (95 * (f.right - f.left)) / w + '%')
      host.style.setProperty('--ground-y', (100 * f.bottom) / h - 4.2 + '%')
      host.style.setProperty('--ground-angle', 11 * f.sin * f.cos + 'deg')
    },
    close() {
      canvas.removeEventListener('webglcontextlost', fallback)
      driver?.close()
      canvas.remove()
    },
  }
}
