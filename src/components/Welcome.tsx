import { ArrowRight, Waypoints } from 'lucide-react';
import { useState } from 'react';
import { service } from '../providers';

export function Logo({ id }: {id:string}) {
  const [missing,setMissing] = useState(false);
  const item = service(id);
  if (!item.icon || missing) return <Waypoints size={19}/>;
  return <img alt="" className="provider-icon" referrerPolicy="no-referrer" src={`https://cdn.jsdelivr.net/npm/@lobehub/icons-static-svg@latest/icons/${item.icon}.svg`} onError={() => setMissing(true)}/>;
}

export function Welcome({start}:{start:()=>void}) {
  return <section className="welcome">
    <div className="hero">
      <img className="spark" src="/spark.svg" alt=""/>
      <h1>AIと話そう</h1>
      <p>自分のAPIキーで、好きなAIとチャット。</p>
      <button className="primary start" onClick={start}>スタート<ArrowRight size={20}/></button>
    </div>
  </section>;
}
