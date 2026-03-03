import { View, Platform, ViewStyle } from 'react-native';
import { ReactNode } from 'react';
import { colors } from '../constants/theme';

const webStyle: ViewStyle = Platform.OS === 'web'
  ? { maxWidth: 800, width: '100%', alignSelf: 'center' }
  : {};

export function PageContainer({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return (
    <View style={[{ flex: 1, backgroundColor: colors.background }, webStyle, style]}>
      {children}
    </View>
  );
}
