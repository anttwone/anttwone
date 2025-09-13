import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert
} from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';

const API_BASE_URL = Constants.expoConfig?.extra?.EXPO_PUBLIC_BACKEND_URL || process.env.EXPO_PUBLIC_BACKEND_URL;

interface Tournament {
  id: string;
  name: string;
  entry_fee: number;
  prize_pool: number;
  max_players: number;
  current_players: number;
  status: string;
  start_time: string;
  participants: string[];
}

export default function TournamentsScreen() {
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [userBalance, setUserBalance] = useState<number>(0);

  useEffect(() => {
    fetchTournaments();
    fetchUserBalance();
  }, []);

  const fetchTournaments = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/tournaments`);
      setTournaments(response.data);
    } catch (error) {
      console.error('Error fetching tournaments:', error);
      Alert.alert('Error', 'Failed to load tournaments');
    }
  };

  const fetchUserBalance = async () => {
    try {
      const token = await AsyncStorage.getItem('authToken');
      if (!token) return;

      const response = await axios.get(`${API_BASE_URL}/api/auth/me`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      setUserBalance(response.data.balance);
    } catch (error) {
      console.error('Error fetching user balance:', error);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([fetchTournaments(), fetchUserBalance()]);
    setRefreshing(false);
  };

  const handleJoinTournament = async (tournament: Tournament) => {
    if (userBalance < tournament.entry_fee) {
      Alert.alert(
        'Insufficient Balance',
        `You need $${tournament.entry_fee.toFixed(2)} to join this tournament. Your current balance is $${userBalance.toFixed(2)}.`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Add Funds', onPress: () => router.push('/payment') }
        ]
      );
      return;
    }

    Alert.alert(
      'Join Tournament',
      `Join "${tournament.name}" for $${tournament.entry_fee.toFixed(2)}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Join',
          onPress: async () => {
            try {
              const token = await AsyncStorage.getItem('authToken');
              if (!token) {
                router.replace('/auth');
                return;
              }

              await axios.post(
                `${API_BASE_URL}/api/tournaments/${tournament.id}/join`,
                {},
                { headers: { Authorization: `Bearer ${token}` } }
              );

              Alert.alert('Success', 'Successfully joined tournament!');
              fetchTournaments();
              fetchUserBalance();
            } catch (error: any) {
              console.error('Error joining tournament:', error);
              const errorMessage = error.response?.data?.detail || 'Failed to join tournament';
              Alert.alert('Error', errorMessage);
            }
          }
        }
      ]
    );
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'open': return '#4CAF50';
      case 'in_progress': return '#FF9800';
      case 'completed': return '#666';
      default: return '#666';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'open': return 'Open';
      case 'in_progress': return 'In Progress';
      case 'completed': return 'Completed';
      default: return status;
    }
  };

  const renderTournamentCard = (tournament: Tournament) => {
    const startDate = new Date(tournament.start_time);
    const isJoinable = tournament.status === 'open' && tournament.current_players < tournament.max_players;
    const spotsLeft = tournament.max_players - tournament.current_players;

    return (
      <View key={tournament.id} style={styles.tournamentCard}>
        <View style={styles.tournamentHeader}>
          <View style={styles.tournamentTitleContainer}>
            <Text style={styles.tournamentName}>{tournament.name}</Text>
            <View style={[styles.statusBadge, { backgroundColor: getStatusColor(tournament.status) }]}>
              <Text style={styles.statusText}>{getStatusText(tournament.status)}</Text>
            </View>
          </View>
          
          <View style={styles.prizeContainer}>
            <Ionicons name="trophy" size={20} color="#FFD700" />
            <Text style={styles.prizeText}>${tournament.prize_pool.toFixed(2)}</Text>
          </View>
        </View>

        <View style={styles.tournamentDetails}>
          <View style={styles.detailRow}>
            <View style={styles.detailItem}>
              <Ionicons name="card" size={16} color="#666" />
              <Text style={styles.detailText}>Entry: ${tournament.entry_fee.toFixed(2)}</Text>
            </View>
            
            <View style={styles.detailItem}>
              <Ionicons name="people" size={16} color="#666" />
              <Text style={styles.detailText}>
                {tournament.current_players}/{tournament.max_players} players
              </Text>
            </View>
          </View>

          <View style={styles.detailRow}>
            <View style={styles.detailItem}>
              <Ionicons name="time" size={16} color="#666" />
              <Text style={styles.detailText}>
                {startDate.toLocaleDateString()} at {startDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </Text>
            </View>
          </View>

          {isJoinable && spotsLeft <= 5 && (
            <Text style={styles.urgentText}>
              Only {spotsLeft} spots left!
            </Text>
          )}
        </View>

        <View style={styles.progressContainer}>
          <View style={styles.progressBar}>
            <View 
              style={[
                styles.progressFill, 
                { width: `${(tournament.current_players / tournament.max_players) * 100}%` }
              ]} 
            />
          </View>
          <Text style={styles.progressText}>
            {Math.round((tournament.current_players / tournament.max_players) * 100)}% full
          </Text>
        </View>

        {isJoinable ? (
          <TouchableOpacity
            style={[
              styles.joinButton,
              userBalance < tournament.entry_fee && styles.joinButtonDisabled
            ]}
            onPress={() => handleJoinTournament(tournament)}
            disabled={userBalance < tournament.entry_fee}
          >
            <Text style={styles.joinButtonText}>
              {userBalance < tournament.entry_fee ? 'Insufficient Funds' : 'Join Tournament'}
            </Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.unavailableButton}>
            <Text style={styles.unavailableButtonText}>
              {tournament.status === 'in_progress' ? 'In Progress' : 
               tournament.current_players >= tournament.max_players ? 'Full' : 'Unavailable'}
            </Text>
          </View>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />
      
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Tournaments</Text>
        <View style={styles.balanceContainer}>
          <Ionicons name="wallet" size={16} color="#00ff88" />
          <Text style={styles.balanceText}>${userBalance.toFixed(2)}</Text>
        </View>
      </View>

      <ScrollView 
        style={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {tournaments.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="trophy-outline" size={64} color="#666" />
            <Text style={styles.emptyTitle}>No Tournaments Available</Text>
            <Text style={styles.emptyText}>
              Check back soon for exciting tournaments!
            </Text>
          </View>
        ) : (
          <View style={styles.tournamentsContainer}>
            {tournaments.map(renderTournamentCard)}
          </View>
        )}

        <View style={styles.infoSection}>
          <Text style={styles.infoTitle}>Tournament Rules</Text>
          
          <View style={styles.ruleItem}>
            <Ionicons name="checkmark-circle" size={20} color="#4CAF50" />
            <Text style={styles.ruleText}>Entry fee is deducted from your balance</Text>
          </View>
          
          <View style={styles.ruleItem}>
            <Ionicons name="checkmark-circle" size={20} color="#4CAF50" />
            <Text style={styles.ruleText}>Winners receive prizes based on placement</Text>
          </View>
          
          <View style={styles.ruleItem}>
            <Ionicons name="checkmark-circle" size={20} color="#4CAF50" />
            <Text style={styles.ruleText}>Tournament format: Single elimination</Text>
          </View>
          
          <View style={styles.ruleItem}>
            <Ionicons name="checkmark-circle" size={20} color="#4CAF50" />
            <Text style={styles.ruleText}>Minimum 8 players required to start</Text>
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
  balanceContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  balanceText: {
    color: '#00ff88',
    fontSize: 14,
    fontWeight: 'bold',
    marginLeft: 4,
  },
  content: {
    flex: 1,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
    marginTop: 100,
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
  tournamentsContainer: {
    padding: 20,
    gap: 16,
  },
  tournamentCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#333',
  },
  tournamentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  tournamentTitleContainer: {
    flex: 1,
    marginRight: 16,
  },
  tournamentName: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  statusText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  prizeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2a2a2a',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  prizeText: {
    color: '#FFD700',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 4,
  },
  tournamentDetails: {
    marginBottom: 16,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  detailText: {
    color: '#666',
    fontSize: 14,
    marginLeft: 6,
  },
  urgentText: {
    color: '#FF5722',
    fontSize: 14,
    fontWeight: 'bold',
    marginTop: 8,
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  progressBar: {
    flex: 1,
    height: 6,
    backgroundColor: '#333',
    borderRadius: 3,
    marginRight: 12,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#00ff88',
    borderRadius: 3,
  },
  progressText: {
    color: '#666',
    fontSize: 12,
  },
  joinButton: {
    backgroundColor: '#00ff88',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
  },
  joinButtonDisabled: {
    backgroundColor: '#333',
  },
  joinButtonText: {
    color: '#000',
    fontSize: 16,
    fontWeight: 'bold',
  },
  unavailableButton: {
    backgroundColor: '#333',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
  },
  unavailableButtonText: {
    color: '#666',
    fontSize: 16,
    fontWeight: 'bold',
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
  ruleItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  ruleText: {
    color: '#666',
    fontSize: 14,
    marginLeft: 12,
    flex: 1,
  },
});