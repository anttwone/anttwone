import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Alert,
  Image,
  ActivityIndicator
} from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';

const API_BASE_URL = Constants.expoConfig?.extra?.EXPO_PUBLIC_BACKEND_URL || process.env.EXPO_PUBLIC_BACKEND_URL;

interface KYCStatus {
  status: string;
  submitted_at?: string;
}

export default function KYCScreen() {
  const [kycStatus, setKycStatus] = useState<KYCStatus | null>(null);
  const [selectedDocument, setSelectedDocument] = useState<string>('passport');
  const [documentImage, setDocumentImage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    fetchKYCStatus();
    requestPermissions();
  }, []);

  const requestPermissions = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(
        'Permission Required',
        'We need camera roll permissions to upload your documents.',
        [{ text: 'OK' }]
      );
    }
  };

  const fetchKYCStatus = async () => {
    try {
      const token = await AsyncStorage.getItem('authToken');
      if (!token) {
        router.replace('/auth');
        return;
      }

      const response = await axios.get(`${API_BASE_URL}/api/kyc/status`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      setKycStatus(response.data);
    } catch (error: any) {
      console.error('Error fetching KYC status:', error);
      if (error.response?.status === 401) {
        await AsyncStorage.removeItem('authToken');
        router.replace('/auth');
      }
    }
  };

  const pickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled && result.assets[0]) {
        const base64Image = `data:image/jpeg;base64,${result.assets[0].base64}`;
        setDocumentImage(base64Image);
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Error', 'Failed to select image. Please try again.');
    }
  };

  const submitKYC = async () => {
    if (!documentImage) {
      Alert.alert('Error', 'Please select a document image first.');
      return;
    }

    setIsSubmitting(true);

    try {
      const token = await AsyncStorage.getItem('authToken');
      if (!token) {
        router.replace('/auth');
        return;
      }

      await axios.post(
        `${API_BASE_URL}/api/kyc/submit`,
        {
          document_type: selectedDocument,
          document_image: documentImage
        },
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      Alert.alert(
        'KYC Submitted Successfully',
        'Your documents have been submitted for review. You will be notified once the verification is complete.',
        [{ text: 'OK', onPress: () => fetchKYCStatus() }]
      );

      setDocumentImage(null);
    } catch (error: any) {
      console.error('Error submitting KYC:', error);
      const errorMessage = error.response?.data?.detail || 'Failed to submit KYC. Please try again.';
      Alert.alert('Error', errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'approved': return '#4CAF50';
      case 'pending': return '#FF9800';
      case 'rejected': return '#F44336';
      default: return '#666';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'approved': return 'checkmark-circle';
      case 'pending': return 'hourglass';
      case 'rejected': return 'close-circle';
      default: return 'help-circle';
    }
  };

  const documentTypes = [
    { id: 'passport', label: 'Passport', icon: 'book' },
    { id: 'drivers_license', label: 'Driver\'s License', icon: 'card' },
    { id: 'national_id', label: 'National ID', icon: 'id-card' },
    { id: 'utility_bill', label: 'Utility Bill', icon: 'document' },
  ];

  if (kycStatus && kycStatus.status === 'approved') {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar style="light" />
        
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>KYC Verification</Text>
          <View style={styles.placeholder} />
        </View>

        <View style={styles.approvedContainer}>
          <View style={styles.approvedIcon}>
            <Ionicons name="checkmark-circle" size={80} color="#4CAF50" />
          </View>
          <Text style={styles.approvedTitle}>Verification Complete!</Text>
          <Text style={styles.approvedText}>
            Your identity has been successfully verified. You can now participate in real money games and tournaments.
          </Text>
          
          <TouchableOpacity 
            style={styles.continueButton}
            onPress={() => router.back()}
          >
            <Text style={styles.continueButtonText}>Continue</Text>
          </TouchableOpacity>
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
        <Text style={styles.headerTitle}>KYC Verification</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView style={styles.content}>
        {/* Status Card */}
        {kycStatus && kycStatus.status !== 'not_submitted' && (
          <View style={styles.statusCard}>
            <View style={styles.statusHeader}>
              <Ionicons 
                name={getStatusIcon(kycStatus.status) as any} 
                size={24} 
                color={getStatusColor(kycStatus.status)} 
              />
              <Text style={[styles.statusText, { color: getStatusColor(kycStatus.status) }]}>
                {kycStatus.status.charAt(0).toUpperCase() + kycStatus.status.slice(1)}
              </Text>
            </View>
            {kycStatus.submitted_at && (
              <Text style={styles.statusDate}>
                Submitted: {new Date(kycStatus.submitted_at).toLocaleDateString()}
              </Text>
            )}
            
            {kycStatus.status === 'pending' && (
              <Text style={styles.statusDescription}>
                Your documents are being reviewed. This typically takes 1-2 business days.
              </Text>
            )}
            
            {kycStatus.status === 'rejected' && (
              <Text style={styles.statusDescription}>
                Your submission was rejected. Please upload new documents and try again.
              </Text>
            )}
          </View>
        )}

        {/* KYC Form */}
        {(!kycStatus || kycStatus.status === 'not_submitted' || kycStatus.status === 'rejected') && (
          <>
            <View style={styles.infoSection}>
              <Text style={styles.infoTitle}>Identity Verification Required</Text>
              <Text style={styles.infoText}>
                To comply with regulations and ensure security, we need to verify your identity before you can participate in real money games.
              </Text>
            </View>

            {/* Document Type Selection */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Select Document Type</Text>
              <View style={styles.documentTypes}>
                {documentTypes.map((doc) => (
                  <TouchableOpacity
                    key={doc.id}
                    style={[
                      styles.documentType,
                      selectedDocument === doc.id && styles.selectedDocumentType
                    ]}
                    onPress={() => setSelectedDocument(doc.id)}
                  >
                    <Ionicons 
                      name={doc.icon as any} 
                      size={24} 
                      color={selectedDocument === doc.id ? '#00ff88' : '#666'} 
                    />
                    <Text style={[
                      styles.documentTypeText,
                      selectedDocument === doc.id && styles.selectedDocumentTypeText
                    ]}>
                      {doc.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Document Upload */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Upload Document</Text>
              
              <TouchableOpacity style={styles.uploadArea} onPress={pickImage}>
                {documentImage ? (
                  <View style={styles.uploadedImage}>
                    <Image source={{ uri: documentImage }} style={styles.previewImage} />
                    <View style={styles.imageOverlay}>
                      <Ionicons name="checkmark-circle" size={24} color="#4CAF50" />
                      <Text style={styles.imageOverlayText}>Document Selected</Text>
                    </View>
                  </View>
                ) : (
                  <View style={styles.uploadPlaceholder}>
                    <Ionicons name="cloud-upload" size={48} color="#666" />
                    <Text style={styles.uploadText}>Tap to upload document</Text>
                    <Text style={styles.uploadSubtext}>
                      Make sure the document is clear and all details are visible
                    </Text>
                  </View>
                )}
              </TouchableOpacity>

              {documentImage && (
                <TouchableOpacity style={styles.changeImageButton} onPress={pickImage}>
                  <Ionicons name="refresh" size={20} color="#00ff88" />
                  <Text style={styles.changeImageText}>Change Image</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Submit Button */}
            <View style={styles.submitSection}>
              <TouchableOpacity
                style={[
                  styles.submitButton,
                  (!documentImage || isSubmitting) && styles.submitButtonDisabled
                ]}
                onPress={submitKYC}
                disabled={!documentImage || isSubmitting}
              >
                {isSubmitting ? (
                  <ActivityIndicator color="#000" size="small" />
                ) : (
                  <>
                    <Ionicons name="shield-checkmark" size={24} color="#000" />
                    <Text style={styles.submitButtonText}>Submit for Verification</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </>
        )}

        {/* Guidelines */}
        <View style={styles.guidelinesSection}>
          <Text style={styles.guidelinesTitle}>Document Guidelines</Text>
          
          <View style={styles.guideline}>
            <Ionicons name="checkmark-circle" size={20} color="#4CAF50" />
            <Text style={styles.guidelineText}>Document must be valid and not expired</Text>
          </View>
          
          <View style={styles.guideline}>
            <Ionicons name="checkmark-circle" size={20} color="#4CAF50" />
            <Text style={styles.guidelineText}>All text must be clearly visible</Text>
          </View>
          
          <View style={styles.guideline}>
            <Ionicons name="checkmark-circle" size={20} color="#4CAF50" />
            <Text style={styles.guidelineText}>Photo should be in good lighting</Text>
          </View>
          
          <View style={styles.guideline}>
            <Ionicons name="checkmark-circle" size={20} color="#4CAF50" />
            <Text style={styles.guidelineText}>Entire document must be visible in frame</Text>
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
  approvedContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  approvedIcon: {
    marginBottom: 24,
  },
  approvedTitle: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 16,
  },
  approvedText: {
    color: '#666',
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 32,
  },
  continueButton: {
    backgroundColor: '#00ff88',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 32,
  },
  continueButtonText: {
    color: '#000',
    fontSize: 18,
    fontWeight: 'bold',
  },
  statusCard: {
    backgroundColor: '#1a1a1a',
    margin: 20,
    borderRadius: 16,
    padding: 20,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  statusText: {
    fontSize: 18,
    fontWeight: 'bold',
    marginLeft: 12,
  },
  statusDate: {
    color: '#666',
    fontSize: 14,
    marginBottom: 8,
  },
  statusDescription: {
    color: '#fff',
    fontSize: 14,
    lineHeight: 20,
  },
  infoSection: {
    margin: 20,
    marginBottom: 0,
  },
  infoTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  infoText: {
    color: '#666',
    fontSize: 16,
    lineHeight: 22,
  },
  section: {
    margin: 20,
  },
  sectionTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  documentTypes: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  documentType: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    width: '48%',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  selectedDocumentType: {
    borderColor: '#00ff88',
  },
  documentTypeText: {
    color: '#666',
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
  },
  selectedDocumentTypeText: {
    color: '#00ff88',
  },
  uploadArea: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#333',
    borderStyle: 'dashed',
    overflow: 'hidden',
  },
  uploadPlaceholder: {
    padding: 40,
    alignItems: 'center',
  },
  uploadText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginTop: 12,
    marginBottom: 8,
  },
  uploadSubtext: {
    color: '#666',
    fontSize: 14,
    textAlign: 'center',
  },
  uploadedImage: {
    position: 'relative',
  },
  previewImage: {
    width: '100%',
    height: 200,
    resizeMode: 'cover',
  },
  imageOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageOverlayText: {
    color: '#4CAF50',
    fontSize: 14,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  changeImageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    padding: 8,
  },
  changeImageText: {
    color: '#00ff88',
    fontSize: 14,
    marginLeft: 8,
  },
  submitSection: {
    margin: 20,
  },
  submitButton: {
    backgroundColor: '#00ff88',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitButtonDisabled: {
    backgroundColor: '#333',
  },
  submitButtonText: {
    color: '#000',
    fontSize: 18,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  guidelinesSection: {
    margin: 20,
    marginTop: 0,
  },
  guidelinesTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  guideline: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  guidelineText: {
    color: '#666',
    fontSize: 14,
    marginLeft: 12,
    flex: 1,
  },
});