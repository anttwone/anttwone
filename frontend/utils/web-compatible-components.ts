import { Platform } from 'react-native';
import { View } from 'react-native';

// Web-compatible BlurView component
export const BlurView = Platform.OS === 'web' 
  ? ({ children, style, ...props }: any) => (
      <View style={[style, { backgroundColor: 'rgba(0, 0, 0, 0.8)' }]} {...props}>
        {children}
      </View>
    )
  : require('expo-blur').BlurView;

// Web-compatible LinearGradient component  
export const LinearGradient = Platform.OS === 'web'
  ? ({ children, colors, style, ...props }: any) => (
      <View style={[style, { backgroundColor: colors?.[0] || 'transparent' }]} {...props}>
        {children}
      </View>
    )
  : require('expo-linear-gradient').LinearGradient;

// Conditionally import Haptics for native platforms only
export const Haptics = Platform.OS !== 'web' 
  ? (() => {
      try {
        return require('expo-haptics');
      } catch (error) {
        console.log('Haptics not available');
        return {
          impactAsync: () => Promise.resolve(),
          ImpactFeedbackStyle: { Heavy: 'heavy' }
        };
      }
    })()
  : {
      impactAsync: () => Promise.resolve(),
      ImpactFeedbackStyle: { Heavy: 'heavy' }
    };