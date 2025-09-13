import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  Dimensions,
  ImageBackground,
  Animated,
} from 'react-native';
import { GestureHandlerRootView, PanGestureHandler, State } from 'react-native-gesture-handler';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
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

// Conditionally import Haptics for native platforms only
let Haptics;
if (Platform.OS !== 'web') {
  try {
    Haptics = require('expo-haptics');
  } catch (error) {
    console.log('Haptics not available on this platform');
    // Create a mock haptics object for web
    Haptics = {
      impactAsync: () => Promise.resolve(),
      ImpactFeedbackStyle: { Heavy: 'heavy' }
    };
  }
} else {
  // Mock haptics for web
  Haptics = {
    impactAsync: () => Promise.resolve(),
    ImpactFeedbackStyle: { Heavy: 'heavy' }
  };
}

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

// Professional pool table dimensions
const TABLE_WIDTH = screenWidth - 40;
const TABLE_HEIGHT = TABLE_WIDTH * 0.6;
const BALL_RADIUS = 16;

// Professional ball data with realistic colors
const BALL_DATA = [
  { id: 0, type: 'cue', color: '#FFFFFF', number: '', x: TABLE_WIDTH * 0.25, y: TABLE_HEIGHT * 0.5 },
  { id: 1, type: 'solid', color: '#FFF200', number: '1', x: TABLE_WIDTH * 0.75, y: TABLE_HEIGHT * 0.5 },
  { id: 2, type: 'solid', color: '#0066CC', number: '2', x: TABLE_WIDTH * 0.75 + 35, y: TABLE_HEIGHT * 0.5 - 17 },
  { id: 3, type: 'solid', color: '#FF0000', number: '3', x: TABLE_WIDTH * 0.75 + 35, y: TABLE_HEIGHT * 0.5 + 17 },
  { id: 4, type: 'solid', color: '#800080', number: '4', x: TABLE_WIDTH * 0.75 + 70, y: TABLE_HEIGHT * 0.5 - 34 },
  { id: 5, type: 'solid', color: '#FF8C00', number: '5', x: TABLE_WIDTH * 0.75 + 70, y: TABLE_HEIGHT * 0.5 },
  { id: 6, type: 'solid', color: '#008000', number: '6', x: TABLE_WIDTH * 0.75 + 70, y: TABLE_HEIGHT * 0.5 + 34 },
  { id: 7, type: 'solid', color: '#8B0000', number: '7', x: TABLE_WIDTH * 0.75 + 105, y: TABLE_HEIGHT * 0.5 - 17 },
  { id: 8, type: '8ball', color: '#000000', number: '8', x: TABLE_WIDTH * 0.75 + 105, y: TABLE_HEIGHT * 0.5 + 17 },
];

interface Ball {
  id: number;
  type: string;
  color: string;
  number: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  pocketed: boolean;
}

