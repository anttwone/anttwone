import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator
} from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';

const API_BASE_URL = Constants.expoConfig?.extra?.EXPO_PUBLIC_BACKEND_URL || process.env.EXPO_PUBLIC_BACKEND_URL;

interface PaymentPackage {
  id: string;
  title: string;
  amount: number;
  bonus?: number;
  description: string;
  popular?: boolean;
}

const PAYMENT_PACKAGES: PaymentPackage[] = [
  {
    id: 'small',
    title: 'Starter Pack',
    amount: 5.00,
    description: 'Perfect for trying out real money games'
  },
  {
    id: 'medium',
    title: 'Player Pack',
    amount: 15.00,
    bonus: 2.00,
    description: 'Most popular choice for regular players',
    popular: true
  },
  {
    id: 'large',
    title: 'Pro Pack',
    amount: 50.00,
    bonus: 10.00,
    description: 'Best value for serious players'
  },
  {
    id: 'premium',
    title: 'Champion Pack',
    amount: 100.00,
    bonus: 25.00,
    description: 'Maximum value for tournament players'
  }
];

export default function PaymentScreen() {
  const [selectedPackage, setSelectedPackage] = useState<string>('medium');
  const [isLoading, setIsLoading] = useState(false);
  const [userBalance, setUserBalance] = useState<number>(0);

  useEffect(() => {
    fetchUserBalance();
  }, []);

  const fetchUserBalance = async () => {
    try {
      const token = await AsyncStorage.getItem('authToken');
      if (!token) {
        router.replace('/auth');
        return;
      }

      const response = await axios.get(`${API_BASE_URL}/api/auth/me`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      setUserBalance(response.data.balance);
    } catch (error: any) {
      console.error('Error fetching user balance:', error);
      if (error.response?.status === 401) {
        await AsyncStorage.removeItem('authToken');
        router.replace('/auth');
      }
    }
  };

  const handlePurchase = async () => {
    const selectedPkg = PAYMENT_PACKAGES.find(pkg => pkg.id === selectedPackage);
    if (!selectedPkg) return;

    setIsLoading(true);

    try {
      const token = await AsyncStorage.getItem('authToken');
      if (!token) {
        router.replace('/auth');
        return;
      }

      const response = await axios.post(
        `${API_BASE_URL}/api/payments/checkout/session`,
        {
          package_id: selectedPackage,
          currency: 'usd'
        },
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      if (response.data.url) {
        // Open Stripe Checkout in browser
        const result = await WebBrowser.openBrowserAsync(response.data.url);
        
        if (result.type === 'cancel') {
          Alert.alert('Payment Cancelled', 'You can try again anytime.');
        } else {
          // Check payment status
          await checkPaymentStatus(response.data.session_id);
        }
      }
    } catch (error: any) {
      console.error('Payment error:', error);
      const errorMessage = error.response?.data?.detail || 'Payment failed. Please try again.';
      Alert.alert('Payment Error', errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const checkPaymentStatus = async (sessionId: string) => {
    let attempts = 0;
    const maxAttempts = 5;

    const pollStatus = async () => {
      try {
        const token = await AsyncStorage.getItem('authToken');
        const response = await axios.get(
          `${API_BASE_URL}/api/payments/status/${sessionId}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );

        if (response.data.payment_status === 'paid') {
          Alert.alert(
            'Payment Successful!',
            'Your credits have been added to your account.',
            [{ text: 'OK', onPress: () => fetchUserBalance() }]
          );
          return;
        }

        if (attempts < maxAttempts) {
          attempts++;
          setTimeout(pollStatus, 2000);
        } else {
          Alert.alert(
            'Payment Processing',
            'Your payment is being processed. Credits will appear in your account shortly.'
          );
        }
      } catch (error) {
        console.error('Error checking payment status:', error);
      }
    };

    pollStatus();
  };

  const renderPackageCard = (pkg: PaymentPackage) => {
    const isSelected = selectedPackage === pkg.id;
    const totalValue = pkg.amount + (pkg.bonus || 0);

    return (
      <TouchableOpacity
        key={pkg.id}
        style={[
          styles.packageCard,
          isSelected && styles.selectedPackageCard,
          pkg.popular && styles.popularPackageCard
        ]}
        onPress={() => setSelectedPackage(pkg.id)}
      >
        {pkg.popular && (
          <View style={styles.popularBadge}>
            <Text style={styles.popularBadgeText}>MOST POPULAR</Text>
          </View>
        )}

        <View style={styles.packageHeader}>
          <Text style={[styles.packageTitle, isSelected && styles.selectedText]}>
            {pkg.title}
          </Text>
          <View style={styles.priceContainer}>
            <Text style={[styles.packagePrice, isSelected && styles.selectedText]}>
              ${pkg.amount.toFixed(2)}
            </Text>
            {pkg.bonus && (
              <Text style={styles.bonusText}>
                +${pkg.bonus.toFixed(2)} bonus
              </Text>
            )}
          </View>
        </View>

        <Text style={[styles.packageDescription, isSelected && styles.selectedText]}>
          {pkg.description}
        </Text>

        <View style={styles.packageValue}>
          <Text style={[styles.totalValue, isSelected && styles.selectedText]}>
            Total: ${totalValue.toFixed(2)} credits
          </Text>
        </View>

        {isSelected && (
          <View style={styles.selectedIndicator}>
            <Ionicons name="checkmark-circle" size={24} color="#00ff88" />
          </View>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />
      
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Payment Center</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView style={styles.content}>
        {/* Current Balance */}
        <View style={styles.balanceCard}>
          <View style={styles.balanceIcon}>
            <Ionicons name="wallet" size={32} color="#00ff88" />
          </View>
          <View style={styles.balanceInfo}>
            <Text style={styles.balanceLabel}>Current Balance</Text>
            <Text style={styles.balanceAmount}>${userBalance.toFixed(2)}</Text>
          </View>
          <TouchableOpacity style={styles.refreshButton} onPress={fetchUserBalance}>
            <Ionicons name="refresh" size={20} color="#666" />
          </TouchableOpacity>
        </View>

        {/* Payment Packages */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Choose Your Package</Text>
          <Text style={styles.sectionSubtitle}>
            Add credits to your account for real money games
          </Text>
          
          <View style={styles.packagesContainer}>
            {PAYMENT_PACKAGES.map(renderPackageCard)}
          </View>
        </View>

        {/* Purchase Button */}
        <View style={styles.purchaseSection}>
          <TouchableOpacity
            style={[styles.purchaseButton, isLoading && styles.purchaseButtonDisabled]}
            onPress={handlePurchase}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color="#000" size="small" />
            ) : (
              <>
                <Ionicons name="card" size={24} color="#000" />
                <Text style={styles.purchaseButtonText}>
                  Purchase {PAYMENT_PACKAGES.find(p => p.id === selectedPackage)?.title}
                </Text>
              </>
            )}
          </TouchableOpacity>

          <Text style={styles.secureText}>
            <Ionicons name="shield-checkmark" size={16} color="#4CAF50" />
            {' '}Secure payment powered by Stripe
          </Text>
        </View>

        {/* Payment Info */}
        <View style={styles.infoSection}>
          <Text style={styles.infoTitle}>Payment Information</Text>
          
          <View style={styles.infoItem}>
            <Ionicons name="checkmark-circle" size={20} color="#4CAF50" />
            <Text style={styles.infoText}>Instant credit to your account</Text>
          </View>
          
          <View style={styles.infoItem}>
            <Ionicons name="checkmark-circle" size={20} color="#4CAF50" />
            <Text style={styles.infoText}>Secure SSL encryption</Text>
          </View>
          
          <View style={styles.infoItem}>
            <Ionicons name="checkmark-circle" size={20} color="#4CAF50" />
            <Text style={styles.infoText}>Multiple payment methods accepted</Text>
          </View>
          
          <View style={styles.infoItem}>
            <Ionicons name="checkmark-circle" size={20} color="#4CAF50" />
            <Text style={styles.infoText}>24/7 customer support</Text>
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
  balanceCard: {
    backgroundColor: '#1a1a1a',
    margin: 20,
    borderRadius: 16,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
  },
  balanceIcon: {
    marginRight: 16,
  },
  balanceInfo: {
    flex: 1,
  },
  balanceLabel: {
    color: '#666',
    fontSize: 14,
    marginBottom: 4,
  },
  balanceAmount: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
  },
  refreshButton: {
    padding: 8,
  },
  section: {
    margin: 20,
    marginTop: 0,
  },
  sectionTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  sectionSubtitle: {
    color: '#666',
    fontSize: 16,
    marginBottom: 20,
  },
  packagesContainer: {
    gap: 16,
  },
  packageCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 20,
    borderWidth: 2,
    borderColor: 'transparent',
    position: 'relative',
  },
  selectedPackageCard: {
    borderColor: '#00ff88',
    backgroundColor: '#1a2a1a',
  },
  popularPackageCard: {
    borderColor: '#FFD700',
  },
  popularBadge: {
    position: 'absolute',
    top: -8,
    right: 16,
    backgroundColor: '#FFD700',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  popularBadgeText: {
    color: '#000',
    fontSize: 12,
    fontWeight: 'bold',
  },
  packageHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  packageTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  priceContainer: {
    alignItems: 'flex-end',
  },
  packagePrice: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
  },
  bonusText: {
    color: '#4CAF50',
    fontSize: 12,
    fontWeight: '600',
  },
  packageDescription: {
    color: '#666',
    fontSize: 14,
    marginBottom: 12,
  },
  packageValue: {
    marginBottom: 8,
  },
  totalValue: {
    color: '#00ff88',
    fontSize: 14,
    fontWeight: '600',
  },
  selectedText: {
    color: '#00ff88',
  },
  selectedIndicator: {
    position: 'absolute',
    top: 16,
    left: 16,
  },
  purchaseSection: {
    margin: 20,
    alignItems: 'center',
  },
  purchaseButton: {
    backgroundColor: '#00ff88',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    marginBottom: 12,
  },
  purchaseButtonDisabled: {
    opacity: 0.6,
  },
  purchaseButtonText: {
    color: '#000',
    fontSize: 18,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  secureText: {
    color: '#4CAF50',
    fontSize: 14,
    textAlign: 'center',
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
  },
});