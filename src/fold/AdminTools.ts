import {createContext,useContext} from 'react';

// Standalone and unsigned previews have no provider and no testing tools.
export const AdminTools=createContext(false);
export const useAdminTools=()=>useContext(AdminTools);
export const testRoute=(name:string)=>['demo','welcome','membership'].includes(name);
