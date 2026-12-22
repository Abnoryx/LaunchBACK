// WebGL2 compositor: premultiplied RGBA16F buffers, perspective quads, AE blend modes,
// track mattes, masks, and the effects used by the reference projects as shader passes.

const VS = `#version 300 es
in vec4 aPos; in vec2 aUV; out vec2 vUV;
void main(){ gl_Position = aPos; vUV = aUV; }`;

const FS_HEAD = `#version 300 es
precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uTex; uniform vec2 uRes;`;


const NOISE = `float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
  float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
    return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p, int oct, float gain, float lac){ float s = 0.0, a = 0.5, n = 0.0;
    for (int i = 0; i < 8; i++){ if (i >= oct) break; s += a*vnoise(p); n += a; p = p*lac + 17.1; a *= gain; } return s/n; }`;

const SHADERS = {
  copy: `${FS_HEAD} void main(){ o = texture(uTex, vUV); }`,
  // --- effects added for the Sells project (Route A step 2) ---
  ramp: `${FS_HEAD} uniform vec2 uS, uE; uniform vec4 uA, uB; uniform float uRad, uBlend; void main(){ vec2 p = vUV*uRes; vec4 src = texture(uTex, vUV);
    float k = uRad > 0.5 ? clamp(length(p-uS)/max(length(uE-uS),1e-3), 0.0, 1.0) : clamp(dot(p-uS, uE-uS)/max(dot(uE-uS,uE-uS),1e-3), 0.0, 1.0);
    vec3 c = mix(uA.rgb, uB.rgb, k); o = vec4(mix(c*src.a, src.rgb, uBlend), src.a); }`,
  fractal: `${FS_HEAD} ${NOISE} uniform vec2 uOff; uniform float uScale, uContrast, uBright, uEvo, uOp; uniform int uOct, uTurb, uInv; void main(){
    vec4 src = texture(uTex, vUV); vec2 p = (vUV*uRes - uOff)/uScale + vec2(uEvo*0.37, uEvo*0.21);
    float n = fbm(p, uOct, 0.7, 1.8); if (uTurb == 1) n = abs(n*2.0-1.0);
    n = (n - 0.5)*uContrast + 0.5 + uBright; n = clamp(n, 0.0, 1.0); if (uInv == 1) n = 1.0 - n;
    o = vec4(mix(src.rgb, vec3(n)*src.a, uOp), src.a); }`,
  findedges: `${FS_HEAD} uniform float uInv, uBlend; void main(){ vec2 d = 1.0/uRes; vec4 src = texture(uTex, vUV);
    vec3 gx = -texture(uTex, vUV+vec2(-d.x, d.y)).rgb - 2.0*texture(uTex, vUV+vec2(-d.x,0)).rgb - texture(uTex, vUV-d).rgb
             + texture(uTex, vUV+d).rgb + 2.0*texture(uTex, vUV+vec2(d.x,0)).rgb + texture(uTex, vUV+vec2(d.x,-d.y)).rgb;
    vec3 gy = -texture(uTex, vUV-d).rgb - 2.0*texture(uTex, vUV+vec2(0,-d.y)).rgb - texture(uTex, vUV+vec2(d.x,-d.y)).rgb
             + texture(uTex, vUV+vec2(-d.x,d.y)).rgb + 2.0*texture(uTex, vUV+vec2(0,d.y)).rgb + texture(uTex, vUV+d).rgb;
    vec3 e = clamp(sqrt(gx*gx+gy*gy), 0.0, 1.0); vec3 c = uInv > 0.5 ? e : 1.0 - e;
    o = vec4(mix(c*src.a, src.rgb, uBlend), src.a); }`,
  spinblur: `${FS_HEAD} uniform vec2 uC; uniform float uAng, uZoom; uniform int uN; void main(){ vec2 p = vUV*uRes - uC; vec4 s = vec4(0.0);
    for (int i = 0; i < 64; i++){ if (i >= uN) break; float f = float(i)/float(uN-1) - 0.5; float a = f*uAng; vec2 q = mat2(cos(a), -sin(a), sin(a), cos(a))*p*(1.0+f*uZoom);
      s += texture(uTex, (q+uC)/uRes); } o = s/float(uN); }`,
  dirblur: `${FS_HEAD} uniform vec2 uDir; uniform int uN; void main(){ vec4 s = vec4(0.0);
    for (int i = 0; i < 64; i++){ if (i >= uN) break; float f = float(i)/float(uN-1) - 0.5; s += texture(uTex, vUV + uDir*f/uRes); } o = s/float(uN); }`,
  roughen: `${FS_HEAD} ${NOISE} uniform sampler2D uBlur; uniform float uScale, uSharp, uEvo, uStr; uniform vec2 uOff; void main(){
    vec4 src = texture(uTex, vUV); float b = texture(uBlur, vUV).a; vec2 p = (vUV*uRes - uOff)/uScale + uEvo;
    if (uStr != 0.0) p /= uStr > 0.0 ? vec2(1.0 + 9.0*uStr, 1.0) : vec2(1.0, 1.0 - 9.0*uStr);   // Stretch: streaks along x (+) or y (-)
    float n = fbm(p, 2, 0.5, 2.0) - 0.5; float a = clamp((b - 0.5 + n*0.9)*(4.0*uSharp) + 0.5, 0.0, 1.0);
    o = src.a > 0.0 ? src * (a*min(1.0, b*2.0)) / max(src.a, 1e-4) * src.a : vec4(0.0); }`,
  turbdisp: `${FS_HEAD} ${NOISE} uniform float uAmt, uSize, uEvo; uniform vec2 uOff; uniform int uOct; void main(){
    vec2 p = (vUV*uRes - uOff)/uSize + uEvo; vec2 d = vec2(fbm(p, uOct, 0.5, 2.0), fbm(p+31.7, uOct, 0.5, 2.0)) - 0.5;
    o = texture(uTex, vUV + d*uAmt/uRes); }`,
  dispmap: `${FS_HEAD} uniform sampler2D uMap; uniform vec2 uAmt; void main(){ vec3 m = texture(uMap, vUV).rgb;
    float l = dot(m, vec3(0.299, 0.587, 0.114)) - 0.5; o = texture(uTex, vUV + vec2(l*2.0*uAmt.x, -l*2.0*uAmt.y)/uRes); }`,
  noisehls: `${FS_HEAD} uniform float uL, uPh, uGrain; void main(){ vec4 c = texture(uTex, vUV);
    vec2 q = floor(vUV*uRes/uGrain); float n = fract(sin(dot(q + uPh*7.13, vec2(12.9898, 78.233)))*43758.5453) - 0.5;
    o = vec4(clamp(c.rgb + n*uL*c.a, 0.0, 1.0), c.a); }`,
  bright: `${FS_HEAD} uniform float uT; void main(){ vec4 c = texture(uTex, vUV); float l = dot(c.rgb, vec3(0.299,0.587,0.114));
    o = c * smoothstep(uT - 0.05, uT + 0.05, l); }`,
  mapmix: `${FS_HEAD} uniform sampler2D uB, uMap; uniform int uInv; void main(){ vec4 m = texture(uMap, vUV);
    float k = clamp(dot(m.rgb, vec3(0.299,0.587,0.114))/max(m.a,1e-4), 0.0, 1.0) * m.a; if (uInv == 1) k = 1.0 - k;
    o = mix(texture(uTex, vUV), texture(uB, vUV), k); }`,   // Compound Blur: sharp -> max blur by the map layer's luma
  lumamix: `${FS_HEAD} uniform sampler2D uB; void main(){ vec4 a = texture(uTex, vUV), b = texture(uB, vUV);
    float k = clamp(dot(a.rgb, vec3(0.299,0.587,0.114))/max(a.a,1e-4), 0.0, 1.0); o = mix(a, b, k); }`,
  fourcolor: `${FS_HEAD} uniform vec2 uP0, uP1, uP2, uP3; uniform vec4 uC0, uC1, uC2, uC3; uniform float uPow, uK; void main(){
    // 4-Color Gradient: inverse-distance blend of four colour points; uK = effect opacity, gradient replaces the layer's colour (blend mode None)
    vec2 p = vUV*uRes; vec4 src = texture(uTex, vUV);
    float w0 = 1.0/pow(max(length(p-uP0),1.0),uPow), w1 = 1.0/pow(max(length(p-uP1),1.0),uPow), w2 = 1.0/pow(max(length(p-uP2),1.0),uPow), w3 = 1.0/pow(max(length(p-uP3),1.0),uPow);
    vec3 c = (uC0.rgb*w0 + uC1.rgb*w1 + uC2.rgb*w2 + uC3.rgb*w3)/(w0+w1+w2+w3);
    o = vec4(mix(src.rgb, c*src.a, uK), src.a); }`,
  optics: `${FS_HEAD} uniform vec2 uC; uniform float uR, uTh; void main(){
    // Optics Compensation (not reversed): barrel bulge with unit scale at the centre: source radius = tan(r*th)/th, r in units
    // of the FOV half-extent uR; samples past the layer edge clamp to it (the reel shows no empty corners)
    vec2 d = vUV*uRes - uC; float r = length(d)/uR; float rs = r < 1e-4 ? r : tan(min(r*uTh, 1.55))/uTh;
    vec2 q = clamp((uC + d*(r < 1e-4 ? 1.0 : rs/r))/uRes, vec2(0.0), vec2(1.0));
    o = texture(uTex, q); }`,
  grid: `${FS_HEAD} uniform vec2 uA; uniform vec2 uCell; uniform float uB; uniform vec4 uCol; uniform float uK; uniform int uOnly; void main(){
    // Grid effect: lines of width uB px every uCell px from anchor uA; uOnly = blending mode None (lines replace the layer), else Normal over it
    vec2 p = vUV*uRes - uA; vec2 m = mod(p + 0.5*uB, uCell); float on = (m.x < uB || m.y < uB) ? 1.0 : 0.0;
    vec4 src = texture(uTex, vUV); float a = on*uCol.a*uK;
    o = uOnly == 1 ? vec4(uCol.rgb*a, a) : vec4(mix(src.rgb, uCol.rgb*src.a, a), max(src.a, a)); }`,
  cylinder: `${FS_HEAD} uniform mat3 uR; uniform float uRad; uniform vec2 uSize; void main(){
    // orthographic view of the layer wrapped round a vertical cylinder (circumference = layer width), rotated by uR
    vec2 p = vUV*uRes - uRes*0.5; vec3 ro = uR * vec3(p, -4000.0), rd = uR * vec3(0.0, 0.0, 1.0);
    float A = rd.x*rd.x + rd.z*rd.z, B = 2.0*(ro.x*rd.x + ro.z*rd.z), C = ro.x*ro.x + ro.z*ro.z - uRad*uRad, D = B*B - 4.0*A*C;
    o = vec4(0.0); if (D < 0.0 || A < 1e-6) return;
    for (int s = 0; s < 2; s++){ float t = (-B + (s == 0 ? -1.0 : 1.0)*sqrt(D))/(2.0*A); vec3 h = ro + rd*t;
      float u = atan(h.x, -h.z)/6.2831853 + 0.5; vec2 uv = vec2(u, (h.y + uSize.y*0.5)/uSize.y);
      if (uv.y < 0.0 || uv.y > 1.0) continue; vec4 c = texture(uTex, uv); o = o + c*(1.0 - o.a); } }`,
  pageturn: `${FS_HEAD} uniform vec2 uF; uniform vec2 uN; uniform vec4 uPaper; uniform float uBackOp, uSelf; void main(){
    // flat fold: everything past the fold line (along uN) folds back over the page; the flap shows the paper colour
    vec2 p = vUV*uRes; float d = dot(p - uF, uN); vec4 src = texture(uTex, vUV);
    vec2 q = p - 2.0*d*uN; vec4 back = texture(uTex, q/uRes);
    bool flap = d < 0.0 && back.a > 0.0 && all(greaterThanEqual(q, vec2(0.0))) && all(lessThanEqual(q, uRes));
    vec4 front = d < 0.0 ? src : vec4(0.0);
    if (flap) { vec4 b = mix(vec4(uPaper.rgb, 1.0)*back.a, back, uSelf)*uBackOp; o = b + front*(1.0 - b.a); } else o = front; }`,
  twirl: `${FS_HEAD} uniform vec2 uC; uniform float uAng, uR; void main(){ vec2 p = vUV*uRes - uC; float d = length(p), k = 1.0 - d/uR;
    float a = k > 0.0 ? uAng*k : 0.0; o = texture(uTex, (mat2(cos(a), sin(a), -sin(a), cos(a))*p + uC)/uRes); }`,
  noisergb: `${FS_HEAD} uniform float uAmt, uPh, uColor, uClip; void main(){ vec4 c = texture(uTex, vUV); vec2 q = floor(vUV*uRes);
    vec3 n = fract(sin(vec3(dot(q + uPh*7.13, vec2(12.9898, 78.233)), dot(q + uPh*3.71, vec2(39.346, 11.135)), dot(q + uPh*5.27, vec2(73.156, 52.235))))*43758.5453) - 0.5;
    if (uColor < 0.5) n = vec3(n.x); vec3 r = c.rgb + n*uAmt*c.a; o = vec4(uClip > 0.5 ? clamp(r, 0.0, c.a) : r, c.a); }`,
  // Scatter (approx): each pixel reads a random neighbour up to +-uAmt/2 px away (uAx masks the axes: Grain), new pattern per uPh
  scatter: `${FS_HEAD} uniform float uAmt, uPh; uniform vec2 uAx; void main(){ vec2 q = floor(vUV*uRes);
    vec2 r = fract(sin(vec2(dot(q + uPh*7.13, vec2(12.9898, 78.233)), dot(q + uPh*3.71, vec2(39.346, 11.135))))*43758.5453) - 0.5;
    o = texture(uTex, vUV + r*uAx*uAmt/uRes); }`,
  jaws: `${FS_HEAD} uniform vec2 uC, uN, uT; uniform float uS, uAmp, uPer, uSharp; void main(){
    // CC Jaws: the layer splits along a toothed line through uC (tangent uT, normal uN); halves slide apart by uS
    vec2 p = vUV*uRes - uC; float x = dot(p, uT), y = dot(p, uN); float ph = fract(x/uPer);
    float tri = uSharp > 0.5 ? abs(ph*2.0 - 1.0)*2.0 - 1.0 : cos(ph*6.2831853); float e = uAmp*tri;
    float ya = y + uS, yb = y - uS; vec4 c = vec4(0.0);
    if (ya < e) c = texture(uTex, (uC + x*uT + ya*uN)/uRes); else if (yb > e) c = texture(uTex, (uC + x*uT + yb*uN)/uRes);
    o = c; }`,
  keylight: `${FS_HEAD} uniform vec3 uSc; uniform int uP; uniform float uAvg; void main(){ vec4 c = texture(uTex, vUV); vec3 r = c.a > 0.0 ? c.rgb/c.a : vec3(0.0);
    // screen matte = how far the dominant screen channel exceeds the other two, relative to the screen colour; despill clamps it
    float sp = uP==0 ? uSc.r : uP==1 ? uSc.g : uSc.b, so = uP==0 ? max(uSc.g,uSc.b) : uP==1 ? max(uSc.r,uSc.b) : max(uSc.r,uSc.g);
    float cp = uP==0 ? r.r : uP==1 ? r.g : r.b, co = uP==0 ? max(r.g,r.b) : uP==1 ? max(r.r,r.b) : max(r.r,r.g);
    float m = clamp(1.15*(cp - co)/max(sp - so, 1e-3), 0.0, 1.0), a = c.a*(1.0 - m);   // 1.15: the JPEG frame cache leaves ~5-10% residual matte on a pure screen (brands s01 fish box)
    // uAvg 1 = Keylight at Screen Balance 50: despill to the mean of the other two channels, not the larger (yellow turns orange; measured on joker's sun, star, moon)
    co = mix(co, (r.r+r.g+r.b-cp)*0.5, uAvg);
    if (uP==0) r.r = min(r.r, co); else if (uP==1) r.g = min(r.g, co); else r.b = min(r.b, co);
    o = vec4(r*a, a); }`,
  cornerpin: `${FS_HEAD} uniform mat3 uH; uniform vec2 uSz, uOff; void main(){ vec3 q = uH*vec3(vUV*uRes, 1.0); vec2 uv = q.xy/q.z;
    o = (q.z <= 0.0 || uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) ? vec4(0.0) : texture(uTex, (uv*uSz + uOff)/uRes); }`,
  led: `${FS_HEAD} uniform vec2 uCell; uniform float uGap, uBr, uMix; void main(){ vec4 c = texture(uTex, vUV); vec2 p = vUV*uRes, cell = floor(p/uCell);
    vec4 s = texture(uTex, (cell + 0.5)*uCell/uRes); vec2 f = fract(p/uCell); float on = step(uGap*0.5, f.x)*step(f.x, 1.0-uGap*0.5)*step(uGap*0.5, f.y)*step(f.y, 1.0-uGap*0.5);
    o = mix(vec4(min(s.rgb*uBr*on, vec3(s.a)), s.a), c, uMix); }`,
  bezwarp: `${FS_HEAD} uniform vec2 uP0, uP1, uP2, uP3, uQ0, uQs; void main(){
    // inverse bilinear: output pixel -> (u,v) in the source rect whose corners moved to P0 (TL) P1 (TR) P2 (BR) P3 (BL)
    vec2 p = vUV*uRes, e = uP1-uP0, f = uP3-uP0, g = uP0-uP1+uP2-uP3, h = p-uP0;
    float k2 = g.x*f.y - g.y*f.x, k1 = e.x*f.y - e.y*f.x + h.x*g.y - h.y*g.x, k0 = h.x*e.y - h.y*e.x, v;
    if (abs(k2) < 1e-4) v = -k0/k1; else { float w = k1*k1 - 4.0*k0*k2; if (w < 0.0) { o = vec4(0.0); return; } v = (-k1 - sqrt(w))/(2.0*k2); if (v < 0.0 || v > 1.0) v = (-k1 + sqrt(w))/(2.0*k2); }
    float u = abs(e.x + g.x*v) > abs(e.y + g.y*v) ? (h.x - f.x*v)/(e.x + g.x*v) : (h.y - f.y*v)/(e.y + g.y*v);
    o = (u < 0.0 || u > 1.0 || v < 0.0 || v > 1.0) ? vec4(0.0) : texture(uTex, (uQ0 + vec2(u, v)*uQs)/uRes); }`,

  // Layer composite: src texture * opacity * matte * mask, blended over dst copy with an AE blend mode.
  layer: `${FS_HEAD}
  uniform sampler2D uDst, uMatte, uMask; uniform float uOpacity; uniform int uMode, uMatteMode, uHasMask;
  vec3 ov(vec3 a, vec3 b){ return mix(2.0*a*b, 1.0-2.0*(1.0-a)*(1.0-b), step(0.5,a)); }
  vec3 sl(vec3 b, vec3 s){ // soft light (b = backdrop, s = source)
    vec3 d = mix(sqrt(b), ((16.0*b-12.0)*b+4.0)*b, step(b, vec3(0.25)));
    return mix(b - (1.0-2.0*s)*b*(1.0-b), b + (2.0*s-1.0)*(d-b), step(0.5, s)); }
  void main(){
    vec4 s = texture(uTex, vUV) * uOpacity;
    vec2 sc = gl_FragCoord.xy / uRes;
    if (uMatteMode != 0) { vec4 m = texture(uMatte, sc);
      float k = uMatteMode==1 ? m.a : uMatteMode==2 ? 1.0-m.a : uMatteMode==3 ? dot(m.rgb,vec3(.2126,.7152,.0722)) : 1.0-dot(m.rgb,vec3(.2126,.7152,.0722));
      s *= k; }
    if (uHasMask == 1) s *= texture(uMask, vUV).a;
    vec4 d = texture(uDst, sc);
    if (uMode == 10) { o = s; return; }
    if (uMode == 0) { o = s + d*(1.0-s.a); return; }
    vec3 sc3 = s.a > 0.0 ? s.rgb/s.a : vec3(0.0), dc3 = d.a > 0.0 ? d.rgb/d.a : vec3(0.0);
    vec3 b;
    if (uMode == 1) b = sc3*dc3;                       // multiply
    else if (uMode == 2) b = 1.0-(1.0-sc3)*(1.0-dc3);  // screen
    else if (uMode == 3) b = ov(dc3, sc3);             // overlay
    else if (uMode == 4) b = sl(dc3, sc3);             // soft light
    else if (uMode == 5) b = min(sc3+dc3, 1.0);        // add
    else if (uMode == 6) b = abs(dc3-sc3);             // difference
    else if (uMode == 7) b = sc3+dc3-2.0*sc3*dc3;      // exclusion
    else if (uMode == 8) b = ov(sc3, dc3);             // hard light
    else if (uMode == 12) b = max(sc3+dc3-1.0, 0.0);   // linear burn
    else if (uMode == 13) b = mix(1.0-min((1.0-dc3)/max(sc3,1e-4), 1.0), vec3(1.0), step(1.0-1e-4, dc3)); // (classic) color burn
    else if (uMode == 14) b = max(sc3, dc3);           // lighten
    else if (uMode == 15) b = dot(sc3,vec3(.2126,.7152,.0722)) > dot(dc3,vec3(.2126,.7152,.0722)) ? sc3 : dc3; // lighter color
    else if (uMode == 16) b = min(dc3/max(1.0-sc3, 1e-4), 1.0); // (classic) color dodge
    else if (uMode == 17) b = min(sc3, dc3);           // darken
    else if (uMode == 18) b = mix(min(dc3, 2.0*sc3), max(dc3, 2.0*sc3-1.0), step(vec3(0.5), sc3)); // pin light
    else if (uMode == 19) b = clamp(dc3 + 2.0*sc3 - 1.0, 0.0, 1.0); // linear light
    else if (uMode == 20) b = mix(1.0-min((1.0-dc3)/max(2.0*sc3, 1e-4), 1.0), min(dc3/max(2.0*(1.0-sc3), 1e-4), 1.0), step(vec3(0.5), sc3)); // vivid light
    else b = sc3;
    vec3 rgb = (1.0-d.a)*s.rgb + (1.0-s.a)*d.rgb + s.a*d.a*b;
    if (uMode == 9) { o = d * s.a; return; }           // stencil alpha
    o = vec4(rgb, s.a + d.a*(1.0-s.a));
  }`,
  blur: `${FS_HEAD} uniform vec2 uDir; uniform float uSigma;
  void main(){ float s = max(uSigma, 0.01); int r = int(min(ceil(s*3.0), 24.0));
    vec4 acc = vec4(0.0); float w = 0.0;
    for (int i=-24;i<=24;i++){ if (i<-r||i>r) continue; float g = exp(-0.5*float(i*i)/(s*s));
      acc += texture(uTex, vUV + uDir*float(i)/uRes) * g; w += g; }
    o = acc / w; }`,
  minimax: `${FS_HEAD} uniform vec2 uDir; uniform float uRad; uniform int uMax;
  void main(){ int r = int(min(uRad, 120.0)); vec4 m = texture(uTex, vUV);
    for (int i=-120;i<=120;i++){ if (i<-r||i>r) continue; vec4 c = texture(uTex, vUV + uDir*float(i)/uRes);
      m = uMax==1 ? max(m,c) : min(m,c); } o = m; }`,
  // colour ops on premultiplied input
  color: `${FS_HEAD}
  uniform int uOp; uniform vec4 uA, uB, uC, uD, uE; uniform float uK; uniform sampler2D uLut;
  void main(){ vec4 c = texture(uTex, vUV); float a = c.a; vec3 rgb = a > 0.0 ? c.rgb/a : vec3(0.0);
    if (uOp == 14) { // Levels per channel (r,g,b,a): uA input black, uB input white, uC gamma, uD output black, uE output white
      vec4 x = vec4(rgb, a); vec4 v = pow(clamp((x - uA)/max(uB - uA, vec4(1e-5)), 0.0, 1.0), 1.0/max(uC, vec4(1e-3))); x = uD + v*(uE - uD);
      rgb = x.rgb; a = clamp(x.a, 0.0, 1.0); }
    if (uOp == 1) rgb = mix(rgb, uA.rgb, uK);                                     // fill
    else if (uOp == 2) { float l = dot(rgb, vec3(.2126,.7152,.0722)); rgb = mix(rgb, mix(uA.rgb, uB.rgb, l), uK); } // tint
    else if (uOp == 3) { rgb = pow(max(rgb*exp2(uA.x) + uA.y, 0.0), vec3(1.0/max(uA.z,0.01))); }               // exposure
    else if (uOp == 4) { rgb = vec3(texture(uLut, vec2(rgb.r,.5)).r, texture(uLut, vec2(rgb.g,.5)).g, texture(uLut, vec2(rgb.b,.5)).b); } // curves
    else if (uOp == 5) { float l = dot(rgb, vec3(.2126,.7152,.0722)); rgb = vec3(step(uK, l)); }                 // threshold
    else if (uOp == 6) { rgb = 1.0 - rgb; }
    else if (uOp == 23) { float d = length(vUV*uRes - 0.5*uRes) / length(0.5*uRes); rgb *= pow(max(1.0 - uA.x*smoothstep(uA.y, uA.z, d), 0.0), 1.0/2.2); } // MB Looks Lens Vignette (fitted): linear x (1 - strength*smoothstep(r0,r1,r)), r = 1 at the corners
    else if (uOp == 22) { float l = clamp(dot(rgb, vec3(.2126,.7152,.0722)),0.0,1.0); vec3 t = l < uD.x ? mix(uA.rgb, uB.rgb, smoothstep(0.0, uD.x, l)) : l < uD.y ? mix(uB.rgb, uC.rgb, smoothstep(uD.x, uD.y, l)) : mix(uC.rgb, vec3(uA.w, uB.w, uC.w), smoothstep(uD.y, 1.0, l)); rgb = mix(rgb, t, uK); } // S_QuadTone: Color0..2 in uA..uC (rgb), Color3 packed in their .w, breakpoints in uD.xy
    else if (uOp == 20) { float l = clamp(dot(rgb, vec3(.2126,.7152,.0722)),0.0,1.0); vec3 t = l < 0.5 ? mix(uC.rgb, uB.rgb, l*2.0) : mix(uB.rgb, uA.rgb, l*2.0-1.0); rgb = mix(rgb, t, uK); } // tritone: uC shadows, uB midtones, uA highlights
    else if (uOp == 21) { // venetian blinds: stripes of width uB.x px across direction uA.z deg; uK = completion 0..1 (share of each stripe hidden), uB.y = feather px
      vec2 p = vUV*uRes; float an = radians(uA.z); vec2 d = vec2(sin(an), -cos(an)); float u = fract(dot(p, d) / max(uB.x, 1e-3));
      float f = uB.y / max(uB.x, 1e-3); a *= uK <= 0.0 ? 1.0 : uK >= 1.0 ? 0.0 : smoothstep(uK - f*0.5, uK + f*0.5 + 1e-4, u); }                                                                       // invert
    else if (uOp == 7) { vec2 p = vUV*uRes; vec2 d = uB.xy-uA.xy; float f = clamp(dot(p-uA.xy,d)/max(dot(d,d),1e-3),0.0,1.0); rgb *= mix(mix(vec3(uA.z), vec3(uA.w), f), vec3(1.0), 1.0-uK); } // gradient multiply: start value uA.z -> end value uA.w (S_Gradient, Combine=Multiply)
    else if (uOp == 8) { vec2 p = vUV*uRes - uA.xy; float x = dot(p,p)/(uA.z*uA.z); rgb *= mix(1.0, 1.0/((1.0+x)*(1.0+x)), uA.w); } // vignette: cos^4 law, uA = centre px, focal px, amount
    else if (uOp == 9) { // dot halftone (AM, 45 deg): uK = cell px, uA = ink, uB = paper
      vec2 p = vUV*uRes; float c = 0.70710678; mat2 R = mat2(c,-c,c,c); vec2 q = R*p; vec2 cell = floor(q/uK)*uK + 0.5*uK;
      vec2 cp = transpose(R)*cell; vec4 s = texture(uTex, cp/uRes); float l = s.a > 0.0 ? dot(s.rgb/s.a, vec3(.2126,.7152,.0722)) : 1.0;
      float r = uK*0.5*1.414*sqrt(clamp(1.0-l,0.0,1.0)); float d = length(q-cell);
      float ink = 1.0 - smoothstep(r-0.75, r+0.75, d); rgb = mix(uB.rgb, uA.rgb, ink); }
    else if (uOp == 11) { // Extract key: uA = (black, white, black soft, white soft), uB.x = channel (1 luma, 2 R, 3 G, 4 B, 5 alpha)
      int ch = int(uB.x + 0.5);
      float l = ch == 2 ? rgb.r : ch == 3 ? rgb.g : ch == 4 ? rgb.b : ch == 5 ? a : dot(rgb, vec3(.2126,.7152,.0722));
      float k = smoothstep(uA.x - uA.z, uA.x + uA.z, l) * (1.0 - smoothstep(uA.y - uA.w, uA.y + uA.w, l));
      a *= k; }
    else if (uOp == 12) { // linear wipe: uA = (cx, cy, angle deg, half-extent), uK = completion 0..1, uB.x = feather px
      vec2 p = vUV*uRes; float an = radians(uA.z); vec2 d = vec2(sin(an), -cos(an));
      float u = (dot(p - uA.xy, d) + uA.w) / max(2.0*uA.w, 1e-3); float f = max(uB.x, 1e-3) / max(2.0*uA.w, 1e-3);
      a *= smoothstep(uK - f*0.5, uK + f*0.5, u * (1.0 + f) - f*0.5 + 1e-4) * step(1e-4, 1.0 - uK); }
    else if (uOp == 13) { // colour balance (HLS): uA = (hue deg, lightness -100..100, saturation -100..100)
      float mx = max(rgb.r, max(rgb.g, rgb.b)), mn = min(rgb.r, min(rgb.g, rgb.b)), l = (mx + mn) * 0.5, dl = mx - mn;
      float h = 0.0, sat = 0.0;
      if (dl > 1e-5) { sat = l > 0.5 ? dl / (2.0 - mx - mn) : dl / (mx + mn);
        h = mx == rgb.r ? (rgb.g - rgb.b) / dl + (rgb.g < rgb.b ? 6.0 : 0.0) : mx == rgb.g ? (rgb.b - rgb.r) / dl + 2.0 : (rgb.r - rgb.g) / dl + 4.0; h /= 6.0; }
      h = fract(h + uA.x / 360.0); sat = clamp(sat * (1.0 + uA.z / 100.0), 0.0, 1.0);
      l = uA.y >= 0.0 ? l + (1.0 - l) * uA.y / 100.0 : l * (1.0 + uA.y / 100.0);
      float q = l < 0.5 ? l * (1.0 + sat) : l + sat - l * sat, pp = 2.0 * l - q;
      vec3 t3 = fract(vec3(h + 1.0/3.0, h, h - 1.0/3.0)); vec3 c3;
      for (int i = 0; i < 3; i++) { float tt = t3[i]; c3[i] = tt < 1.0/6.0 ? pp + (q - pp) * 6.0 * tt : tt < 0.5 ? q : tt < 2.0/3.0 ? pp + (q - pp) * (2.0/3.0 - tt) * 6.0 : pp; }
      rgb = c3; }
    else if (uOp == 10) { // light sweep: band across direction uA.z (deg) centred at uA.xy (px), width uK, colour uB
      vec2 p = vUV*uRes; float an = radians(uA.z); vec2 n = vec2(cos(an), sin(an)); float d = abs(dot(p-uA.xy, n));
      float k = exp(-d*d/(2.0*uK*uK/9.0)); rgb = rgb + uB.rgb*k*uB.a; }
    o = vec4(rgb*a, a); }`,
  // drop shadow: uTex = blurred source alpha, uDst = original. Offset in px.
  shadow: `${FS_HEAD} uniform sampler2D uDst; uniform vec2 uOff; uniform vec4 uA; uniform float uK; uniform int uOnly;
  void main(){ float sa = texture(uTex, vUV - uOff/uRes).a * uK; vec4 sh = vec4(uA.rgb*sa, sa); vec4 src = texture(uDst, vUV);
    o = uOnly==1 ? sh : src + sh*(1.0-src.a); }`,
  // AE layer styles (Photoshop-style): uKind 0 drop shadow, 1 inner shadow, 2 inner glow (edge), 3 outer glow.
  // uB = the layer alpha blurred by the style size; uMode 1 normal, 5 multiply, 11 screen (others: normal).
  lstyle: `${FS_HEAD} uniform sampler2D uB; uniform vec2 uOff; uniform vec3 uC; uniform float uOp, uNoise, uSpread; uniform int uKind, uMode;
  void main(){ vec4 src = texture(uTex, vUV); float sa = src.a;
    float b = texture(uB, vUV - uOff/uRes).a; b = clamp(b / max(1.0 - uSpread, 0.01), 0.0, 1.0);
    float m = uKind == 0 ? b : uKind == 1 ? (1.0 - b) * sa : uKind == 2 ? (1.0 - b) * sa : b * (1.0 - sa);
    float n = fract(sin(dot(floor(vUV*uRes), vec2(12.9898, 78.233)))*43758.5453);
    m *= uOp * (1.0 - uNoise * n);
    if (uKind == 0 || uKind == 3) { // behind the layer: becomes part of it, the layer knocks it out
      vec3 c = uMode == 11 ? uC : uC; o = src + vec4(c*m, m)*(1.0 - sa); return; }
    vec3 s = sa > 0.0 ? src.rgb/sa : vec3(0.0);
    vec3 r = uMode == 5 ? mix(s, s*uC, m) : uMode == 11 ? mix(s, 1.0-(1.0-s)*(1.0-uC), m) : mix(s, uC, m);
    o = vec4(r*sa, sa); }`,
  // Sapphire TimeSlice approx: the earlier frame (uB) shows on the start side of the slice direction, fading to now
  tslice: `${FS_HEAD} uniform sampler2D uB; uniform vec2 uDir; uniform float uSoft; void main(){
    // one slice boundary through the centre, perpendicular to uDir: the start side shows the earlier frame
    float d = dot((vUV - 0.5) * uRes, uDir); o = mix(texture(uB, vUV), texture(uTex, vUV), smoothstep(-uSoft, uSoft, d)); }`,
  // Shadow Studio 3 (directional): the silhouette swept along uOff (px), fading uK -> uE and softening along the way (alpha only, composited by `shadow`). uB1 = blurred alpha
  ss3: `${FS_HEAD} uniform sampler2D uB1; uniform vec2 uOff; uniform float uK, uE; void main(){ float a = 0.0;
    for (int i = 0; i <= 64; i++){ float s = float(i)/64.0; vec2 q = vUV - uOff*s/uRes;
      a = max(a, mix(texture(uTex, q).a, texture(uB1, q).a, s)*mix(uK, uE, s)); }
    o = vec4(a); }`,
  // CC Lens: spherical lens, uR = lens radius px, uK = convergence -1..1 (approx: power curve on the radius, unit scale at the rim); empty outside
  cclens: `${FS_HEAD} uniform vec2 uC; uniform float uR, uK; void main(){ vec2 d = vUV*uRes - uC; float r = length(d)/uR;
    if (r > 1.0) { o = vec4(0.0); return; }
    float z = sqrt(1.0 - r*r), k = mix(1.0, z, abs(uK)*0.5); if (uK > 0.0) k = 2.0 - k;
    vec2 q = clamp((uC + d*k)/uRes, vec2(0.0), vec2(1.0)); o = texture(uTex, q); }`,
  // CC RepeTile in layer units: uA = layer bounds before padding, uB = padded rect, uC = expand left / up / right / down; uK 0 repeat, 1 checker flip H, 2 checker flip V
  repetile: `${FS_HEAD} uniform float uK; uniform vec4 uA, uB, uC; void main(){ vec2 p = uB.xy + vUV*(uB.zw-uB.xy), W = uA.zw-uA.xy;
    if (any(lessThan(p, uA.xy-uC.xy)) || any(greaterThan(p, uA.zw+uC.zw))) { o = vec4(0.0); return; }
    vec2 u = (p-uA.xy)/W, c = floor(u); u -= c; if (mod(c.x+c.y, 2.0) > 0.5) { if (uK == 1.0) u.x = 1.0-u.x; if (uK == 2.0) u.y = 1.0-u.y; }
    o = texture(uTex, (uA.xy + u*W - uB.xy)/(uB.zw-uB.xy)); }`,
  // CC Twister (approx): the layer turns 180 deg about a vertical line through uC, the turn travelling down the layer; back = the same picture
  twister: `${FS_HEAD} uniform vec2 uC; uniform float uK, uS; void main(){ float a = clamp(uK*2.0 - vUV.y, 0.0, 1.0)*3.14159265, c = cos(a);
    float x = uC.x + (vUV.x*uRes.x - uC.x)/(abs(c) < 0.01 ? 0.01 : c); vec4 t = x < 0.0 || x > uRes.x ? vec4(0.0) : texture(uTex, vec2(x/uRes.x, vUV.y));
    o = vec4(t.rgb*mix(1.0, 0.35 + 0.65*abs(c), uS), t.a); }`,
  // Motion Tile in layer units: uA = layer bounds before padding, uB = padded rect, uC = tile centre + tile size, uOff = output size (centred on the layer)
  mtile: `${FS_HEAD} uniform float uK; uniform vec2 uOff; uniform vec4 uA, uB, uC; void main(){ vec2 p = uB.xy + vUV*(uB.zw-uB.xy), W = uA.zw-uA.xy, mid = (uA.xy+uA.zw)*0.5;
    if (any(greaterThan(abs(p-mid), uOff*0.5))) { o = vec4(0.0); return; }
    vec2 u = (p - uC.xy)/uC.zw + 0.5; u = uK > 0.5 ? abs(mod(u + 1.0, 2.0) - 1.0) : fract(u);
    o = texture(uTex, (uA.xy + u*W - uB.xy)/(uB.zw-uB.xy)); }`,
  // CC Radial Blur: uType 1 straight zoom, 2 fading zoom (taps fade with distance), 3 centred zoom; uK = amount (0..1), uC = centre px
  radialblur: `${FS_HEAD} uniform vec2 uC; uniform float uK; uniform int uType; void main(){ vec2 p = vUV*uRes; vec4 acc = vec4(0.0); float ws = 0.0;
    for (int i = 0; i < 48; i++) { float s = float(i)/47.0; float k = uType == 3 ? (s-0.5)*uK : s*uK; float w = uType == 2 ? 1.0 - s : 1.0;
      acc += texture(uTex, (uC + (p-uC)*(1.0-k))/uRes) * w; ws += w; } o = acc/ws; }`,
  // CC Vector Blur (Natural): blur along the luminance contours of uB (the softened map), length uK px
  vecblur: `${FS_HEAD} uniform sampler2D uB; uniform float uK, uAng; void main(){ vec2 px = 1.0/uRes;
    float l = dot(texture(uB, vUV - vec2(px.x,0.0)).rgb, vec3(0.333)), r = dot(texture(uB, vUV + vec2(px.x,0.0)).rgb, vec3(0.333));
    float d = dot(texture(uB, vUV - vec2(0.0,px.y)).rgb, vec3(0.333)), u = dot(texture(uB, vUV + vec2(0.0,px.y)).rgb, vec3(0.333));
    vec2 gr = vec2(r-l, u-d); float m = length(gr); if (m < 1e-5) { o = texture(uTex, vUV); return; }
    vec2 dir = vec2(-gr.y, gr.x)/m; float a = radians(uAng); dir = vec2(dir.x*cos(a)-dir.y*sin(a), dir.x*sin(a)+dir.y*cos(a));
    float len = uK*clamp(m*40.0, 0.0, 1.0); vec4 acc = vec4(0.0);
    for (int i = 0; i < 16; i++) { float s = float(i)/15.0 - 0.5; acc += texture(uTex, vUV + dir*s*len*px); } o = acc/16.0; }`,
  // CC Glass (surface displacement only): offset each pixel along the gradient of the softened bump map uB; uK = strength px
  glass: `${FS_HEAD} uniform sampler2D uB; uniform float uK, uS; void main(){ vec2 px = uS/uRes;
    float l = dot(texture(uB, vUV - vec2(px.x,0.0)).rgb, vec3(0.333)), r = dot(texture(uB, vUV + vec2(px.x,0.0)).rgb, vec3(0.333));
    float d = dot(texture(uB, vUV - vec2(0.0,px.y)).rgb, vec3(0.333)), u = dot(texture(uB, vUV + vec2(0.0,px.y)).rgb, vec3(0.333));
    o = texture(uTex, vUV + vec2(r-l, u-d)*uK/uRes); }`,
  // CC Slant: shear about the floor line (uF px): x moves by uK * height above the floor; height scaled by uH; uSet = flat colour uA
  slant: `${FS_HEAD} uniform vec2 uF; uniform float uK, uH, uSet; uniform vec4 uA; void main(){ vec2 p = vUV*uRes;
    float h = (uF.y - p.y); vec2 q = vec2(p.x - uK*h, uF.y - h/max(uH, 1e-3));
    vec4 c = texture(uTex, q/uRes); if (any(lessThan(q, vec2(0.0))) || any(greaterThan(q, uRes))) c = vec4(0.0);
    o = uSet > 0.5 ? vec4(uA.rgb*c.a, c.a) : c; }`,
  stencil: `${FS_HEAD} uniform sampler2D uDst; uniform int uMode; void main(){ float a = texture(uTex, vUV).a; vec4 d = texture(uDst, vUV);
    o = uMode == 9 ? d * a : uMode == 11 ? d * (1.0 - a) : d; }`,
  flare: `${FS_HEAD} uniform vec2 uPos; uniform float uK, uS; void main(){ vec2 p = vUV*uRes - uPos; float r = length(p);
    float core = exp(-r*r/(2.0*pow(26.0*uS,2.0)));
    float glow = exp(-r/(170.0*uS)) * 0.55;
    float streak = exp(-abs(p.y)/(3.5*uS)) * exp(-abs(p.x)/(260.0*uS)) * 0.9;
    float streak2 = exp(-abs(p.y)/(1.6*uS)) * exp(-abs(p.x)/(140.0*uS)) * 0.6;
    vec3 c = vec3(1.0)*core + vec3(0.85,0.95,1.0)*(glow + streak + streak2);
    c *= uK; o = vec4(c, max(c.r, max(c.g, c.b))); }`,
  radialca: `${FS_HEAD} uniform float uK; void main(){ vec2 c = vec2(0.5); vec2 d = vUV - c; vec4 g = texture(uTex, vUV);
    o = vec4(texture(uTex, c + d*(1.0+uK)).r, g.g, texture(uTex, c + d*(1.0-uK)).b, g.a); }`,
  scanlines: `${FS_HEAD} uniform float uK, uP, uAng; void main(){ vec4 c = texture(uTex, vUV); vec2 p = vUV*uRes; float an = radians(uAng);
    float s = sin(6.2831853 * dot(p, vec2(cos(an), sin(an))) / uP); o = vec4(c.rgb + uK*s*c.a, c.a); }`,
  // 3D LUT tiled as N*N x N (blue slices side by side), trilinear by blending two slices
  lut3d: `${FS_HEAD} uniform sampler2D uLut; uniform float uN, uK; void main(){ vec4 c = texture(uTex, vUV); float a = c.a; vec3 rgb = a > 0.0 ? clamp(c.rgb/a, 0.0, 1.0) : vec3(0.0);
    float b = rgb.b*(uN-1.0), b0 = floor(b), b1 = min(b0+1.0, uN-1.0), f = b-b0;
    vec2 q = (rgb.rg*(uN-1.0) + 0.5) / vec2(uN*uN, uN);
    vec3 l0 = texture(uLut, q + vec2(b0/uN, 0.0)).rgb, l1 = texture(uLut, q + vec2(b1/uN, 0.0)).rgb;
    o = vec4(mix(rgb, mix(l0, l1, f), uK)*a, a); }`,
  // CC Light Sweep: band across direction uA.z through uA.xy, width uK; sweep adds light inside the alpha,
  // edge adds light on the alpha rim (uE = eroded alpha); shape 1 linear, 2 smooth, 3 sharp
  sweep: `${FS_HEAD} uniform sampler2D uE; uniform vec4 uA, uB; uniform float uK, uSweep, uEdge; uniform int uShape;
  void main(){ vec4 c = texture(uTex, vUV); vec2 p = vUV*uRes; float an = radians(uA.z); vec2 n = vec2(cos(an), sin(an));
    float d = abs(dot(p-uA.xy, n)) / max(uK*0.5, 1.0); float k = uShape == 2 ? (1.0 - smoothstep(0.0, 1.0, d)) : uShape == 3 ? step(d, 1.0) : max(0.0, 1.0 - d);
    float rim = max(0.0, c.a - texture(uE, vUV).a);
    o = vec4(c.rgb + uB.rgb * k * (uSweep * c.a + uEdge * rim), c.a); }`,
  // Wave Warp (sine): wave travels along direction uDir (deg, 0 = up), displacement perpendicular, height uH px, width uW px
  wavewarp: `${FS_HEAD} uniform float uH, uW, uDir, uPh; void main(){ vec2 p = vUV*uRes; float an = radians(uDir);
    vec2 d = vec2(sin(an), -cos(an)), n = vec2(cos(an), sin(an));
    float off = uH * sin(6.2831853 * dot(p, d) / max(uW, 1.0) + uPh);
    o = texture(uTex, (p - n*off)/uRes); }`,
  // AE Shatter (glass pattern, Force 1 at the origin), inverse-mapped: each pixel tests the pieces that can land on it
  shatter: `${FS_HEAD} uniform vec2 uO; uniform float uRing, uSec, uR, uAmt, uShrink;
    float h(vec2 k){ return fract(sin(dot(k, vec2(127.1, 311.7))) * 43758.5453); }
    void main(){ vec2 Q = vUV*uRes - uO; float rq = length(Q), aq = atan(Q.y, Q.x);
      float iq = floor(rq / uRing), jq = floor((aq + 3.14159265) / 6.2831853 * uSec);
      o = vec4(0.0);
      for (int di = 0; di <= 4; di++) for (int dj = -1; dj <= 1; dj++) {
        float i = iq - float(di); if (i < 0.0) continue;
        float j = mod(jq + float(dj), uSec); vec2 k = vec2(i, j);
        float rc = (i + 0.5) * uRing, ac = (j + 0.5) / uSec * 6.2831853 - 3.14159265;
        vec2 C = rc * vec2(cos(ac), sin(ac));
        float f = clamp(1.0 - rc / uR, 0.0, 1.0); f *= f;
        float s = 1.0 + uAmt * f * (0.7 + 0.6 * h(k)), m = max(1.0 - uShrink * f * (0.6 + 0.8 * h(k + 7.0)), 0.05);
        vec2 P = C + (Q - C * s) / m;            // back to where this point sat on the unbroken layer
        float rp = length(P), ap = atan(P.y, P.x);
        float ir = floor(rp / uRing), jr = mod(floor((ap + 3.14159265) / 6.2831853 * uSec), uSec);
        if (ir == i && jr == j) { vec2 uv = (P + uO) / uRes; if (all(greaterThanEqual(uv, vec2(0.0))) && all(lessThanEqual(uv, vec2(1.0)))) o = texture(uTex, uv); }
      } }`,
  // CC Spotlight: a cone from uF toward uT (layer px); outside the cone only uAmb of the light remains
  spot: `${FS_HEAD} uniform vec2 uF, uT; uniform float uCone, uSoft, uI, uAmb; uniform vec4 uCol;
    void main(){ vec4 c = texture(uTex, vUV); vec2 d = vUV*uRes - uF, ax = normalize(uT - uF);
      float ang = degrees(acos(clamp(dot(normalize(d), ax), -1.0, 1.0)));
      float lit = 1.0 - smoothstep(uCone * (1.0 - uSoft), uCone * (1.0 + 0.25 * uSoft), ang);
      vec3 k = vec3(uAmb) + uCol.rgb * uI * lit; o = vec4(c.rgb * k, c.a); }`,
  // BCC Twirl: rotate by uA*(1-r/R)^2 inside radius uR around uC, soft outer edge
  twirl: `${FS_HEAD} uniform vec2 uC; uniform float uR, uA, uSoft; void main(){ vec2 d = vUV*uRes - uC; float r = length(d);
    float f = clamp(1.0 - r / max(uR, 1e-3), 0.0, 1.0); f = f * f * smoothstep(0.0, max(uSoft, 1e-3), f + 1e-4);
    float a = uA * f, cs = cos(a), sn = sin(a); vec2 q = uC + vec2(cs*d.x - sn*d.y, sn*d.x + cs*d.y);
    o = texture(uTex, clamp(q / uRes, vec2(0.0), vec2(1.0))); }`,
  rgbtime: `${FS_HEAD} uniform sampler2D uA, uB; void main(){ vec4 c = texture(uTex, vUV), a = texture(uA, vUV), b = texture(uB, vUV);
    o = vec4(a.r, c.g, b.b, max(c.a, max(a.a, b.a))); }`,
  rgbsplit: `${FS_HEAD} uniform vec2 uOff; void main(){ vec4 c = texture(uTex, vUV); float r = texture(uTex, vUV + uOff/uRes).r; float b = texture(uTex, vUV - uOff/uRes).b; o = vec4(r, c.g, b, c.a); }`,
  add: `${FS_HEAD} uniform sampler2D uDst; uniform float uK; void main(){ o = texture(uDst, vUV) + texture(uTex, vUV)*uK; }`,
  // gamma on colour (premultiplied; exact for opaque pixels): uK 2.2 = to linear light, 1/2.2 = back
  gam: `${FS_HEAD} uniform float uK; void main(){ vec4 c = texture(uTex, vUV); vec3 s = c.a > 1e-4 ? c.rgb / c.a : vec3(0.0);
    float a = min(c.a, 1.0); o = vec4(pow(clamp(s, vec3(0.0), vec3(uK > 1.0 ? 1.0 : 1e4)), vec3(uK)) * a, a); }`,   // alpha > 1 (summed glow) would subtract the backdrop
  // fade to 0 over uP px at the buffer border (a wide glow cut by the layer's padded rect would show a hard box)
  // BCC Cross Glitch approx (biz): horizontal bands shifted sideways, some blocks blanked, RGB split; new pattern every frame (uPh)
  xglitch: `${FS_HEAD} uniform float uPh, uAmt; float h(float n){ return fract(sin(n * 91.3458 + uPh * 47.13) * 43758.5453); }
    void main(){ float y = vUV.y; float band = floor(y * 24.0 + h(floor(y * 6.0)) * 3.0); float r = h(band);
      float sh = r > 0.7 ? (h(band + 7.0) - 0.5) * 0.12 * uAmt : 0.0; vec2 uv = vec2(fract(vUV.x + sh), y);
      float sp = 0.012 * uAmt * (h(band + 3.0) - 0.5) * 2.0;
      vec4 c = texture(uTex, uv); float rr = texture(uTex, uv + vec2(sp, 0.0)).r, bb = texture(uTex, uv - vec2(sp, 0.0)).b;
      vec2 blk = floor(vUV * vec2(10.0, 18.0)); float k = h(blk.x * 13.0 + blk.y * 71.0);
      if (k > 1.0 - 0.08 * uAmt) c = texture(uTex, fract(vUV + vec2(h(k * 9.0) - 0.5, h(k * 5.0) - 0.5) * 0.4)); else c = vec4(rr, c.g, bb, c.a);
      o = c; }`,   // blocks = fragments copied from elsewhere in the frame (reel f236/f261), never a flat colour
  efade: `${FS_HEAD} uniform float uP; void main(){ vec2 q = vUV * uRes; float d = min(min(q.x, q.y), min(uRes.x - q.x, uRes.y - q.y));
    o = texture(uTex, vUV) * smoothstep(0.0, max(uP, 1.0), d); }`,
  mix: `${FS_HEAD} uniform sampler2D uDst, uMask; uniform float uK; uniform int uHasMask;
  void main(){ float m = uK * (uHasMask==1 ? texture(uMask, vUV).a : 1.0); o = mix(texture(uDst, vUV), texture(uTex, vUV), m); }`,
  accum: `${FS_HEAD} uniform float uK; void main(){ o = texture(uTex, vUV) * uK; }`,
  transform: `${FS_HEAD} uniform mat3 uM; uniform float uK; uniform int uClamp; void main(){ vec3 p = uM * vec3(vUV*uRes, 1.0); vec2 q = p.xy/uRes;
    if (uClamp == 1) q = clamp(q, vec2(0.0), vec2(1.0));
    o = (q.x<0.0||q.y<0.0||q.x>1.0||q.y>1.0) ? vec4(0.0) : texture(uTex, q) * uK; }`,
};

