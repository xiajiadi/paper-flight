import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { getMusicVolume, setMusicVolume, playBackgroundMusic, setMix } from '../utils/audioManager';
import { cue } from '../utils/effects';

const AudioContext = createContext(null);
export const useAudio = () => useContext(AudioContext);

export function AudioProvider({children}) {
    const [isMuted,setMuted]=useState(()=>localStorage.getItem('audio_muted')==='true');
    const [globalVolume,setEffects]=useState(()=>Number(localStorage.getItem('audio_volume')??.5));
    const [ambienceVolume,setMusic]=useState(getMusicVolume);
    useEffect(()=>{
        localStorage.setItem('audio_muted',String(isMuted));
        localStorage.setItem('audio_volume',String(globalVolume));
        setMix(isMuted,globalVolume);
    },[isMuted,globalVolume]);

    const toggleMute=useCallback(()=>{
        if(isMuted){
            playBackgroundMusic();
            if(!globalVolume&&!ambienceVolume){
                setEffects(.5);
                setMusic(.3);
                setMusicVolume(.3);
            }
        }
        setMuted(!isMuted);
    },[isMuted,globalVolume,ambienceVolume]);
    function adjustMusic(value){
        setMusic(value);
        setMusicVolume(value);
        if(value>0){playBackgroundMusic();setMuted(false);}
    }
    function adjustEffects(value){
        setEffects(value);
        if(value>0)setMuted(false);
    }
    return <AudioContext.Provider value={{
        isMuted,toggleMute,globalVolume,ambienceVolume,
        setGlobalVolume:adjustEffects,setMusicVolume:adjustMusic,
        play:cue,enableAudio:playBackgroundMusic
    }}>{children}</AudioContext.Provider>;
}
