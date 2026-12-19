import React from 'react';
import {registerRootComponent} from 'expo';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import FoldKeep from './src/fold/FoldKeep';
function Preview(){return <SafeAreaProvider><FoldKeep/></SafeAreaProvider>}
registerRootComponent(Preview);
