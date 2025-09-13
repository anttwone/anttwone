import React, { useRef, useState, useEffect, useMemo } from 'react';
import {
  View,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  Dimensions,
  PanResponder,
  Animated,
  Text,
  ImageBackground,
  Platform
} from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';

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
  : require('expo-linear-gradient').LinearGradient;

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

// Dynamic imports for 3D libraries - only on native platforms
let Canvas, useFrame, useThree, extend;
let OrbitControls, Text3D, Box, Sphere, Plane, useTexture, Environment;
let Physics, useBox, useSphere, useConstraint, usePlane;
let THREE;

// Dynamic loading of 3D libraries for native platforms
if (Platform.OS !== 'web') {
  try {
    const fiber = require('@react-three/fiber');
    Canvas = fiber.Canvas;
    useFrame = fiber.useFrame;
    useThree = fiber.useThree;
    extend = fiber.extend;

    const drei = require('@react-three/drei');
    OrbitControls = drei.OrbitControls;
    Text3D = drei.Text;
    Box = drei.Box;
    Sphere = drei.Sphere;
    Plane = drei.Plane;
    useTexture = drei.useTexture;
    Environment = drei.Environment;

    const cannon = require('@react-three/cannon');
    Physics = cannon.Physics;
    useBox = cannon.useBox;
    useSphere = cannon.useSphere;
    useConstraint = cannon.useConstraint;
    usePlane = cannon.usePlane;

    THREE = require('three');
  } catch (error) {
    console.log('3D libraries not available:', error);
  }
}
import { Ionicons } from '@expo/vector-icons';
import { Platform } from 'react-native';

// Dynamic loading of 3D libraries for native platforms
if (Platform.OS !== 'web') {
  try {
    const fiber = require('@react-three/fiber');
    Canvas = fiber.Canvas;
    useFrame = fiber.useFrame;
    useThree = fiber.useThree;
    extend = fiber.extend;

    const drei = require('@react-three/drei');
    OrbitControls = drei.OrbitControls;
    Text3D = drei.Text;
    Box = drei.Box;
    Sphere = drei.Sphere;
    Plane = drei.Plane;
    useTexture = drei.useTexture;
    Environment = drei.Environment;

    const cannon = require('@react-three/cannon');
    Physics = cannon.Physics;
    useBox = cannon.useBox;
    useSphere = cannon.useSphere;
    useConstraint = cannon.useConstraint;
    usePlane = cannon.usePlane;

    THREE = require('three');
  } catch (error) {
    console.log('3D libraries not available:', error);
  }
}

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
  : require('react-native-linear-gradient').default;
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

// Professional pool table dimensions (scaled for mobile)
const TABLE_WIDTH = 8;
const TABLE_HEIGHT = 4;
const BALL_RADIUS = 0.057;
const RAIL_HEIGHT = 0.3;

// Professional ball colors matching Miniclip quality
const BALL_COLORS = {
  0: '#FFFFFF', // Cue ball
  1: '#FFD700', // Yellow
  2: '#0066CC', // Blue  
  3: '#FF0000', // Red
  4: '#800080', // Purple
  5: '#FF8C00', // Orange
  6: '#008000', // Green
  7: '#8B0000', // Maroon
  8: '#000000', // Black
  9: '#FFD700', // Yellow stripe
  10: '#0066CC', // Blue stripe
  11: '#FF0000', // Red stripe
  12: '#800080', // Purple stripe
  13: '#FF8C00', // Orange stripe
  14: '#008000', // Green stripe
  15: '#8B0000', // Maroon stripe
};

