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
// A finite meniscus turns the normal at the contact line even in a thin film.
float surface(ivec2 p){float h=cell(p).r; return .78*h+1.55*h/(.58+h);}
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);
 p.y=textureSize(paint,0).y-1-p.y;
 vec4 m=cell(p);
 float grain=fract(sin(dot(vec2(p),vec2(43.718,21.355)))*43758.5453);
 vec3 plate=vec3(.934,.921,.889)+(grain-.5)*.015;
 // The key light is on the right. A short penumbra anchors the thin film.
 float shadow=0.;
 for(int i=1;i<=7;i++){
   float h=cell(p+ivec2(i*2,-i/2)).r;
   shadow+=smoothstep(.035,float(i)*.23+.42,h)*(.056-.004*float(i));
 }
 plate*=1.-shadow;
 if(m.r<.003){outputColor=vec4(plate,1.);return;}
 vec2 grad=.25*vec2(surface(p+ivec2(2,0))-surface(p-ivec2(2,0)),
                     surface(p+ivec2(0,2))-surface(p-ivec2(0,2)));
 vec3 n=normalize(vec3(-1.9*grad,1.));
 vec3 ray=reflect(vec3(0.,0.,-1.),n);
 // Two finite studio panels in the reflected hemisphere. Their boundaries
 // move with the free surface, so level areas keep their body colour.
 vec2 panel=abs(vec2(ray.x-.49+.20*ray.y,ray.y+.22))/vec2(.14,.29);
 float key=1.-smoothstep(.70,1.21,length(vec2(max(panel.x,panel.y),.42*min(panel.x,panel.y))));
 vec2 strip=abs(vec2(ray.x+.19,ray.y+.40)) / vec2(.29,.061);
 float fill=1.-smoothstep(.52,1.4,max(strip.x,strip.y));
 vec2 sky=(ray.xy-vec2(.22,-.18))/vec2(.24,.37);
 float bounce=.11*exp(-dot(sky,sky));
 float spec=(.88*key+.45*fill+bounce*(1.-key)*(1.-fill))*smoothstep(.0,.45,ray.z);
 float diffuse=dot(n,normalize(vec3(.72,-.35,.75)));
 vec3 ks=max(m.gba,vec3(0.));
 vec3 pigment=1./(1.+ks+sqrt(ks*(ks+2.)));
 vec3 body=pigment*(.77+.30*diffuse)*(1.-.032*smoothstep(.4,5.,m.r));
 body*=.89+.11*smoothstep(.14,1.65,m.r);
 vec3 color=mix(body,vec3(1.,.995,.98),spec);
 float coverage=smoothstep(.03,.24,m.r)*(.94+.06*smoothstep(.15,1.,m.r));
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
