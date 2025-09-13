import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  ImageBackground,
  Dimensions,
  Alert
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

const API_BASE_URL = Constants.expoConfig?.extra?.EXPO_PUBLIC_BACKEND_URL || process.env.EXPO_PUBLIC_BACKEND_URL;
const { width } = Dimensions.get('window');

interface User {
  balance: number;
  kyc_verified: boolean;
  username: string;
}

interface GameRoom {
  id: string;
  title: string;
  subtitle: string;
  entryFee: number;
  prize: number;
  playersOnline: number;
  mode: 'skill' | 'luck';
  thumbnail: string;
  featured?: boolean;
}

const GAME_ROOMS: GameRoom[] = [
  {
    id: 'tokyo-warrior',
    title: 'TOKYO WARRIOR HALL',
    subtitle: 'Call Pocket on 8 Ball',
    entryFee: 2500,
    prize: 5000,
    playersOnline: 24641,
    mode: 'skill',
    thumbnail: 'https://images.unsplash.com/photo-1694888409336-dd51291e99b1',
    featured: true
  },
  {
    id: 'las-vegas',
    title: 'LAS VEGAS',
    subtitle: 'Call Pocket on All Shots',
    entryFee: 10000,
    prize: 20000,
    playersOnline: 14900,
    mode: 'skill',
    thumbnail: 'https://images.unsplash.com/photo-1642586021542-2e1b2479a759'
  },
  {
    id: 'london-pub',
    title: 'LONDON PUB',
    subtitle: 'Beginner Friendly',
    entryFee: 500,
    prize: 1000,
    playersOnline: 8420,
    mode: 'skill',
    thumbnail: 'https://images.unsplash.com/photo-1670708758134-f239a3b7036c'
  },
  {
    id: 'mumbai-express',
    title: 'MUMBAI EXPRESS',
    subtitle: 'Fast Game Mode',
    entryFee: 1000,
    prize: 2000,
    playersOnline: 12830,
    mode: 'skill',
    thumbnail: 'https://images.unsplash.com/photo-1599685315659-bc876da49fe5'
  }
];

const LUCKY_GAMES = [
  {
    id: 'moonlight-spin',
    title: 'Moonlight Golden Spin',
    subtitle: 'Spin the wheel for prizes',
    cost: 105,
    type: 'spin'
  },
  {
    id: 'scratch-win',
    title: 'Scratch & Win',
    subtitle: 'Match 3 for grand prizes up to 500k',
    cost: 0,
    type: 'scratch'
  }
];

