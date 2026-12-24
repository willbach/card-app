import {createContext,useContext} from 'react';

// Standalone and unsigned previews have no provider and no testing tools.
export const AdminTools=createContext(false);
export const useAdminTools=()=>useContext(AdminTools);
export const testRoute=(name:string)=>['demo','welcome','membership'].includes(name);
// Signed-out guests enter through the protected /demo route. Only
// web administrators can launch a preview from a signed-in collection.
export const canPreviewCollection=(admin:boolean,platform:string)=>admin&&platform==='web';
