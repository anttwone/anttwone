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

export default function CasualGameScreen() {
  const [activeGames, setActiveGames] = useState<Game[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [isCreatingGame, setIsCreatingGame] = useState(false);

  useEffect(() => {
    fetchActiveGames();
  }, []);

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

      setActiveGames(response.data.filter((game: Game) => game.game_type === 'casual'));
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
    await fetchActiveGames();
    setRefreshing(false);
  };

  const createNewGame = async () => {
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
          game_type: 'casual',
          bet_amount: 0.0
        },
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      Alert.alert(
        'Game Created!',
        'Your casual game has been created. Waiting for another player to join.',
        [{ text: 'OK', onPress: () => fetchActiveGames() }]
      );
    } catch (error: any) {
      console.error('Error creating game:', error);
      const errorMessage = error.response?.data?.detail || 'Failed to create game';
      Alert.alert('Error', errorMessage);
    } finally {
      setIsCreatingGame(false);
    }
  };

  const joinGame = async (gameId: string) => {
    try {
      const token = await AsyncStorage.getItem('authToken');
      if (!token) {
        router.replace('/auth');
        return;
      }

      await axios.post(
        `${API_BASE_URL}/api/games/${gameId}/join`,
        {},
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      Alert.alert(
        'Game Joined!',
        'You have successfully joined the game. The match will begin shortly.',
        [{ text: 'OK', onPress: () => fetchActiveGames() }]
      );
    } catch (error: any) {
      console.error('Error joining game:', error);
      const errorMessage = error.response?.data?.detail || 'Failed to join game';
      Alert.alert('Error', errorMessage);
    }
  };

  const renderGameCard = (game: Game) => {
    const isWaiting = game.status === 'waiting';
    const canJoin = isWaiting && !game.player2_id;
    const gameDate = new Date(game.created_at);

    return (
      <View key={game.id} style={styles.gameCard}>
        <View style={styles.gameHeader}>
          <View style={styles.gameInfo}>
            <Text style={styles.gameTitle}>Casual Game</Text>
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
            <Ionicons name="trophy" size={16} color="#FFD700" />
            <Text style={styles.detailText}>Virtual coins only</Text>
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
            onPress={() => joinGame(game.id)}
          >
            <Ionicons name="play" size={20} color="#000" />
            <Text style={styles.joinButtonText}>Join Game</Text>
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

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />
      
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Casual Games</Text>
        <View style={styles.placeholder} />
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
            <Ionicons name="happy" size={32} color="#2196F3" />
            <View style={styles.infoText}>
              <Text style={styles.infoTitle}>Casual Mode</Text>
              <Text style={styles.infoDescription}>
                Play for fun with virtual coins. No real money involved.
              </Text>
            </View>
          </View>
          
          <View style={styles.infoFeatures}>
            <View style={styles.feature}>
              <Ionicons name="checkmark-circle" size={16} color="#4CAF50" />
              <Text style={styles.featureText}>Free to play</Text>
            </View>
            <View style={styles.feature}>
              <Ionicons name="checkmark-circle" size={16} color="#4CAF50" />
              <Text style={styles.featureText}>Practice your skills</Text>
            </View>
            <View style={styles.feature}>
              <Ionicons name="checkmark-circle" size={16} color="#4CAF50" />
              <Text style={styles.featureText}>Build your stats</Text>
            </View>
          </View>
        </View>

        {/* Create New Game */}
        <View style={styles.createSection}>
          <TouchableOpacity 
            style={[styles.createButton, isCreatingGame && styles.createButtonDisabled]}
            onPress={createNewGame}
            disabled={isCreatingGame}
          >
            <Ionicons name="add-circle" size={24} color="#000" />
            <Text style={styles.createButtonText}>
              {isCreatingGame ? 'Creating...' : 'Create New Game'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Active Games */}
        <View style={styles.gamesSection}>
          <Text style={styles.sectionTitle}>Available Games</Text>
          
          {activeGames.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="game-controller-outline" size={64} color="#666" />
              <Text style={styles.emptyTitle}>No Active Games</Text>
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

        {/* How to Play */}
        <View style={styles.howToPlaySection}>
          <Text style={styles.howToPlayTitle}>How to Play</Text>
          
          <View style={styles.step}>
            <View style={styles.stepNumber}>
              <Text style={styles.stepNumberText}>1</Text>
            </View>
            <Text style={styles.stepText}>Create a new game or join an existing one</Text>
          </View>
          
          <View style={styles.step}>
            <View style={styles.stepNumber}>
              <Text style={styles.stepNumberText}>2</Text>
            </View>
            <Text style={styles.stepText}>Wait for another player to join</Text>
          </View>
          
          <View style={styles.step}>
            <View style={styles.stepNumber}>
              <Text style={styles.stepNumberText}>3</Text>
            </View>
            <Text style={styles.stepText}>Play 8-ball pool with standard rules</Text>
          </View>
          
          <View style={styles.step}>
            <View style={styles.stepNumber}>
              <Text style={styles.stepNumberText}>4</Text>
            </View>
            <Text style={styles.stepText}>Win virtual coins and improve your ranking</Text>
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
  infoFeatures: {
    gap: 8,
  },
  feature: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  featureText: {
    color: '#666',
    fontSize: 14,
    marginLeft: 8,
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
  },
  createButtonDisabled: {
    opacity: 0.6,
  },
  createButtonText: {
    color: '#000',
    fontSize: 18,
    fontWeight: 'bold',
    marginLeft: 8,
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
    borderColor: '#333',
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
    fontSize: 14,
    marginLeft: 6,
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
  howToPlaySection: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  howToPlayTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  step: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  stepNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#00ff88',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  stepNumberText: {
    color: '#000',
    fontSize: 12,
    fontWeight: 'bold',
  },
  stepText: {
    color: '#666',
    fontSize: 14,
    flex: 1,
  },
});