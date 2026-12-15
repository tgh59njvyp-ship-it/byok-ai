import { Boxes, CircleHelp, KeyRound, Menu, MessageSquare, PanelLeft, Plus, Search, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

export function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog ref={ref} aria-label={title} onCancel={close} onClick={e => {
    if (e.target === ref.current) close();
  }}>
    <div className="dialog-body">
      <div className="dialog-head"><h2>{title}</h2><button className="icon" aria-label="閉じる" onClick={close}><X size={20}/></button></div>
      {children}
    </div>
  </dialog>;
}

type Props = {
  history: { id: string; title: string }[];
  current?: string;
  home: () => void;
  start: () => void;
  open: (id: string) => void;
  remove: (id: string) => void;
  keys: () => void;
  models: () => void;
  children: ReactNode;
};

export function Shell(props: Props) {
  const [hidden, setHidden] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [help, setHelp] = useState(false);
  const [deleting, setDeleting] = useState('');
  const matches = props.history.filter(chat => chat.title.toLowerCase().includes(query.trim().toLowerCase()));
  function visit(action: () => void) {
    setDrawer(false);
    setSearching(false);
    setQuery('');
    action();
  }
  return <div className={'app' + (hidden ? ' collapsed' : '') + (drawer ? ' expanded' : '')} onKeyDown={e => {
    if (e.key === 'Escape' && !document.querySelector('dialog[open]')) setDrawer(false);
  }}>
    {drawer && <button aria-label="メニューを閉じる" className="shade" onClick={() => setDrawer(false)}/>}
    <aside aria-label="サイドバー">
      <div className="rail-head">
        <button className="brand" onClick={() => visit(props.home)} aria-label="スタート画面に戻る"><img src="/spark.svg" alt=""/>BYOK AI</button>
        <button className="icon" title="サイドバーを閉じる" onClick={() => { setHidden(true); setDrawer(false); }}><PanelLeft size={20}/></button>
      </div>
      <button className="rail-action new-chat" onClick={() => visit(props.start)}><Plus size={21}/>新しいチャット</button>
      <button className="rail-action" onClick={() => visit(props.models)}><Boxes size={19}/>モデル</button>
      {searching ? <div className="search"><Search size={18}/><input autoFocus value={query} aria-label="チャットを検索" placeholder="チャットを検索" onChange={e => setQuery(e.target.value)} onKeyDown={e => {
        if (e.key === 'Escape') { e.stopPropagation(); setSearching(false); setQuery(''); }
      }}/><button className="icon" title="検索を閉じる" onClick={() => { setSearching(false); setQuery(''); }}><X size={17}/></button></div> :
      props.history.length > 0 && <button className="rail-action" onClick={() => setSearching(true)}><Search size={19}/>チャットを検索</button>}
      <h3>{searching ? '検索結果' : '最近のチャット'}</h3>
      <div className="history">
        {!matches.length && <p>{query ? '見つかりませんでした' : 'まだチャットはありません'}</p>}
        {matches.map(chat => <div key={chat.id} className={'history-row' + (props.current === chat.id ? ' active' : '')}>
          <button onClick={() => visit(() => props.open(chat.id))}><MessageSquare size={16}/><span>{chat.title}</span></button>
          <button className="icon" aria-label="チャットを削除" onClick={() => setDeleting(chat.id)}><Trash2 size={16}/></button>
        </div>)}
      </div>
      <div className="rail-base">
        <button className="rail-action" onClick={() => visit(props.keys)}><KeyRound size={19}/>APIキー設定</button>
        <button className="icon" title="使い方" onClick={() => visit(() => setHelp(true))}><CircleHelp size={19}/></button>
      </div>
    </aside>
    <main>
      <header>
        <button className="icon desktop-open" title="サイドバーを開く" onClick={() => setHidden(false)}><PanelLeft size={20}/></button>
        <button className="icon mobile-open" title="メニューを開く" onClick={() => setDrawer(true)}><Menu size={22}/></button>
        <button className="brand" onClick={props.home}>BYOK AI</button>
        <button className="icon" title="APIキー設定" onClick={props.keys}><KeyRound size={19}/></button>
      </header>
      {props.children}
    </main>
    {help && <Modal title="BYOK AI の使い方" close={() => setHelp(false)}>
      <div className="guide">
        <h3>1. APIキーを設定する</h3><p>「APIキー設定」で保存したキーと接続先は、このブラウザで次回も使えます。削除するにはキー欄を空にして「APIキーを削除」を押します。会話履歴は保存されません。</p>
        <h3>2. モデルの候補を選ぶ</h3><p>サイドバーの「モデル」でプロバイダを開き、表示したいモデルにチェックを入れます。「モデルを取得」で接続先の一覧を読み込めます。</p>
        <h3>3. チャットする</h3><p>入力欄の「思考量」から「モデルを選択」を押し、プロバイダ、モデルの順に選びます。送信すると、会話履歴も含めて選択中の接続先に直接送られます。利用料金は各社の契約に従います。</p>
      </div>
      <button className="primary full" onClick={() => {setHelp(false);props.keys();}}>APIキー設定へ</button>
    </Modal>}
    {deleting && <Modal title="チャットを削除しますか？" close={() => setDeleting('')}>
      <p className="note">この操作は取り消せません。</p>
      <div className="actions"><button className="secondary" onClick={() => setDeleting('')}>キャンセル</button><button className="primary" onClick={() => {props.remove(deleting); setDeleting('');}}>削除</button></div>
    </Modal>}
  </div>;
}
