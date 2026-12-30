// Short foley. Room-scale sounds use recordings, small contacts use
// filtered noise and damped resonances, without a looping sound bed.
let context,bus,noise,level=.5;
const clips={
    hinge:['uchyleniedrzwi',.83,0], open:['otwarciedrzwi',.29,.12],
    close:['zamknieciedrzwi',.22,0], paper:['papersound',.32,.16],
    tear:['tear',.37,.15], pencil:['pencil',.52,0],
};
const spacing={hinge:920,open:960,close:700,tear:620,paper:510,brush:1300,
    leaf:900,chime:3600,splash:2400,hover:410,key:51,keys:600,
    tap:160,air:4700,stamp:1800,wood:370,cloth:720};
const samples=new Map(),last=new Map();
let lastHover=-Infinity, unlockingUntil=0;
const silent={stop(){},fade(){}};

export function mixEffects(value){
    level=value;
    if(bus)bus.gain.setTargetAtTime(value,context.currentTime,.012);
}
export function initEffects(){
    const AudioEngine=window.AudioContext||window.webkitAudioContext;
    if(!AudioEngine)return;
    if(!context){
        context=new AudioEngine();
        bus=context.createGain();
        bus.gain.value=level;
        bus.connect(context.destination);
        noise=context.createBuffer(1,context.sampleRate,context.sampleRate);
        const values=noise.getChannelData(0);
        for(let i=0;i<values.length;i++)values[i]=2*Math.random()-1;
        for(const [path] of Object.values(clips)){
            samples.set(path,fetch('/sounds/'+path+'.mp3').then(r=>r.arrayBuffer())
                .then(bytes=>context.decodeAudioData(bytes)).catch(()=>null));
        }
    }
    if(context.state==='suspended'){
        unlockingUntil=performance.now()+450;
        context.resume().catch(()=>{unlockingUntil=0;});
    }
}

function pulse(start,seconds,frequency,volume,band=0,finish=frequency){
    const source=band?context.createBufferSource():context.createOscillator();
    let output=source;
    if(band){
        source.buffer=noise;
        output=context.createBiquadFilter();
        output.type='bandpass';
        output.Q.value=band;
        source.connect(output);
    }
    output.frequency.setValueAtTime(frequency,start);
    output.frequency.exponentialRampToValueAtTime(finish,start+seconds);
    const gain=context.createGain();
    gain.gain.setValueAtTime(0,start);
    const attack=band ? Math.min(.069,seconds*.19) : .003;
    gain.gain.linearRampToValueAtTime(volume,start+attack);
    gain.gain.exponentialRampToValueAtTime(volume*.08,start+seconds*.61);
    gain.gain.exponentialRampToValueAtTime(.00001,start+seconds);
    output.connect(gain).connect(bus);
    source.start(start,band?Math.random()*(1-seconds):0);
    source.stop(start+seconds+.01);
}

export function cue(name,{volume=1,loop=false}={}){
    if(!context || !level || document.hidden || context.state==='closed')return silent;
    if(context.state!=='running' && performance.now()>unlockingUntil)return silent;
    const now=performance.now();
    if(now-(last.get(name)??-Infinity)<(spacing[name]??200))return silent;
    if(['hover','brush','hinge','cloth'].includes(name)){
        if(now-lastHover<330)return silent;
        lastHover=now;
    }
    last.set(name,now);
    const t=context.currentTime+.006;
    const pitch=.94+Math.random()*.11;
    if(clips[name]){
        const [path,base,offset]=clips[name];
        let src,stopped=false;
        const stop=()=>{stopped=true;src?.stop();};
        samples.get(path).then(buffer=>{
            if(!buffer||stopped||!level||document.hidden||performance.now()-now>420)return;
            src=context.createBufferSource();
            src.buffer=buffer;
            src.loop=loop;
            src.playbackRate.value=pitch;
            const gain=context.createGain();
            gain.gain.value=base*volume;
            src.connect(gain).connect(bus);
            src.start(context.currentTime,offset);
        });
        return {stop,fade:stop};
    }
    const hit=(delay,duration,hz,amp,q,end)=>pulse(t+delay,duration,hz*pitch,amp*volume,q,end);
    switch(name){
        case 'leaf': case 'brush': case 'cloth': {
            const leaf=name==='leaf';
            for(let i=0;i<(leaf?6:3);i++){
                const freq=(leaf?2600:1450)+Math.random()*1800;
                hit(i*.047,.12+Math.random()*.23,freq,.055+Math.random()*.03,1.4,freq*.56);
            }
            break;
        }
        case 'chime':
            // Inharmonic glass partials. Only the first strong gust strikes.
            for(const [delay,hz] of [[0,1390],[.127,1770],[.324,1355]]){
                hit(delay,.93,hz,.030-delay*.04);
                hit(delay,.34,hz*2.32,.006);
                hit(delay,.039,2800,.04,2);
            }
            break;
        case 'keys': case 'key':
            for(const d of name==='keys'?[0,.085,.188]:[0]){
                hit(d,.045,2150+Math.random()*850,.21,1.35,850);
                hit(d,.048,410,.038,0,231);
                hit(d+.038,.034,3350,.116,2);
            }
            break;
        case 'splash':
            hit(0,.36,730,.174,.75,340);
            hit(.046,.48,3650,.083,1.2,1250);
            hit(.19,.32,1610,.072,.9,490);
            for(const d of [.018,.087,.14,.239,.31]){
                const f=370+Math.random()*470;
                hit(d,.114,f,.032,0,f*1.78);
            }
            break;
        case 'air':hit(0,.91,680,.063,.74,1250); hit(.13,.68,2100,.024,1,640);break;
        case 'wood': case 'stamp':
            hit(0,.083,1010,.23,1,330); hit(0,.114,268,.11,0,139);
            if(name==='stamp')hit(.064,.071,1700,.12,1.8);
            break;
        case 'hover':hit(0,.072,1570,.07,1.4,1040);hit(0,.043,740,.017,0,460);break;
        case 'tap':hit(0,.061,1800,.119,1.3);hit(.006,.052,428,.044,0,285);break;
    }
    return silent;
}
if(import.meta.hot)import.meta.hot.dispose(()=>context?.close());