export default function GameLobbyScreen() {
  const [user, setUser] = useState<User | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<'skill' | 'luck'>('skill');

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

  const handleRoomEntry = (room: GameRoom) => {
    if (!user) return;

    if (room.entryFee > user.balance) {
      Alert.alert(
        'Insufficient Coins',
        `You need ${room.entryFee.toLocaleString()} coins to enter this room. Add more coins to continue.`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Add Coins', onPress: () => router.push('/payment') }
        ]
      );
      return;
    }

    if (room.entryFee > 1000 && !user.kyc_verified) {
      Alert.alert(
        'KYC Required',
        'High-stakes rooms require identity verification for security.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Verify Now', onPress: () => router.push('/kyc') }
        ]
      );
      return;
    }

    // Navigate to actual game
    router.push('/game/practice');
  };

  const renderGameRoom = (room: GameRoom) => (
    <TouchableOpacity
      key={room.id}
      style={[styles.gameRoom, room.featured && styles.featuredRoom]}
      onPress={() => handleRoomEntry(room)}
    >
      <ImageBackground
        source={{ uri: room.thumbnail }}
        style={styles.roomBackground}
        imageStyle={styles.roomImage}
      >
        <BlurView intensity={30} tint="dark" style={styles.roomOverlay}>
          <View style={styles.roomHeader}>
            <Text style={styles.roomTitle}>{room.title}</Text>
            {room.featured && (
              <View style={styles.featuredBadge}>
                <Ionicons name="star" size={12} color="#FFD700" />
                <Text style={styles.featuredText}>FEATURED</Text>
              </View>
            )}
          </View>
          
          <Text style={styles.roomSubtitle}>{room.subtitle}</Text>
          
          <View style={styles.roomStats}>
            <View style={styles.statItem}>
              <Text style={styles.statLabel}>Prize:</Text>
              <View style={styles.prizeContainer}>
                <Ionicons name="ellipse" size={12} color="#FFD700" />
                <Text style={styles.statValue}>{room.prize.toLocaleString()}</Text>
              </View>
            </View>
            
            <View style={styles.statItem}>
              <Text style={styles.statLabel}>Entry fee:</Text>
              <View style={styles.prizeContainer}>
                <Ionicons name="ellipse" size={12} color="#FFD700" />
                <Text style={styles.statValue}>{room.entryFee.toLocaleString()}</Text>
              </View>
            </View>
          </View>
          
          <View style={styles.roomFooter}>
            <Text style={styles.playersOnline}>
              Players Online: {room.playersOnline.toLocaleString()}
            </Text>
            <View style={styles.playButton}>
              <Ionicons name="play" size={16} color="#000" />
            </View>
          </View>
        </BlurView>
      </ImageBackground>
    </TouchableOpacity>
  );

  const renderLuckyGame = (game: any) => (
    <TouchableOpacity key={game.id} style={styles.luckyGame}>
      <BlurView intensity={20} tint="dark" style={styles.luckyGameContent}>
        <View style={styles.luckyGameIcon}>
          <Ionicons 
            name={game.type === 'spin' ? 'disc' : 'grid'} 
            size={32} 
            color="#FF9F0A" 
          />
        </View>
        <View style={styles.luckyGameInfo}>
          <Text style={styles.luckyGameTitle}>{game.title}</Text>
          <Text style={styles.luckyGameSubtitle}>{game.subtitle}</Text>
          {game.cost > 0 && (
            <View style={styles.costContainer}>
              <Ionicons name="ellipse" size={10} color="#FFD700" />
              <Text style={styles.costText}>{game.cost}</Text>
            </View>
          )}
        </View>
      </BlurView>
    </TouchableOpacity>
  );

  if (!user) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />
      
      {/* Professional Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <BlurView intensity={20} tint="dark" style={styles.headerButton}>
            <Ionicons name="arrow-back" size={20} color="#fff" />
          </BlurView>
        </TouchableOpacity>
        
        <BlurView intensity={20} tint="dark" style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Game Lobby</Text>
          <View style={styles.coinsDisplay}>
            <Ionicons name="ellipse" size={14} color="#FFD700" />
            <Text style={styles.coinsText}>{user.balance.toLocaleString()}</Text>
          </View>
        </BlurView>
        
        <TouchableOpacity style={styles.shopButton}>
          <BlurView intensity={20} tint="dark" style={styles.headerButton}>
            <Ionicons name="add" size={20} color="#00ff88" />
          </BlurView>
        </TouchableOpacity>
      </View>

      {/* Category Selector */}
      <View style={styles.categorySelector}>
        <TouchableOpacity
          style={[styles.categoryButton, selectedCategory === 'skill' && styles.activeCategoryButton]}
          onPress={() => setSelectedCategory('skill')}
        >
          <BlurView intensity={20} tint="dark" style={styles.categoryContent}>
            <Text style={[styles.categoryText, selectedCategory === 'skill' && styles.activeCategoryText]}>
              Skill Based
            </Text>
          </BlurView>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.categoryButton, selectedCategory === 'luck' && styles.activeCategoryButton]}
          onPress={() => setSelectedCategory('luck')}
        >
          <BlurView intensity={20} tint="dark" style={styles.categoryContent}>
            <Text style={[styles.categoryText, selectedCategory === 'luck' && styles.activeCategoryText]}>
              Luck Based
            </Text>
          </BlurView>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {selectedCategory === 'skill' ? (
          <View style={styles.gameRoomsContainer}>
            {GAME_ROOMS.map(renderGameRoom)}
          </View>
        ) : (
          <View style={styles.luckyGamesContainer}>
            {LUCKY_GAMES.map(renderLuckyGame)}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0a',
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
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  headerButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  backButton: {
    borderRadius: 22,
    overflow: 'hidden',
  },
  shopButton: {
    borderRadius: 22,
    overflow: 'hidden',
  },
  headerCenter: {
    paddingHorizontal: 24,
    paddingVertical: 8,
    borderRadius: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  headerTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  coinsDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  coinsText: {
    color: '#FFD700',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 4,
  },
  categorySelector: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 12,
  },
  categoryButton: {
    flex: 1,
    borderRadius: 16,
    overflow: 'hidden',
  },
  activeCategoryButton: {
    borderWidth: 2,
    borderColor: '#00ff88',
  },
  categoryContent: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  categoryText: {
    color: '#8E8E93',
    fontSize: 16,
    fontWeight: '600',
  },
  activeCategoryText: {
    color: '#00ff88',
  },
  content: {
    flex: 1,
  },
  gameRoomsContainer: {
    padding: 20,
    gap: 16,
  },
  gameRoom: {
    height: 160,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  featuredRoom: {
    borderColor: '#FFD700',
    borderWidth: 2,
  },
  roomBackground: {
    flex: 1,
  },
  roomImage: {
    borderRadius: 16,
  },
  roomOverlay: {
    flex: 1,
    padding: 16,
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  roomHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  roomTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
    flex: 1,
  },
  featuredBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 215, 0, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FFD700',
  },
  featuredText: {
    color: '#FFD700',
    fontSize: 10,
    fontWeight: '700',
    marginLeft: 4,
  },
  roomSubtitle: {
    color: '#8E8E93',
    fontSize: 14,
    fontWeight: '500',
  },
  roomStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statItem: {
    alignItems: 'flex-start',
  },
  statLabel: {
    color: '#8E8E93',
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 4,
  },
  prizeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statValue: {
    color: '#FFD700',
    fontSize: 16,
    fontWeight: '700',
    marginLeft: 4,
  },
  roomFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  playersOnline: {
    color: '#8E8E93',
    fontSize: 12,
    fontWeight: '500',
  },
  playButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#00ff88',
    justifyContent: 'center',
    alignItems: 'center',
  },
  luckyGamesContainer: {
    padding: 20,
    gap: 16,
  },
  luckyGame: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  luckyGameContent: {
    flexDirection: 'row',
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  luckyGameIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255, 159, 10, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  luckyGameInfo: {
    flex: 1,
  },
  luckyGameTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  luckyGameSubtitle: {
    color: '#8E8E93',
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 8,
  },
  costContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  costText: {
    color: '#FFD700',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 4,
  },
});