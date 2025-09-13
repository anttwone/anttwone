import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  ActivityIndicator,
  Dimensions
} from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';
import { Platform } from 'react-native';

// Web-compatible BlurView component
const BlurView = Platform.OS === 'web' 
  ? ({ children, style, ...props }: any) => (
      <View style={[style, { backgroundColor: 'rgba(0, 0, 0, 0.8)' }]} {...props}>
        {children}
      </View>
    )
  : require('expo-blur').BlurView;
import * as AuthSession from 'expo-auth-session';
import * as AppleAuthentication from 'expo-apple-authentication';

const API_BASE_URL = Constants.expoConfig?.extra?.EXPO_PUBLIC_BACKEND_URL || process.env.EXPO_PUBLIC_BACKEND_URL;
const { width, height } = Dimensions.get('window');

export default function AuthScreen() {
  const [isLogin, setIsLogin] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    username: '',
    fullName: '',
    confirmPassword: ''
  });

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const validateForm = () => {
    if (!formData.email || !formData.password) {
      Alert.alert('Missing Information', 'Email and password are required', [{ text: 'OK' }]);
      return false;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.email)) {
      Alert.alert('Invalid Email', 'Please enter a valid email address', [{ text: 'OK' }]);
      return false;
    }

    if (formData.password.length < 6) {
      Alert.alert('Password Too Short', 'Password must be at least 6 characters long', [{ text: 'OK' }]);
      return false;
    }

    if (!isLogin) {
      if (!formData.username || !formData.fullName) {
        Alert.alert('Missing Information', 'All fields are required for registration', [{ text: 'OK' }]);
        return false;
      }

      if (formData.password !== formData.confirmPassword) {
        Alert.alert('Password Mismatch', 'Passwords do not match', [{ text: 'OK' }]);
        return false;
      }
    }

    return true;
  };

  const handleSubmit = async () => {
    if (!validateForm()) return;

    setIsLoading(true);
    
    try {
      const endpoint = isLogin ? '/api/auth/login' : '/api/auth/register';
      const payload = isLogin 
        ? { email: formData.email, password: formData.password }
        : {
            email: formData.email,
            password: formData.password,
            username: formData.username,
            full_name: formData.fullName
          };

      const response = await axios.post(`${API_BASE_URL}${endpoint}`, payload);
      
      if (response.data.access_token) {
        await AsyncStorage.setItem('authToken', response.data.access_token);
        router.replace('/home');
      }
    } catch (error: any) {
      console.error('Auth error:', error);
      const errorMessage = error.response?.data?.detail || 
                          (isLogin ? 'Login failed' : 'Registration failed');
      Alert.alert('Authentication Error', errorMessage, [{ text: 'OK' }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      setIsLoading(true);
      
      // Use AuthSession for web compatibility
      const redirectUri = AuthSession.makeRedirectUri({ useProxy: true });
      
      // For demo purposes, we'll simulate Google sign-in
      // In production, you'd configure Google OAuth properly
      const mockGoogleUser = {
        provider: 'google',
        id_token: 'demo_google_token_' + Date.now(),
        email: 'demo@gmail.com',
        name: 'Demo User',
        username: 'demo_user'
      };

      const response = await axios.post(`${API_BASE_URL}/api/auth/social-login`, mockGoogleUser);
      
      if (response.data.access_token) {
        await AsyncStorage.setItem('authToken', response.data.access_token);
        router.replace('/home');
      }
    } catch (error: any) {
      console.error('Google sign-in error:', error);
      Alert.alert('Sign-In Error', 'Google sign-in failed. Please try again.', [{ text: 'OK' }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAppleSignIn = async () => {
    try {
      setIsLoading(true);

      if (Platform.OS === 'ios') {
        const credential = await AppleAuthentication.signInAsync({
          requestedScopes: [
            AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
            AppleAuthentication.AppleAuthenticationScope.EMAIL,
          ],
        });

        const appleUser = {
          provider: 'apple',
          id_token: credential.identityToken || 'apple_token_' + Date.now(),
          email: credential.email || 'user@icloud.com',
          name: credential.fullName ? `${credential.fullName.givenName} ${credential.fullName.familyName}` : 'Apple User',
          username: credential.email?.split('@')[0] || 'apple_user'
        };

        const response = await axios.post(`${API_BASE_URL}/api/auth/social-login`, appleUser);
        
        if (response.data.access_token) {
          await AsyncStorage.setItem('authToken', response.data.access_token);
          router.replace('/home');
        }
      } else {
        // For demo on non-iOS platforms
        const mockAppleUser = {
          provider: 'apple',
          id_token: 'demo_apple_token_' + Date.now(),
          email: 'demo@icloud.com',
          name: 'Apple User',
          username: 'apple_user'
        };

        const response = await axios.post(`${API_BASE_URL}/api/auth/social-login`, mockAppleUser);
        
        if (response.data.access_token) {
          await AsyncStorage.setItem('authToken', response.data.access_token);
          router.replace('/home');
        }
      }
    } catch (error: any) {
      console.error('Apple sign-in error:', error);
      Alert.alert('Sign-In Error', 'Apple sign-in failed. Please try again.', [{ text: 'OK' }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = () => {
    router.push('/forgot-password');
  };

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      
      {/* Gradient Background */}
      <View style={styles.gradientBackground} />
      
      {/* Animated Background Circles */}
      <View style={[styles.backgroundCircle, styles.circle1]} />
      <View style={[styles.backgroundCircle, styles.circle2]} />
      <View style={[styles.backgroundCircle, styles.circle3]} />

      <KeyboardAvoidingView 
        style={styles.keyboardView} 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView 
          contentContainerStyle={styles.scrollContainer}
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.logoContainer}>
              <View style={styles.logo}>
                <Ionicons name="basketball" size={48} color="#fff" />
              </View>
            </View>
            <Text style={styles.title}>MoneyBall Pool</Text>
            <Text style={styles.subtitle}>
              {isLogin ? 'Welcome back!' : 'Join the championship!'}
            </Text>
          </View>

          {/* Social Login Buttons */}
          <View style={styles.socialButtonsContainer}>
            <TouchableOpacity 
              style={styles.socialButton}
              onPress={handleGoogleSignIn}
              disabled={isLoading}
            >
              <BlurView intensity={20} tint="dark" style={styles.socialButtonContent}>
                <View style={styles.googleIcon}>
                  <Text style={styles.googleIconText}>G</Text>
                </View>
                <Text style={styles.socialButtonText}>Continue with Google</Text>
              </BlurView>
            </TouchableOpacity>

            {Platform.OS === 'ios' && (
              <TouchableOpacity 
                style={styles.socialButton}
                onPress={handleAppleSignIn}
                disabled={isLoading}
              >
                <BlurView intensity={20} tint="dark" style={styles.socialButtonContent}>
                  <Ionicons name="logo-apple" size={24} color="#fff" />
                  <Text style={styles.socialButtonText}>Continue with Apple</Text>
                </BlurView>
              </TouchableOpacity>
            )}

            {Platform.OS !== 'ios' && (
              <TouchableOpacity 
                style={styles.socialButton}
                onPress={handleAppleSignIn}
                disabled={isLoading}
              >
                <BlurView intensity={20} tint="dark" style={styles.socialButtonContent}>
                  <Ionicons name="logo-apple" size={24} color="#fff" />
                  <Text style={styles.socialButtonText}>Continue with Apple</Text>
                </BlurView>
              </TouchableOpacity>
            )}
          </View>

          {/* Divider */}
          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>OR</Text>
            <View style={styles.dividerLine} />
          </View>

          {/* Form Card */}
          <BlurView intensity={20} tint="dark" style={styles.formCard}>
            <View style={styles.formContainer}>
              {!isLogin && (
                <>
                  <View style={styles.inputGroup}>
                    <Ionicons name="person-outline" size={20} color="#8E8E93" style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      placeholder="Username"
                      placeholderTextColor="#8E8E93"
                      value={formData.username}
                      onChangeText={(text) => handleInputChange('username', text)}
                      autoCapitalize="none"
                    />
                  </View>
                  
                  <View style={styles.inputGroup}>
                    <Ionicons name="person-outline" size={20} color="#8E8E93" style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      placeholder="Full Name"
                      placeholderTextColor="#8E8E93"
                      value={formData.fullName}
                      onChangeText={(text) => handleInputChange('fullName', text)}
                    />
                  </View>
                </>
              )}

              <View style={styles.inputGroup}>
                <Ionicons name="mail-outline" size={20} color="#8E8E93" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Email"
                  placeholderTextColor="#8E8E93"
                  value={formData.email}
                  onChangeText={(text) => handleInputChange('email', text)}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>

              <View style={styles.inputGroup}>
                <Ionicons name="lock-closed-outline" size={20} color="#8E8E93" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Password"
                  placeholderTextColor="#8E8E93"
                  value={formData.password}
                  onChangeText={(text) => handleInputChange('password', text)}
                  secureTextEntry
                />
              </View>

              {!isLogin && (
                <View style={styles.inputGroup}>
                  <Ionicons name="lock-closed-outline" size={20} color="#8E8E93" style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="Confirm Password"
                    placeholderTextColor="#8E8E93"
                    value={formData.confirmPassword}
                    onChangeText={(text) => handleInputChange('confirmPassword', text)}
                    secureTextEntry
                  />
                </View>
              )}

              <TouchableOpacity 
                style={[styles.submitButton, isLoading && styles.submitButtonDisabled]} 
                onPress={handleSubmit}
                disabled={isLoading}
              >
                {isLoading ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <>
                    <Text style={styles.submitButtonText}>
                      {isLogin ? 'Sign In' : 'Create Account'}
                    </Text>
                    <Ionicons name="arrow-forward" size={20} color="#fff" style={styles.buttonIcon} />
                  </>
                )}
              </TouchableOpacity>

              {isLogin && (
                <TouchableOpacity onPress={handleForgotPassword} style={styles.forgotButton}>
                  <Text style={styles.forgotText}>Forgot Password?</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity 
                style={styles.switchButton}
                onPress={() => setIsLogin(!isLogin)}
              >
                <Text style={styles.switchText}>
                  {isLogin 
                    ? "Don't have an account? " 
                    : "Already have an account? "
                  }
                  <Text style={styles.switchTextBold}>
                    {isLogin ? 'Sign Up' : 'Sign In'}
                  </Text>
                </Text>
              </TouchableOpacity>
            </View>
          </BlurView>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  gradientBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#1a1a2e',
  },
  backgroundCircle: {
    position: 'absolute',
    borderRadius: 200,
    opacity: 0.1,
  },
  circle1: {
    width: 400,
    height: 400,
    backgroundColor: '#007AFF',
    top: -200,
    right: -200,
  },
  circle2: {
    width: 300,
    height: 300,
    backgroundColor: '#30D158',
    bottom: -150,
    left: -150,
  },
  circle3: {
    width: 200,
    height: 200,
    backgroundColor: '#FF9F0A',
    top: height * 0.3,
    right: -100,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
  },
  logoContainer: {
    marginBottom: 16,
  },
  logo: {
    width: 80,
    height: 80,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 122, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 8,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 17,
    color: '#8E8E93',
    textAlign: 'center',
    fontWeight: '400',
  },
  socialButtonsContainer: {
    gap: 12,
    marginBottom: 24,
  },
  socialButton: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  socialButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 56,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  googleIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  googleIconText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1a73e8',
  },
  socialButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: Platform.OS === 'ios' ? 0 : 12,
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 24,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  dividerText: {
    color: '#8E8E93',
    fontSize: 14,
    fontWeight: '500',
    marginHorizontal: 16,
  },
  formCard: {
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  formContainer: {
    padding: 24,
  },
  inputGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  inputIcon: {
    marginLeft: 16,
    marginRight: 12,
  },
  input: {
    flex: 1,
    height: 56,
    fontSize: 17,
    color: '#fff',
    paddingRight: 16,
  },
  submitButton: {
    backgroundColor: '#007AFF',
    borderRadius: 16,
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    shadowColor: '#007AFF',
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '600',
    marginRight: 8,
  },
  buttonIcon: {
    marginLeft: 4,
  },
  forgotButton: {
    alignItems: 'center',
    marginTop: 16,
    padding: 8,
  },
  forgotText: {
    color: '#007AFF',
    fontSize: 16,
    fontWeight: '500',
  },
  switchButton: {
    alignItems: 'center',
    padding: 8,
    marginTop: 16,
  },
  switchText: {
    color: '#8E8E93',
    fontSize: 16,
    textAlign: 'center',
  },
  switchTextBold: {
    color: '#007AFF',
    fontWeight: '600',
  },
});