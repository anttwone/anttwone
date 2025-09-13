import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  Dimensions
} from 'react-native';
import { GestureHandlerRootView, PanGestureHandler, State } from 'react-native-gesture-handler';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import * as Haptics from 'expo-haptics';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

// Pool table dimensions (scaled to fit screen)
const TABLE_WIDTH = screenWidth - 40;
const TABLE_HEIGHT = (TABLE_WIDTH * 0.6);
const BALL_RADIUS = 12;

interface Ball {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  type: 'solid' | 'stripe' | 'cue' | '8ball';
  pocketed: boolean;
}

export default function PracticeGameScreen() {
  const [balls, setBalls] = useState<Ball[]>([]);
  const [gameState, setGameState] = useState<'aiming' | 'shooting' | 'moving'>('aiming');
  const [cueStick, setCueStick] = useState({ angle: 0, power: 0 });
  const [score, setScore] = useState({ player: 0, opponent: 0 });
  const [animationId, setAnimationId] = useState<number | null>(null);

  useEffect(() => {
    initializeGame();
    return () => {
      if (animationId) {
        cancelAnimationFrame(animationId);
      }
    };
  }, []);

  const initializeGame = () => {
    const initialBalls: Ball[] = [
      // Cue ball
      { id: 0, x: TABLE_WIDTH * 0.25, y: TABLE_HEIGHT * 0.5, vx: 0, vy: 0, color: '#ffffff', type: 'cue', pocketed: false },
      
      // Object balls (triangle formation)
      { id: 1, x: TABLE_WIDTH * 0.75, y: TABLE_HEIGHT * 0.5, vx: 0, vy: 0, color: '#ff0000', type: 'solid', pocketed: false },
      { id: 2, x: TABLE_WIDTH * 0.75 + 30, y: TABLE_HEIGHT * 0.5 - 15, vx: 0, vy: 0, color: '#0000ff', type: 'solid', pocketed: false },
      { id: 3, x: TABLE_WIDTH * 0.75 + 30, y: TABLE_HEIGHT * 0.5 + 15, vx: 0, vy: 0, color: '#ffff00', type: 'solid', pocketed: false },
      { id: 8, x: TABLE_WIDTH * 0.75 + 60, y: TABLE_HEIGHT * 0.5, vx: 0, vy: 0, color: '#000000', type: '8ball', pocketed: false },
      { id: 4, x: TABLE_WIDTH * 0.75 + 60, y: TABLE_HEIGHT * 0.5 - 30, vx: 0, vy: 0, color: '#ff8800', type: 'solid', pocketed: false },
      { id: 5, x: TABLE_WIDTH * 0.75 + 60, y: TABLE_HEIGHT * 0.5 + 30, vx: 0, vy: 0, color: '#8800ff', type: 'solid', pocketed: false },
    ];
    
    setBalls(initialBalls);
    setGameState('aiming');
  };

  const onPanGestureEvent = (event: any) => {
    const { translationX, translationY, state } = event.nativeEvent;
    
    if (gameState !== 'aiming') return;

    const cueBall = balls.find(ball => ball.type === 'cue' && !ball.pocketed);
    if (!cueBall) return;

    if (state === State.ACTIVE) {
      const angle = Math.atan2(translationY, translationX);
      const power = Math.min(Math.sqrt(translationX * translationX + translationY * translationY) / 100, 1);
      
      setCueStick({ angle, power });
    } else if (state === State.END) {
      // Shoot the cue ball
      shootCueBall();
    }
  };

  const shootCueBall = () => {
    const cueBall = balls.find(ball => ball.type === 'cue' && !ball.pocketed);
    if (!cueBall || gameState !== 'aiming') return;

    const velocity = cueStick.power * 15;
    const vx = Math.cos(cueStick.angle) * velocity;
    const vy = Math.sin(cueStick.angle) * velocity;

    setBalls(prevBalls => 
      prevBalls.map(ball => 
        ball.id === cueBall.id 
          ? { ...ball, vx, vy }
          : ball
      )
    );

    setGameState('moving');
    setCueStick({ angle: 0, power: 0 });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    
    startPhysicsLoop();
  };

  const startPhysicsLoop = () => {
    const animate = () => {
      setBalls(prevBalls => {
        const newBalls = [...prevBalls];
        let stillMoving = false;

        // Update positions and handle collisions
        newBalls.forEach((ball, index) => {
          if (ball.pocketed) return;

          // Apply friction
          ball.vx *= 0.98;
          ball.vy *= 0.98;

          // Stop very slow balls
          if (Math.abs(ball.vx) < 0.1 && Math.abs(ball.vy) < 0.1) {
            ball.vx = 0;
            ball.vy = 0;
          } else {
            stillMoving = true;
          }

          // Update position
          ball.x += ball.vx;
          ball.y += ball.vy;

          // Wall collisions
          if (ball.x <= BALL_RADIUS || ball.x >= TABLE_WIDTH - BALL_RADIUS) {
            ball.vx *= -0.8;
            ball.x = Math.max(BALL_RADIUS, Math.min(TABLE_WIDTH - BALL_RADIUS, ball.x));
          }
          if (ball.y <= BALL_RADIUS || ball.y >= TABLE_HEIGHT - BALL_RADIUS) {
            ball.vy *= -0.8;
            ball.y = Math.max(BALL_RADIUS, Math.min(TABLE_HEIGHT - BALL_RADIUS, ball.y));
          }

          // Ball-to-ball collisions
          newBalls.forEach((otherBall, otherIndex) => {
            if (index !== otherIndex && !ball.pocketed && !otherBall.pocketed) {
              const dx = otherBall.x - ball.x;
              const dy = otherBall.y - ball.y;
              const distance = Math.sqrt(dx * dx + dy * dy);

              if (distance < BALL_RADIUS * 2) {
                // Simple collision response
                const angle = Math.atan2(dy, dx);
                const sin = Math.sin(angle);
                const cos = Math.cos(angle);

                // Separate balls
                const overlap = BALL_RADIUS * 2 - distance;
                ball.x -= (overlap / 2) * cos;
                ball.y -= (overlap / 2) * sin;
                otherBall.x += (overlap / 2) * cos;
                otherBall.y += (overlap / 2) * sin;

                // Exchange velocities (simplified)
                const temp1 = ball.vx * cos + ball.vy * sin;
                const temp2 = otherBall.vx * cos + otherBall.vy * sin;
                
                ball.vx = ball.vx - temp1 * cos + temp2 * cos;
                ball.vy = ball.vy - temp1 * sin + temp2 * sin;
                otherBall.vx = otherBall.vx - temp2 * cos + temp1 * cos;
                otherBall.vy = otherBall.vy - temp2 * sin + temp1 * sin;

                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              }
            }
          });
        });

        if (!stillMoving) {
          setGameState('aiming');
        }

        return newBalls;
      });

      if (gameState === 'moving') {
        const id = requestAnimationFrame(animate);
        setAnimationId(id);
      }
    };

    animate();
  };

  const resetGame = () => {
    initializeGame();
    setScore({ player: 0, opponent: 0 });
  };

  const renderCueStick = () => {
    const cueBall = balls.find(ball => ball.type === 'cue' && !ball.pocketed);
    if (!cueBall || gameState !== 'aiming') return null;

    const stickLength = 80 + (cueStick.power * 40);
    const stickX = cueBall.x - Math.cos(cueStick.angle) * stickLength;
    const stickY = cueBall.y - Math.sin(cueStick.angle) * stickLength;

    return (
      <Line
        x1={stickX}
        y1={stickY}
        x2={cueBall.x - Math.cos(cueStick.angle) * (BALL_RADIUS + 5)}
        y2={cueBall.y - Math.sin(cueStick.angle) * (BALL_RADIUS + 5)}
        stroke="#8B4513"
        strokeWidth="4"
      />
    );
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaView style={styles.container}>
        <StatusBar style="light" />
        
        <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Practice Mode</Text>
        <TouchableOpacity onPress={resetGame} style={styles.resetButton}>
          <Ionicons name="refresh" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      <View style={styles.gameInfo}>
        <View style={styles.scoreContainer}>
          <Text style={styles.scoreLabel}>Practice Session</Text>
          <Text style={styles.gameStatus}>
            {gameState === 'aiming' ? 'Aim and shoot' : 
             gameState === 'shooting' ? 'Shot taken' : 'Balls moving...'}
          </Text>
        </View>
      </View>

      <View style={styles.gameContainer}>
        <PanGestureHandler onGestureEvent={onPanGestureEvent}>
          <View style={styles.tableContainer}>
            <Svg width={TABLE_WIDTH} height={TABLE_HEIGHT} style={styles.table}>
              {/* Table background */}
              <Rect 
                width={TABLE_WIDTH} 
                height={TABLE_HEIGHT} 
                fill="#0f4f2f" 
                stroke="#8B4513" 
                strokeWidth="8"
              />
              
              {/* Pockets */}
              {[
                [0, 0], [TABLE_WIDTH/2, 0], [TABLE_WIDTH, 0],
                [0, TABLE_HEIGHT], [TABLE_WIDTH/2, TABLE_HEIGHT], [TABLE_WIDTH, TABLE_HEIGHT]
              ].map(([x, y], index) => (
                <Circle
                  key={index}
                  cx={x}
                  cy={y}
                  r={20}
                  fill="#000000"
                />
              ))}

              {/* Cue stick */}
              {renderCueStick()}

              {/* Balls */}
              {balls.map(ball => !ball.pocketed && (
                <Circle
                  key={ball.id}
                  cx={ball.x}
                  cy={ball.y}
                  r={BALL_RADIUS}
                  fill={ball.color}
                  stroke={ball.type === '8ball' ? '#ffffff' : '#333333'}
                  strokeWidth="1"
                />
              ))}
            </Svg>
            
            {/* Power indicator */}
            {gameState === 'aiming' && cueStick.power > 0 && (
              <View style={styles.powerIndicator}>
                <Text style={styles.powerText}>Power: {Math.round(cueStick.power * 100)}%</Text>
                <View style={styles.powerBar}>
                  <View 
                    style={[
                      styles.powerFill, 
                      { width: `${cueStick.power * 100}%` }
                    ]} 
                  />
                </View>
              </View>
            )}
          </View>
        </PanGestureHandler>
      </View>

      <View style={styles.controls}>
        <View style={styles.instructionsContainer}>
          <Text style={styles.instructionsTitle}>How to Play:</Text>
          <Text style={styles.instructionsText}>
            • Drag from the cue ball to aim{'\n'}
            • Drag further for more power{'\n'}
            • Release to shoot{'\n'}
            • Practice your shots and angles!
          </Text>
        </View>
      </View>
      </SafeAreaView>
    </GestureHandlerRootView>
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
  resetButton: {
    padding: 4,
  },
  gameInfo: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  scoreContainer: {
    alignItems: 'center',
  },
  scoreLabel: {
    color: '#666',
    fontSize: 14,
    marginBottom: 4,
  },
  gameStatus: {
    color: '#00ff88',
    fontSize: 16,
    fontWeight: 'bold',
  },
  gameContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  tableContainer: {
    position: 'relative',
  },
  table: {
    backgroundColor: '#0f4f2f',
    borderRadius: 8,
  },
  powerIndicator: {
    position: 'absolute',
    top: -40,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  powerText: {
    color: '#fff',
    fontSize: 14,
    marginBottom: 4,
  },
  powerBar: {
    width: 100,
    height: 6,
    backgroundColor: '#333',
    borderRadius: 3,
  },
  powerFill: {
    height: '100%',
    backgroundColor: '#00ff88',
    borderRadius: 3,
  },
  controls: {
    padding: 20,
  },
  instructionsContainer: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
  },
  instructionsTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  instructionsText: {
    color: '#666',
    fontSize: 14,
    lineHeight: 20,
  },
});