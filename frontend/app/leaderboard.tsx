import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  RefreshControl
} from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import axios from 'axios';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';

const API_BASE_URL = Constants.expoConfig?.extra?.EXPO_PUBLIC_BACKEND_URL || process.env.EXPO_PUBLIC_BACKEND_URL;

interface LeaderboardEntry {
  rank: number;
  username: string;
  games_won: number;
  total_games: number;
  win_rate: number;
}

export default function LeaderboardScreen() {
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedPeriod, setSelectedPeriod] = useState<'all' | 'week' | 'month'>('all');

  useEffect(() => {
    fetchLeaderboard();
  }, []);

  const fetchLeaderboard = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/leaderboard`);
      setLeaderboard(response.data);
    } catch (error) {
      console.error('Error fetching leaderboard:', error);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchLeaderboard();
    setRefreshing(false);
  };

  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 1: return 'trophy';
      case 2: return 'medal';
      case 3: return 'medal-outline';
      default: return null;
    }
  };

  const getRankColor = (rank: number) => {
    switch (rank) {
      case 1: return '#FFD700'; // Gold
      case 2: return '#C0C0C0'; // Silver
      case 3: return '#CD7F32'; // Bronze
      default: return '#666';
    }
  };

  const renderLeaderboardEntry = (entry: LeaderboardEntry, index: number) => {
    const isTopThree = entry.rank <= 3;
    const rankIcon = getRankIcon(entry.rank);
    const rankColor = getRankColor(entry.rank);

    return (
      <View 
        key={`${entry.username}-${index}`} 
        style={[
          styles.entryCard,
          isTopThree && styles.topThreeCard
        ]}
      >
        <View style={styles.rankContainer}>
          {rankIcon ? (
            <Ionicons name={rankIcon as any} size={24} color={rankColor} />
          ) : (
            <Text style={[styles.rankNumber, { color: rankColor }]}>
              {entry.rank}
            </Text>
          )}
        </View>

        <View style={styles.playerInfo}>
          <Text style={[styles.username, isTopThree && styles.topThreeUsername]}>
            {entry.username}
          </Text>
          <Text style={styles.gamesText}>
            {entry.games_won} wins • {entry.total_games} games
          </Text>
        </View>

        <View style={styles.statsContainer}>
          <View style={styles.winRateContainer}>
            <Text style={[styles.winRate, isTopThree && styles.topThreeWinRate]}>
              {entry.win_rate}%
            </Text>
            <Text style={styles.winRateLabel}>Win Rate</Text>
          </View>
        </View>
      </View>
    );
  };

  const periodOptions = [
    { key: 'all', label: 'All Time' },
    { key: 'month', label: 'This Month' },
    { key: 'week', label: 'This Week' }
  ];

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />
      
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Leaderboard</Text>
        <View style={styles.placeholder} />
      </View>

      {/* Period Selector */}
      <View style={styles.periodSelector}>
        {periodOptions.map((option) => (
          <TouchableOpacity
            key={option.key}
            style={[
              styles.periodButton,
              selectedPeriod === option.key && styles.selectedPeriodButton
            ]}
            onPress={() => setSelectedPeriod(option.key as any)}
          >
            <Text style={[
              styles.periodButtonText,
              selectedPeriod === option.key && styles.selectedPeriodButtonText
            ]}>
              {option.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView 
        style={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Top 3 Podium */}
        {leaderboard.length >= 3 && (
          <View style={styles.podiumContainer}>
            <Text style={styles.podiumTitle}>Top Champions</Text>
            
            <View style={styles.podium}>
              {/* Second Place */}
              {leaderboard[1] && (
                <View style={styles.podiumPosition}>
                  <View style={[styles.podiumPlatform, styles.secondPlace]}>
                    <Text style={styles.podiumRank}>2</Text>
                  </View>
                  <View style={styles.podiumAvatar}>
                    <Text style={styles.podiumAvatarText}>
                      {leaderboard[1].username.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <Text style={styles.podiumUsername}>{leaderboard[1].username}</Text>
                  <Text style={styles.podiumWins}>{leaderboard[1].games_won} wins</Text>
                </View>
              )}

              {/* First Place */}
              {leaderboard[0] && (
                <View style={styles.podiumPosition}>
                  <View style={[styles.podiumPlatform, styles.firstPlace]}>
                    <Ionicons name="crown" size={20} color="#FFD700" />
                    <Text style={styles.podiumRank}>1</Text>
                  </View>
                  <View style={[styles.podiumAvatar, styles.championAvatar]}>
                    <Text style={styles.podiumAvatarText}>
                      {leaderboard[0].username.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <Text style={[styles.podiumUsername, styles.championUsername]}>
                    {leaderboard[0].username}
                  </Text>
                  <Text style={styles.podiumWins}>{leaderboard[0].games_won} wins</Text>
                </View>
              )}

              {/* Third Place */}
              {leaderboard[2] && (
                <View style={styles.podiumPosition}>
                  <View style={[styles.podiumPlatform, styles.thirdPlace]}>
                    <Text style={styles.podiumRank}>3</Text>
                  </View>
                  <View style={styles.podiumAvatar}>
                    <Text style={styles.podiumAvatarText}>
                      {leaderboard[2].username.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <Text style={styles.podiumUsername}>{leaderboard[2].username}</Text>
                  <Text style={styles.podiumWins}>{leaderboard[2].games_won} wins</Text>
                </View>
              )}
            </View>
          </View>
        )}

        {/* Full Leaderboard */}
        <View style={styles.fullLeaderboard}>
          <Text style={styles.sectionTitle}>Full Rankings</Text>
          
          {leaderboard.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="trophy-outline" size={64} color="#666" />
              <Text style={styles.emptyTitle}>No Rankings Yet</Text>
              <Text style={styles.emptyText}>
                Play some games to appear on the leaderboard!
              </Text>
            </View>
          ) : (
            <View style={styles.entriesContainer}>
              {leaderboard.map(renderLeaderboardEntry)}
            </View>
          )}
        </View>

        {/* Stats Info */}
        <View style={styles.infoSection}>
          <Text style={styles.infoTitle}>How Rankings Work</Text>
          
          <View style={styles.infoItem}>
            <Ionicons name="trophy" size={20} color="#FFD700" />
            <Text style={styles.infoText}>Rankings based on total games won</Text>
          </View>
          
          <View style={styles.infoItem}>
            <Ionicons name="analytics" size={20} color="#2196F3" />
            <Text style={styles.infoText}>Win rate calculated from total games played</Text>
          </View>
          
          <View style={styles.infoItem}>
            <Ionicons name="refresh" size={20} color="#4CAF50" />
            <Text style={styles.infoText}>Rankings updated in real-time</Text>
          </View>
          
          <View style={styles.infoItem}>
            <Ionicons name="star" size={20} color="#FF9800" />
            <Text style={styles.infoText}>Compete in tournaments for bonus points</Text>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
  },
  placeholder: {
    width: 32,
  },
  periodSelector: {
    flexDirection: 'row',
    margin: 20,
    backgroundColor: '#1a1a1a',
    borderRadius: 8,
    padding: 4,
  },
  periodButton: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    alignItems: 'center',
  },
  selectedPeriodButton: {
    backgroundColor: '#00ff88',
  },
  periodButtonText: {
    color: '#666',
    fontSize: 14,
    fontWeight: '600',
  },
  selectedPeriodButtonText: {
    color: '#000',
  },
  content: {
    flex: 1,
  },
  podiumContainer: {
    margin: 20,
    marginBottom: 0,
  },
  podiumTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 20,
  },
  podium: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-end',
    marginBottom: 20,
  },
  podiumPosition: {
    alignItems: 'center',
    marginHorizontal: 8,
  },
  podiumPlatform: {
    width: 60,
    height: 40,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  firstPlace: {
    backgroundColor: '#FFD700',
    height: 50,
  },
  secondPlace: {
    backgroundColor: '#C0C0C0',
    height: 40,
  },
  thirdPlace: {
    backgroundColor: '#CD7F32',
    height: 30,
  },
  podiumRank: {
    color: '#000',
    fontSize: 16,
    fontWeight: 'bold',
  },
  podiumAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#00ff88',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  championAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 3,
    borderColor: '#FFD700',
  },
  podiumAvatarText: {
    color: '#000',
    fontSize: 20,
    fontWeight: 'bold',
  },
  podiumUsername: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 4,
  },
  championUsername: {
    fontSize: 14,
    color: '#FFD700',
  },
  podiumWins: {
    color: '#666',
    fontSize: 10,
  },
  fullLeaderboard: {
    margin: 20,
  },
  sectionTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  emptyContainer: {
    alignItems: 'center',
    padding: 40,
  },
  emptyTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    color: '#666',
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 22,
  },
  entriesContainer: {
    gap: 8,
  },
  entryCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  topThreeCard: {
    borderWidth: 1,
    borderColor: '#00ff88',
  },
  rankContainer: {
    width: 40,
    alignItems: 'center',
    marginRight: 16,
  },
  rankNumber: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  playerInfo: {
    flex: 1,
    marginRight: 16,
  },
  username: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  topThreeUsername: {
    color: '#00ff88',
  },
  gamesText: {
    color: '#666',
    fontSize: 14,
  },
  statsContainer: {
    alignItems: 'flex-end',
  },
  winRateContainer: {
    alignItems: 'center',
  },
  winRate: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  topThreeWinRate: {
    color: '#00ff88',
  },
  winRateLabel: {
    color: '#666',
    fontSize: 12,
  },
  infoSection: {
    margin: 20,
    marginTop: 0,
  },
  infoTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  infoText: {
    color: '#666',
    fontSize: 14,
    marginLeft: 12,
    flex: 1,
  },
});