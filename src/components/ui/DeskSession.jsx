import { cue } from '../../utils/effects';
import { useEffect, useRef, useState } from 'react';
import { journey } from '../canvas/crabJourney';
import '../../styles/DeskSession.css';

const tasks = [
    ['Read', 'TaoziLake.jsx', '找到湖面和岸边的柳树'],
    ['Edit', 'wind.js', '让风慢一点，柳枝晚半拍'],
    ['Render', '桃子湖', '风吹过来了，看看右边的湖面'],
];
const presets = ['换成夜景', '多吹点风', '飘点花瓣', '看看代码', '小克，你好'];
const initial = { night: false, wind: 1, petals: false, code: false };
const greeting = '我在给桃子湖添一阵风。你想改哪里？';
function answer(value, scene, count) {
    const next = { ...scene, code: false };
    const replies = [];
    const has = re => re.test(value);
    if (has(/我在哪|这是哪|什么地方/)) return [scene, '你在走廊的桃子湖工作台。右边是湖，左边是我。'];
    if (has(/重置|还原|reset/i)) return [initial, '回到晴天了。刚才的风也放回原处了。'];
    if (has(/夜|晚|黑|月亮|dark|night/i)) { next.night = true; replies.push('天黑了，湖面留一点月光。'); }
    if (has(/白天|晴|阳光|亮点|day|晨|太阳/i)) { next.night = false; replies.push('天亮了，教科院的窗户也亮了。'); }
    if (has(/风|吹|快|慢|wind/i)) {
        next.wind = has(/停|关|不要|无风|静/) ? 0 : has(/小点|轻|慢|微风/) ? .55 : 1.8;
        replies.push(next.wind === 0 ? '风停了，正好看倒影。' : next.wind < 1 ? '调成微风了。' : '风大啦！我得抓紧屏幕。');
    }
    if (has(/花|樱|瓣|petal/i)) {
        next.petals = !has(/关|去掉|清除|不要|取消/);
        replies.push(next.petals ? '借了门口的几片樱花。' : '花瓣都收好啦。');
    }
    if (has(/代码|源码|code|cat |diff|ls/i)) {
        next.code = true;
        replies.push('把当前参数写在预览里了，点画面就能切回来。');
    }
    if (replies.length) return [next, replies.join(' ')];
    if (has(/help|帮助|能做|怎么|指令|^\/?\?$/i)) return [scene,'试试「微风」「夜里飘花」「停风」。↑ 能翻上条命令，/clear 清屏，/reset 还原。'];
    if (has(/学校|师大|哪儿|什么地方|桃子湖/)) return [scene,'这里是湖南师范大学桃子湖，对岸就是教科院。仔细看，有两只小鸭子。'];
    if (has(/你好|hi\b|hello|小克|你是|名字/i)) return [scene,'我是小克，兼职导游，全职看风。敲代码的时候用两只钳子。'];
    if (has(/再见|拜拜|bye/i)) return [scene,'走的时候帮我把灯关上吧。按 Esc 就能回走廊。'];
    return [scene, ['我只会画这片湖。给我个时间和天气？比如「夜里起风了」。',
        '这个我还没学会。要不先试试「晴天飘花」？', '这招有点难，输入 /help 看看我拿手的几招。'][count % 3]];
}

