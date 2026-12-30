import { cue } from '../../../../utils/effects';
import { MathUtils, Vector3, Vector4 } from 'three';
import { createWash, injectWash, spring } from '../../inkWash';
import { dockScale } from './channels';
import { guidePoint, journey } from '../../crabJourney';

const {smoothstep, clamp, damp}=MathUtils;
const palette={
    dock:['.57,.30,.145','.98,.78,.42'],
    water:['.055,.42,.55','.28,.73,.73'],
    tower:['.79,.19,.11','.98,.71,.22'],
    boat:['.95,.42,.19','.97,.77,.34'],
    puff:['.35,.67,.84','.94,.89,.77'],
};

// Use the room's existing paper reveal first. A shared wetness map then
// colours the pencil lines on whichever surface the guide is crossing.
export function makeHarbour(reveal){
    const wash=createWash(), wake={value:new Vector4(0,0,0,0)}, splash={value:new Vector4(0,0,0,0)};
    const paint={};
    for(const [kind,[a,b]] of Object.entries(palette)){
        paint[kind]=shader=>{
            reveal(shader);
            injectWash(shader,wash);
            shader.uniforms.uWake=wake;
            shader.uniforms.uSplash=splash;
            shader.fragmentShader='uniform vec4 uWake,uSplash;\n'+shader.fragmentShader.replace(
                '#include <map_fragment>',`
                #include <map_fragment>
                vec2 p=gl_FragCoord.xy/uWashResolution;
                vec2 ink=wetInk(p);
                float aspect=uWashResolution.x/uWashResolution.y;
                float grain=paintNoise(p*vec2(367.,178.))* .07;
                vec3 tint=mix(vec3(${a}),vec3(${b}),smoothstep(.17,.89,vMapUv.y));
                float wet=ink.x;
                ${kind==='water'?`
                vec2 v=(p-uWake.xy)*vec2(aspect,1.);
                float back=-v.x*uWake.z;
                float span=.005+.115*max(.0,back);
                float line=abs(v.y+.004+.012*sin(back*64.)*back);
                float fade=uWake.w*smoothstep(-.02,.028,back)*(1.-smoothstep(.045,.38,back));
                float foam=(1.-smoothstep(.0008,.0048,abs(line-span)))*fade;
                wet*=.89;
                wet=max(wet,(1.-smoothstep(span,span+.028,line))*fade);
                tint=mix(vec3(.16,.49,.58),vec3(.55,.79,.80),p.y+.25*sin(p.y*145.+p.x*11.));
                tint=mix(tint,vec3(.96,.99,.97),foam);
                vec2 dp=(p-uSplash.xy)*vec2(aspect,3.6);
                float ring=abs(length(dp)-.145*uSplash.z);
                float ripple=(1.-smoothstep(.002,.008,ring))*uSplash.w;
                tint=mix(tint,vec3(.98,.99,1.),ripple);
                wet=max(wet,max(foam,ripple));
                `:kind==='tower'?`
                float band=smoothstep(.03,.09,abs(fract(vMapUv.y*3.4)-.45));
                tint=mix(tint,vec3(.99,.88,.68),.75*band);
                if(vMapUv.y<.25)tint=vec3(.32,.50,.48);
                `:kind==='boat'?`
                wet=max(wet,uWake.w);
                tint=mix(tint,vec3(.89,.22,.15),step(vMapUv.y,.43)*.65);
                `:''}
                diffuseColor.rgb *= mix(vec3(1.),tint+grain,wet);
                diffuseColor.rgb += ink.y*.095;
            `);
        };
    }
    return {
        wash,paint,wake,splash,clock:0,time:0,next:0,boatX:0,velocity:0,drive:0,
        barrel:[],hover:-1,aboard:false,landing:{x:0,v:0},load:{x:0,v:0},
        point:new Vector3(),from:new Vector3(),to:new Vector3(),screen:new Vector3(),
        kind:'start',age:0,request:null,visits:0,steer:1,
        reduced:matchMedia('(prefers-reduced-motion: reduce)'),
    };
}

