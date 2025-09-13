import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  ImageBackground,
  Dimensions,
  Alert,
  Animated,
  FlatList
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

// Web-compatible LinearGradient component
const LinearGradient = Platform.OS === 'web'
  ? ({ children, colors, style, ...props }: any) => (
      <View style={[style, { backgroundColor: colors?.[0] || 'transparent' }]} {...props}>
        {children}
      </View>
    )
  : Platform.OS === 'ios' || Platform.OS === 'android'
    ? require('expo-linear-gradient').LinearGradient
    : ({ children, colors, style, ...props }: any) => (
        <View style={[style, { backgroundColor: colors?.[0] || 'transparent' }]} {...props}>
          {children}
        </View>
      );

const API_BASE_URL = Constants.expoConfig?.extra?.EXPO_PUBLIC_BACKEND_URL || process.env.EXPO_PUBLIC_BACKEND_URL;
const { width, height } = Dimensions.get('window');

interface User {
  balance: number;
  kyc_verified: boolean;
  username: string;
  level: number;
  rank: string;
}

interface TournamentRoom {
  id: string;
  name: string;
  location: string;
  entryFee: number;
  prize: number;
  maxPlayers: number;
  currentPlayers: number;
  gameMode: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Pro' | 'Legend';
  featured: boolean;
  timeLeft?: number;
  thumbnail: string;
  backgroundColor: string[];
}

const TOURNAMENT_ROOMS: TournamentRoom[] = [
  {
    id: 'tokyo-warrior',
    name: 'TOKYO WARRIOR HALL',
    location: 'Tokyo, Japan',
    entryFee: 2500,
    prize: 50000,
    maxPlayers: 32,
    currentPlayers: 28,
    gameMode: 'Call Pocket on 8 Ball',
    difficulty: 'Pro',
    featured: true,
    timeLeft: 3600,
    thumbnail: 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf',
    backgroundColor: ['#FF6B35', '#F7931E']
  },
  {
    id: 'las-vegas-strip',
    name: 'LAS VEGAS STRIP',
    location: 'Las Vegas, USA',
    entryFee: 10000,
    prize: 200000,
    maxPlayers: 64,
    currentPlayers: 42,
    gameMode: 'Call Pocket on All Shots',
    difficulty: 'Legend',
    featured: true,
    timeLeft: 1800,
    thumbnail: 'https://images.unsplash.com/photo-1629909613654-28e377c37b09',
    backgroundColor: ['#8B5CF6', '#A855F7']
  },
  {
    id: 'london-championship',
    name: 'LONDON CHAMPIONSHIP',
    location: 'London, UK',
    entryFee: 5000,
    prize: 100000,
    maxPlayers: 48,
    currentPlayers: 35,
    gameMode: 'English 8-Ball',
    difficulty: 'Pro',
    featured: false,
    thumbnail: 'https://images.unsplash.com/photo-1513475382585-d06e58bcb0e0',
    backgroundColor: ['#10B981', '#059669']
  },
  {
    id: 'dubai-masters',
    name: 'DUBAI MASTERS',
    location: 'Dubai, UAE',
    entryFee: 15000,
    prize: 300000,
    maxPlayers: 128,
    currentPlayers: 89,
    gameMode: 'Speed Pool',
    difficulty: 'Legend',
    featured: false,
    thumbnail: 'https://images.unsplash.com/photo-1512453979798-5ea266f8880c',
    backgroundColor: ['#F59E0B', '#D97706']
  },
  {
    id: 'sydney-open',
    name: 'SYDNEY OPEN',
    location: 'Sydney, Australia',
    entryFee: 1000,
    prize: 20000,
    maxPlayers: 24,
    currentPlayers: 18,
    gameMode: 'Straight Pool',
    difficulty: 'Intermediate',
    featured: false,
    thumbnail: 'https://images.unsplash.com/photo-1624138784614-87fd1b6528f8',
    backgroundColor: ['#3B82F6', '#2563EB']
  },
  {
    id: 'mumbai-masters',
    name: 'MUMBAI MASTERS',
    location: 'Mumbai, India',
    entryFee: 500,
    prize: 10000,
    maxPlayers: 16,
    currentPlayers: 12,
    gameMode: 'Quick Fire',
    difficulty: 'Beginner',
    featured: false,
    thumbnail: 'https://images.unsplash.com/photo-1578662996442-48f60103fc96',
    backgroundColor: ['#EF4444', '#DC2626']
  }
];

const QUICK_PLAY_OPTIONS = [
  { id: 'practice', name: 'Practice Mode', icon: 'game-controller', color: '#10B981' },
  { id: 'casual', name: 'Casual Match', icon: 'happy', color: '#3B82F6' },
  { id: '1v1', name: '1v1 Ranked', icon: 'trophy', color: '#F59E0B' },
  { id: 'mini-games', name: 'Mini Games', icon: 'flash', color: '#8B5CF6' }
];

