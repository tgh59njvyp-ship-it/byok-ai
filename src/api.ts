import type { Connection, Message, Format } from './providers';

const paths = {chat:'/chat/completions', anthropic:'/messages', responses:'/responses'};
export function endpoint(baseUrl: string, format: Format) {
  let url: URL;
  try { url = new URL(baseUrl); } catch { throw new Error('正しいベースURLを入力してください。'); }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) throw new Error('HTTPSのURLを指定してください。');
  if (url.username || url.password || url.search || url.hash) throw new Error('URLには認証情報、クエリやフラグメントを含めないでください。');
  const base = url.pathname.replace(/\/+$/, '');
  const suffix = Object.values(paths).find(path => base.endsWith(path));
  if (suffix && suffix !== paths[format]) throw new Error('ベースURLの末尾とAPI形式が一致しません。');
  url.pathname = suffix ? base : (base || '/v1') + paths[format];
  return url.href;
}

function authHeaders({format,key}:Connection) {
  const headers:Record<string,string> = {};
  if (format === 'anthropic') {
    headers['anthropic-version'] = '2023-06-01';
    headers['anthropic-dangerous-direct-browser-access'] = 'true';
    if (key) headers['x-api-key'] = key;
  } else if (key) headers.Authorization = `Bearer ${key}`;
  return headers;
}

export async function listModels(conn:Connection, signal:AbortSignal):Promise<string[]> {
  const url = new URL(endpoint(conn.baseUrl, conn.format));
  url.pathname = url.pathname.slice(0, -paths[conn.format].length) + '/models';
  const ids = new Set<string>();
  const cursors = new Set<string>();
  while (true) {
    const response = await fetch(url.href, {
      headers:authHeaders(conn), signal, cache:'no-store', credentials:'omit', redirect:'error', referrerPolicy:'no-referrer'
    });
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) throw new Error('APIキーとモデル一覧の取得権限をご確認ください。');
      if (response.status === 404 || response.status === 405) throw new Error('このURLではモデル一覧を取得できません。モデルIDを直接入力できます。');
      throw new Error(`モデル一覧の取得に失敗しました（${response.status}）。`);
    }
    const page = await response.json();
    const rows = Array.isArray(page) ? page : page?.data ?? page?.models;
    if (!Array.isArray(rows)) throw new Error('モデル一覧の形式を読み取れません。ベースURLをご確認ください。');
    for (const row of rows) {
      const id = typeof row === 'string' ? row : row?.id ?? row?.name;
      if (typeof id === 'string' && id.trim()) ids.add(id.trim());
    }
    if (!page.has_more || typeof page.last_id !== 'string' || cursors.has(page.last_id)) break;
    cursors.add(page.last_id);
    url.searchParams.set('after_id',page.last_id);
  }
  if (!ids.size) throw new Error('モデルが見つかりません。モデルIDを直接入力できます。');
  return [...ids].sort((a,b) => a.localeCompare(b, 'en', {numeric:true}));
}

function request(conn:Connection, messages:Message[]) {
  const {model, format, provider, effort} = conn;
  const history = messages.map(({role,content}) => ({role,content}));
  const level = ['', 'low', 'medium', 'high'][effort];
  const headers = {...authHeaders(conn), 'Content-Type':'application/json'};
  const body:Record<string,unknown> = {model, stream:true};
  if (format === 'anthropic') {
    body.messages = history;
    body.max_tokens = 8192;
    if (level) {
      body.thinking = {type:'adaptive'};
      body.output_config = {effort:level};
    }
  } else {
    body[format === 'responses' ? 'input' : 'messages'] = history;
    if (format === 'responses') body.store = false;
    if (level) {
      if (format === 'responses' || provider === 'openrouter') body.reasoning = {effort:level};
      else body.reasoning_effort = level;
    }
  }
  return {headers, body:JSON.stringify(body)};
}

function toText(data:any):string {
  if (data?.error || ['error','response.failed','response.incomplete'].includes(data?.type)) throw new Error('応答が中断されました。モデルと接続設定をご確認ください。');
  if (data?.type === 'response.output_text.delta' || data?.type === 'response.refusal.delta') return data.delta;
  if (data?.type === 'content_block_delta' && data.delta?.type === 'text_delta') return data.delta.text;
  const choice = data?.choices?.[0];
  const content = choice?.delta?.content ?? choice?.message?.content ?? data?.output_text ?? data?.content;
  if (typeof content === 'string') return content;
  const blocks = Array.isArray(content) ? content : data?.output?.flatMap((item:any) => item.content || []);
  return blocks?.map((block:any) => block.text || block.refusal || '').join('') || '';
}

const errors:Record<number,string> = {
  400:'リクエストが無効です。モデルIDや思考量、API形式をご確認ください。',
  401:'APIキーが無効です。入力内容をご確認ください。',
  402:'残高または利用枠をご確認ください。',
  403:'このモデルへのアクセスが許可されていません。',
  404:'モデルまたは接続先が見つかりません。',
  429:'利用上限に達しました。利用枠をご確認のうえ、しばらくしてから再度お試しください。'
};

export async function generate(conn:Connection, messages:Message[], signal:AbortSignal, onDelta:(text:string)=>void) {
  const url = endpoint(conn.baseUrl,conn.format);
  const response = await fetch(url, {...request(conn,messages),method:'POST',signal,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
  if (!response.ok) throw new Error(errors[response.status] || `接続先でエラーが発生しました（${response.status}）。`);
  let received = false;
  const emit = (item:unknown) => {
    const text = toText(item);
    if (text) { received = true; onDelta(text); }
  };
  if (response.headers.get('content-type')?.includes('text/event-stream') && response.body) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let pending = '';
    try {
      while (true) {
        const {value,done} = await reader.read();
        pending += decoder.decode(value,{stream:!done});
        const groups = pending.split(/\r?\n\r?\n/);
        pending = done ? '' : groups.pop()!;
        for (const event of groups) {
          const data = event.split(/\r?\n/).filter(s => s.startsWith('data:')).map(s => s.slice(5).trimStart()).join('\n').trim();
          if (!data || data === '[DONE]') continue;
          emit(JSON.parse(data));
        }
        if (done) break;
      }
    } finally { reader.releaseLock(); }
  } else emit(await response.json());
  if (!received) throw new Error('応答にテキストがありません。モデルまたはAPI形式をご確認ください。');
}
