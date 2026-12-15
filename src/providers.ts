export type Format = 'chat' | 'responses' | 'anthropic';
export type Message = { role:'user'|'assistant'; content:string; model?:string };
export type Connection = {
  provider:string; model:string; key:string; format:Format; baseUrl:string; effort:number;
  modelIds?:string[]; manualIds?:string[]; enabledIds?:string[];
};
export type Chat = {id:string; title:string; messages:Message[]; provider:string};
export type Service = {id:string; name:string; icon:string; url:string; format:Format; models:[string,string,boolean?][]};
export const services:Service[] = [
  {id:'openai', name:'OpenAI', icon:'openai', url:'https://api.openai.com/v1',format:'responses',models:[['gpt-5-mini','GPT-5 mini',true],['gpt-5','GPT-5',true],['gpt-5.2','GPT-5.2',true],['gpt-4.1','GPT-4.1'],['gpt-4o','GPT-4o'],['gpt-4o-mini','GPT-4o mini']]},
  {id:'anthropic', name:'Anthropic', icon:'claude-color', url:'https://api.anthropic.com/v1',format:'anthropic',models:[['claude-sonnet-4-6','Claude Sonnet 4.6',true],['claude-opus-4-6','Claude Opus 4.6',true],['claude-haiku-4-5','Claude Haiku 4.5']]},
  {id:'google',name:'Google',icon:'gemini-color',url:'https://generativelanguage.googleapis.com/v1beta/openai',format:'chat',models:[['gemini-2.5-flash','Gemini 2.5 Flash',true],['gemini-2.5-pro','Gemini 2.5 Pro',true],['gemini-2.5-flash-lite','Gemini 2.5 Flash Lite',true]]},
  {id:'deepseek',name:'DeepSeek',icon:'deepseek-color',url:'https://api.deepseek.com/v1',format:'chat',models:[['deepseek-chat','DeepSeek Chat'],['deepseek-reasoner','DeepSeek Reasoner']]},
  {id:'xai',name:'xAI',icon:'grok',url:'https://api.x.ai/v1',format:'chat',models:[['grok-4','Grok 4'],['grok-4-1-fast-reasoning','Grok 4.1 Fast Reasoning'],['grok-4-1-fast-non-reasoning','Grok 4.1 Fast']]},
  {id:'mistral',name:'Mistral AI',icon:'mistral-color',url:'https://api.mistral.ai/v1',format:'chat',models:[['mistral-large-latest','Mistral Large'],['mistral-small-latest','Mistral Small'],['codestral-latest','Codestral']]},
  {id:'perplexity',name:'Perplexity',icon:'perplexity-color',url:'https://api.perplexity.ai/chat/completions',format:'chat',models:[['sonar','Sonar'],['sonar-pro','Sonar Pro'],['sonar-reasoning-pro','Sonar Reasoning Pro']]},
  {id:'openrouter',name:'OpenRouter',icon:'openrouter',url:'https://openrouter.ai/api/v1',format:'chat',models:[['openai/gpt-5-mini','GPT-5 mini',true],['anthropic/claude-sonnet-4.6','Claude Sonnet 4.6',true],['google/gemini-2.5-flash','Gemini 2.5 Flash',true]]},
  {id:'custom',name:'カスタム',icon:'',url:'',format:'chat',models:[]}
];
export const effortLabels = ['自動','低','中','高'];
export const defaults:Record<string,Connection> = Object.fromEntries(services.map(s => [s.id, {
  provider:s.id, model:'', key:'', format:s.format, baseUrl:s.url, effort:0
}]));
export const service = (id:string) => services.find(item => item.id === id)!;
export function modelName(conn:Connection, model = conn.model) {
  return service(conn.provider).models.find(([id]) => id === model)?.[1] || model;
}
export function availableModels(conn:Connection) {
  const ids = conn.modelIds ?? service(conn.provider).models.map(([id]) => id);
  return Array.from(new Set([...(conn.manualIds ?? []), ...ids]));
}
export function visibleModels(conn:Connection) {
  const ids = availableModels(conn);
  if (!conn.enabledIds) return ids;
  const enabled = new Set(conn.enabledIds);
  return ids.filter(id => enabled.has(id));
}
export function canChat(conn:Connection) {
  return !!conn.key.trim() && !!conn.model && visibleModels(conn).includes(conn.model);
}