export class GL {
  constructor(canvas) {
    const gl = (this.gl = canvas.getContext('webgl2', { premultipliedAlpha: true, alpha: true, antialias: false, preserveDrawingBuffer: true }));
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('no float buffers');
    gl.getExtension('OES_texture_float_linear');
    this.progs = {};
    for (const [k, fs] of Object.entries(SHADERS)) this.progs[k] = this.program(VS, fs);
    this.vbo = gl.createBuffer();
    this.pool = [];
    this.blank = this.texFromData(1, 1, new Uint8Array([0, 0, 0, 0]));
  }
  program(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) + s.slice(0, 200));
      gl.attachShader(p, sh);
    }
    gl.bindAttribLocation(p, 0, 'aPos'); gl.bindAttribLocation(p, 1, 'aUV');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    p.u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    p.ty = {};
    for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(p, i); p.u[u.name] = gl.getUniformLocation(p, u.name); p.ty[u.name] = u.type; }
    return p;
  }
  texFromData(w, h, data) {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    this.params();
    return { tex: t, w, h };
  }
  params() {
    const gl = this.gl;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  // Upload an image/canvas as premultiplied texture.
  texFromImage(img, keep) {
    const gl = this.gl, t = keep?.tex || gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    this.params();
    return { tex: t, w: img.width, h: img.height };
  }
  deleteTex(t) { if (t && t.tex) this.gl.deleteTexture(t.tex); }
  // Float render target from a pool.
  target(w, h) {
    w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
    const i = this.pool.findIndex((r) => r.w === w && r.h === h && !r.used);
    if (i >= 0) { const r = this.pool[i]; r.used = true; return r; }
    const pooled = this.pool.filter((r) => r.w === w && r.h === h).length;
    const gl = this.gl, tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    this.params();
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const r = { tex, fb, w, h, used: true };
    if ((this.keep || []).some(([a, b]) => a === w && b === h) && pooled < 24) this.pool.push(r);
    else r.temp = true;
    return r;
  }
  release(r) {
    if (!r || !r.fb) return;
    if (r.temp) { this.gl.deleteFramebuffer(r.fb); this.gl.deleteTexture(r.tex); r.fb = null; return; }
    r.used = false;
  }
  clear(r, c = [0, 0, 0, 0]) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, r.fb); gl.viewport(0, 0, r.w, r.h);
    gl.clearColor(...c); gl.clear(gl.COLOR_BUFFER_BIT);
  }
  // Draw with program into target. quad: 4 verts [x,y,z,w] clip, default full screen.
  run(prog, dst, uniforms = {}, texs = {}, quad = null, blend = null) {
    const gl = this.gl, p = this.progs[prog];
    gl.useProgram(p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.fb : null);
    gl.viewport(0, 0, dst.w, dst.h);
    let unit = 0;
    for (const [name, t] of Object.entries(texs)) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, (t || this.blank).tex);
      gl.uniform1i(p.u[name], unit++);
    }
    if (p.u.uRes) gl.uniform2f(p.u.uRes, dst.w, dst.h);
    for (const [k, v] of Object.entries(uniforms)) {
      const loc = p.u[k]; if (loc == null) continue;
      if (typeof v === 'number') (p.ty[k] === gl.INT || p.ty[k] === gl.BOOL) ? gl.uniform1i(loc, v) : gl.uniform1f(loc, v);
      else if (v.length === 2) gl.uniform2fv(loc, v);
      else if (v.length === 3) gl.uniform3fv(loc, v);   // was missing: vec3 uniforms stayed 0 (style colours, Keylight screen colour)
      else if (v.length === 4) gl.uniform4fv(loc, v);
      else if (v.length === 9) gl.uniformMatrix3fv(loc, false, v);
    }
    const q = quad || [[-1, -1, 0, 1], [1, -1, 0, 1], [-1, 1, 0, 1], [1, 1, 0, 1]];
    const uv = [[0, 0], [1, 0], [0, 1], [1, 1]];
    const data = new Float32Array(24);
    for (let i = 0; i < 4; i++) { data.set(q[i], i * 6); data.set(quad ? uv[i] : uv[i], i * 6 + 4); }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 16);
    if (blend) { gl.enable(gl.BLEND); gl.blendFunc(...blend); } else gl.disable(gl.BLEND);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  copy(src, dst) { this.run('copy', dst, {}, { uTex: src }); }

  // ---- effect helpers (all return a new pooled target; caller releases src if wanted)
  blur(src, sigmaX, sigmaY = sigmaX) {
    // Large blurs run at reduced resolution (kernel sigma kept <= 4 px) and are scaled back up:
    // the result is smooth, so this is visually identical and far cheaper.
    let k = 1;
    let cur = src;
    while (Math.max(sigmaX, sigmaY) / (k * 2) >= 3 && cur.w > 8 && cur.h > 8) {
      // halving with bilinear sampling averages 2x2 texels
      const h = this.target(Math.ceil(cur.w / 2), Math.ceil(cur.h / 2));
      this.copy(cur, h);
      if (cur !== src) this.release(cur);
      cur = h; k *= 2;
    }
    for (const [dir, sig] of [[[1, 0], sigmaX / k], [[0, 1], sigmaY / k]]) {
      if (sig < 0.3) continue;
      const t = this.target(cur.w, cur.h);
      this.run('blur', t, { uDir: dir, uSigma: sig }, { uTex: cur });
      if (cur !== src) this.release(cur);
      cur = t;
    }
    if (cur === src) { const t = this.target(src.w, src.h); this.copy(src, t); return t; }
    if (k > 1) { const up = this.target(src.w, src.h); this.copy(cur, up); this.release(cur); return up; }
    return cur;
  }
  minimax(src, rad, dirs, isMax) {
    let cur = src;
    for (const d of dirs) {
      const t = this.target(src.w, src.h);
      this.run('minimax', t, { uDir: d, uRad: rad, uMax: isMax ? 1 : 0 }, { uTex: cur });
      if (cur !== src) this.release(cur);
      cur = t;
    }
    return cur;
  }
  color(src, op, u = {}, lut = null) {
    const t = this.target(src.w, src.h);
    this.run('color', t, { uOp: op, uA: [0, 0, 0, 0], uB: [0, 0, 0, 0], uC: [0, 0, 0, 0], uD: [0, 0, 0, 0], uK: 1, ...u }, { uTex: src, uLut: lut });
    return t;
  }
  lut3dTex(lut, n) { // lut: flat [r,g,b]*n^3 in 0..255, index ((b*n)+g)*n+r
    const d = new Uint8Array(n * n * n * 4);
    for (let b = 0; b < n; b++) for (let g = 0; g < n; g++) for (let r = 0; r < n; r++) {
      const i = ((b * n + g) * n + r) * 3, o = (g * n * n + b * n + r) * 4;
      d[o] = lut[i]; d[o + 1] = lut[i + 1]; d[o + 2] = lut[i + 2]; d[o + 3] = 255;
    }
    return this.texFromData(n * n, n, d);
  }
  lutTex(curve) { // curve: Float32Array(256) per channel x3 → RGBA8 1D texture
    const d = new Uint8Array(256 * 4);
    for (let i = 0; i < 256; i++) { d[i * 4] = curve[0][i]; d[i * 4 + 1] = curve[1][i]; d[i * 4 + 2] = curve[2][i]; d[i * 4 + 3] = 255; }
    return this.texFromData(256, 1, d);
  }
  readPixels(r) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, r.fb);
    // targets are RGBA16F: WebGL2 only allows reading them as RGBA/FLOAT (UNSIGNED_BYTE failed and returned zeros,
    // which emptied every large-feather mask)
    const f = new Float32Array(r.w * r.h * 4), out = new Uint8Array(r.w * r.h * 4);
    gl.readPixels(0, 0, r.w, r.h, gl.RGBA, gl.FLOAT, f);
    for (let i = 0; i < f.length; i++) out[i] = Math.max(0, Math.min(255, Math.round(f[i] * 255)));
    return out;
  }
}

export const BLEND = { 5212: 0, 5216: 1, 5222: 2, 5226: 3, 5227: 4, 5220: 5, 5223: 5, 5233: 6, 5234: 6, 5235: 7, 5228: 8, 5240: 9, 5217: 12, 5218: 13, 5219: 13, 5221: 14, 5246: 15, 5224: 16, 5225: 16, 9001: 17, 9002: 18, 9003: 19, 9004: 20 };
