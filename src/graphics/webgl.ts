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
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);
 p.y=textureSize(paint,0).y-1-p.y;
 vec4 m=cell(p);
 float grain=fract(sin(dot(vec2(p),vec2(43.718,21.355)))*43758.5453);
 vec3 plate=vec3(.934,.921,.889)+(grain-.5)*.015;
 // Several offsets approximate the penumbra of a broad studio light.
 float shadow=0.;
 for(int i=1;i<=8;i++){
   float blocker=cell(p-ivec2((i+1)/2,i)).r;
   shadow+=smoothstep(float(i)*.14,float(i)*.14+2.,blocker)*.030;
 }
 plate*=1.-shadow;
 if(m.r<.003){outputColor=vec4(plate,1.);return;}
 // Average slopes over a short footprint, preserving soft shoulders on a dab.
 vec2 gradient=vec2(cell(p+ivec2(2,0)).r-cell(p-ivec2(2,0)).r,
                    cell(p+ivec2(0,2)).r-cell(p-ivec2(0,2)).r)*.25;
 vec3 n=normalize(vec3(-gradient*1.65,1.));
 vec3 light=normalize(vec3(-.60,-.72,.77));
 float diffuse=max(0.,dot(n,light));
 vec3 halfVector=normalize(light+vec3(0.,0.,1.));
 float wetness=smoothstep(.3,4.,m.r);
 float facing=max(0.,dot(n,halfVector));
 float sheen=.025*pow(facing,6.)+.10*wetness*pow(facing,18.);
 vec3 ks=max(m.gba,vec3(0.));
 vec3 pigment=1./(1.+ks+sqrt(ks*(ks+2.)));
 vec3 color=pigment*(.59+.49*diffuse)+vec3(1.,.97,.92)*sheen+(grain-.5)*.005;
 float coverage=1.-exp(-1.85*m.r);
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