export default function PracticeGameScreen() {
  const [balls, setBalls] = useState<Ball[]>([]);
  const [gameState, setGameState] = useState<'aiming' | 'shooting' | 'moving'>('aiming');
  const [aimAngle, setAimAngle] = useState(0);
  const [power, setPower] = useState(0);
  const [score, setScore] = useState({ player: 0, coins: 1250 });
  const [timeLeft, setTimeLeft] = useState(300); // 5 minutes
  const powerAnimation = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    initializeGame();
    const timer = setInterval(() => {
      setTimeLeft(prev => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const initializeGame = () => {
    const initialBalls = BALL_DATA.map(ball => ({
      ...ball,
      vx: 0,
      vy: 0,
      pocketed: false
    }));
    setBalls(initialBalls);
    setGameState('aiming');
  };

  const onPanGestureEvent = (event: any) => {
    const { translationX, translationY, state } = event.nativeEvent;
    
    if (gameState !== 'aiming') return;

    if (state === State.ACTIVE) {
      const angle = Math.atan2(translationY, translationX);
      const powerLevel = Math.min(Math.sqrt(translationX * translationX + translationY * translationY) / 100, 1);
      
      setAimAngle(angle);
      setPower(powerLevel);
      
      // Animate power indicator
      Animated.timing(powerAnimation, {
        toValue: powerLevel,
        duration: 50,
        useNativeDriver: false,
      }).start();
    } else if (state === State.END) {
      shootCueBall();
    }
  };

  const shootCueBall = () => {
    if (gameState !== 'aiming' || power < 0.1) return;

    setGameState('moving');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    
    // Simulate ball movement (simplified physics)
    setTimeout(() => {
      setGameState('aiming');
      setPower(0);
      Animated.timing(powerAnimation, {
        toValue: 0,
        duration: 200,
        useNativeDriver: false,
      }).start();
    }, 2000);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const renderBall = (ball: Ball) => {
    if (ball.pocketed) return null;

    return (
      <View
        key={ball.id}
        style={[
          styles.ball,
          {
            left: ball.x - BALL_RADIUS,
            top: ball.y - BALL_RADIUS,
            backgroundColor: ball.color,
          }
        ]}
      >
        {ball.type !== 'cue' && (
          <View style={styles.ballNumberContainer}>
            <Text style={[
              styles.ballNumber,
              { color: ball.type === '8ball' ? '#FFFFFF' : '#000000' }
            ]}>
              {ball.number}
            </Text>
          </View>
        )}
        <View style={styles.ballHighlight} />
      </View>
    );
  };

  const renderAimingLine = () => {
    if (gameState !== 'aiming' || power < 0.1) return null;

    const cueBall = balls.find(b => b.type === 'cue' && !b.pocketed);
    if (!cueBall) return null;

    const lineLength = 150 * power;
    const endX = cueBall.x + Math.cos(aimAngle) * lineLength;
    const endY = cueBall.y + Math.sin(aimAngle) * lineLength;

    return (
      <View style={styles.aimingLineContainer}>
        <View
          style={[
            styles.aimingLine,
            {
              left: cueBall.x,
              top: cueBall.y,
              width: lineLength,
              transform: [{ rotate: `${aimAngle}rad` }],
            }
          ]}
        />
      </View>
    );
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaView style={styles.container}>
        <StatusBar style="light" />
        
        {/* Professional Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <BlurView intensity={20} tint="dark" style={styles.headerButton}>
              <Ionicons name="arrow-back" size={20} color="#fff" />
            </BlurView>
          </TouchableOpacity>
          
          <BlurView intensity={20} tint="dark" style={styles.gameInfo}>
            <Text style={styles.gameMode}>Practice Mode</Text>
            <Text style={styles.timer}>{formatTime(timeLeft)}</Text>
          </BlurView>
          
          <TouchableOpacity style={styles.menuButton}>
            <BlurView intensity={20} tint="dark" style={styles.headerButton}>
              <Ionicons name="menu" size={20} color="#fff" />
            </BlurView>
          </TouchableOpacity>
        </View>

        {/* Player Info Bar */}
        <View style={styles.playerBar}>
          <BlurView intensity={20} tint="dark" style={styles.playerInfo}>
            <View style={styles.playerAvatar}>
              <Text style={styles.avatarText}>P</Text>
            </View>
            <View style={styles.playerDetails}>
              <Text style={styles.playerName}>Player</Text>
              <View style={styles.coinsContainer}>
                <Ionicons name="ellipse" size={12} color="#FFD700" />
                <Text style={styles.coinText}>{score.coins.toLocaleString()}</Text>
              </View>
            </View>
          </BlurView>
          
          <BlurView intensity={20} tint="dark" style={styles.scoreContainer}>
            <Text style={styles.scoreLabel}>Score</Text>
            <Text style={styles.scoreValue}>{score.player}</Text>
          </BlurView>
        </View>

        {/* Professional Pool Table */}
        <View style={styles.gameArea}>
          <ImageBackground
            source={{ uri: 'https://images.unsplash.com/photo-1599685315659-bc876da49fe5' }}
            style={styles.tableBackground}
            imageStyle={styles.tableImage}
          >
            <PanGestureHandler onGestureEvent={onPanGestureEvent}>
              <View style={styles.tableContainer}>
                {/* Table Rails */}
                <View style={styles.tableRails}>
                  <View style={[styles.rail, styles.topRail]} />
                  <View style={[styles.rail, styles.bottomRail]} />
                  <View style={[styles.rail, styles.leftRail]} />
                  <View style={[styles.rail, styles.rightRail]} />
                </View>

                {/* Pockets */}
                {[
                  { style: styles.topLeftPocket },
                  { style: styles.topRightPocket },
                  { style: styles.bottomLeftPocket },
                  { style: styles.bottomRightPocket },
                  { style: styles.topCenterPocket },
                  { style: styles.bottomCenterPocket },
                ].map((pocket, index) => (
                  <View key={index} style={[styles.pocket, pocket.style]} />
                ))}

                {/* Aiming Line */}
                {renderAimingLine()}

                {/* Pool Balls */}
                {balls.map(renderBall)}

                {/* Power Indicator */}
                {gameState === 'aiming' && power > 0 && (
                  <View style={styles.powerIndicatorContainer}>
                    <BlurView intensity={20} tint="dark" style={styles.powerIndicator}>
                      <Text style={styles.powerLabel}>POWER</Text>
                      <View style={styles.powerBar}>
                        <Animated.View
                          style={[
                            styles.powerFill,
                            {
                              width: powerAnimation.interpolate({
                                inputRange: [0, 1],
                                outputRange: ['0%', '100%'],
                              }),
                              backgroundColor: powerAnimation.interpolate({
                                inputRange: [0, 0.5, 1],
                                outputRange: ['#4CAF50', '#FF9800', '#F44336'],
                              }),
                            }
                          ]}
                        />
                      </View>
                    </BlurView>
                  </View>
                )}
              </View>
            </PanGestureHandler>
          </ImageBackground>
        </View>

        {/* Control Instructions */}
        <View style={styles.controlsContainer}>
          <BlurView intensity={20} tint="dark" style={styles.instructionsCard}>
            <View style={styles.instructionRow}>
              <Ionicons name="hand-left" size={20} color="#00ff88" />
              <Text style={styles.instructionText}>Drag to aim</Text>
            </View>
            <View style={styles.instructionRow}>
              <Ionicons name="flash" size={20} color="#FF9800" />
              <Text style={styles.instructionText}>Pull further for power</Text>
            </View>
            <View style={styles.instructionRow}>
              <Ionicons name="checkmark-circle" size={20} color="#007AFF" />
              <Text style={styles.instructionText}>Release to shoot</Text>
            </View>
          </BlurView>
        </View>
      </SafeAreaView>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0a',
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
  menuButton: {
    borderRadius: 22,
    overflow: 'hidden',
  },
  gameInfo: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  gameMode: {
    color: '#00ff88',
    fontSize: 14,
    fontWeight: '600',
  },
  timer: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
  playerBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  playerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  playerAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  playerDetails: {
    alignItems: 'flex-start',
  },
  playerName: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  coinsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  coinText: {
    color: '#FFD700',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 4,
  },
  scoreContainer: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  scoreLabel: {
    color: '#8E8E93',
    fontSize: 12,
    fontWeight: '500',
  },
  scoreValue: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
  gameArea: {
    flex: 1,
    padding: 20,
    justifyContent: 'center',
  },
  tableBackground: {
    width: TABLE_WIDTH,
    height: TABLE_HEIGHT,
    alignSelf: 'center',
  },
  tableImage: {
    borderRadius: 16,
  },
  tableContainer: {
    width: '100%',
    height: '100%',
    position: 'relative',
  },
  tableRails: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  rail: {
    position: 'absolute',
    backgroundColor: '#8B4513',
  },
  topRail: {
    top: 0,
    left: 0,
    right: 0,
    height: 12,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  bottomRail: {
    bottom: 0,
    left: 0,
    right: 0,
    height: 12,
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16,
  },
  leftRail: {
    left: 0,
    top: 12,
    bottom: 12,
    width: 12,
  },
  rightRail: {
    right: 0,
    top: 12,
    bottom: 12,
    width: 12,
  },
  pocket: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#000',
    borderWidth: 2,
    borderColor: '#8B4513',
  },
  topLeftPocket: {
    top: -6,
    left: -6,
  },
  topRightPocket: {
    top: -6,
    right: -6,
  },
  bottomLeftPocket: {
    bottom: -6,
    left: -6,
  },
  bottomRightPocket: {
    bottom: -6,
    right: -6,
  },
  topCenterPocket: {
    top: -6,
    left: '50%',
    marginLeft: -12,
  },
  bottomCenterPocket: {
    bottom: -6,
    left: '50%',
    marginLeft: -12,
  },
  ball: {
    position: 'absolute',
    width: BALL_RADIUS * 2,
    height: BALL_RADIUS * 2,
    borderRadius: BALL_RADIUS,
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.2)',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  ballNumberContainer: {
    position: 'absolute',
    top: 4,
    left: 4,
    right: 4,
    bottom: 4,
    borderRadius: BALL_RADIUS - 4,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  ballNumber: {
    fontSize: 12,
    fontWeight: '700',
  },
  ballHighlight: {
    position: 'absolute',
    top: 2,
    left: 4,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.6)',
  },
  aimingLineContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  aimingLine: {
    position: 'absolute',
    height: 2,
    backgroundColor: '#00ff88',
    opacity: 0.8,
    transformOrigin: 'left center',
  },
  powerIndicatorContainer: {
    position: 'absolute',
    top: 20,
    left: 20,
    right: 20,
  },
  powerIndicator: {
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  powerLabel: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
  },
  powerBar: {
    width: 120,
    height: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 3,
    overflow: 'hidden',
  },
  powerFill: {
    height: '100%',
    borderRadius: 3,
  },
  controlsContainer: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  instructionsCard: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  instructionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  instructionText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
    marginLeft: 12,
  },
});