import React from 'react';
import { View, Platform } from 'react-native';

// Web-compatible BlurView component
export const BlurView = Platform.OS === 'web' 
  ? ({ children, style, intensity, tint, ...props }: any) => (
      <View 
        style={[
          style, 
          { 
            backgroundColor: tint === 'dark' 
              ? `rgba(0, 0, 0, ${Math.min(intensity || 20, 100) / 100 * 0.8})` 
              : `rgba(255, 255, 255, ${Math.min(intensity || 20, 100) / 100 * 0.8})`
          }
        ]} 
        {...props}
      >
        {children}
      </View>
    )
  : (() => {
      try {
        return require('expo-blur').BlurView;
      } catch (e) {
        // Fallback if expo-blur is not available
        return ({ children, style, ...props }: any) => (
          <View style={[style, { backgroundColor: 'rgba(0, 0, 0, 0.8)' }]} {...props}>
            {children}
          </View>
        );
      }
    })();

// Web-compatible LinearGradient component
export const LinearGradient = Platform.OS === 'web'
  ? ({ children, colors, style, start, end, ...props }: any) => (
      <View 
        style={[
          style, 
          { 
            backgroundColor: colors?.[0] || 'transparent',
            // For web, we could add CSS gradient here if needed
          }
        ]} 
        {...props}
      >
        {children}
      </View>
    )
  : (() => {
      try {
        return require('react-native-linear-gradient').default;
      } catch (e) {
        // Fallback if react-native-linear-gradient is not available
        return ({ children, colors, style, ...props }: any) => (
          <View style={[style, { backgroundColor: colors?.[0] || 'transparent' }]} {...props}>
            {children}
          </View>
        );
      }
    })();