function sail(s,boat,puff,tower,dt,aspect){
    const k=Math.min(1,aspect/1.55);
    boat.scale.setScalar(.78+.22*k);
    tower.scale.setScalar(.8+.2*k);
    const t=s.clock;
    const range=k*11;
    const occupied=s.kind==='boat'&&s.age>=s.duration;
    const pace=occupied ? 2.84 : .49;
    if(Math.abs(s.boatX)>range*.88 && s.steer*s.boatX>0)s.steer*=-1;
    s.velocity=damp(s.velocity,pace*s.steer,occupied?1.38:1,dt);
    s.boatX=clamp(s.boatX+dt*s.velocity*k,-range,range);
    s.drive=damp(s.drive,occupied?1:0,2.7,dt);
    const bob=spring(s.landing,occupied?-.085:0,dt,38,5.7);
    boat.position.set(s.boatX,2.12+.095*Math.sin(t*1.53)+bob,-15);
    boat.rotation.z=.039*Math.sin(t*1.33)-.043*s.velocity*s.drive+bob*.37;
    const press=spring(s.load,s.kind==='puff'&&s.age>=s.duration?-.11:0,dt,55,6);
    puff.position.set((1.8+4.6*Math.sin(.16*t))*k,5.2+.22*Math.sin(.71*t)+press,-14);
    puff.scale.y=1+press*.57;
    puff.scale.x=1-press*.31;
    tower.position.x=-10*k;
}

function startJump(s,kind,index){
    s.from.copy(s.point);
    s.kind=kind;
    s.age=0;
    s.index=index;
    s.duration=kind==='swim'?.39:kind==='edge'?.47:kind==='grip'?.35:
        .58;
    s.landed=false;
}

