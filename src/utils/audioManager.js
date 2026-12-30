// One persistent player for the whole visit. Room changes mustn't seek it.
import { initEffects, mixEffects } from './effects';

let player, unlocked=false;
let muted=localStorage.getItem('audio_muted')==='true';
let level=Number(localStorage.getItem('music_volume') ?? .3);
export const getMusicVolume=()=>level;

function updateMusic(){
    if(!player)return;
    // Leave headroom for the louder middle of the supplied recording.
    player.volume=.4*level;
    if(!unlocked || muted || !level || document.hidden){
        player.pause();
    }else if(player.paused){
        player.play().catch(e=>{
            if(e.name!=='AbortError' && e.name!=='NotAllowedError')console.warn('Music playback:',e);
        });
    }
}
export function initAudio(){
    if(!player){
        player=new Audio();
        player.preload='none';
        player.src='/sounds/a-little-story.mp3';
        player.loop=true;
    }
    document.addEventListener('visibilitychange',updateMusic);
    return ()=>{
        document.removeEventListener('visibilitychange',updateMusic);
        player.pause();
    };
}
export function playBackgroundMusic(){
    if(!player)initAudio();
    unlocked=true;
    initEffects();
    updateMusic();
}
export function setMix(isMuted,volume){
    muted=isMuted;
    mixEffects(isMuted?0:volume);
    updateMusic();
}
export function setMusicVolume(volume){
    level=Math.min(1,Math.max(0,volume));
    localStorage.setItem('music_volume',String(level));
    updateMusic();
}
if(import.meta.hot)import.meta.hot.dispose(()=>{
    document.removeEventListener('visibilitychange',updateMusic);
    player?.pause();
});
