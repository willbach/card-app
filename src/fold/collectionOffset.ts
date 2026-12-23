import {createContext,useContext} from 'react';

// KeyboardAvoidingView measures its frame relative to the enclosing page.
// Include the fixed header, safe area and any sample banner above that page.
export const CollectionOffset=createContext(0);
export const useCollectionOffset=()=>useContext(CollectionOffset);
