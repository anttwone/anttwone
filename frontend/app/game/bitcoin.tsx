import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  ScrollView,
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

interface Game {
  id: string;
  player1_id: string;
  player2_id?: string;
  game_type: string;
  bet_amount: number;
  status: string;
  created_at: string;
}

interface User {
  balance: number;
  kyc_verified: boolean;
}

const BET_AMOUNTS = [1.0, 5.0, 10.0, 25.0, 50.0];

export default function BitcoinGameScreen() {
  const [activeGames, setActiveGames] = useState<Game[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [isCreatingGame, setIsCreatingGame] = useState(false);
  const [selectedBetAmount, setSelectedBetAmount] = useState<number>(5.0);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    fetchUserData();
    fetchActiveGames();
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

  const fetchActiveGames = async () => {
    try {
      const token = await AsyncStorage.getItem('authToken');
      if (!token) {
        router.replace('/auth');
        return;
      }

      const response = await axios.get(`${API_BASE_URL}/api/games/active`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      setActiveGames(response.data.filter((game: Game) => game.game_type === 'bitcoin'));
    } catch (error: any) {
      console.error('Error fetching active games:', error);
      if (error.response?.status === 401) {
        await AsyncStorage.removeItem('authToken');
        router.replace('/auth');
      }
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([fetchUserData(), fetchActiveGames()]);
    setRefreshing(false);
  };

  const createNewGame = async () => {
    if (!user) return;

    if (!user.kyc_verified) {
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

    if (user.balance < selectedBetAmount) {
      Alert.alert(
        'Insufficient Balance',
        `You need $${selectedBetAmount.toFixed(2)} to create this game. Your current balance is $${user.balance.toFixed(2)}.`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Add Funds', onPress: () => router.push('/payment') }
        ]
      );
      return;
    }

    setIsCreatingGame(true);

    try {
      const token = await AsyncStorage.getItem('authToken');
      if (!token) {
        router.replace('/auth');
        return;
      }

      await axios.post(
        `${API_BASE_URL}/api/games/create`,
        {
          game_type: 'bitcoin',
          bet_amount: selectedBetAmount
        },
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      Alert.alert(
        'Game Created!',
        `Your $${selectedBetAmount.toFixed(2)} game has been created. Waiting for another player to join.`,
        [{ text: 'OK', onPress: () => { fetchActiveGames(); fetchUserData(); } }]
      );
    } catch (error: any) {
      console.error('Error creating game:', error);
      const errorMessage = error.response?.data?.detail || 'Failed to create game';
      Alert.alert('Error', errorMessage);
    } finally {
      setIsCreatingGame(false);
    }
  };

  const joinGame = async (game: Game) => {
    if (!user) return;

    if (!user.kyc_verified) {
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

    if (user.balance < game.bet_amount) {
      Alert.alert(
        'Insufficient Balance',
        `You need $${game.bet_amount.toFixed(2)} to join this game. Your current balance is $${user.balance.toFixed(2)}.`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Add Funds', onPress: () => router.push('/payment') }
        ]
      );
      return;
    }

    Alert.alert(
      'Join Game',
      `Join this $${game.bet_amount.toFixed(2)} game? The bet amount will be deducted from your balance.`,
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
                `${API_BASE_URL}/api/games/${game.id}/join`,
                {},
                {
                  headers: { Authorization: `Bearer ${token}` }
                }
              );

              Alert.alert(
                'Game Joined!',
                'You have successfully joined the game. The match will begin shortly.',
                [{ text: 'OK', onPress: () => { fetchActiveGames(); fetchUserData(); } }]
              );
            } catch (error: any) {
              console.error('Error joining game:', error);
              const errorMessage = error.response?.data?.detail || 'Failed to join game';
              Alert.alert('Error', errorMessage);
            }
          }
        }
      ]
    );
  };

  const renderBetAmountSelector = () => (
    <View style={styles.betSection}>
      <Text style={styles.betTitle}>Select Bet Amount</Text>
      <View style={styles.betAmounts}>
        {BET_AMOUNTS.map((amount) => (
          <TouchableOpacity
            key={amount}
            style={[
              styles.betAmount,
              selectedBetAmount === amount && styles.selectedBetAmount,
              user && user.balance < amount && styles.insufficientBetAmount
            ]}
            onPress={() => setSelectedBetAmount(amount)}
          >
            <Text style={[
              styles.betAmountText,
              selectedBetAmount === amount && styles.selectedBetAmountText,
              user && user.balance < amount && styles.insufficientBetAmountText
            ]}>
              ${amount.toFixed(2)}
            </Text>
            {user && user.balance < amount && (
              <Ionicons name="lock-closed" size={16} color="#666" />
            )}
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  const renderGameCard = (game: Game) => {
    const isWaiting = game.status === 'waiting';
    const canJoin = isWaiting && !game.player2_id;
    const gameDate = new Date(game.created_at);
    const potentialWinnings = game.bet_amount * 1.8; // 80% of total pot (after platform fee)

    return (
      <View key={game.id} style={styles.gameCard}>
        <View style={styles.gameHeader}>
          <View style={styles.gameInfo}>
            <Text style={styles.gameTitle}>Real Money Game</Text>
            <View style={styles.gameStatus}>
              <View style={[
                styles.statusDot,
                { backgroundColor: isWaiting ? '#FF9800' : '#4CAF50' }
              ]} />
              <Text style={styles.statusText}>
                {isWaiting ? 'Waiting for player' : 'In progress'}
              </Text>
            </View>
          </View>
          
          <View style={styles.gameTime}>
            <Ionicons name="time" size={16} color="#666" />
            <Text style={styles.timeText}>
              {gameDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </Text>
          </View>
        </View>

        <View style={styles.gameDetails}>
          <View style={styles.detailItem}>
            <Ionicons name="cash" size={16} color="#00ff88" />
            <Text style={styles.detailText}>Bet: ${game.bet_amount.toFixed(2)}</Text>
          </View>
          
          <View style={styles.detailItem}>
            <Ionicons name="trophy" size={16} color="#FFD700" />
            <Text style={styles.detailText}>Win: ${potentialWinnings.toFixed(2)}</Text>
          </View>
          
          <View style={styles.detailItem}>
            <Ionicons name="people" size={16} color="#666" />
            <Text style={styles.detailText}>
              {game.player2_id ? '2/2 players' : '1/2 players'}
            </Text>
          </View>
        </View>

        {canJoin ? (
          <TouchableOpacity 
            style={styles.joinButton}
            onPress={() => joinGame(game)}
          >
            <Ionicons name="flash" size={20} color="#000" />
            <Text style={styles.joinButtonText}>Join & Play</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.unavailableButton}>
            <Text style={styles.unavailableButtonText}>
              {isWaiting ? 'Your Game' : 'In Progress'}
            </Text>
          </View>
        )}
      </View>
    );
  };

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
      
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Bitcoin Room</Text>
        <View style={styles.balanceContainer}>
          <Ionicons name="wallet" size={16} color="#00ff88" />
          <Text style={styles.balanceText}>${user.balance.toFixed(2)}</Text>
        </View>
      </View>

      <ScrollView 
        style={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Game Mode Info */}
        <View style={styles.infoCard}>
          <View style={styles.infoHeader}>
            <Ionicons name="logo-bitcoin" size={32} color="#FF9800" />
            <View style={styles.infoText}>
              <Text style={styles.infoTitle}>Real Money Games</Text>
              <Text style={styles.infoDescription}>
                Play for real money. KYC verification required.
              </Text>
            </View>
          </View>
          
          {!user.kyc_verified && (
            <View style={styles.kycWarning}>
              <Ionicons name="warning" size={20} color="#FF5722" />
              <Text style={styles.kycWarningText}>
                KYC verification required to play
              </Text>
              <TouchableOpacity 
                style={styles.verifyButton}
                onPress={() => router.push('/kyc')}
              >
                <Text style={styles.verifyButtonText}>Verify</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Bet Amount Selector */}
        {renderBetAmountSelector()}

        {/* Create New Game */}
        <View style={styles.createSection}>
          <TouchableOpacity 
            style={[
              styles.createButton, 
              (isCreatingGame || !user.kyc_verified || user.balance < selectedBetAmount) && styles.createButtonDisabled
            ]}
            onPress={createNewGame}
            disabled={isCreatingGame || !user.kyc_verified || user.balance < selectedBetAmount}
          >
            <Ionicons name="add-circle" size={24} color="#000" />
            <Text style={styles.createButtonText}>
              {isCreatingGame ? 'Creating...' : `Create $${selectedBetAmount.toFixed(2)} Game`}
            </Text>
          </TouchableOpacity>
          
          {user.balance < selectedBetAmount && (
            <TouchableOpacity 
              style={styles.addFundsButton}
              onPress={() => router.push('/payment')}
            >
              <Ionicons name="card" size={16} color="#00ff88" />
              <Text style={styles.addFundsText}>Add Funds</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Active Games */}
        <View style={styles.gamesSection}>
          <Text style={styles.sectionTitle}>Available Games</Text>
          
          {activeGames.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="logo-bitcoin" size={64} color="#666" />
              <Text style={styles.emptyTitle}>No Real Money Games</Text>
              <Text style={styles.emptyText}>
                Create a new game or wait for other players to start one.
              </Text>
            </View>
          ) : (
            <View style={styles.gamesContainer}>
              {activeGames.map(renderGameCard)}
            </View>
          )}
        </View>

        {/* Important Info */}
        <View style={styles.importantSection}>
          <Text style={styles.importantTitle}>Important Information</Text>
          
          <View style={styles.importantItem}>
            <Ionicons name="shield-checkmark" size={20} color="#4CAF50" />
            <Text style={styles.importantText}>KYC verification required for all real money games</Text>
          </View>
          
          <View style={styles.importantItem}>
            <Ionicons name="cash" size={20} color="#FF9800" />
            <Text style={styles.importantText}>Winner takes 80% of total pot (20% platform fee)</Text>
          </View>
          
          <View style={styles.importantItem}>
            <Ionicons name="time" size={20} color="#2196F3" />
            <Text style={styles.importantText}>Games that don't start within 10 minutes are refunded</Text>
          </View>
          
          <View style={styles.importantItem}>
            <Ionicons name="warning" size={20} color="#FF5722" />
            <Text style={styles.importantText}>Play responsibly. Never bet more than you can afford to lose</Text>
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
  infoCard: {
    backgroundColor: '#1a1a1a',
    margin: 20,
    borderRadius: 16,
    padding: 20,
  },
  infoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  infoText: {
    marginLeft: 16,
    flex: 1,
  },
  infoTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  infoDescription: {
    color: '#666',
    fontSize: 14,
  },
  kycWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2a1a1a',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FF5722',
  },
  kycWarningText: {
    color: '#FF5722',
    fontSize: 14,
    flex: 1,
    marginLeft: 8,
  },
  verifyButton: {
    backgroundColor: '#FF5722',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  verifyButtonText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  betSection: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  betTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  betAmounts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  betAmount: {
    backgroundColor: '#1a1a1a',
    borderRadius: 8,
    padding: 12,
    minWidth: 80,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  selectedBetAmount: {
    borderColor: '#00ff88',
    backgroundColor: '#1a2a1a',
  },
  insufficientBetAmount: {
    opacity: 0.5,
  },
  betAmountText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  selectedBetAmountText: {
    color: '#00ff88',
  },
  insufficientBetAmountText: {
    color: '#666',
  },
  createSection: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  createButton: {
    backgroundColor: '#00ff88',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  createButtonDisabled: {
    backgroundColor: '#333',
  },
  createButtonText: {
    color: '#000',
    fontSize: 18,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  addFundsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
  },
  addFundsText: {
    color: '#00ff88',
    fontSize: 14,
    marginLeft: 4,
  },
  gamesSection: {
    paddingHorizontal: 20,
    marginBottom: 20,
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
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    color: '#666',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  gamesContainer: {
    gap: 12,
  },
  gameCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#FF9800',
  },
  gameHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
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
  gameStatus: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  statusText: {
    color: '#666',
    fontSize: 12,
  },
  gameTime: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  timeText: {
    color: '#666',
    fontSize: 12,
    marginLeft: 4,
  },
  gameDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  detailText: {
    color: '#666',
    fontSize: 12,
    marginLeft: 4,
  },
  joinButton: {
    backgroundColor: '#00ff88',
    borderRadius: 8,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  joinButtonText: {
    color: '#000',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 8,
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
  importantSection: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  importantTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  importantItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  importantText: {
    color: '#666',
    fontSize: 14,
    marginLeft: 12,
    flex: 1,
    lineHeight: 20,
  },
});