// Web-compatible fallback components when 3D is not available
const WebPoolGame = () => {
  return (
    <View style={styles.webGameContainer}>
      <ImageBackground
        source={{ uri: 'https://images.unsplash.com/photo-1564415315949-7a0c4c73aab4?auto=format&fit=crop&w=800&q=80' }}
        style={styles.webPoolTable}
        imageStyle={styles.webPoolImage}
      >
        <BlurView intensity={30} tint="dark" style={styles.webGameOverlay}>
          <View style={styles.webGameContent}>
            <Ionicons name="game-controller" size={64} color="#00ff88" />
            <Text style={styles.webGameTitle}>3D Pool Experience</Text>
            <Text style={styles.webGameSubtitle}>
              For the full 3D physics experience, play on mobile
            </Text>
            
            <View style={styles.webFeaturesList}>
              <View style={styles.webFeature}>
                <Ionicons name="phone-portrait" size={20} color="#00ff88" />
                <Text style={styles.webFeatureText}>3D Physics Engine</Text>
              </View>
              <View style={styles.webFeature}>
                <Ionicons name="hand-left" size={20} color="#00ff88" />
                <Text style={styles.webFeatureText}>Touch Controls</Text>
              </View>
              <View style={styles.webFeature}>
                <Ionicons name="sparkles" size={20} color="#00ff88" />
                <Text style={styles.webFeatureText}>Haptic Feedback</Text>
              </View>
              <View style={styles.webFeature}>
                <Ionicons name="cube" size={20} color="#00ff88" />
                <Text style={styles.webFeatureText}>Realistic Graphics</Text>
              </View>
            </View>

            <View style={styles.webActions}>
              <TouchableOpacity style={styles.webActionButton}>
                <LinearGradient
                  colors={['#00ff88', '#00cc6f']}
                  style={styles.webActionGradient}
                >
                  <Ionicons name="qr-code" size={20} color="#000" />
                  <Text style={styles.webActionText}>Scan QR for Mobile</Text>
                </LinearGradient>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={styles.webActionButton}
                onPress={() => router.push('/game/practice')}
              >
                <BlurView intensity={20} tint="dark" style={styles.webActionAlt}>
                  <Ionicons name="desktop" size={20} color="#fff" />
                  <Text style={styles.webActionAltText}>Play 2D Version</Text>
                </BlurView>
              </TouchableOpacity>
            </View>
          </View>
        </BlurView>
      </ImageBackground>
    </View>
  );
};

interface BallProps {
  position: [number, number, number];
  number: number;
  isStripe?: boolean;
}

const ProfessionalBall: React.FC<BallProps> = ({ position, number, isStripe = false }) => {
  // Return null if 3D libraries are not available
  if (!useSphere) return null;

  const [ref, api] = useSphere(() => ({
    mass: 1,
    position,
    material: {
      restitution: 0.9,
      friction: 0.1,
    },
  }));

  const ballColor = BALL_COLORS[number] || '#FFFFFF';

  return (
    <mesh ref={ref} castShadow receiveShadow>
      <sphereGeometry args={[BALL_RADIUS, 32, 32]} />
      <meshPhysicalMaterial
        color={ballColor}
        metalness={0.1}
        roughness={0.2}
        clearcoat={1}
        clearcoatRoughness={0.1}
        reflectivity={0.8}
      />
      {number !== 0 && (
        <mesh position={[0, 0, BALL_RADIUS + 0.001]}>
          <circleGeometry args={[BALL_RADIUS * 0.4]} />
          <meshBasicMaterial color="#FFFFFF" />
          <Text3D
            text={number.toString()}
            fontSize={BALL_RADIUS * 0.5}
            color="#000000"
            anchorX="center"
            anchorY="middle"
            position={[0, 0, 0.001]}
          />
        </mesh>
      )}
      {isStripe && (
        <mesh rotation={[0, 0, Math.PI / 4]}>
          <ringGeometry args={[BALL_RADIUS * 0.6, BALL_RADIUS * 0.8]} />
          <meshBasicMaterial color="#FFFFFF" />
        </mesh>
      )}
    </mesh>
  );
};

