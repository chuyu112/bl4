// Hero-only pass. The albedo atlas is fixed to the mesh (UV0). Alpha stores
// a metal mask. Ambient visibility and the face mask are smooth skin channels.
// Samples in the source atlas are encoded as sRGB, lighting is done in linear
// space and converted back here, consistent with the game's custom pipeline.
export const patina = `
uniform sampler2D costume,enamel,plumage;
uniform float gallery,selectionLight;

float lum(vec3 c){return dot(c,vec3(.213,.715,.072));}
float s2(float q){return q*q;}
float s5(float q){return q*q*q*q*q;}
vec3 film(vec3 c){
 c=max(c,vec3(0.));
 return sqrt(c/(1.+c*.68));
}
vec3 brdf(vec3 N,vec3 L,vec3 V,vec3 F0,float alpha2){
 vec3 H=normalize(L+V);
 float nl=max(.001,dot(N,L)),nv=max(.045,dot(N,V));
 float nh=max(0.,dot(N,H)),lh=max(0.,dot(L,H));
 float dist=alpha2/(3.141593*s2(1.+(alpha2-1.)*nh));
 // Height-correlated Smith masking, and a finite area for the light source.
 float gv=nl*sqrt(nv*nv*(1.-alpha2)+alpha2);
 float gl=nv*sqrt(nl*nl*(1.-alpha2)+alpha2);
 vec3 fresnel=F0+(vec3(1.)-F0)*s5(1.-lh);
 return min(vec3(2.4),fresnel*dist*nl*.5/(gv+gl+.001));
}
void main(){
 vec3 V=eye,N=normalize(n);
 if(dot(N,V)<0.)N=-N;
 vec2 scratches=vec2(localPt.x+localPt.z*.61,localPt.y-localPt.z*.28)/39.;
 float pits=texture2D(blacksteel,scratches).g;
 vec4 surface=texture2D(costume,tex,-.48);
 float body=step(17.5,paint.w);
 float prop=step(16.5,paint.w)-body;
 float skin=body*paint.g,ao=mix(1.,paint.r,body);
 float metal=mix(step(.5,paint.w)*.84,clamp((surface.a-.251)*1.335,0.,1.),body);
 vec3 raw=mix(paint.rgb*(.63+.78*pits),surface.rgb,body);
 float ornament=max(step(.11,paint.w)*step(paint.w,.4),step(abs(paint.w-2.),.12));
 float aged=0.;
 if(ornament>.5){
   vec2 scale=vec2(localPt.x+.68*localPt.z,localPt.y-.26*localPt.z);
   float scoring=texture2D(blacksteel,scale*.127).r;
   float age=texture2D(rock,scale*.273).g;
   float crack=texture2D(rock,scale*vec2(.122,.079)).r;
   aged=(crack-.38)*.56+(age-.39)*.62+(scoring-.4)*.46;
   raw*=clamp(1.037+aged*1.21,.596,1.511);
   metal=metal*(.71+.4*scoring);
 }
 if(prop>.5){
   raw=texture2D(enamel,tex,-.32).rgb;metal=paint.r;
   float wrap=1.-smoothstep(.09,.51,paint.g);
   vec3 edge=mix(vec3(.19,.131,.092),vec3(.415,.373,.316),metal);
   raw=mix(raw,edge*(.75+pits*.82),wrap*.88);
 }
 if(paint.w>18.5){
   vec3 wing=texture2D(plumage,tex,-.43).rgb;
   float glint=smoothstep(.016,.13,wing.r-wing.b)*smoothstep(.28,.48,wing.r);
   // Grazing facets along the upper spar have very little coverage in
   // a forward projection. Give these edges their own worn material.
   float band=paint.g*(1.-smoothstep(.51,.7,tex.y));
   vec2 grain=vec2(localPt.z*.86+localPt.x*.17,localPt.x*.57+localPt.y)/15.;
   vec3 scratched=texture2D(blacksteel,grain).rgb;
   vec3 edging=mix(vec3(.98,.76,.53),vec3(.56,.33,.25),paint.b)*(.16+.94*scratched);
   wing=mix(wing,edging,smoothstep(.17,.84,band)*.88);
   metal=mix(.04,.87,max(glint,band)*(1.-paint.b*.83));
   skin=0.;
   raw=wing*mix(1.27,1.08,paint.b);
 }
 if(paint.w>15.5&&paint.w<16.5){raw=paint.rgb;skin=1.;ao=.86;metal=0.;}
 float L=lum(raw);
 // Restore engraving and fabric relief at the same spatial frequency as
 // the filtered texel. Keep skin soft and avoid bright ridges at UV seams.
 float reliefHeight=(L*.182+pits*.019*metal)*(1.-skin*.74)*(1.+prop*.31);
 vec3 detailNormal=relief(N,p,reliefHeight+.068*aged);
 N=normalize(mix(N,detailNormal,.69*smoothstep(.25,.91,dot(N,detailNormal))));
 float facing=clamp(dot(N,V),.001,1.);
 float sh=shadowAt(lightCoord,N);
 float rough=clamp(.79-.42*metal+(.51-L)*.14+.11*(pits-.47)-.14*skin-.092*prop-ornament*(.197-.144*metal),.32,.89);
 float alpha2=s2(s2(rough));
 vec3 base=pow(max(raw,vec3(.008)),vec3(2.07));
 vec3 F0=mix(vec3(.025),.032+.49*base,metal);
 vec3 albedo=base*(1.-metal*.33);
 float nl=dot(N,key);
 vec3 env=sky*(.49+.26*N.y)+vec3(.18,.122,.084);
 env*=mix(vec3(1.),vec3(.63,.7,.82),gallery);
 vec3 light=env+sun*sh*(1.09*max(nl,0.)+.105);
 light+=vec3(.15,.159,.17)*max(0.,N.y);
 // A soft bounce below the jaw rather than an emissive face.
 light+=skin*vec3(.15,.09,.067)*(.63+.37*facing);
 vec3 spec=sun*sh*brdf(N,key,V,F0,alpha2)*.75;
 vec3 R=reflect(-V,N);
 float grazing=s5(1.-facing);
 float rim=pow(max(0.,dot(N,normalize(vec3(.75,.5,-.65)))),2.3);
 vec3 windows=sky*(.31*smoothstep(.02,.51,R.y)+.43*pow(max(0.,1.-abs(R.y-.34)),17.));
 windows+=vec3(.35,.195,.084)*pow(max(0.,-R.x),10.);
 spec+=windows*(F0+grazing*.33)*(.57+metal);
 // Warm slit reflections of brass and the high north windows in polished blades.
 float streak=pow(max(0.,dot(R,normalize(vec3(.45,.45,.61)))),53.);
 float longStrip=pow(max(0.,1.-abs(R.y-.47)),22.);
 spec+=(vec3(.23,.29,.37)*longStrip+streak*vec3(.9,.81,.62))*(.36+prop*.8+ornament*.68)*metal;
 spec+=vec3(.57,.71,.84)*rim*(.15+.39*metal+.21*grazing);
 for(int i=0;i<5;i++){
  if(lamps[i].w<=0.)continue;
  vec3 d=lamps[i].xyz-p;
  float d2=dot(d,d);
  vec3 Ld=d*inversesqrt(max(d2,.01));
  float strength=lamps[i].w/(d2+3900.);
  vec3 power=flame[i]*flame[i]*strength;
  light+=power*(.86*max(0.,dot(N,Ld))+.07);
  spec+=power*brdf(N,Ld,V,F0,alpha2+.022)*.75;
 }
 float floorAO=mix(.47,1.,smoothstep(.3,32.,localPt.y));
 light+=ember*max(0.,.39-N.y*.33)*(1.-smoothstep(0.,112.,localPt.y));
 float closeAO=mix(.44+.56*ao,ao,.33);
 vec3 color=(albedo*light+spec*(.46+.67*L))*(closeAO*floorAO);
 // In the field a weak skylight picks the silhouette out of dark paving.
 color+=mix(.049,.012,gallery)*sky*(.17+grazing+.22*max(0.,N.y));
 // A cold upper window and warm reflected steel catch opposite bevels.
 // Fade the extra edge light as the player zooms into the armour.
 float field=(1.-gallery)*clamp((selectionLight-1.)*5.78,0.,1.);
 vec3 side=normalize(vec3(V.z,0.,-V.x));
 float edge=1.-facing;
 float edgeLight=edge*edge*(.25+.75*smoothstep(-.38,.53,N.y));
 vec3 fill=mix(vec3(.94,.68,.38),vec3(.59,.81,1.),.5+.5*dot(N,side));
 color+=field*fill*(edgeLight*(.207+.071*metal)+.023*metal)*closeAO*floorAO;
 color=film(color*mix(1.49,1.13,gallery));
 color+=field*(color-vec3(.285))*.127;
 // Stronger black level on the exhibition floor, gentle warmth in the skin.
 vec3 printStock=color*(1.12+.076*color)-.037;
 color=mix(color,printStock*mix(vec3(.987,.973,.968),vec3(1.,.982,.946),skin),gallery*.79);
 if(paint.w>4.5&&paint.w<5.5)color=paint.rgb*(1.18+.11*sin(clock*3.));
 color+=flash*vec3(.95,.67,.51)+shimmer*vec3(.27,.52,.95)*(.39+.61*grazing);
 color *= selectionLight;
 gl_FragColor=vec4(max(vec3(.003),color*1.055-vec3(.024,.019,.014)),1.);
}`;
