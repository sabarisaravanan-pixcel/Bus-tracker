import * as T from 'three'
import { makeBus } from './model.ts'
import { paints } from './paints.ts'

// Camera pose for both WebGL and pre-rendered turntable frames.
export { HOME } from './paints.ts'
export const RATIO = 2.52
export function place(angle: number) {
  const cam = new T.PerspectiveCamera(19.52, RATIO, 0.3, 65)
  const x = Math.sin(angle),
    z = Math.cos(angle),
    offset = 1.04 * Math.sin(angle * 2)
  const target = new T.Vector3(offset * z, 1.68, -offset * x)
  cam.position
    .copy(target)
    .add(new T.Vector3(x * Math.cos(0.03), Math.sin(0.03), z * Math.cos(0.03)).multiplyScalar(16.95))
  cam.lookAt(target)
  cam.updateMatrixWorld(true)
  return cam
}

export const vertexShader = `
varying vec3 world;
varying vec3 up;
varying vec2 coords;
void main(){
  world=position;
  up=normal;
  coords=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`

// Stylized dusk reflections, a warm horizon and a cool key light.
export const fragmentShader = `
varying vec3 world;
varying vec3 up;
varying vec2 coords;
uniform vec3 base;
uniform float sheen;
uniform float light;
uniform bool mapped;
uniform sampler2D decal;
vec3 env(vec3 d){
  float h=d.y;
  float f=atan(d.x,d.z);
  vec3 sky=mix(vec3(.98,.54,.40),vec3(.44,.60,.96),smoothstep(-.05,.20,h));
  sky=mix(sky,vec3(.095,.19,.39),smoothstep(.18,.58,h));
  vec3 road=mix(vec3(.20,.235,.33),vec3(.028,.045,.11),smoothstep(-.43,-.045,h));
  float ridge=.017*sin(f*32.)+.004*cos(f*155.)+.012*sin(f*47.);
  vec3 c=mix(road,sky,smoothstep(-.024,.025,h-ridge));
  c+=.16*vec3(.79,.87,1.)*exp(-abs(h-.37+.07*sin(f*10.))*40.);
  c+=vec3(1.,.67,.36)*1.95*pow(max(0.,dot(d,normalize(vec3(.78,.125,-.74)))),28.);
  c+=.8*vec3(.67,.83,1.)*pow(abs(sin(f*4.5+.64)),44.)*smoothstep(.05,.48,h);
  c+=vec3(.73,.84,1.)*.82*pow(max(dot(d,normalize(vec3(-.3,.52,.92))),0.),16.);
  return c;
}
void main(){
  vec3 n=normalize(up);
  vec3 eye=normalize(cameraPosition-world);
  vec3 r=reflect(-eye,n);
  vec4 pixel=vec4(base,1.);
  if(mapped) pixel*=texture2D(decal,coords);
  vec3 color=pixel.rgb;
  vec3 rim=env(normalize(r));
  float facing=clamp(abs(dot(n,eye)),0.,1.);
  float fresnel=pow(1.-facing,3.);
  float ao=mix(.38,1.,smoothstep(-.08,1.,world.y));
  float key=dot(n,normalize(vec3(.59,.76,.4)));
  float illumination=.64+.52*max(0.,key)+.13*max(0.,-key);
  if(abs(sheen-.49)<.002){
    float stripe=smoothstep(.2,.99,coords.x)*.003+.014*sin(world.x*.7);
    rim=env(normalize(r+vec3(.03*cos(world.x*4.),stripe+.053,0.)));
    color*=.96;rim*=vec3(.49,.62,.74);
  }
  if(abs(sheen-.68)<.002){
    rim=mix(vec3(.05,.10,.19),rim*.78,smoothstep(1.45,3.46,world.y));
    rim+=.11*vec3(.35,.45,.81)*smoothstep(-.46,.52,sin((world.z+world.y*.68)*4.));
  }
  vec3 livery=color*illumination;
  if(!mapped&&abs(sheen-.39)<.002) livery*=vec3(1.09,.97,.78)*(.86+.22*smoothstep(.15,1.6,world.y));
  vec3 surface=livery*(1.-.3*sheen)+rim*(sheen*(.60+fresnel));
  surface+=vec3(.92,.94,1.)*fresnel*.34*sheen;
  surface+=vec3(.32,.36,.55)*sheen*exp(-abs(world.y-1.61)*8.);
  vec3 rgb=mix(surface*ao,color,min(1.,light))+color*max(0.,light-1.);
  gl_FragColor=vec4(rgb,pixel.a);
}`

export function materialColor(tone: string, index: number) {
  const c =
    tone === 'primary'
      ? paints[index].body
      : tone === 'trim'
        ? paints[index].trim
        : tone === 'lettering'
          ? index === 1
            ? '#ffffff'
            : '#681625'
          : tone
  return [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16) / 255)
}

export function initGL(canvas: HTMLCanvasElement, context: WebGL2RenderingContext) {
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  const scene = new T.Scene()
  const bus = makeBus()
  const textures: T.Texture[] = []
  let failed = false,
    oldPaint = -1
  renderer.debug.onShaderError = () => {
    failed = true
  }
  const parts = bus.map(({ geometry, surface: s }) => {
    const decal = s.map ? new T.CanvasTexture(s.map) : null
    if (decal) {
      decal.anisotropy = 4
      textures.push(decal)
    }
    const material = new T.ShaderMaterial({
      uniforms: {
        base: { value: new T.Vector3(...materialColor(s.tone, 0)) },
        sheen: { value: s.gloss },
        light: { value: s.glow },
        mapped: { value: !!s.map },
        decal: { value: decal },
      },
      vertexShader,
      fragmentShader,
      transparent: s.alpha,
      depthWrite: !s.alpha,
      side: T.FrontSide,
    })
    scene.add(new T.Mesh(geometry, material))
    return { material, tone: s.tone }
  })
  return {
    show(angle: number, paint: number, width: number) {
      if (oldPaint !== paint) {
        parts.forEach((p) => p.material.uniforms.base.value.fromArray(materialColor(p.tone, paint)))
        oldPaint = paint
      }
      const w = Math.min(3840, Math.round(width * Math.min(2, devicePixelRatio) * 1.2))
      if (w && canvas.width !== w) renderer.setSize(w, Math.round(w / RATIO), false)
      renderer.render(scene, place(angle))
      if (failed) throw Error('Shader unavailable')
    },
    dispose() {
      textures.forEach((t) => t.dispose())
      bus.forEach((b) => b.geometry.dispose())
      parts.forEach((p) => p.material.dispose())
      scene.clear()
      renderer.dispose()
    },
  }
}
