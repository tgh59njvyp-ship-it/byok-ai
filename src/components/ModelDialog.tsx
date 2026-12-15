import { useState } from 'react';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { modelName, service, services, visibleModels, type Connection } from '../providers';
import { Logo } from './Welcome';
import { Modal } from './Shell';
import { KeyDialog } from './KeyDialog';
import { ModelSettings } from './ModelSettings';
import './settings.css';

export type DialogMode = 'model' | 'manage' | 'keys';
type Props = {
  connections:Record<string,Connection>;
  initial:string;
  mode:DialogMode;
  close:()=>void;
  update:(value:Connection)=>void;
  select:(value:Connection)=>void;
};

export function ModelDialog({connections,initial,mode,close,update,select}:Props) {
  const [screen,setScreen] = useState(mode);
  const [provider,setProvider] = useState('');
  const [query,setQuery] = useState('');
  const manage = screen === 'manage';
  const back = () => {
    setQuery('');
    setProvider('');
    setScreen(mode);
  };
  if (screen === 'keys') {
    return <KeyDialog connections={connections} initial={provider || initial} close={close} save={value => {
      update(value);
      if (mode === 'keys' || !value.key) return close();
      setProvider(value.provider);
      setScreen(mode === 'manage' || !visibleModels(value).length ? 'manage' : 'model');
    }}/>;
  }
  const title = manage ? 'モデル' : provider ? 'モデルを選択' : 'プロバイダを選択';
  if (!provider) {
    const choices = services.filter(s => mode === 'manage' || connections[s.id].key.trim());
    return <Modal title={title} close={close}>
      {choices.length ? <div className="provider-list">
        {choices.map(s => <button key={s.id} className="choice" onClick={() => setProvider(s.id)}>
          <Logo id={s.id}/><span>{s.name}</span>
          {manage && <small>{visibleModels(connections[s.id]).length} 件</small>}
          <ChevronRight size={17}/>
        </button>)}
      </div> : <>
        <p className="note">APIキーが設定されているプロバイダがありません。</p>
        <button className="primary full" onClick={() => setScreen('keys')}>APIキーを設定</button>
      </>}
    </Modal>;
  }
  const connection = connections[provider];
  const models = visibleModels(connection);
  const matches = models.filter(id => `${id} ${modelName(connection,id)}`.toLowerCase().includes(query.trim().toLowerCase()));
  const current = provider === initial ? connection.model : '';
  const finish = () => {
    if (mode !== 'model') return close();
    setScreen('model');
  };
  return <Modal title={title} close={close}>
    <button className="model-back" onClick={back} aria-label="プロバイダ一覧に戻る">
      <ChevronLeft size={18}/><Logo id={provider}/>{service(provider).name}
    </button>
    {manage ? <ModelSettings connection={connection} update={update} openKeys={() => setScreen('keys')} close={finish}/> :
      models.length ? <>
        {models.length > 8 && <input className="model-search" type="search" aria-label="モデルを検索" placeholder="モデルを検索" value={query} onChange={e => setQuery(e.target.value)}/>}
        <div className="model-list" key={query}>
          {matches.map(id => <button key={id} title={id} className="choice" aria-pressed={current === id}
            onClick={() => select({...connection,model:id,effort:connection.model === id ? connection.effort : 0})}>
            <span>{modelName(connection,id)}</span>{current === id && <Check size={18}/>}
          </button>)}
          {!matches.length && <p className="note">該当するモデルがありません。</p>}
        </div>
      </> : <>
        <p className="note">表示するモデルがありません。切り替え候補を選んでください。</p>
        <button className="primary full" onClick={() => setScreen('manage')}>モデルを管理</button>
      </>}
  </Modal>;
}
