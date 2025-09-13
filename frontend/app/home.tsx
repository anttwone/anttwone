import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  Alert,
  RefreshControl,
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

const API_BASE_URL = Constants.expoConfig?.extra?.EXPO_PUBLIC_BACKEND_URL || process.env.EXPO_PUBLIC_BACKEND_URL || '';
const { width } = Dimensions.get('window');

interface User {
  id: string;
  username: string;
  email: string;
  balance: number;
  total_games: number;
  games_won: number;
  kyc_verified: boolean;
}

export default function HomeScreen() {
  const [user, setUser] = useState<User | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchUserData();
  }, []);

  const fetchUserData = async () => {
    try {
      const token = await AsyncStorage.getItem('authToken');
      if (!token) {
        console.log('No auth token found, redirecting to auth');
        router.replace('/auth');
        return;
      }

      const apiUrl = API_BASE_URL ? `${API_BASE_URL}/api/auth/me` : '/api/auth/me';
      console.log('Fetching user data from:', apiUrl);
      console.log('Using token:', token.substring(0, 20) + '...');
      
      const response = await axios.get(apiUrl, {
        headers: { 
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        timeout: 15000 // 15 second timeout
      });

      console.log('User data fetched successfully:', response.data);
      if (response.data) {
        setUser(response.data);
      } else {
        console.log('No user data received, redirecting to auth');
        await AsyncStorage.removeItem('authToken');
        router.replace('/auth');
      }
    } catch (error: any) {
      console.error('Error fetching user data:', error);
      
      // Enhanced error handling
      if (error.code === 'ECONNABORTED') {
        console.log('Request timeout - check network connection');
        Alert.alert('Connection Error', 'Unable to connect to server. Please check your internet connection.');
        return;
      }
      
      // Network error
      if (!error.response) {
        console.log('Network error - no response received');
        Alert.alert('Network Error', 'Unable to reach server. Please check your connection.');
        return;
      }
      
      // Authentication errors
      if (error.response?.status === 401 || error.response?.status === 403) {
        console.log('Authentication error, clearing token and redirecting');
        await AsyncStorage.removeItem('authToken');
        router.replace('/auth');
        return;
      }
      
      // Token validation errors
      if (error.response?.status === 422) {
        console.log('Token validation error, clearing token');
        await AsyncStorage.removeItem('authToken');
        router.replace('/auth');
        return;
      }
      
      // Server errors
      if (error.response?.status >= 500) {
        console.log('Server error:', error.response.status);
        Alert.alert('Server Error', 'Server is currently unavailable. Please try again later.');
        return;
      }
      
      // For other errors, show a generic message
      Alert.alert('Error', 'Failed to fetch user data. Please try again.');
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchUserData();
    setRefreshing(false);
  };

  const handleLogout = async () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            await AsyncStorage.removeItem('authToken');
            router.replace('/auth');
          }
        }
      ]
    );
  };

  const gameOptions = [
    {
      title: 'Tournament Lobby',
      subtitle: 'World-class tournaments & prizes',
      icon: 'trophy',
      color: '#FF6B35',
      gradient: ['#FF6B35', '#FF4500'],
      onPress: () => router.push('/game/tournament-lobby')
    },
    {
      title: 'Professional Pool',
      subtitle: '3D Tournament Quality',
      icon: 'game-controller',
      color: '#30D158',
      gradient: ['#30D158', '#28A745'],
      onPress: () => router.push('/game/professional-pool')
    },
    {
      title: 'Casual Game',
      subtitle: 'Play for fun with virtual coins',
      icon: 'happy',
      color: '#007AFF',
      gradient: ['#007AFF', '#0056CC'],
      onPress: () => router.push('/game/casual')
    },
    {
      title: 'Bitcoin Room',
      subtitle: 'Real money games',
      icon: 'logo-bitcoin',
      color: '#FF9F0A',
      gradient: ['#FF9F0A', '#FF8C00'],
      onPress: () => router.push('/game/bitcoin'),
      requiresKYC: true
    }
  ];

  const menuOptions = [
    {
      title: 'Profile',
      icon: 'person',
      color: '#007AFF',
      onPress: () => router.push('/profile')
    },
    {
      title: 'Tournaments',
      icon: 'trophy',
      color: '#FF9F0A',
      onPress: () => router.push('/tournaments')
    },
    {
      title: 'Leaderboard',
      icon: 'podium',
      color: '#FF3B30',
      onPress: () => router.push('/leaderboard')
    },
    {
      title: 'Payment',
      icon: 'card',
      color: '#30D158',
      onPress: () => router.push('/payment')
    },
    {
      title: 'AI Guide',
      icon: 'chatbubbles',
      color: '#AF52DE',
      onPress: () => router.push('/ai-guide')
    },
    {
      title: 'KYC',
      icon: 'shield-checkmark',
      color: '#FF6B35',
      onPress: () => router.push('/kyc')
    }
  ];

  if (!user) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const winRate = user.total_games > 0 ? ((user.games_won / user.total_games) * 100).toFixed(1) : '0.0';

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />
      
      {/* Background */}
      <View style={styles.background} />
      
      <ScrollView 
        contentContainerStyle={styles.scrollContainer}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerContent}>
            <View>
              <Text style={styles.greeting}>Welcome back,</Text>
              <Text style={styles.username}>{user.username}</Text>
            </View>
            <TouchableOpacity onPress={handleLogout} style={styles.profileButton}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {user.username.charAt(0).toUpperCase()}
                </Text>
              </View>
            </TouchableOpacity>
          </View>
        </View>

        {/* Stats Cards */}
        <View style={styles.statsContainer}>
          <BlurView intensity={20} tint="dark" style={styles.statsCard}>
            <View style={styles.statsGrid}>
              <View style={styles.statItem}>
                <View style={[styles.statIcon, { backgroundColor: '#30D158' }]}>
                  <Ionicons name="wallet" size={20} color="#fff" />
                </View>
                <Text style={styles.statValue}>${user.balance.toFixed(2)}</Text>
                <Text style={styles.statLabel}>Balance</Text>
              </View>
              
              <View style={styles.statItem}>
                <View style={[styles.statIcon, { backgroundColor: '#FF9F0A' }]}>
                  <Ionicons name="trophy" size={20} color="#fff" />
                </View>
                <Text style={styles.statValue}>{user.games_won}</Text>
                <Text style={styles.statLabel}>Wins</Text>
              </View>
              
              <View style={styles.statItem}>
                <View style={[styles.statIcon, { backgroundColor: '#007AFF' }]}>
                  <Ionicons name="analytics" size={20} color="#fff" />
                </View>
                <Text style={styles.statValue}>{winRate}%</Text>
                <Text style={styles.statLabel}>Win Rate</Text>
              </View>
              
              <View style={styles.statItem}>
                <View style={[styles.statIcon, { backgroundColor: user.kyc_verified ? '#30D158' : '#FF3B30' }]}>
                  <Ionicons name={user.kyc_verified ? 'checkmark-circle' : 'close-circle'} size={20} color="#fff" />
                </View>
                <Text style={[styles.statValue, { fontSize: 14 }]}>
                  {user.kyc_verified ? 'Verified' : 'Pending'}
                </Text>
                <Text style={styles.statLabel}>KYC Status</Text>
              </View>
            </View>
          </BlurView>
        </View>

        {/* Game Modes */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Game Modes</Text>
          <View style={styles.gameModesContainer}>
            {gameOptions.map((option, index) => (
              <TouchableOpacity 
                key={index} 
                style={styles.gameModeCard}
                onPress={() => {
                  if (option.requiresKYC && !user.kyc_verified) {
                    Alert.alert(
                      'KYC Required',
                      'You need to complete KYC verification to play real money games.',
                      [
                        { text: 'Cancel', style: 'cancel' },
                        { text: 'Verify Now', onPress: () => router.push('/kyc') }
                      ]
                    );
                    return;
                  }
                  option.onPress();
                }}
              >
                <BlurView intensity={20} tint="dark" style={styles.gameModeContent}>
                  <View style={[styles.gameModeIcon, { backgroundColor: option.color }]}>
                    <Ionicons name={option.icon as any} size={28} color="#fff" />
                  </View>
                  <View style={styles.gameModeInfo}>
                    <Text style={styles.gameModeTitle}>{option.title}</Text>
                    <Text style={styles.gameModeSubtitle}>{option.subtitle}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color="#8E8E93" />
                </BlurView>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Quick Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.quickActionsGrid}>
            {menuOptions.map((option, index) => (
              <TouchableOpacity 
                key={index} 
                style={styles.quickActionCard}
                onPress={option.onPress}
              >
                <BlurView intensity={20} tint="dark" style={styles.quickActionContent}>
                  <View style={[styles.quickActionIcon, { backgroundColor: option.color }]}>
                    <Ionicons name={option.icon as any} size={24} color="#fff" />
                  </View>
                  <Text style={styles.quickActionText}>{option.title}</Text>
                </BlurView>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  background: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#1a1a2e',
  },
  scrollContainer: {
    paddingBottom: 32,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '500',
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 24,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  greeting: {
    color: '#8E8E93',
    fontSize: 16,
    fontWeight: '400',
  },
  username: {
    color: '#fff',
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  profileButton: {
    padding: 4,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  avatarText: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '600',
  },
  statsContainer: {
    paddingHorizontal: 20,
    marginBottom: 32,
  },
  statsCard: {
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  statsGrid: {
    flexDirection: 'row',
    padding: 20,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  statValue: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 4,
  },
  statLabel: {
    color: '#8E8E93',
    fontSize: 12,
    fontWeight: '500',
  },
  section: {
    paddingHorizontal: 20,
    marginBottom: 32,
  },
  sectionTitle: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 16,
    letterSpacing: -0.3,
  },
  gameModesContainer: {
    gap: 12,
  },
  gameModeCard: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  gameModeContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  gameModeIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  gameModeInfo: {
    flex: 1,
  },
  gameModeTitle: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '600',
    marginBottom: 4,
  },
  gameModeSubtitle: {
    color: '#8E8E93',
    fontSize: 15,
    fontWeight: '400',
  },
  quickActionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  quickActionCard: {
    width: (width - 52) / 2,
    borderRadius: 16,
    overflow: 'hidden',
  },
  quickActionContent: {
    alignItems: 'center',
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  quickActionIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  quickActionText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },
});