import { useState } from 'react';
import { Eye, EyeOff, KeyRound } from 'lucide-react';
import { services, service, type Connection, type Format } from '../providers';
import { endpoint } from '../api';
import { saveConnection } from '../connectionStore';
import { Logo } from './Welcome';
import { Modal } from './Shell';

export function KeyDialog({connections,initial,close,save}:{
  connections:Record<string,Connection>;
  initial:string;
  close:()=>void;
  save:(value:Connection)=>void;
}) {
  const [draft,setDraft] = useState(connections[initial]);
  const current = service(draft.provider);
  const original = connections[current.id];
  const [reveal,setReveal] = useState(false);
  const [error,setError] = useState('');
  const [saving,setSaving] = useState(false);
  const [temporary,setTemporary] = useState<Connection | null>(null);
  const custom = current.id === 'custom';

  function update(data:Partial<Connection>) {
    setError('');
    setTemporary(null);
    setDraft({...draft,...data});
  }
  async function submit() {
    if (saving) return;
    const value = {...draft,baseUrl:draft.baseUrl.trim(),key:draft.key.trim()};
    try {
      endpoint(value.baseUrl,value.format);
      if (/[^\x21-\x7e]/.test(value.key)) throw new Error('APIキーに使えない文字が含まれています。');
      const changed = value.baseUrl !== original.baseUrl || value.format !== original.format;
      if (changed || value.key !== original.key) {
        value.modelIds = undefined;
        value.model = '';
        value.effort = 0;
      }
      if (changed && original.baseUrl) {
        value.manualIds = undefined;
        value.enabledIds = undefined;
      }
    } catch (e) { setError((e as Error).message); return; }
    setSaving(true);
    setTemporary(null);
    try {
      await saveConnection(value);
      save(value);
    } catch {
      setError(value.key ? 'ブラウザに保存できませんでした。サイトデータの保存を許可してください。' : '保存済みのキーを削除できませんでした。ブラウザの設定をご確認ください。');
      if (value.key) setTemporary(value);
    } finally {
      setSaving(false);
    }
  }
  return <Modal title="APIキー設定" close={saving ? () => {} : close}>
    <form className="fields" inert={saving} onSubmit={e => {e.preventDefault();submit();}}>
      <label>プロバイダ
        <div className="select-provider"><Logo key={current.id} id={current.id}/>
          <select value={current.id} onChange={e => {setDraft(connections[e.target.value]);setReveal(false);setError('');setTemporary(null);}}>
            {services.map(s => <option key={s.id} value={s.id}>{s.name}{connections[s.id].key ? '（設定済み）' : ''}</option>)}
          </select>
        </div>
      </label>
      <details key={current.id} open={custom || draft.baseUrl !== current.url || draft.format !== current.format}>
        <summary>API形式・ベースURL</summary>
        <label>API形式<select value={draft.format} onChange={e => update({format:e.target.value as Format})}>
          <option value="chat">OpenAI Chat Completions</option><option value="anthropic">Anthropic Messages</option><option value="responses">OpenAI Responses</option>
        </select></label>
        <label>ベースURL<input type="url" value={draft.baseUrl} spellCheck={false} placeholder="https://api.example.com/v1" onChange={e => update({baseUrl:e.target.value,key:''})}/></label>
        <small>信頼できる接続先を指定してください。URLを変更するとキーはクリアされます。</small>
      </details>
      <label>APIキー
        <div className="secret"><KeyRound size={17}/><input autoComplete="off" autoCapitalize="none" spellCheck={false} type={reveal?'text':'password'} value={draft.key} placeholder="APIキーを入力" onChange={e => update({key:e.target.value})}/><button type="button" className="icon" title={reveal?'キーを隠す':'キーを表示'} onClick={() => setReveal(!reveal)}>{reveal?<EyeOff size={18}/>:<Eye size={18}/>}</button></div>
        <small>キーはこのブラウザに保存し、{draft.baseUrl === current.url && !custom ? current.name : '指定のURL'} に直接送信します。共有端末では保存しないでください。</small>
      </label>
      {error && <p role="alert">{error}</p>}
      <button type="submit" className="primary" disabled={saving || (!draft.key.trim() && !original.key)}>{saving ? '処理中…' : !draft.key.trim() && original.key ? 'APIキーを削除' : '保存'}</button>
      {temporary && <button type="button" className="secondary" onClick={() => save(temporary)}>保存せず今回だけ使う</button>}
    </form>
  </Modal>;
}
