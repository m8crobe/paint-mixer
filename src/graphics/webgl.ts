import { Field, W, H } from './field'
import type { Renderer } from './canvas'

const vertex = `#version 300 es
void main() {
 vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
 gl_Position=vec4(p*2.-1.,0.,1.);
}`
const fragment = `#version 300 es
precision highp float;
uniform highp sampler2D paint;
out vec4 outputColor;
vec4 cell(ivec2 p){return texelFetch(paint,clamp(p,ivec2(0),textureSize(paint,0)-1),0);}
// Visible surface height compresses tall banks and rounds the wet contact line.
float surface(ivec2 p){
 float h=cell(p).r;
 return .82*h/(1.+.065*h)+3.5*h/(.8+h);
}
vec2 slopeAt(ivec2 p){
 vec2 axes=vec2(surface(p-ivec2(6,0))-surface(p+ivec2(6,0)),
                surface(p-ivec2(0,6))-surface(p+ivec2(0,6)))/12.;
 float nw=surface(p+ivec2(-4,-4)), ne=surface(p+ivec2(4,-4));
 float sw=surface(p+ivec2(-4,4)), se=surface(p+ivec2(4,4));
 return 2.0*mix(axes,vec2(nw+sw-ne-se,nw+ne-sw-se)/16.,.5);
}
// A curved strip light occupies a short arc in reflected-direction space.
// In a top view, slope = reflectedRay.xy / (1 + reflectedRay.z).
float stripLight(float radius,float facing,float center,float width,float cutoff){
 float ends=smoothstep(cutoff,.96,facing);
 float distanceToStrip=abs(radius-center)/(width*(.18+.82*ends));
 return ends*(1.-smoothstep(.20,1.22,distanceToStrip));
}
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);
 p.y=textureSize(paint,0).y-1-p.y;
 vec4 m=cell(p);
 float grain=fract(sin(dot(vec2(p),vec2(43.718,21.355)))*43758.5453);
 vec3 plate=vec3(.934,.921,.889)+(grain-.5)*.015;
 float shadow=.068*smoothstep(.04,1.1,cell(p+ivec2(3,-1)).r)
             +.041*smoothstep(.12,2.,cell(p+ivec2(7,-2)).r);
 plate*=1.-shadow;
 if(m.r<.003){outputColor=vec4(plate,1.);return;}
 vec2 slope=slopeAt(p);
 float radius=length(slope);
 vec2 direction=slope/max(radius,.0001);
 float facing=dot(direction,vec2(.66,-.7513));
 float key=stripLight(radius,facing,.21+.043*direction.x,.143,.10);
 float rim=stripLight(radius,-facing,.345,.082,.39);
 float spec=.995*key+.75*rim;
 vec3 ks=max(m.gba,vec3(0.));
 vec3 pigment=1./(1.+ks+sqrt(ks*(ks+2.)));
 float shade=1.+.054*clamp(radius*facing/.24,-1.,.55)-.135*smoothstep(.08,.74,radius)*(.68-.32*facing)
               -.052*(1.-smoothstep(.15,1.45,m.r));
 vec3 color=mix(pigment*shade,vec3(1.),spec);
 float coverage=smoothstep(.025,.30,m.r);
 outputColor=vec4(mix(plate,color,coverage),1.);
}`
export function webglRenderer(canvas: HTMLCanvasElement, field: Field): Renderer {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    preserveDrawingBuffer: false,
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
  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, W, H)
  gl.viewport(0, 0, W, H)
  gl.pixelStorei(gl.UNPACK_ROW_LENGTH, W)
  let initial = true
  return {
    draw() {
      const rect = field.takeDamage(initial)
      initial = false
      if (!rect) return
      gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, rect.left)
      gl.pixelStorei(gl.UNPACK_SKIP_ROWS, rect.top)
      gl.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        rect.left,
        rect.top,
        rect.right - rect.left,
        rect.bottom - rect.top,
        gl.RGBA,
        gl.FLOAT,
        field.data,
      )
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    dispose() {
      gl.deleteTexture(texture)
      gl.deleteProgram(program)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
