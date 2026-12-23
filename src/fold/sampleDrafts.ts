import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Files from 'expo-file-system/legacy';
import {randomUUID} from 'expo-crypto';
import {Platform} from 'react-native';
import {localDrafts} from './localDrafts';

const index={
  keys:()=>AsyncStorage.getAllKeys(),
  get:(key:string)=>AsyncStorage.getItem(key),
  set:(key:string,value:string)=>AsyncStorage.setItem(key,value),
  remove:(key:string)=>AsyncStorage.removeItem(key),
};
function path(file:string){
  if(!Files.documentDirectory)throw Error('Local storage unavailable');
  return Files.documentDirectory+'sample-'+file+'.json';
}
export const sampleDrafts=localDrafts(index,Platform.OS==='web'?{
  get:file=>index.get('sample-photo-'+file),
  set:(file,value)=>index.set('sample-photo-'+file,value),
  remove:file=>index.remove('sample-photo-'+file),
}:{
  get:file=>Files.readAsStringAsync(path(file)),
  set:(file,value)=>Files.writeAsStringAsync(path(file),value),
  remove:file=>Files.deleteAsync(path(file),{idempotent:true}),
},randomUUID);
export const draftLabel='Save draft and return to the sample collection';
export const draftError='Couldn’t save your draft. Check your device storage and try again.';
