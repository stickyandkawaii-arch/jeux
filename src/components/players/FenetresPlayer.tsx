import React, { useEffect, useRef } from 'react';

type Props = {
  gameData: {streetIndex: number};
  onComplete: (score: number, maxScore: number, timeSpent: number) => void;
};

export function FenetresPlayer({gameData,onComplete}: Props) {
  const ref = useRef<HTMLIFrameElement>(null);
  const complete = useRef(onComplete);
  complete.current = onComplete;
  const index = gameData.streetIndex;
  useEffect(()=>{
    const start = Date.now();
    const won = new Set<number>();
    const receive = (e: MessageEvent) => {
      if(e.origin !== location.origin || e.source !== ref.current?.contentWindow || e.data?.type !== 'vb-window-win') return;
      const i = e.data.board;
      if (!Number.isInteger(i) || i<0 || i>=20 || i%5 !== index || won.has(i)) return;
      won.add(i);
      complete.current(1,1,Math.floor((Date.now()-start)/1000));
    };
    window.addEventListener('message',receive);
    return ()=>window.removeEventListener('message',receive);
  },[index]);
  return <iframe ref={ref} title="Les fenêtres de Valbrume" src={'/Fenetres-Valbrume.html?rue='+index} style={{width:'100%',height:'85dvh',border:0,borderRadius:14}}/>;
}
