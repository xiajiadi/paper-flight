import { MathUtils, Vector3 } from 'three';
import { guidePoint } from '../../crabJourney';
import { spring } from '../../inkWash';

const {smoothstep, clamp}=MathUtils;
const screen=new Vector3();

export function pilot() {
    return {mode:'shoulder', at:0, grip:0, side:1, x:{x:0,v:0}, recovered:-10, flights:0, retry:0};
}

// The little passenger runs against the acceleration until he runs out of wing.
// Only a cloud still in reach at the end of the jump can catch him.
export function passenger(p,flight,plane,portrait,clouds,camera,dt) {
    const speed=Math.abs(flight.speed), now=flight.clock;
    const change = mode => { p.mode=mode; p.at=now; };
    let angle=0, id=p.recovered>0?'rescue-'+p.flights:'plane', action='look', tip, lineId;
    let parent=plane, x=0,y=.115,z=-.22;
    if (p.mode==='shoulder' && flight.started) {change('ride'); p.retry=now+.62;}
    if (p.mode==='shoulder') {
        parent=portrait; id='cloud-rest'; x=-.19; y=.186; z=.02;
        action=now%4<2?'wave':'look';
        tip=flight.touch?'往上划，给飞机一点风！':'滚一下，我来当副驾驶！';
        lineId='board';
    } else {
        const elapsed=now-p.at;
        if(p.mode==='ride') {
            p.grip=clamp(p.grip+dt*(speed>9.5 ? (speed-8)*.22 : -1.32),0,2);
            if(speed>9.5 && p.grip<.18) p.side=flight.bank.x>=0?1:-1;
            const slip=smoothstep(p.grip,.2,.93);
            const idle=speed<3;
            if(idle && now-flight.started>5 && now-p.recovered>5) {
                const hints=[
                    '咱们兜了一圈。再飞一趟？',
                    '试试用鼠标给奖状镶道金边。',
                    '喀纳斯的水，像打翻了一瓶蓝墨水。',
                    '天快黑了，桥那头正好亮灯。',
                    '那只蓝气球，能借我挂一会儿吗？',
                ];
                tip=hints[flight.station];
                if(tip && (!flight.touch || flight.station!==1)) lineId='sight-'+flight.station;
                else tip=null;
            }
            const run=speed>7 && slip<.26;
            x=spring(p.x, p.side*(slip*.911+(1-slip)*(run?-.18:.09*Math.sin(now*1.35))),dt,89,15);
            z+=slip*.46-(run?.26:0);
            y-=slip*.08;
            angle=flight.bank.x + slip*p.side*.45;
            action=slip>.88?'cling':run?'dash':idle?'look':'walk';
            if(slip>.76) {
                tip='慢一点！我只剩一只钳子啦！'; lineId='grip-'+p.flights;
            }
            if(!flight.reduced && now>p.retry && p.grip>1.42 && speed>10.5) {
                let best=Infinity, choice;
                for (const m of clouds) {
                    if(!m?.visible || m.material.opacity < .36 || m.userData.depth < speed*.78+6 || m.userData.depth>35) continue;
                    m.getWorldPosition(screen).project(camera);
                    if(Math.abs(screen.x)>.79 || Math.abs(screen.y)>.58) continue;
                    const dist=Math.hypot(screen.x-p.side*.36, screen.y+.26);
                    if(dist<best) { best=dist; choice=m; }
                }
                p.flights++;
                p.cloud=choice;
                p.startX=x;
                p.startZ=z;
                p.impacted=false;
                p.caught=!!choice && best<.94;
                change(p.caught?'cloud':'tumble');
            }
        } else if(p.mode==='cloud'){
            parent=p.cloud; x=0; y=.38; z=0;
            id='perch-'+p.flights;
            if(elapsed>.63 && !p.impacted) {p.impacted=true; parent.userData.load.v=-2.6;}
            parent.userData.occupied=elapsed>.59;
            tip='这朵云顺路，我搭一站！'; lineId=id;
            action='wave';
            parent.getWorldPosition(screen).project(camera);
            if(!parent.visible || elapsed>2.5 || (elapsed>.85 && speed<7) || Math.abs(screen.x)>.92 || parent.userData.depth<6) {
                parent.userData.occupied=false;
                change('return');
            }
        } else if(p.mode==='tumble'){
            const t=clamp(elapsed/1.28,0,1);
            x=p.startX+p.side*1.6*t;y=.07+1.6*t-4*t*t;z=p.startZ+t*2;
            angle=(t*6.28+.45)*p.side;
            action='hang';
            if(t===1) change('return');
        } else {
            p.grip=p.x.x=p.x.v=0; p.retry=now+2.4;
            p.recovered=now; change('ride'); id='rescue-'+p.flights;
        }
        if(now-p.recovered<3 && !tip) {
            tip=p.caught?'回来了，云上有点凉。':'刚才那段，算特技飞行。';
            lineId='safe-'+p.flights;
        }
    }
    guidePoint('sky',parent,x,y,z,{id,angle,action,tip,lineId:lineId||'cruise',facing:p.side});
    return parent.localToWorld(screen.set(x,y,z)).project(camera);
}
