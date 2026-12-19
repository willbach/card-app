import {Alert,Platform} from 'react-native';

// Return false on clean forms so the navigator can handle ordinary Android Back.
export function confirmBack(changed:boolean,leave:()=>void){
  if(!changed||Platform.OS!=='android')return false;
  Alert.alert('Discard changes?','Your unsaved changes will be lost.',[
    {text:'Keep editing',style:'cancel'},
    {text:'Discard',style:'destructive',onPress:leave},
  ],{cancelable:true});
  return true;
}
