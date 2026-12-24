import React,{useState} from 'react';
import {Keyboard,Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {accent,filled} from './preferences';
import {colors,fonts} from './shared';
import {calendarDate,monthGrid,todayLabel} from './memoryCalendar';

const months=['January','February','March','April','May','June','July','August','September','October','November','December'];

export default function MemoryDateField({label,value,change}:{label:string;value:string;change:(date:string)=>void}){
  const [mode,show]=useState<'days'|'months'|'years'|null>(null);
  const [cursor,go]=useState(0);
  const year=Math.floor(cursor/12),month=cursor%12;
  const start=Math.floor((year-1000)/12)*12+1000;
  const step=mode==='years'?144:mode==='months'?12:1;
  const choose=(date:string)=>{change(date);show(null);};
  const toggle=()=>{
    Keyboard.dismiss();
    if(mode){show(null);return;}
    const now=new Date();
    const [y,m]=value.split('-').map(Number);
    go((y>=1000&&y<=9999?y:now.getFullYear())*12+(m>=1&&m<=12?m-1:now.getMonth()));
    show('days');
  };
  const arrow=(direction:1|-1)=>{
    const target=cursor+step*direction;
    const disabled=target<12000||target>=120000;
    return <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{disabled}}
      accessibilityLabel={(direction===1?'Next ':'Previous ')+(mode==='years'?'12 years':mode==='months'?'year':'month')}
      onPress={()=>go(target)} style={[s.button,{width:44,opacity:disabled?.3:1}]}>
      <Ionicons name={direction===1?'chevron-forward':'chevron-back'} size={19} color={accent()}/>
    </Pressable>;
  };
  const action=(title:string,press:()=>void,description=title)=>
    <Pressable accessibilityRole="button" accessibilityLabel={description} onPress={press} style={[s.button,s.flex]}>
      <Text style={[s.text,{color:accent(),textAlign:'center'}]}>{title}</Text>
    </Pressable>;
  const cell=(title:string,description:string,selected:boolean,press:()=>void)=>
    <Pressable key={description} accessibilityRole="button" accessibilityLabel={description}
      accessibilityState={{selected}} onPress={press}
      style={[s.button,{width:mode==='days'?'14.28%':'33.33%'},selected&&filled()]}>
      <Text numberOfLines={1} adjustsFontSizeToFit style={[s.text,selected&&{color:'white'}]}>{title}</Text>
    </Pressable>;
  return <View style={{gap:5}}>
    <Text style={s.text}>{label}</Text>
    <View style={[s.box,s.row]}>
      <TextInput value={value} accessibilityLabel={label} placeholder="YYYY or YYYY-MM-DD" placeholderTextColor="#806f67"
        onFocus={()=>show(null)} onChangeText={change} maxLength={10} style={[s.text,s.flex,{padding:10,fontSize:16}]}/>
      <Pressable accessibilityRole="button" accessibilityLabel="Choose date from calendar" accessibilityState={{expanded:!!mode}}
        onPress={toggle} style={[s.button,{width:46}]}>
        <Ionicons name="calendar-outline" size={23} color={accent()}/>
      </Pressable>
    </View>
    {!!mode&&<View style={[s.box,{paddingHorizontal:6}]}>
      <View style={s.row}>
        {arrow(-1)}
        {mode==='years'?<Text style={[s.text,s.flex,{textAlign:'center'}]}>{start} – {start+11}</Text>:<>
          {action(months[month],()=>show(mode==='months'?'days':'months'),'Choose month')}
          {action(String(year),()=>show('years'),'Choose year')}
        </>}
        {arrow(1)}
      </View>
      <View style={{flexDirection:'row',flexWrap:'wrap'}}>
        {mode==='years'?Array.from({length:12},(_,i)=>cell(String(start+i),String(start+i),year===start+i,
          ()=>{go((start+i)*12+month);show('months');})):
        mode==='months'?months.map((title,i)=>cell(title.slice(0,3),title,month===i,
          ()=>{go(year*12+i);show('days');})):<>
          {['M','T','W','T','F','S','S'].map((day,i)=><Text key={i} style={[s.text,s.week]}>{day}</Text>)}
          {monthGrid(year,month+1).map((day,i)=>{
            if(!day)return <View key={i} style={{width:'14.28%'}}/>;
            const date=calendarDate(year,month+1,day);
            return cell(String(day),day+' '+months[month]+' '+year,value===date,()=>choose(date));
          })}
        </>}
      </View>
      <View style={[s.row,{borderTopWidth:StyleSheet.hairlineWidth,borderColor:'#d8c6bc'}]}>
        {action('Today',()=>choose(todayLabel()))}
        {action('Year only',()=>choose(String(year)),'Use '+year+' only')}
        {action('Cancel',()=>show(null))}
      </View>
    </View>}
  </View>;
}

const s=StyleSheet.create({
  row:{flexDirection:'row',alignItems:'center'},
  box:{borderWidth:1,borderRadius:11,borderColor:'#d8c6bc',backgroundColor:'#fffcf8'},
  text:{fontFamily:fonts.sans,fontSize:15,color:colors.ink},
  flex:{flex:1,minWidth:0},
  button:{minHeight:44,borderRadius:15,alignItems:'center',justifyContent:'center'},
  week:{width:'14.28%',fontSize:12,textAlign:'center',paddingVertical:6,color:'#695047'},
});
