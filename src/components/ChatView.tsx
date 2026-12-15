import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowUp, Boxes, Check, ChevronRight, ChevronUp, Copy, SlidersHorizontal, Square } from 'lucide-react';
import { effortLabels, modelName, service, type Chat, type Connection } from '../providers';
import { Logo } from './Welcome';
import '../chat.css';

type Props = {
  chat?: Chat;
  connection: Connection;
  chooseModel: () => void;
  setEffort: (value: number) => void;
  text: string;
  setText: (text: string) => void;
  loading: boolean;
  error: string;
  send: () => void;
  stop: () => void;
};

function ModelControls({connection, chooseModel, setEffort}: Pick<Props,'connection'|'chooseModel'|'setEffort'>) {
  const [expanded, setExpanded] = useState(false);
  const option = service(connection.provider).models.find(([id]) => id === connection.model);
  const adjustable = !option || !!option[2];
  const level = adjustable ? effortLabels[connection.effort] : 'モデル既定';
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!expanded) return;
    const button = trigger.current!;
    const popup = panel.current!;
    const position = () => {
      const rect = button.getBoundingClientRect();
      const width = document.documentElement.clientWidth;
      const height = window.innerHeight;
      popup.style.left = `${Math.max(12, Math.min(rect.left, width - popup.offsetWidth - 12))}px`;
      const top = rect.top - popup.offsetHeight - 10;
      popup.style.top = `${Math.max(10, top >= 10 ? top : Math.min(rect.bottom + 10, height - popup.offsetHeight - 10))}px`;
    };
    function dismiss(event:Event) {
      const target = event.target as Node;
      if (!popup.contains(target) && !button.contains(target)) setExpanded(false);
    }
    position();
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    return () => {
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true);
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
    };
  }, [expanded]);
  return <div className="chat-model-control" onKeyDown={e => {
    if (e.key === 'Escape' && expanded) {setExpanded(false); trigger.current?.focus();}
  }}>
    <button ref={trigger} type="button" className="effort-caption" aria-expanded={expanded} aria-controls="level-options" onClick={() => setExpanded(!expanded)}>
      <SlidersHorizontal size={17}/>思考量：{level}<ChevronUp size={15}/>
    </button>
    <div ref={panel} id="level-options" role="group" aria-label="モデルと思考量" hidden={!expanded}>
      <button type="button" className="chat-model-button" title="モデルを変更" onClick={() => {setExpanded(false); trigger.current?.focus(); chooseModel();}} aria-haspopup="dialog">
        {connection.model ? <Logo key={connection.provider} id={connection.provider}/> : <Boxes size={19}/>}
        <span>{modelName(connection) || 'モデルを選択'}</span><ChevronRight size={17}/>
      </button>
      <div className="level-title">思考レベル<strong>{level}</strong></div>
      {adjustable ? <>
        <input type="range" min="0" max="3" step="1" aria-label="思考量" aria-valuetext={level} value={connection.effort} onChange={e => setEffort(Number(e.target.value))}/>
        <div className="effort-labels">{effortLabels.map((label, index) => <button type="button" key={label} aria-pressed={connection.effort === index} onClick={() => setEffort(index)}>{label}</button>)}</div>
      </> : <p className="note">このモデルでは思考量を調整できません。</p>}
    </div>
  </div>;
}

export default function ChatView(props: Props) {
  const {chat, text, setText, loading, error, send, stop} = props;
  const messages = chat?.messages || [];
  const [copied,setCopied] = useState(-1);
  const scroll = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const following = useRef(true);
  useEffect(() => {
    if (input.current) {
      input.current.style.height = 'auto';
      input.current.style.height = `${input.current.scrollHeight}px`;
    }
  },[text]);
  useEffect(() => {
    if (scroll.current && following.current) scroll.current.scrollTop = scroll.current.scrollHeight;
  },[chat,loading,error]);
  async function copy(index:number) {
    try {
      await navigator.clipboard.writeText(messages[index].content);
      setCopied(index);
      window.setTimeout(() => setCopied(-1),1600);
    } catch { window.alert('コピーできませんでした。本文を選択してコピーしてください。'); }
  }
  return <section className={'chat-page' + (chat ? '' : ' fresh')}>
    {!chat ? <div className="empty-chat"><img src="/spark.svg" alt=""/><h2>何を話しましょうか？</h2></div> :
      <div className="messages" ref={scroll} role="log" onScroll={e => {
        const el = e.currentTarget;
        following.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
      }}>
        {messages.map((message, i) => <article className={'message '+message.role} key={i}>
          {message.role === 'assistant' && <div className="message-label"><img src="/spark.svg" alt=""/>{message.model}</div>}
          <p>{message.content}</p>
          {message.role === 'assistant' && <button className="icon" title={copied === i ? 'コピーしました' : 'コピー'} onClick={() => copy(i)}>{copied === i ? <Check size={16}/> : <Copy size={16}/>}</button>}
        </article>)}
        {loading && messages[messages.length-1]?.role === 'user' && <p className="note" role="status">考えています…</p>}
      </div>}
    <div className="composer-wrap">
      {error && <p className="chat-error" role="alert">{error}</p>}
      <form className="composer" onSubmit={e => { e.preventDefault(); following.current = true; send(); }}>
        <textarea autoFocus ref={input} rows={1} placeholder="メッセージを入力" aria-label="メッセージ" value={text} onChange={e => setText(e.target.value)} onKeyDown={e => {
          if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing || e.keyCode === 229) return;
          e.preventDefault();
          if (!loading) e.currentTarget.form?.requestSubmit();
        }}/>
        <ModelControls connection={props.connection} chooseModel={props.chooseModel} setEffort={props.setEffort}/>
        {loading ? <button className="send-button" key="stop" type="button" onClick={stop} aria-label="生成を停止"><Square size={15} fill="currentColor"/></button> :
          <button className="send-button" key="send" type="submit" disabled={!text.trim()} aria-label="送信"><ArrowUp size={22}/></button>}
      </form>
    </div>
  </section>;
}