const ProfessionalTable: React.FC = () => {
  // Return null if 3D libraries are not available
  if (!useBox) return null;

  const [tableRef] = useBox(() => ({
    position: [0, -0.5, 0],
    args: [TABLE_WIDTH, 1, TABLE_HEIGHT],
    type: 'Static',
  }));

  const [topRail] = useBox(() => ({
    position: [0, 0, TABLE_HEIGHT / 2 + 0.1],
    args: [TABLE_WIDTH, 0.2, 0.2],
    type: 'Static',
  }));

  const [bottomRail] = useBox(() => ({
    position: [0, 0, -TABLE_HEIGHT / 2 - 0.1],
    args: [TABLE_WIDTH, 0.2, 0.2],
    type: 'Static',
  }));

  const [leftRail] = useBox(() => ({
    position: [-TABLE_WIDTH / 2 - 0.1, 0, 0],
    args: [0.2, 0.2, TABLE_HEIGHT],
    type: 'Static',
  }));

  const [rightRail] = useBox(() => ({
    position: [TABLE_WIDTH / 2 + 0.1, 0, 0],
    args: [0.2, 0.2, TABLE_HEIGHT],
    type: 'Static',
  }));

  return (
    <group>
      {/* Table surface with professional felt texture */}
      <mesh ref={tableRef} receiveShadow>
        <boxGeometry args={[TABLE_WIDTH, 1, TABLE_HEIGHT]} />
        <meshStandardMaterial 
          color="#0B5345" 
          roughness={0.8}
          metalness={0.1}
        />
      </mesh>

      {/* Rails with wood texture */}
      <mesh ref={topRail} castShadow receiveShadow>
        <boxGeometry args={[TABLE_WIDTH, 0.2, 0.2]} />
        <meshStandardMaterial color="#8B4513" roughness={0.6} />
      </mesh>
      <mesh ref={bottomRail} castShadow receiveShadow>
        <boxGeometry args={[TABLE_WIDTH, 0.2, 0.2]} />
        <meshStandardMaterial color="#8B4513" roughness={0.6} />
      </mesh>
      <mesh ref={leftRail} castShadow receiveShadow>
        <boxGeometry args={[0.2, 0.2, TABLE_HEIGHT]} />
        <meshStandardMaterial color="#8B4513" roughness={0.6} />
      </mesh>
      <mesh ref={rightRail} castShadow receiveShadow>
        <boxGeometry args={[0.2, 0.2, TABLE_HEIGHT]} />
        <meshStandardMaterial color="#8B4513" roughness={0.6} />
      </mesh>

      {/* Professional pockets */}
      {[
        [-TABLE_WIDTH / 2, -0.4, -TABLE_HEIGHT / 2],
        [TABLE_WIDTH / 2, -0.4, -TABLE_HEIGHT / 2],
        [-TABLE_WIDTH / 2, -0.4, TABLE_HEIGHT / 2],
        [TABLE_WIDTH / 2, -0.4, TABLE_HEIGHT / 2],
        [0, -0.4, -TABLE_HEIGHT / 2],
        [0, -0.4, TABLE_HEIGHT / 2],
      ].map((pos, i) => (
        <mesh key={i} position={pos as [number, number, number]} receiveShadow>
          <cylinderGeometry args={[0.15, 0.15, 0.3]} />
          <meshStandardMaterial color="#000000" />
        </mesh>
      ))}
    </group>
  );
};

const ProfessionalLighting: React.FC = () => {
  // Return null if Environment is not available
  if (!Environment) return null;

  return (
    <>
      <ambientLight intensity={0.3} />
      <directionalLight
        position={[10, 10, 5]}
        intensity={1}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-far={50}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
      />
      <pointLight position={[0, 5, 0]} intensity={0.5} color="#FFF8DC" />
      <Environment preset="warehouse" />
    </>
  );
};

const CueStick: React.FC<{ 
  visible: boolean; 
  position: [number, number, number]; 
  rotation: [number, number, number];
  power: number;
}> = ({ visible, position, rotation, power }) => {
  if (!visible) return null;

  const stickLength = 2 + (power * 0.5);

  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 0, -stickLength / 2]}>
        <cylinderGeometry args={[0.02, 0.02, stickLength]} />
        <meshStandardMaterial color="#8B4513" />
      </mesh>
      <mesh position={[0, 0, -stickLength + 0.1]}>
        <cylinderGeometry args={[0.025, 0.025, 0.2]} />
        <meshStandardMaterial color="#4A4A4A" />
      </mesh>
    </group>
  );
};

interface GameState {
  gamePhase: 'aiming' | 'shooting' | 'moving' | 'finished';
  currentPlayer: 1 | 2;
  player1Score: number;
  player2Score: number;
  timeLeft: number;
  ballsPocketed: number[];
}

