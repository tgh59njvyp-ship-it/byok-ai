import { useEffect, useRef, useState } from 'react';
import { Plus, RefreshCw } from 'lucide-react';
import { availableModels, modelName, visibleModels, type Connection } from '../providers';
import { listModels } from '../api';

export function ModelSettings({connection, update, openKeys, close}:{
  connection:Connection;
  update:(value:Connection)=>void;
  openKeys:()=>void;
  close:()=>void;
}) {
  const [manual,setManual] = useState('');
  const [query,setQuery] = useState('');
  const [error,setError] = useState('');
  const [loading,setLoading] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => {
    pending.current?.abort();
    pending.current = null;
  }, []);

  const ids = availableModels(connection);
  const enabled = new Set(visibleModels(connection));
  const search = query.trim().toLowerCase();
  const matches = ids.filter(id => !search || `${id} ${modelName(connection,id)}`.toLowerCase().includes(search));
  function toggle(group:string[], checked:boolean) {
    for (const id of group) {
      if (checked) enabled.add(id);
      else enabled.delete(id);
    }
    update({...connection,enabledIds:[...enabled]});
  }
  function add() {
    const id = manual.trim();
    if (!id || loading) return;
    enabled.add(id);
    const manualIds = ids.includes(id) ? connection.manualIds : [id,...(connection.manualIds ?? [])];
    update({...connection,manualIds,enabledIds:[...enabled]});
    setManual('');
    setQuery('');
    setError('');
  }
  async function refresh() {
    const controller = new AbortController();
    pending.current = controller;
    setError('');
    setLoading(true);
    const timeout = window.setTimeout(() => controller.abort(), 20000);
    try {
      const modelIds = await listModels(connection,controller.signal);
      if (pending.current !== controller) return;
      update({...connection,modelIds});
      setQuery('');
    } catch (err) {
      if (pending.current !== controller) return;
      if (controller.signal.aborted) setError('取得がタイムアウトしました。もう一度お試しください。');
      else if (err instanceof TypeError) setError('接続できません。URLとブラウザからの接続許可（CORS）をご確認ください。');
      else if (err instanceof SyntaxError) setError('モデル一覧を読み取れません。ベースURLをご確認ください。');
      else setError((err as Error).message);
    } finally {
      window.clearTimeout(timeout);
      if (pending.current === controller) {
        pending.current = null;
        setLoading(false);
      }
    }
  }
  const all = matches.every(id => enabled.has(id));
  return <div className="model-settings">
    <p className="note">チェックしたモデルが切り替え候補に表示されます。</p>
    <div className="model-heading">
      <span role="status">{enabled.size} / {ids.length} 件を選択</span>
      {connection.key ? <button className="fetch-models" onClick={refresh} disabled={loading}>
        <RefreshCw size={16}/>{loading ? '取得中…' : 'モデルを取得'}
      </button> : <button className="fetch-models" onClick={openKeys}>APIキーを設定</button>}
    </div>
    {error && <p role="alert">{error}</p>}
    {(ids.length > 8 || query) && <input type="search" aria-label="モデルを検索" placeholder="モデルを検索" value={query} onChange={e => setQuery(e.target.value)}/>}
    {ids.length > 0 && <div className="model-list" key={query}>
      {matches.length ? <label className="choice bulk-choice"><input type="checkbox" disabled={loading} checked={all} onChange={e => toggle(matches,e.target.checked)}/>{search ? '検索結果をすべて選択' : 'すべて選択'}</label> : <p className="note">該当するモデルがありません。</p>}
      {matches.map(id => <label className="choice" key={id} title={id}>
        <input type="checkbox" disabled={loading} checked={enabled.has(id)} onChange={e => toggle([id],e.target.checked)}/>
        <span>{modelName(connection,id)}</span>
      </label>)}
    </div>}
    <form className="add-model" onSubmit={e => {e.preventDefault();add();}}>
      <input aria-label="モデルID" placeholder="モデルIDを入力" autoCapitalize="none" spellCheck={false} value={manual} onChange={e => setManual(e.target.value)}/>
      <button className="secondary" aria-label="モデルを追加" title="モデルを追加" disabled={!manual.trim() || loading}><Plus size={19}/></button>
    </form>
    <button className="primary" onClick={close} disabled={loading}>完了</button>
  </div>;
}