function Console({ close }) {
    const [scene,setScene] = useState(initial);
    const [history,setHistory] = useState([]);
    const [step,setStep] = useState(0);
    const [value,setValue] = useState('');
    const [clear,setClear] = useState(false);
    const log = useRef(), input = useRef(), pin = useRef(), dialog = useRef();
    useEffect(() => {
        const guide = document.querySelector('.crab-guide');
        const parent = guide.parentNode;
        dialog.current.append(guide);
        dialog.current.showModal();
        input.current.focus({ preventScroll:true });
        journey.terminal = pin.current;
        const timers = tasks.map((_,i)=>setTimeout(()=>setStep(n=>Math.max(n,i+1)),800+i*950));
        return () => { parent.append(guide); timers.forEach(clearTimeout); journey.terminal = null; };
    }, []);
    useEffect(() => { log.current.scrollTop = log.current.scrollHeight; }, [history, step]);
    const run = raw => {
        const cmd = raw.trim();
        if (!cmd) return;
        cue('keys',{volume:.73});
        if (/^\/?(exit|quit|退出)$/i.test(cmd)) return close();
        if (/^\/?(clear|清屏)$/i.test(cmd)) { setClear(true); setHistory([]); }
        else {
            const [next,reply] = answer(cmd,scene,history.length);
            setScene(next);
            setHistory(h=>[...h.slice(-39),{cmd,reply}]);
            setStep(tasks.length);
        }
        setValue('');
        input.current.focus({ preventScroll:true });
    };
    return <dialog ref={dialog} aria-label="小克的电脑" className="desk-window"
        onCancel={e=>{e.preventDefault();close();}} onClick={e=>{if(e.target===dialog.current) close();}}>
      <div className="desk-shell">
        <header><i/><i/><i/><strong>桃子湖工作台</strong><button aria-label="关闭电脑" onClick={close}>×</button></header>
        <main>
            <section className="desk-chat">
                <h2><img className="desk-spark" src="/textures/studio/carry-0.svg" alt="" /> Claude Code <small>~/studio</small></h2>
                <div className="desk-log" ref={log} role="log">
                    {!clear && <>
                        <p>❯ 给桃子湖添一阵风</p>
                        {tasks.slice(0,step).map(([verb,file,note])=><p key={verb}><em>✓ {verb}</em> {file}<br/><small>{note}</small></p>)}
                        {step<3 ? <p className="thinking"><img className="desk-spark" src="/textures/studio/carry-0.svg" alt="" /> 正在画风…</p> : <p>{greeting}</p>}
                    </>}
                    {history.map(({cmd,reply},i)=><div key={i}><p>❯ {cmd}</p><p><img className="desk-spark" src="/textures/studio/carry-0.svg" alt="" /> {reply}</p></div>)}
                </div>
                <form onSubmit={e=>{e.preventDefault();run(value);}}>
                    <b>❯</b><input ref={input} aria-label="和小克说话" autoComplete="off" maxLength={180} placeholder="说点什么，或输入 /help"
                        value={value} onChange={e=>{setValue(e.target.value);cue('key',{volume:.68});}}
                        onKeyDown={e=>{if(e.key==='ArrowUp')setValue(history.at(-1)?.cmd||'');}}/>
                    <button aria-label="发送">↵</button>
                </form>
            </section>
            <section className="desk-preview">
                <div>预览 <span>TAOZI LAKE</span><span ref={pin} className="desk-pin"/></div>
                <button className={'desk-lake'+(scene.night?' night':'')} onClick={()=>setScene({...scene,code:!scene.code})}
                    aria-label="切换画面与代码" style={{'--breeze':(6/(scene.wind||1))+'s','--play':scene.wind && step>=2?'running':'paused'}}>
                    <span className="desk-water"/>
                    {scene.petals && Array.from({length:16},(_,i)=><i key={i} style={{top:(i*23%81)+'%',animationDelay:-(i*.79)+'s'}}/>)}
                    {scene.code && <code>{'const lake = {\n  light: "'+(scene.night?'moon':'sun')+'",\n  wind: '+scene.wind+',\n  petals: '+scene.petals+'\n}\n\nrender(lake)'}</code>}
                </button>
                <nav>{presets.map((text,i)=><button key={i} onClick={e=>run(e.currentTarget.textContent)}>
                    {i===0 && scene.night?'切回白天':i===1 && scene.wind>1?'停风':i===2 && scene.petals?'收起花瓣':text}
                </button>)}</nav>
            </section>
        </main>
        <footer><span>● {step<3?'绘制中':'本地预览'}</span>Esc　回走廊</footer>
      </div>
    </dialog>;
}
export default function DeskSession() {
    const [opened,setOpened] = useState(false);
    const done = useRef();
    useEffect(()=>{
        const open = e=>{done.current=e.detail;setOpened(true);};
        window.addEventListener('deskOpen',open);
        return ()=>{window.removeEventListener('deskOpen',open);done.current?.();};
    },[]);
    return opened ? <Console close={()=>{done.current?.(); done.current=null; setOpened(false);}}/> : null;
}
