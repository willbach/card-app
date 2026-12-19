import {accent} from './preferences';
import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Card, fonts } from './shared';

export default function EditDetails({card, press, compact=false}: {
  card: Card;
  press: () => void;
  compact?: boolean;
}) {
  return <Pressable onPress={press} accessibilityRole="button"
    accessibilityLabel={'Edit details for ' + card.title}
    style={({pressed})=>[s.button, pressed&&s.pressed]}>
    <Ionicons name="pencil-outline" size={16} color={accent()}/>
    <Text style={[s.text,{color:accent()}]}>{compact?'Edit':'Edit details'}</Text>
  </Pressable>;
}

const s=StyleSheet.create({
  button:{minHeight:44,flexDirection:'row',alignItems:'center',alignSelf:'flex-start',gap:4,paddingHorizontal:3},
  text:{fontFamily:fonts.sans,fontSize:13},
  pressed:{opacity:.6},
});
