// Compile one set of joints per sculpt. The coordinates come from the posed
// Blender meshes in metres. Only the sixteen performance values change each frame.
export function vertex(slug) {
    return `#version 300 es
#define ${slug.toUpperCase()}
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;
uniform vec4 motion[4], lips, gaze;
uniform vec3 eye, right, up, back;
uniform vec2 lens;
uniform float heading, zoom;
uniform bool placed;
out vec2 tex;
out vec3 face, mouth, eyes;

mat2 turn(float a) { float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }
void joint(inout vec3 p, inout vec3 n, vec3 pivot, vec3 angles, float w) {
    if (w<=0.) return;
    mat2 yaw=turn(angles.x*w), pitch=turn(angles.y*w), roll=turn(angles.z*w);
    p-=pivot;
    p.xz=yaw*p.xz; p.yz=pitch*p.yz; p.xy=roll*p.xy;
    n.xz=yaw*n.xz; n.yz=pitch*n.yz; n.xy=roll*n.xy;
    p+=pivot;
}

vec3 local(vec3 pos) {
    pos.xz=turn(gaze.w)*pos.xz;
    pos.xy=turn(-lips.w)*pos.xy;
    return pos;
}

void expression(inout vec3 p) {
    mouth=local(p-lips.xyz);
    eyes=local(p-gaze.xyz);
    if (p.y<1.30 || p.y>1.68) return;
    float jaw=motion[1].x, smile=motion[1].y, lift=motion[1].z, blink=motion[1].w;
    vec3 delta=vec3(0.);
    float x=abs(mouth.x);
    float front=1.-smoothstep(.017,.05,abs(mouth.z));
    float chin=front*(1.-smoothstep(.017,.064,x))*
        (1.-smoothstep(-.012,.006,mouth.y))*smoothstep(-.095,-.038,mouth.y);
    float cheek=front*(1.-smoothstep(.015,.056,length(vec2(x-.048,mouth.y-.014))));
    delta.y+=.012*cheek*smile-.013*jaw*chin;
    delta.z+=.003*cheek*smile-.004*jaw*chin;
    delta.x+=sign(mouth.x)*.006*smile*cheek;

    vec3 socket=vec3(abs(eyes.x)-.044,eyes.y,eyes.z);
    float lid=1.-smoothstep(.014,.036,length(socket));
    float brow=1.-smoothstep(.012,.038,length(socket-vec3(0.,.043,0.)));
    delta.xy+=motion[3].xy*lid*(1.-blink);
    delta.y+=.010*brow*lift-(eyes.y+.003)*blink*lid*.86;
    delta.xy=turn(lips.w)*delta.xy;
    delta.xz=turn(-gaze.w)*delta.xz;
    p+=delta;
}

void main() {
    vec3 p=point, n=normal;
    vec2 arm=motion[2].xy;
    float bend=motion[3].z, air=motion[3].w;
    float head=smoothstep(1.29,1.425,p.y);
    expression(p);
#ifdef ELLEZELLES
    // Tip the cap. The elbow opens first, the hand then follows the visor.
    float salute=(1.-smoothstep(-.18,-.086,p.x))*smoothstep(1.13,1.39,p.y)*smoothstep(.012,.106,p.z);
    joint(p,n,vec3(-.247,1.185,.04),vec3(0.,arm.y,arm.x),salute);
    float freeArm=smoothstep(.156,.235,p.x)*(1.-smoothstep(.69,1.26,p.y));
    joint(p,n,vec3(.21,1.245,-.04),vec3(0.,-.13*air-motion[2].w*2.,0.),freeArm);
    joint(p,n,vec3(.042,1.34,-.03),motion[0].xyz,head);
#elif defined(FLOBECQ)
    // The pointing forearm can lead the shoulder without pulling the face.
    float sleeve=smoothstep(.065,.19,p.x)*smoothstep(1.04,1.29,p.y);
    joint(p,n,vec3(.22,1.30,.13),vec3(arm.y,0.,0.),sleeve*smoothstep(.06,.22,p.z));
    joint(p,n,vec3(.108,1.29,-.07),vec3(0.,arm.x,0.),sleeve);
    joint(p,n,vec3(-.067,1.33,-.08),motion[0].xyz,head*(1.-sleeve));
#elif defined(OGY)
    // The hand rests on the chin. Blend the same turn down to the cuff.
    float hand=smoothstep(.064,.14,p.z)*smoothstep(1.12,1.32,p.y);
    joint(p,n,vec3(.18,1.10,.10),vec3(arm.y,arm.x,0.),hand);
    joint(p,n,vec3(.01,1.34,-.02),motion[0].xyz*.7,max(head,hand));
#elif defined(LESSINES)
    // Both hands support the same watch. Only the index hand taps the dial.
    float hands=smoothstep(.065,.145,p.z)*smoothstep(.88,1.11,p.y)*(1.-smoothstep(1.27,1.34,p.y));
    float index=hands*(1.-smoothstep(.106,.146,p.x));
    joint(p,n,vec3(-.17,1.056,.08),vec3(0.,0.,.39*arm.y),index);
    joint(p,n,vec3(.05,1.03,.07),vec3(0.,arm.x,0.),hands);
    joint(p,n,vec3(.014,1.335,-.087),motion[0].xyz,head);
#endif
    float hips=smoothstep(.14,1.24,p.y);
    joint(p,n,vec3(0.,.86,-.03),vec3(motion[0].w,.073*bend,-.046*air),hips);
    p.x+=hips*motion[2].w;
    p.y+=hips*(motion[2].z-.075*bend);
    p.z+=.065*bend*(1.-smoothstep(.0,.45,abs(point.y-.52)));
    tex=uv;
    p.xz=turn(-heading)*p.xz;
    face=n;
    face.xz=turn(-heading)*face.xz;
    if (placed) {
        p+=vec3(0.,0.,2.8)-eye;
        float depth=-dot(back,p);
        gl_Position=vec4(vec2(dot(p,right),dot(p,up))*lens,depth*1.00334-1.00167,depth);
        return;
    }
    float z=3.45-p.z;
    vec2 screen=vec2((p.x-.012)*1.47,p.y-.875-zoom*.34);
#ifdef FLOBECQ
    screen.x-=.049*zoom;
#endif
    gl_Position=vec4(screen*(1.+zoom*.65)*3.45, z*1.4-4.8, z);
}`;
}