// Positions stay in a single local coordinate system, including the
// moving targets. Reproject every frame, even while the camera is easing in.
export function tickHarbour(s,state,delta,root,boat,puff,tower,active){
    const {camera,gl}=state;
    const still=s.reduced.matches, dt=Math.min(.06,delta);
    s.clock+=still?0:dt;
    sail(s,boat,puff,tower,still?0:dt,camera.aspect);
    if(!active){
        if(s.time>0){
            s.time=0;s.age=0;s.kind='start';s.hover=-1;s.aboard=false;
            s.request=null;s.impact=null;s.next=0;s.drive=0;
            s.wash.reset();
        }
        return;
    }
    const paused=journey.onTour||journey.nav?.panel;
    if(!paused){
        s.time+=dt;
        s.age+=dt;
    }
    const t=s.time;
    if(s.kind==='start'){
        s.point.set(0,.06,-1.23);
        if(t>1.06 && !paused)startJump(s,still?'barrel':'edge',2);
    }
    const wait=s.age-(s.duration||0);
    if(!paused && wait>0 && s.kind!=='start'){
        if(s.kind==='edge')startJump(s,'grip');
        else if(s.kind==='grip'&&wait>.46)startJump(s,'swim');
        else if(s.kind==='swim'&&wait>2.86)startJump(s,'barrel',2);
        else if(!['grip','swim'].includes(s.kind)){
            if(s.request){
                startJump(s,s.request);
                s.request=null;
            }else if(s.hover>=0 && (s.kind!=='barrel'||s.index!==s.hover)){
                startJump(s,'barrel',s.hover);
            }else if(!still && s.hover<0){
                if(s.kind==='barrel'&&wait>2.6)startJump(s,'boat');
                else if(s.kind==='boat'&&wait>5.25)startJump(s,'puff');
                else if(s.kind==='puff'&&wait>3.45)startJump(s,'tower');
                else if(s.kind==='tower'&&wait>4.55)startJump(s,'barrel',[0,1,3,5,4,6,7,8,9,10][s.visits++%10]);
            }
        }
    }
    const kind=s.kind;
    const u=kind==='start'?1:clamp(s.age/s.duration,0,1);
    const riding=u===1;
    if(riding&&!s.landed){
        if(kind==='boat'){s.landing.v=-1.33;s.steer=s.boatX>0?-1:1;}
        if(kind==='puff')s.load.v=-1.9;
        if(kind==='swim'){s.impact=t;cue('splash');}
        if(kind==='boat')cue('paper',{volume:.46});
        if(kind==='barrel')cue('wood',{volume:.42});
        s.landed=true;
    }
    const bob=Math.sin(t*12);
    let span=52,action='look',angle=0,tip='',lineId='',dunk=0;
    const target=s.to;
    const width=dockScale(camera.aspect);
    switch(kind){
        case 'start': target.set(0,.06,-1.23); break;
        case 'edge':
            target.set(1.18*width,.09,-1.47);
            action='dash';angle=.18*u;break;
        case 'grip':
            target.set(1.28*width,-.12,-1.58);
            action='hang';angle=.45+.19*bob; break;
        case 'swim': {
            const swim=smoothstep(s.age,.63,3.4);
            target.set((1.67+.26*swim+.065*Math.sin(4*t))*width,-.43-.60*swim+.045*bob,-1.85-2.9*swim);
            action='cling';angle=.19*bob;
            dunk=smoothstep(u,.8,1)*(.46+.11*bob+.5*Math.exp(-8*Math.max(0,wait)));
            tip='咕噜……这块木板刚才还在的！';lineId='splash';
            break;
        }
        case 'barrel': {
            const b=s.barrel[s.index];
            target.copy(b.position);
            target.y+=b.userData.top*b.scale.y;
            span=42;
            action='wave';
            if(s.index===2){tip='捞块木牌吧，点一下就能去串门。';lineId='links';}
            break;
        }
        case 'boat':
            target.copy(boat.position);
            target.x+=.34*Math.sin(t*2.7);
            target.y+=.21;
            angle=boat.rotation.z;span=44;action=Math.sin(t*2.7)>.4?'wave':'walk';
            tip='我就划了一下，海怎么蓝了？';lineId='skipper';break;
        case 'puff':
            target.copy(puff.position);target.y+=.62*puff.scale.y;
            action='look';span=40;angle=.08*Math.sin(t*3);
            tip='这朵云挺干的，正好晾晾钳子。';lineId='dry';break;
        case 'tower':
            target.copy(tower.position);target.y+=2.26*tower.scale.y;
            span=38;action='wave';
            tip='看到我了吗？灯塔顶上那一点橘色！';lineId='light';break;
    }
    // Resolve the span only after the new moving destination is known.
    if(s.age===0 && ['barrel','boat','puff','tower'].includes(kind)){
        s.duration=clamp(.51+s.from.distanceTo(target)*.034,.58,1.16);
    }
    const f=kind==='swim'?u*u:smoothstep(u,0,1);
    s.point.lerpVectors(s.from,target,f);
    const arc=['edge','start','swim','grip'].includes(kind)?0:4*u*(1-u);
    s.point.y+=arc*Math.min(2.15,.16*s.from.distanceTo(target)+.52);
    if(!riding){
        tip='';
    }
    if(!riding&&arc>0){angle=.31*arc;action='dash';}
    if(still){angle=0;action='look';}
    s.aboard=riding&&kind==='barrel';
    const {x,y,z}=s.point;
    guidePoint('pier',root,x,y,z,{span,angle,action,dunk,tip,lineId:'bay-'+lineId,kind,
        facing:target.x<s.from.x?-1:1,beat:s.age,impact:kind==='swim'?Math.max(0,wait):-1});
    gl.getDrawingBufferSize(s.wash.resolution);
    const project=p=>root.localToWorld(s.screen.copy(p)).project(camera).multiplyScalar(.5).addScalar(.5);
    const ship=project(boat.position);
    s.wake.value.set(ship.x,ship.y-.021,Math.sign(s.velocity),s.drive*Math.min(1,Math.abs(s.velocity)/1.5));
    const pos=project(s.point);
    const age=t-(s.impact??-100);
    if(age<.08)s.splash.value.set(pos.x,pos.y,0,1);
    s.splash.value.z=clamp(age/1.15,0,1);
    s.splash.value.w=1-smoothstep(age,.25,1.15);
    if(!paused && t>=s.next){
        s.next=t+.08;
        const radius=kind==='tower' ? .153 : kind==='swim' ? .105 : kind==='boat' ? .055 : .084;
        if(t>.65)s.wash.dab(pos.x,pos.y,t,riding?radius:.065,4.4);
        if(kind==='tower'&&riding)s.wash.dab(pos.x,pos.y-.1,t,.121,4.6);
        if(s.drive>.03){
            const {x,y,z,w}=s.wake.value;
            s.wash.dab(x,y,t,.05,5.8);
            for(const side of [-1,1])s.wash.dab(x-z*.038*w/camera.aspect,y+side*.012,t,.049,5);
        }
    }
    s.wash.paint(t,camera.aspect);
}
