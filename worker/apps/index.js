// Every app on the dashboard. To add one: write a file like the two beside this one, then list it here.
// Each file exports { id, name, load(env) } and load returns
// { tiles:[{label,value,note}], charts:[{title,type:'columns'|'bars',data:[{label,n}]}], tables:[{title,head,rows}], links:[{label,url,note}] }
import rumahHantu from './rumah-hantu.js';
import sorak from './sorak.js';
import piiitriii from './piiitriii.js';

export const APPS = [rumahHantu, sorak, piiitriii];

export async function loadAll(env, request) {
  const apps = await Promise.all(APPS.map(async (app) => {
    try { return { id: app.id, name: app.name, ...(await app.load(env, request)) }; }
    catch (e) {
      console.error('Dashboard:', app.id, String(e));
      return { id: app.id, name: app.name, error: e.setup || 'Could not load this app. Try again.' };
    }
  }));
  return { now: Date.now(), apps };
}
