import React from 'react';
import {Pressable,Text,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useRouter} from 'expo-router';
import {colors} from '../constants/theme';

type Props={message:string;retry:()=>void};

export function RetryMessage({message,retry}:Props){
  return <View style={{alignItems:'center',gap:8}}>
    <Text accessibilityRole="alert" style={{fontSize:16,lineHeight:23,color:colors.textPrimary,textAlign:'center'}}>{message}</Text>
    <Pressable accessibilityRole="button" onPress={retry} style={{padding:14}}>
      <Text style={{color:'#903e48',fontSize:16,fontWeight:'600'}}>Try again</Text>
    </Pressable>
  </View>;
}

export function LoadError(props:Props){
  const router=useRouter();
  return <SafeAreaView style={{flex:1,backgroundColor:colors.background,padding:28,justifyContent:'center',alignItems:'center'}}>
    <RetryMessage {...props}/>
    <Pressable accessibilityRole="button" style={{padding:14}}
      onPress={()=>router.canGoBack()?router.back():router.replace('/collection')}>
      <Text style={{color:colors.textPrimary,fontSize:16}}>Go back</Text>
    </Pressable>
  </SafeAreaView>;
}
