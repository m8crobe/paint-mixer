import { Geometry } from './geometry'
import { Field, W, H } from './field'
import type { Renderer } from './canvas'
import { lightPlane, LIGHT_SIZE, LIGHT_EXTENT, LIGHT_STOPS } from './studio'

const vertex = `#version 300 es
void main() {
 vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
 gl_Position=vec4(p*2.-1.,0.,1.);
}`
const fragment = `#version 300 es
precision highp float;
uniform highp sampler2D paint;
uniform highp sampler2D geometry;
uniform sampler2D studio;
out vec4 outputColor;
vec4 cell(ivec2 p){return texelFetch(paint,clamp(p,ivec2(0),textureSize(paint,0)-1),0);}
// Visible surface height compresses tall banks and rounds the wet contact line.
float surface(float h){
 return 1.45*h/(1.+.035*h)+2.25*h/(.27+h);
}

float heightAt(ivec2 p,float offset){
 int y=int(floor(offset));return mix(cell(p+ivec2(0,y)).r,cell(p+ivec2(0,y+1)).r,fract(offset));
}
vec3 toLinear(vec3 c){
 return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),greaterThan(c,vec3(.04045)));
}
vec3 toDisplay(vec3 c){
 return mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,greaterThan(c,vec3(.0031308)));
}
// Finite Kubelka–Munk layer over the palette. Only the very thin film
// transmits appreciable substrate light. The white limit has zero absorption.
vec3 backedPigment(vec3 r,vec3 backing,float depth){
 vec3 b=.5*(1./max(r,vec3(.0001))-r);
 vec3 transmission=exp(-2.*b*depth);
 vec3 c=1.-r*backing;
 vec3 d=(r-backing)*transmission;
 vec3 reflected=(r*c-d)/max(c-r*d,vec3(.000001));
 vec3 white=1.-(1.-backing)/(1.+depth*(1.-backing));
 return mix(reflected,white,greaterThan(r,vec3(.9999)));
}
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);
 p.y=textureSize(paint,0).y-1-p.y;
 vec4 m=cell(p);
 float grain=fract(sin(dot(vec2(p),vec2(43.718,21.355)))*43758.5453);
 vec3 plate=vec3(.935)+(grain-.5)*.015;
 // Short soft contact shadow, extending towards the lower left.
 float blocker=.42*cell(p+ivec2(2,-1)).r+.32*cell(p+ivec2(5,-2)).r+
               .19*cell(p+ivec2(9,-4)).r+.07*cell(p+ivec2(14,-6)).r;
 plate*=1.-.23*(1.-exp(-1.6*blocker));
 // Trace a short oblique view ray back to the free surface. Mixing
 // pigment mass on interpolation keeps a dry neighbour from tinting the rim.
 if(max(m.r,cell(p+ivec2(0,3)).r)<.003){outputColor=vec4(plate,1.);return;}
 float offset=min(8.,.56*surface(max(m.r,cell(p+ivec2(0,3)).r)));
 for(int i=0;i<2;i++)offset=min(8.,.56*surface(heightAt(p,offset)));
 ivec2 q=p+ivec2(0,int(floor(offset))); float f=fract(offset);
 vec4 a=cell(q), b=cell(q+ivec2(0,1));
 m.r=mix(a.r,b.r,f);
 m.gba=mix(a.gba*a.r,b.gba*b.r,f)/max(.000001,m.r);
 ivec2 limit=textureSize(paint,0)-1;
 vec4 g0=texelFetch(geometry,min(q,limit),0);
 vec4 geom=mix(g0,texelFetch(geometry,min(q+ivec2(0,1),limit),0),f);
 vec2 slope=geom.xy;
 vec3 n=normalize(vec3(slope,1.));
 vec3 view=normalize(vec3(0.,.28,1.));
 vec3 ray=reflect(-view,n);
 vec2 pos=(vec2(p)-vec2(textureSize(paint,0))*.5)/680.;
 vec2 hit=pos*.52+ray.xy/max(.045,ray.z);
 vec2 sources=texture(studio,.5+hit/${2 * LIGHT_EXTENT}).rg;
 float env=exp2(mix(sources.x,sources.y,geom.z)*${LIGHT_STOPS}.0)-1.;
 float nv=clamp(dot(n,view),0.,1.);
 float fresnel=.041+.959*pow(1.-nv,5.);
 float nl=dot(n,normalize(vec3(.66,-.64,.48)));
 float illumination=.755+.66*max(nl,0.);
 vec3 ks=max(m.gba,vec3(0.));
 vec3 pigment=1./(1.+ks+sqrt(ks*(ks+2.)));
 // Optical path through the tinted body lengthens on an oblique shoulder.
 vec3 film=backedPigment(pigment,plate,7.*m.r/max(.65,n.z));
 vec3 body=pow(toLinear(film),vec3(1.+.20*(1.-n.z)));
 vec3 lit=clamp(body*illumination*(1.-fresnel),0.,1.);
 vec3 radiance=mix(lit,vec3(1.),1.-exp(-fresnel*env));
 // Pixel coverage follows the local contact-line gradient on the plate.
 float aa=g0.w;
 float coverage=smoothstep(.115-aa,.115+aa,m.r);
 outputColor=vec4(mix(plate,toDisplay(radiance),coverage),1.);
}`
export function webglRenderer(canvas: HTMLCanvasElement, field: Field): Renderer {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    // Keep untouched pixels between frames when the dirty rectangle is scissored.
    preserveDrawingBuffer: true,
  })
  if (!gl) throw Error('WebGL 2 unavailable')
  const program = gl.createProgram()!
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(shader) || 'Shader compilation failed')
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error('Shader linking failed')
  gl.useProgram(program)
  const lamps = gl.createTexture()
  gl.activeTexture(gl.TEXTURE1)
  gl.bindTexture(gl.TEXTURE_2D, lamps)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RG8,
    LIGHT_SIZE,
    LIGHT_SIZE,
    0,
    gl.RG,
    gl.UNSIGNED_BYTE,
    lightPlane,
  )
  gl.uniform1i(gl.getUniformLocation(program, 'studio'), 1)
  const makeTexture = (unit: number) => {
    gl.activeTexture(unit)
    const texture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, W, H)
    return texture
  }
  const geometry = new Geometry()
  const slopes = makeTexture(gl.TEXTURE2)
  gl.uniform1i(gl.getUniformLocation(program, 'geometry'), 2)
  const texture = makeTexture(gl.TEXTURE0)
  gl.viewport(0, 0, W, H)
  gl.enable(gl.SCISSOR_TEST)
  gl.pixelStorei(gl.UNPACK_ROW_LENGTH, W)
  let initial = true
  return {
    draw() {
      const rect = field.takeDamage(initial)
      initial = false
      if (!rect) return
      gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, rect.left)
      gl.pixelStorei(gl.UNPACK_SKIP_ROWS, rect.top)
      const upload = (unit: number, buffer: Float32Array) => {
        gl.activeTexture(unit)
        gl.texSubImage2D(
          gl.TEXTURE_2D,
          0,
          rect.left,
          rect.top,
          rect.right - rect.left,
          rect.bottom - rect.top,
          gl.RGBA,
          gl.FLOAT,
          buffer,
        )
      }
      upload(gl.TEXTURE0, field.surface)
      upload(gl.TEXTURE2, geometry.update(field.surface, rect))
      gl.scissor(rect.left, H - rect.bottom, rect.right - rect.left, rect.bottom - rect.top)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    dispose() {
      gl.deleteTexture(slopes)
      gl.deleteTexture(lamps)
      gl.deleteTexture(texture)
      gl.deleteProgram(program)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
