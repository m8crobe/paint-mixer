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
 float shadow=0.;
 for(int i=1;i<=8;i++){
   float h=cell(p-ivec2(i/2,i)).r;
   shadow=max(shadow,clamp((h-float(i)*.49)*.052,0.,.28));
 }
 plate*=1.-shadow;
 if(m.r<.025){outputColor=vec4(plate,1.);return;}
 float gx=(cell(p+ivec2(1,0)).r-cell(p-ivec2(1,0)).r)*.71;
 float gy=(cell(p+ivec2(0,1)).r-cell(p-ivec2(0,1)).r)*.71;
 vec3 n=normalize(vec3(-gx,-gy,1.)),light=normalize(vec3(-.52,-.77,.91));
 float diffuse=max(0.,dot(n,light));
 vec3 halfVector=normalize(light+vec3(.10,-.1,1.));
 float gloss=pow(max(0.,dot(n,halfVector)),21.);
 vec3 ks=max(m.gba,vec3(0.));
 vec3 pigment=1./(1.+ks+sqrt(ks*(ks+2.)));
 vec3 color=pigment*(.73+.34*diffuse)+vec3(.24,.225,.215)*gloss+(grain-.5)*.012;
 float coverage=smoothstep(.025,.37,m.r);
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