export const fragment = `#version 300 es
precision highp float;
uniform sampler2D uniformColor;
uniform vec4 motion[4];
in vec2 tex;
in vec3 face, mouth, eyes;
out vec4 outColor;
void main() {
    vec3 n=normalize(face);
    vec3 albedo=texture(uniformColor,tex).rgb;
    // The original moustache hides the top lip. Reveal a curved shadow
    // underneath as the lower jaw opens, then return to the original texture.
    float jaw=motion[1].x, smile=motion[1].y, blink=motion[1].w;
    if (jaw>.01 && abs(mouth.z)<.025 && abs(mouth.y)<.022) {
        float x=mouth.x/(.021+.007*smile);
        float y=(mouth.y+.003-.005*x*x*smile)/(.002+.006*jaw);
        float opening=1.-smoothstep(.64,1.14,x*x+y*y);
        float tongue=1.-smoothstep(.05,.4,length(vec2(x*.55,y+.74)));
        vec3 shadow=mix(vec3(.23,.067,.06),vec3(.69,.26,.23),tongue);
        albedo=mix(albedo,shadow,opening*smoothstep(.04,.44,jaw));
    }
    if (blink>.01 && abs(eyes.z)<.026) {
        vec2 socket=vec2(abs(eyes.x)-.044,eyes.y);
        float close=1.-smoothstep(.013,.025,length(socket));
        float crease=1.-smoothstep(.001,.004,abs(socket.y+.002));
        albedo=mix(albedo,vec3(.89,.59,.46)-vec3(.36,.31,.26)*crease,close*blink);
    }
    float sun=max(0.,dot(n,normalize(vec3(-.62,.92,.72))));
    float rim=max(0.,dot(n,normalize(vec3(.64,.39,-.8))));
    vec3 light=vec3(.83,.84,.89)+sun*vec3(.33,.295,.22);
    outColor=vec4(albedo*light+vec3(.24,.18,.097)*rim*rim,1.);
}`;
