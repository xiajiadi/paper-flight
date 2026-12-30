// Only these first two destinations are personal. The other labels share
// the studio's fictional bylines and take visitors to the platform itself.
export const channels = [
    ['GitHub', '@xiajiadi', 'https://github.com/xiajiadi'],
    ['ChatGPT', '@xiajiadi520', 'https://chatgpt.com/u/xiajiadi520'],
    ['WeChat', 'TaoziPost38', 'https://weixin.qq.com/'],
    ['Instagram', '@halfpast.sakura', 'https://www.instagram.com/'],
    ['X', '@framebylake', 'https://x.com/'],
    ['YouTube', '@LakeFrame_0520', 'https://www.youtube.com/'],
    ['TikTok', '@whale.in.ink', 'https://www.tiktok.com/'],
    ['Facebook', '@Rewind.Taozi', 'https://www.facebook.com/'],
    ['QQ', 'PaperKite_27', 'https://im.qq.com/'],
    ['Bilibili', 'PaperPlane_07', 'https://www.bilibili.com/'],
    ['Douyin', 'tape_0738', 'https://www.douyin.com/'],
];

// X along the coast, height of sign, distance offshore
const moorings = [
    [-3.19,-.48,7.08],[3.33,-.49,7.36],[0,-.65,6.86],
    [-2.01,.41,10.25],[1.79,.33,10.3],[-6.27,-.32,8.48],[6.98,-.22,8.55],
    [-5.75,.58,11.34],[6.79,.65,11.77],[-10.9,.19,10.4],[11.28,.27,11.05],
];

// Keep the far corner of the pier in sight in portrait view.
export const dockScale=aspect=>Math.min(1,aspect*1.09);

export function layout(i,aspect){
    if(aspect<1.26){
        const row=i<3?0:i<7?1:2;
        const col=[-1,1,0,-.5,.5,-1.5,1.5,-.5,.5,-1.5,1.5][i];
        const s=Math.min(1,aspect/.81);
        const lift=[.12,.045,-.06,.11,-.04,-.075,.055,.15,-.04,.06,.125][i];
        const z=[5.25,7.45,10.55][row];
        return {position:[col*[2.17,2.12,2.69][row]*s,[-.79,-.12,.66][row]+lift*s,-z],
            size:Math.min(.85,s*.85)*(row===2?1.15:row===0?.94:1),compact:true};
    }
    const [x,y,z]=moorings[i];
    const k=Math.min(1,aspect/1.79);
    return {position:[x*k,y,-z],size:(i<3?.97:.87)*k,compact:false};
}
