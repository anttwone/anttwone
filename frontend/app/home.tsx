import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  Alert,
  RefreshControl
} from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';

const API_BASE_URL = Constants.expoConfig?.extra?.EXPO_PUBLIC_BACKEND_URL || process.env.EXPO_PUBLIC_BACKEND_URL;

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
        router.replace('/auth');
        return;
      }

      const response = await axios.get(`${API_BASE_URL}/api/auth/me`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      setUser(response.data);
    } catch (error: any) {
      console.error('Error fetching user data:', error);
      if (error.response?.status === 401) {
        await AsyncStorage.removeItem('authToken');
        router.replace('/auth');
      }
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchUserData();
    setRefreshing(false);
  };

  const handleLogout = async () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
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
      title: 'Practice Mode',
      subtitle: 'Perfect your skills',
      icon: 'game-controller',
      color: '#4CAF50',
      onPress: () => router.push('/game/practice')
    },
    {
      title: 'Casual Game',
      subtitle: 'Play for fun with virtual coins',
      icon: 'happy',
      color: '#2196F3',
      onPress: () => router.push('/game/casual')
    },
    {
      title: 'Bitcoin Room',
      subtitle: 'Real money games',
      icon: 'logo-bitcoin',
      color: '#FF9800',
      onPress: () => router.push('/game/bitcoin'),
      requiresKYC: true
    }
  ];

  const menuOptions = [
    {
      title: 'Profile',
      icon: 'person',
      onPress: () => router.push('/profile')
    },
    {
      title: 'Tournaments',
      icon: 'trophy',
      onPress: () => router.push('/tournaments')
    },
    {
      title: 'Leaderboard',
      icon: 'podium',
      onPress: () => router.push('/leaderboard')
    },
    {
      title: 'Payment Center',
      icon: 'card',
      onPress: () => router.push('/payment')
    },
    {
      title: 'AI Guide',
      icon: 'chatbubbles',
      onPress: () => router.push('/ai-guide')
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
      <ScrollView 
        contentContainerStyle={styles.scrollContainer}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.welcomeText}>Welcome back,</Text>
            <Text style={styles.username}>{user.username}</Text>
          </View>
          <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
            <Ionicons name="log-out-outline" size={24} color="#fff" />
          </TouchableOpacity>
        </View>

        {/* Stats */}
        <View style={styles.statsContainer}>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>${user.balance.toFixed(2)}</Text>
            <Text style={styles.statLabel}>Balance</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{user.games_won}</Text>
            <Text style={styles.statLabel}>Wins</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{winRate}%</Text>
            <Text style={styles.statLabel}>Win Rate</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[styles.statValue, user.kyc_verified ? styles.verified : styles.unverified]}>
              {user.kyc_verified ? 'Verified' : 'Unverified'}
            </Text>
            <Text style={styles.statLabel}>KYC Status</Text>
          </View>
        </View>

        {/* Game Modes */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Game Modes</Text>
          {gameOptions.map((option, index) => (
            <TouchableOpacity 
              key={index} 
              style={[styles.gameCard, { borderLeftColor: option.color }]}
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
              <View style={[styles.gameIcon, { backgroundColor: option.color }]}>
                <Ionicons name={option.icon as any} size={24} color="#fff" />
              </View>
              <View style={styles.gameInfo}>
                <Text style={styles.gameTitle}>{option.title}</Text>
                <Text style={styles.gameSubtitle}>{option.subtitle}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#666" />
            </TouchableOpacity>
          ))}
        </View>

        {/* Quick Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.menuGrid}>
            {menuOptions.map((option, index) => (
              <TouchableOpacity 
                key={index} 
                style={styles.menuItem}
                onPress={option.onPress}
              >
                <View style={styles.menuIcon}>
                  <Ionicons name={option.icon as any} size={24} color="#00ff88" />
                </View>
                <Text style={styles.menuText}>{option.title}</Text>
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
    backgroundColor: '#0c0c0c',
  },
  scrollContainer: {
    padding: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#fff',
    fontSize: 18,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  welcomeText: {
    color: '#666',
    fontSize: 16,
  },
  username: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
  },
  logoutButton: {
    padding: 8,
  },
  statsContainer: {
    flexDirection: 'row',
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  statLabel: {
    color: '#666',
    fontSize: 12,
  },
  verified: {
    color: '#4CAF50',
  },
  unverified: {
    color: '#FF5722',
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  gameCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    borderLeftWidth: 4,
  },
  gameIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  gameInfo: {
    flex: 1,
  },
  gameTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  gameSubtitle: {
    color: '#666',
    fontSize: 14,
  },
  menuGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  menuItem: {
    width: '48%',
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    marginBottom: 12,
  },
  menuIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#1a1a1a',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#00ff88',
  },
  menuText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'center',
  },
});