export default function ProfessionalPoolGame() {
  const [gameState, setGameState] = useState<GameState>({
    gamePhase: 'aiming',
    currentPlayer: 1,
    player1Score: 0,
    player2Score: 0,
    timeLeft: 300,
    ballsPocketed: [],
  });

  const [aimAngle, setAimAngle] = useState(0);
  const [aimElevation, setAimElevation] = useState(0);
  const [power, setPower] = useState(0);
  const [showCue, setShowCue] = useState(true);

  const powerAnimation = useRef(new Animated.Value(0)).current;

  // Game timer
  useEffect(() => {
    const timer = setInterval(() => {
      setGameState(prev => ({
        ...prev,
        timeLeft: Math.max(0, prev.timeLeft - 1)
      }));
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // Pan responder for aiming
  const panResponder = PanResponder.create({
    onStartShouldSetPanResponder: () => gameState.gamePhase === 'aiming',
    onMoveShouldSetPanResponder: () => gameState.gamePhase === 'aiming',
    
    onPanResponderMove: (evt, gestureState) => {
      const { dx, dy } = gestureState;
      const angle = Math.atan2(dy, dx);
      const powerLevel = Math.min(Math.sqrt(dx * dx + dy * dy) / 200, 1);
      
      setAimAngle(angle);
      setPower(powerLevel);
      
      Animated.timing(powerAnimation, {
        toValue: powerLevel,
        duration: 50,
        useNativeDriver: false,
      }).start();
    },

    onPanResponderRelease: () => {
      if (power > 0.1) {
        shootBall();
      }
    },
  });

  const shootBall = () => {
    setGameState(prev => ({ ...prev, gamePhase: 'shooting' }));
    setShowCue(false);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    // Simulate shot duration
    setTimeout(() => {
      setGameState(prev => ({ 
        ...prev, 
        gamePhase: 'aiming',
        currentPlayer: prev.currentPlayer === 1 ? 2 : 1
      }));
      setShowCue(true);
      setPower(0);
      Animated.timing(powerAnimation, {
        toValue: 0,
        duration: 200,
        useNativeDriver: false,
      }).start();
    }, 3000);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const cueBallPosition: [number, number, number] = [-2, 0, 0];
  const rackPosition: [number, number, number] = [2, 0, 0];

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />
      
      {/* Professional Header UI */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} style={styles.headerButton}>
          <BlurView intensity={20} tint="dark" style={styles.buttonContent}>
            <Ionicons name="arrow-back" size={20} color="#fff" />
          </BlurView>
        </TouchableOpacity>

        <BlurView intensity={20} tint="dark" style={styles.gameTimer}>
          <Text style={styles.timerText}>{formatTime(gameState.timeLeft)}</Text>
        </BlurView>

        <TouchableOpacity style={styles.headerButton}>
          <BlurView intensity={20} tint="dark" style={styles.buttonContent}>
            <Ionicons name="pause" size={20} color="#fff" />
          </BlurView>
        </TouchableOpacity>
      </View>

      {/* Player Cards */}
      <View style={styles.playersContainer}>
        <BlurView intensity={20} tint="dark" style={[
          styles.playerCard,
          gameState.currentPlayer === 1 && styles.activePlayer
        ]}>
          <View style={styles.playerAvatar}>
            <Text style={styles.avatarText}>P1</Text>
          </View>
          <View style={styles.playerInfo}>
            <Text style={styles.playerName}>Player 1</Text>
            <Text style={styles.playerScore}>{gameState.player1Score}</Text>
          </View>
        </BlurView>

        <BlurView intensity={20} tint="dark" style={[
          styles.playerCard,
          gameState.currentPlayer === 2 && styles.activePlayer
        ]}>
          <View style={styles.playerAvatar}>
            <Text style={styles.avatarText}>P2</Text>
          </View>
          <View style={styles.playerInfo}>
            <Text style={styles.playerName}>Player 2</Text>
            <Text style={styles.playerScore}>{gameState.player2Score}</Text>
          </View>
        </BlurView>
      </View>

      {/* Professional 3D Game Canvas OR Web Fallback */}
      <View style={styles.gameCanvas} {...panResponder.panHandlers}>
        {Platform.OS !== 'web' && Canvas && Physics ? (
          <Canvas
            shadows
            camera={{ position: [0, 8, 6], fov: 60 }}
            gl={{ antialias: true, alpha: false }}
          >
            <ProfessionalLighting />
            
            <Physics gravity={[0, -9.82, 0]} broadphase="SAP">
              <ProfessionalTable />
              
              {/* Cue Ball */}
              <ProfessionalBall 
                position={cueBallPosition}
                number={0}
              />
              
              {/* Object Balls in Professional Rack Formation */}
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].map((num, i) => {
                const row = Math.floor(i / 5);
                const col = i % 5;
                const x = rackPosition[0] + row * BALL_RADIUS * 2;
                const z = rackPosition[2] + (col - 2) * BALL_RADIUS * 2;
                
                return (
                  <ProfessionalBall
                    key={num}
                    position={[x, BALL_RADIUS, z]}
                    number={num}
                    isStripe={num > 8}
                  />
                );
              })}

              {/* Professional Cue Stick */}
              <CueStick
                visible={showCue && gameState.gamePhase === 'aiming'}
                position={[
                  cueBallPosition[0] + Math.cos(aimAngle) * (0.5 + power),
                  cueBallPosition[1],
                  cueBallPosition[2] + Math.sin(aimAngle) * (0.5 + power)
                ]}
                rotation={[0, aimAngle, aimElevation]}
                power={power}
              />
            </Physics>
            
            {OrbitControls && (
              <OrbitControls
                enablePan={false}
                enableZoom={false}
                enableRotate={false}
                target={[0, 0, 0]}
              />
            )}
          </Canvas>
        ) : (
          <WebPoolGame />
        )}
      </View>

      {/* Professional Power Meter */}
      {gameState.gamePhase === 'aiming' && power > 0 && (
        <View style={styles.powerMeterContainer}>
          <BlurView intensity={20} tint="dark" style={styles.powerMeter}>
            <Text style={styles.powerLabel}>POWER</Text>
            <View style={styles.powerBarContainer}>
              <Animated.View
                style={[
                  styles.powerBar,
                  {
                    width: powerAnimation.interpolate({
                      inputRange: [0, 1],
                      outputRange: ['0%', '100%'],
                    }),
                  }
                ]}
              />
            </View>
            <Text style={styles.powerPercentage}>{Math.round(power * 100)}%</Text>
          </BlurView>
        </View>
      )}

      {/* Professional Game Status */}
      <View style={styles.statusBar}>
        <BlurView intensity={20} tint="dark" style={styles.statusContent}>
          <Text style={styles.statusText}>
            {gameState.gamePhase === 'aiming' ? 'Aim your shot' :
             gameState.gamePhase === 'shooting' ? 'Shot taken!' :
             gameState.gamePhase === 'moving' ? 'Balls in motion...' : 'Game Over'}
          </Text>
          {gameState.gamePhase === 'aiming' && (
            <Text style={styles.instructionText}>Drag to aim • Pull back for power</Text>
          )}
        </BlurView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0a',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  headerButton: {
    borderRadius: 20,
    overflow: 'hidden',
  },
  buttonContent: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  gameTimer: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  timerText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
  playersContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  playerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    minWidth: 120,
  },
  activePlayer: {
    borderColor: '#00ff88',
    borderWidth: 2,
  },
  playerAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  playerInfo: {
    alignItems: 'flex-start',
  },
  playerName: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  playerScore: {
    color: '#00ff88',
    fontSize: 18,
    fontWeight: '700',
  },
  gameCanvas: {
    flex: 1,
    backgroundColor: '#1a1a2e',
  },
  powerMeterContainer: {
    position: 'absolute',
    top: 120,
    left: 20,
    right: 20,
  },
  powerMeter: {
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  powerLabel: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 8,
  },
  powerBarContainer: {
    width: 200,
    height: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 8,
  },
  powerBar: {
    height: '100%',
    backgroundColor: '#00ff88',
    borderRadius: 4,
  },
  powerPercentage: {
    color: '#00ff88',
    fontSize: 14,
    fontWeight: '700',
  },
  statusBar: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  statusContent: {
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  statusText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  instructionText: {
    color: '#8E8E93',
    fontSize: 14,
    textAlign: 'center',
  },
  // Web-specific styles
  webGameContainer: {
    flex: 1,
  },
  webPoolTable: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  webPoolImage: {
    opacity: 0.6,
  },
  webGameOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  webGameContent: {
    alignItems: 'center',
    maxWidth: 400,
  },
  webGameTitle: {
    color: '#fff',
    fontSize: 32,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 20,
    marginBottom: 12,
  },
  webGameSubtitle: {
    color: '#8E8E93',
    fontSize: 18,
    textAlign: 'center',
    marginBottom: 40,
    lineHeight: 24,
  },
  webFeaturesList: {
    alignItems: 'flex-start',
    marginBottom: 40,
  },
  webFeature: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  webFeatureText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 12,
  },
  webActions: {
    gap: 16,
    alignItems: 'center',
  },
  webActionButton: {
    borderRadius: 12,
    overflow: 'hidden',
    minWidth: 200,
  },
  webActionGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
  webActionText: {
    color: '#000',
    fontSize: 16,
    fontWeight: '700',
    marginLeft: 8,
  },
  webActionAlt: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  webActionAltText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
});