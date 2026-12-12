// Mapzen Terrarium plates in Web Mercator degrees. One screen transform is
// shared by the engraved textures, displaced mesh and HTML annotations.
export const merc=lat=>-Math.asinh(Math.tan(lat*Math.PI/180))*180/Math.PI;
const plates=[
  {name:'overview',x:5.625,y:-56.25,w:61.875,h:56.25},
  {name:'relief',x:21.09375,y:-42.1875,w:22.5,h:22.5}
];
const vertex=`#version 300 es
in vec2 uv;
uniform sampler2D altitude;
uniform vec4 rect;
uniform float lift;
out vec2 st;
void main(){
  st=uv;
  vec2 p=rect.xy+uv*rect.zw;
  float z=texture(altitude,uv).r*lift;
  gl_Position=vec4(p.x*2.-1.,1.-2.*(p.y-z),.4-uv.y*.6,1.);
}`;
const fragment=`#version 300 es
precision highp float;
uniform sampler2D ink;
in vec2 st;
out vec4 color;
void main(){
  vec2 d=min(st,1.-st);
  color=vec4(texture(ink,st).rgb,smoothstep(0.,.024,min(d.x,d.y)));
}`;

function renderer(canvas){
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:false});
  if(!gl)return;
  const prog=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,src);gl.compileShader(shader);gl.attachShader(prog,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(prog);
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS))return;
  gl.useProgram(prog);
  const n=360, coords=[],indices=[];
  for(let y=0;y<=n;y++)for(let x=0;x<=n;x++){
    coords.push(x/n,y/n);
    const i=y*(n+1)+x;
    if(x<n&&y<n)indices.push(i,i+1,i+n+1,i+1,i+n+2,i+n+1);
  }
  for(const [target,buffer] of [[gl.ARRAY_BUFFER,new Float32Array(coords)],[gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(indices)]]){
    gl.bindBuffer(target,gl.createBuffer());gl.bufferData(target,buffer,gl.STATIC_DRAW);
  }
  const loc=gl.getAttribLocation(prog,'uv');
  gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
  const uniform=name=>gl.getUniformLocation(prog,name);
  const bounds=uniform('rect'),height=uniform('lift');
  gl.uniform1i(uniform('ink'),0);gl.uniform1i(uniform('altitude'),1);
  gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  gl.enable(gl.DEPTH_TEST);
  function upload(image){
    const tex=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    return tex;
  }
  return {
    upload,
    start(w,h){
      const ratio=Math.min(2,devicePixelRatio,2400/w);
      if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
        canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
      }
      gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT);
    },
    draw([ink,alt],rect,lift){
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,ink);
      gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,alt);
      gl.uniform4fv(bounds,rect);gl.uniform1f(height,lift);
      gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_INT,0);
    },
    dispose(){gl.getExtension('WEBGL_lose_context')?.loseContext()}
  };
}

export function terrain(root,refresh,signal){
  const canvas=document.createElement('canvas');
  canvas.setAttribute('aria-hidden','true');
  root.append(canvas);
  let gpu;
  const layers=plates.map(p=>{
    const image=new Image(),height=new Image();
    image.alt='';image.src=`assets/${p.name}.webp`;
    root.insertBefore(image,canvas);
    return {...p,image,height};
  });
  function fallback(){gpu=null;canvas.hidden=true;layers.forEach(p=>p.image.hidden=false)}
  canvas.addEventListener('webglcontextlost',fallback,{signal});
  signal.addEventListener('abort',()=>{gpu?.dispose();gpu=null});
  if(!matchMedia('(prefers-reduced-data: reduce)').matches){
    for(const p of layers)p.height.src=`assets/${p.name}-height.png`;
    Promise.all(layers.flatMap(p=>[p.image.decode(),p.height.decode()])).then(()=>{
      if(signal.aborted)return;
      gpu=renderer(canvas);
      if(!gpu)return;
      for(const p of layers){
        p.maps=[gpu.upload(p.image),gpu.upload(p.height)];
        p.image.hidden=true;
      }
      refresh();
    }).catch(fallback);
  }
  return (project,w,h,sx,sy,tilt)=>{
    gpu?.start(w,h);
    for(const p of layers){
      const [x,y]=project(p.x,p.y),width=p.w*sx,height=p.h*sy;
      p.image.style.transform=`translate(${x}px,${y}px) scale(${width/100},${height/100})`;
      if(x<=0&&y<=0&&x+width>=w&&y+height>=h&&p===layers[0]){
        const detail=layers[1], [l,t]=project(detail.x,detail.y);
        if(l<-detail.w*sx*.03&&t<-detail.h*sy*.03&&l+detail.w*sx*.97>w&&t+detail.h*sy*.97>h)continue;
      }
      gpu?.draw(p.maps,[x/w,y/h,width/w,height/h],Math.min(64,sx*.54)*tilt/h);
    }
  };
}
