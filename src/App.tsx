import { useEffect, useRef, useState } from 'react';
import { loadConnections } from './connectionStore';
import { Shell } from './components/Shell';
import { ModelDialog, type DialogMode } from './components/ModelDialog';
import { Welcome } from './components/Welcome';
import ChatView from './components/ChatView';
import { canChat, defaults, modelName, type Chat, type Connection, type Message } from './providers';
import { generate } from './api';

export default function App() {
  const [connections, setConnections] = useState(defaults);
  const [restoring, setRestoring] = useState(true);
  useEffect(() => {
    let active = true;
    loadConnections().then(saved => {
      if (active) setConnections(saved);
    }).catch(() => {
      // ブラウザが保存領域を制限していてもチャット画面は開けるようにする。
    }).finally(() => {
      if (active) setRestoring(false);
    });
    return () => { active = false; };
  }, []);
  const [provider, setProvider] = useState('openai');
  const [chats, setChats] = useState<Chat[]>([]);
  const [page, setPage] = useState('home');
  const [dialog, setDialog] = useState<DialogMode | null>(null);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const request = useRef<AbortController | null>(null);
  const connection = connections[provider];
  const activeChat = chats.find(chat => chat.id === page);

  function stop() {
    request.current?.abort();
    request.current = null;
    setLoading(false);
  }
  function navigate(target:string) {
    stop();
    setError('');
    setText('');
    setPage(target);
    const chat = chats.find(item => item.id === target);
    if (chat) setProvider(chat.provider);
  }
  function remove(id:string) {
    if (id === page) navigate('home');
    setChats(current => current.filter(chat => chat.id !== id));
  }
  function update(value:Connection) {
    const next = canChat(value) ? value : {...value,model:'',effort:0};
    setConnections(current => ({ ...current, [next.provider]: next }));
    setError('');
  }
  function select(value:Connection) {
    update(value);
    setProvider(value.provider);
    setDialog(null);
  }

  async function send() {
    const content = text.trim();
    if (!content || request.current) return;
    if (!canChat(connection)) {
      setDialog('model');
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setText('');
    setError('');
    setLoading(true);
    const id = activeChat?.id ?? `chat-${Date.now()}`;
    const messages:Message[] = [...(activeChat?.messages || []), {role:'user', content}];
    const chat:Chat = {id, messages, title:activeChat?.title || content.slice(0,32), provider};
    setPage(id);
    setChats(current => [chat,...current.filter(item => item.id !== id)]);
    let answer = '';
    try {
      await generate(connection, messages, controller.signal, delta => {
        if (controller.signal.aborted) return;
        answer += delta;
        const response:Message = {role:'assistant',content:answer,model:modelName(connection)};
        setChats(current => current.map(item => item.id === id ? {...item, messages:[...messages,response]} : item));
      });
    } catch (e) {
      if (controller.signal.aborted) return;
      if (!answer) {
        setText(current => current || content);
        setChats(current => activeChat ? current.map(item => item.id === id ? activeChat : item) : current.filter(item => item.id !== id));
        setPage(activeChat?.id ?? 'new');
      }
      setError(e instanceof TypeError ? '接続できません。URLとブラウザからの接続許可（CORS）をご確認ください。' : e instanceof SyntaxError ? '応答を読み取れません。API形式をご確認ください。' : (e as Error).message);
    } finally {
      if (request.current === controller) {
        request.current = null;
        setLoading(false);
      }
    }
  }

  return <Shell history={chats} current={page} home={() => navigate('home')} start={() => navigate('new')}
    open={navigate} remove={remove} keys={() => setDialog('keys')} models={() => setDialog('manage')}>
    {page === 'home' ? <Welcome start={() => navigate('new')}/> :
      <ChatView key={page} chat={activeChat} loading={loading} error={error} text={text} setText={setText}
        send={send} stop={stop} connection={connection} chooseModel={() => setDialog('model')}
        setEffort={effort => setConnections(current => ({...current,[provider]:{...current[provider],effort}}))}/>}
    {dialog && !restoring && <ModelDialog connections={connections} initial={provider} mode={dialog} close={() => setDialog(null)} update={update} select={select}/>}
  </Shell>;
}
