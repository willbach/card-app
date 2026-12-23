import type {DraftBook} from './draftBook';

export type SaveResult='saved'|'session'|'loading'|'catalog'|'reminders'|'preferences';
type Catalog=Pick<DraftBook,'cloud'|'listing'|'listError'|'catalogReady'|'entries'|'confirm'>;
export async function saveSettings(
  book:Catalog, catalogId:string, preferences:()=>Promise<boolean>, reminders:()=>Promise<boolean>
):Promise<SaveResult>{
  const ready=()=>!book.listing&&!book.listError&&book.catalogReady;
  if(book.cloud&&!ready())return book.listing?'loading':'catalog';
  const confirmCatalog=async()=>{
    if(!book.cloud||!book.entries.has(catalogId))return true;
    return book.confirm(catalogId);
  };
  // Each store also autosaves. A failed reminder write must not skip the
  // profile or appearance flush, and a partial save must never look complete.
  const [prefs,alerts,catalog]=await Promise.all(
    [preferences,reminders,confirmCatalog].map(task=>Promise.resolve().then(task).catch(()=>false))
  );
  if(!alerts)return 'reminders';
  if(!prefs)return 'preferences';
  if(!catalog||book.cloud&&!ready())return 'catalog';
  return book.cloud?'saved':'session';
}