export default function TournamentLobby() {
  const [user, setUser] = useState<User | null>(null);
  const [selectedTab, setSelectedTab] = useState<'tournaments' | 'quick-play'>('tournaments');
  const [refreshing, setRefreshing] = useState(false);
  const scrollX = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    fetchUserData();
    // Fade in animation
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 1000,
      useNativeDriver: true,
    }).start();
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

      setUser({
        ...response.data,
        level: 42,
        rank: 'Gold III'
      });
    } catch (error: any) {
      console.error('Error fetching user data:', error);
      if (error.response?.status === 401) {
        await AsyncStorage.removeItem('authToken');
        router.replace('/auth');
      }
    }
  };

  const handleTournamentJoin = (tournament: TournamentRoom) => {
    if (!user) return;

    if (tournament.entryFee > user.balance) {
      Alert.alert(
        'Insufficient Coins',
        `You need ${tournament.entryFee.toLocaleString()} coins to enter this tournament. Current balance: ${user.balance.toLocaleString()}`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Add Coins', onPress: () => router.push('/payment') }
        ]
      );
      return;
    }

    if (tournament.entryFee > 2000 && !user.kyc_verified) {
      Alert.alert(
        'Identity Verification Required',
        'High-stakes tournaments require KYC verification for player protection.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Verify Now', onPress: () => router.push('/kyc') }
        ]
      );
      return;
    }

    Alert.alert(
      `Join ${tournament.name}?`,
      `Entry fee: ${tournament.entryFee.toLocaleString()} coins\nPrize pool: ${tournament.prize.toLocaleString()} coins`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Join Tournament',
          onPress: () => {
            router.push('/game/professional-pool');
          }
        }
      ]
    );
  };

  const formatTimeLeft = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
  };

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case 'Beginner': return '#10B981';
      case 'Intermediate': return '#F59E0B';
      case 'Pro': return '#EF4444';
      case 'Legend': return '#8B5CF6';
      default: return '#6B7280';
    }
  };

  const renderFeaturedTournament = ({ item }: { item: TournamentRoom }) => (
    <View style={[styles.featuredCard, { width: width - 40 }]}>
      <ImageBackground
        source={{ uri: item.thumbnail }}
        style={styles.featuredBackground}
        imageStyle={styles.featuredImage}
      >
        <LinearGradient
          colors={['rgba(0,0,0,0.7)', 'rgba(0,0,0,0.3)', 'rgba(0,0,0,0.8)']}
          style={styles.featuredOverlay}
        >
          <View style={styles.featuredHeader}>
            <View style={styles.featuredBadge}>
              <Ionicons name="star" size={14} color="#FFD700" />
              <Text style={styles.featuredBadgeText}>FEATURED</Text>
            </View>
            {item.timeLeft && (
              <View style={styles.timeBadge}>
                <Ionicons name="time" size={14} color="#fff" />
                <Text style={styles.timeText}>{formatTimeLeft(item.timeLeft)}</Text>
              </View>
            )}
          </View>

          <View style={styles.featuredContent}>
            <Text style={styles.featuredTitle}>{item.name}</Text>
            <Text style={styles.featuredLocation}>{item.location}</Text>
            <Text style={styles.featuredGameMode}>{item.gameMode}</Text>
          </View>

          <View style={styles.featuredStats}>
            <View style={styles.statGroup}>
              <Text style={styles.statLabel}>Prize Pool</Text>
              <View style={styles.prizeContainer}>
                <Ionicons name="ellipse" size={12} color="#FFD700" />
                <Text style={styles.prizeText}>{item.prize.toLocaleString()}</Text>
              </View>
            </View>

            <View style={styles.statGroup}>
              <Text style={styles.statLabel}>Players</Text>
              <Text style={styles.playersText}>{item.currentPlayers}/{item.maxPlayers}</Text>
            </View>

            <View style={styles.statGroup}>
              <Text style={styles.statLabel}>Entry</Text>
              <View style={styles.entryContainer}>
                <Ionicons name="ellipse" size={12} color="#FFD700" />
                <Text style={styles.entryText}>{item.entryFee.toLocaleString()}</Text>
              </View>
            </View>
          </View>

          <View style={styles.featuredFooter}>
            <View style={styles.progressContainer}>
              <View style={styles.progressBar}>
                <View 
                  style={[
                    styles.progressFill, 
                    { width: `${(item.currentPlayers / item.maxPlayers) * 100}%` }
                  ]} 
                />
              </View>
              <Text style={styles.progressText}>{Math.round((item.currentPlayers / item.maxPlayers) * 100)}% Full</Text>
            </View>

            <TouchableOpacity
              style={styles.joinButton}
              onPress={() => handleTournamentJoin(item)}
            >
              <LinearGradient
                colors={item.backgroundColor}
                style={styles.joinButtonGradient}
              >
                <Text style={styles.joinButtonText}>JOIN NOW</Text>
                <Ionicons name="arrow-forward" size={16} color="#fff" />
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </LinearGradient>
      </ImageBackground>
    </View>
  );

  const renderTournamentCard = (tournament: TournamentRoom) => (
    <TouchableOpacity
      key={tournament.id}
      style={styles.tournamentCard}
      onPress={() => handleTournamentJoin(tournament)}
    >
      <ImageBackground
        source={{ uri: tournament.thumbnail }}
        style={styles.cardBackground}
        imageStyle={styles.cardImage}
      >
        <BlurView intensity={30} tint="dark" style={styles.cardOverlay}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>{tournament.name}</Text>
            <View style={[styles.difficultyBadge, { backgroundColor: getDifficultyColor(tournament.difficulty) }]}>
              <Text style={styles.difficultyText}>{tournament.difficulty}</Text>
            </View>
          </View>

          <Text style={styles.cardLocation}>{tournament.location}</Text>
          <Text style={styles.cardGameMode}>{tournament.gameMode}</Text>

          <View style={styles.cardStats}>
            <View style={styles.cardStat}>
              <Ionicons name="ellipse" size={10} color="#FFD700" />
              <Text style={styles.cardStatText}>{tournament.prize.toLocaleString()}</Text>
            </View>
            <View style={styles.cardStat}>
              <Ionicons name="people" size={10} color="#8E8E93" />
              <Text style={styles.cardStatText}>{tournament.currentPlayers}/{tournament.maxPlayers}</Text>
            </View>
          </View>

          <View style={styles.cardFooter}>
            <Text style={styles.entryFeeText}>Entry: {tournament.entryFee.toLocaleString()}</Text>
            <View style={styles.playIcon}>
              <Ionicons name="play" size={12} color="#fff" />
            </View>
          </View>
        </BlurView>
      </ImageBackground>
    </TouchableOpacity>
  );

  const renderQuickPlayCard = (option: any) => (
    <TouchableOpacity
      key={option.id}
      style={styles.quickPlayCard}
      onPress={() => router.push('/game/professional-pool')}
    >
      <BlurView intensity={20} tint="dark" style={styles.quickPlayContent}>
        <View style={[styles.quickPlayIcon, { backgroundColor: option.color }]}>
          <Ionicons name={option.icon} size={28} color="#fff" />
        </View>
        <Text style={styles.quickPlayText}>{option.name}</Text>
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

  const featuredTournaments = TOURNAMENT_ROOMS.filter(t => t.featured);
  const regularTournaments = TOURNAMENT_ROOMS.filter(t => !t.featured);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />
      <Animated.View style={[styles.content, { opacity: fadeAnim }]}>
        
        {/* Professional Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <BlurView intensity={20} tint="dark" style={styles.headerButton}>
              <Ionicons name="arrow-back" size={20} color="#fff" />
            </BlurView>
          </TouchableOpacity>

          <BlurView intensity={20} tint="dark" style={styles.headerCenter}>
            <Text style={styles.headerTitle}>Tournament Lobby</Text>
            <View style={styles.userInfo}>
              <Text style={styles.userLevel}>Level {user.level}</Text>
              <Text style={styles.userRank}>{user.rank}</Text>
            </View>
          </BlurView>

          <View style={styles.coinDisplay}>
            <BlurView intensity={20} tint="dark" style={styles.coinContainer}>
              <Ionicons name="ellipse" size={16} color="#FFD700" />
              <Text style={styles.coinText}>{user.balance.toLocaleString()}</Text>
            </BlurView>
          </View>
        </View>

        {/* Tab Selector */}
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tab, selectedTab === 'tournaments' && styles.activeTab]}
            onPress={() => setSelectedTab('tournaments')}
          >
            <Text style={[styles.tabText, selectedTab === 'tournaments' && styles.activeTabText]}>
              Tournaments
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, selectedTab === 'quick-play' && styles.activeTab]}
            onPress={() => setSelectedTab('quick-play')}
          >
            <Text style={[styles.tabText, selectedTab === 'quick-play' && styles.activeTabText]}>
              Quick Play
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.scrollContainer} showsVerticalScrollIndicator={false}>
          {selectedTab === 'tournaments' ? (
            <>
              {/* Featured Tournaments */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Featured Tournaments</Text>
                <FlatList
                  data={featuredTournaments}
                  renderItem={renderFeaturedTournament}
                  keyExtractor={(item) => item.id}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  pagingEnabled
                  onScroll={Animated.event(
                    [{ nativeEvent: { contentOffset: { x: scrollX } } }],
                    { useNativeDriver: false }
                  )}
                  contentContainerStyle={styles.featuredList}
                />
              </View>

              {/* Regular Tournaments */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>All Tournaments</Text>
                <View style={styles.tournamentsGrid}>
                  {regularTournaments.map(renderTournamentCard)}
                </View>
              </View>
            </>
          ) : (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Quick Play Options</Text>
              <View style={styles.quickPlayGrid}>
                {QUICK_PLAY_OPTIONS.map(renderQuickPlayCard)}
              </View>
            </View>
          )}
        </ScrollView>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0a',
  },
  content: {
    flex: 1,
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
    paddingTop: 10,
    paddingBottom: 16,
  },
  backButton: {
    borderRadius: 20,
    overflow: 'hidden',
  },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  headerCenter: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  headerTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  userLevel: {
    color: '#00ff88',
    fontSize: 12,
    fontWeight: '600',
    marginRight: 8,
  },
  userRank: {
    color: '#FFD700',
    fontSize: 12,
    fontWeight: '600',
  },
  coinDisplay: {
    borderRadius: 20,
    overflow: 'hidden',
  },
  coinContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  coinText: {
    color: '#FFD700',
    fontSize: 14,
    fontWeight: '700',
    marginLeft: 4,
  },
  tabContainer: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginBottom: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
    padding: 4,
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 8,
  },
  activeTab: {
    backgroundColor: '#00ff88',
  },
  tabText: {
    color: '#8E8E93',
    fontSize: 16,
    fontWeight: '600',
  },
  activeTabText: {
    color: '#000',
  },
  scrollContainer: {
    flex: 1,
  },
  section: {
    marginBottom: 32,
  },
  sectionTitle: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 16,
    marginHorizontal: 20,
  },
  featuredList: {
    paddingHorizontal: 20,
  },
  featuredCard: {
    height: 300,
    borderRadius: 20,
    overflow: 'hidden',
    marginRight: 16,
  },
  featuredBackground: {
    flex: 1,
  },
  featuredImage: {
    borderRadius: 20,
  },
  featuredOverlay: {
    flex: 1,
    padding: 20,
    justifyContent: 'space-between',
  },
  featuredHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  featuredBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 215, 0, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FFD700',
  },
  featuredBadgeText: {
    color: '#FFD700',
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 4,
  },
  timeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 0, 0, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FF3B30',
  },
  timeText: {
    color: '#FF3B30',
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 4,
  },
  featuredContent: {
    alignItems: 'center',
  },
  featuredTitle: {
    color: '#fff',
    fontSize: 24,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 8,
  },
  featuredLocation: {
    color: '#8E8E93',
    fontSize: 16,
    marginBottom: 4,
  },
  featuredGameMode: {
    color: '#00ff88',
    fontSize: 14,
    fontWeight: '600',
  },
  featuredStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  statGroup: {
    alignItems: 'center',
  },
  statLabel: {
    color: '#8E8E93',
    fontSize: 12,
    marginBottom: 4,
  },
  prizeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  prizeText: {
    color: '#FFD700',
    fontSize: 16,
    fontWeight: '700',
    marginLeft: 4,
  },
  playersText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  entryContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  entryText: {
    color: '#FFD700',
    fontSize: 16,
    fontWeight: '700',
    marginLeft: 4,
  },
  featuredFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressContainer: {
    flex: 1,
    marginRight: 16,
  },
  progressBar: {
    height: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 4,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#00ff88',
    borderRadius: 3,
  },
  progressText: {
    color: '#8E8E93',
    fontSize: 12,
  },
  joinButton: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  joinButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  joinButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
    marginRight: 8,
  },
  tournamentsGrid: {
    paddingHorizontal: 20,
    gap: 16,
  },
  tournamentCard: {
    height: 180,
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 16,
  },
  cardBackground: {
    flex: 1,
  },
  cardImage: {
    borderRadius: 16,
  },
  cardOverlay: {
    flex: 1,
    padding: 16,
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  cardTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
    flex: 1,
    marginRight: 12,
  },
  difficultyBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  difficultyText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '700',
  },
  cardLocation: {
    color: '#8E8E93',
    fontSize: 12,
    marginBottom: 2,
  },
  cardGameMode: {
    color: '#00ff88',
    fontSize: 12,
    fontWeight: '600',
  },
  cardStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  cardStat: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardStatText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 4,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  entryFeeText: {
    color: '#8E8E93',
    fontSize: 12,
  },
  playIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#00ff88',
    justifyContent: 'center',
    alignItems: 'center',
  },
  quickPlayGrid: {
    paddingHorizontal: 20,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  quickPlayCard: {
    width: (width - 52) / 2,
    borderRadius: 16,
    overflow: 'hidden',
  },
  quickPlayContent: {
    alignItems: 'center',
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  quickPlayIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  quickPlayText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
});