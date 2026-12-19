import React from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {Card,colors,fonts} from './shared';
import {accent,filled} from './preferences';
import {activeNotes,editNote,individual,noteMode,progress,senderNames} from './senders';

type Props={card:Card;update:(card:Card)=>void};
export function NoteMode({card,update}:Props){
  if(senderNames(card).length<2)return null;
  return <View style={s.tabs}>
    {['One shared note','Individual notes'].map((label,i)=>{
      const selected=individual(card)===!!i;
      return <Pressable key={label} accessibilityRole="radio" accessibilityState={{checked:selected}}
        accessibilityLabel={label} style={[s.tab,selected&&filled()]} onPress={()=>update(noteMode(card,!!i))}>
        <Text style={[s.text,{textAlign:'center'},selected&&{color:'white'}]}>{label}</Text>
      </Pressable>;
    })}
  </View>;
}
export function SentCheck({label,checked,toggle}:{label:string;checked:boolean;toggle:()=>void}){
  return <Pressable accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{checked}}
    aria-checked={checked} style={s.row} onPress={toggle}>
    <Ionicons name={checked?'checkbox':'square-outline'} color={accent()} size={24}/>
    <Text style={[s.text,{flex:1}]}>{label}</Text>
  </Pressable>;
}
export function NoteProgress({card}:{card:Card}){
  if(!individual(card)||senderNames(card).length<2)return null;
  return <Text accessibilityLiveRegion="polite" style={[s.text,{color:accent(),marginVertical:6}]}>{progress(card)}</Text>;
}
export default function ThankTracker({card,update}:Props){
  if(!individual(card))return null;
  return <View>
    <NoteProgress card={card}/>
    {activeNotes(card).map(note=><SentCheck key={note.name} label={'Thank-you sent to '+note.name} checked={note.sent}
      toggle={()=>update(editNote(card,note.name,{sent:!note.sent}))}/>)}
  </View>;
}
const s=StyleSheet.create({
  text:{fontFamily:fonts.sans,fontSize:14,color:colors.ink},
  tabs:{flexDirection:'row',borderRadius:24,padding:4,backgroundColor:'#F3E7DC',marginVertical:6},
  tab:{flex:1,minHeight:44,borderRadius:22,alignItems:'center',justifyContent:'center'},
  row:{flexDirection:'row',alignItems:'center',gap:8,minHeight:44,paddingVertical:6}
});
