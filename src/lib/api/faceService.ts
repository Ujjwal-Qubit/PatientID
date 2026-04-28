// Save face data to backend
export async function saveFaceToBackend(faceId: string, data: FaceFormData) {
  try {
    const payload = { faceId, ...data };
    const response = await axios.post(`${BASE_URL}/face/save`, payload);
    return response.data;
  } catch (error) {
    console.error('Error saving face:', error);
    return null;
  }
}

// Delete face from backend
export async function deleteFaceFromBackend(faceId: string) {
  try {
    const response = await axios.delete(`${BASE_URL}/face/${faceId}`);
    return response.data;
  } catch (error) {
    console.error('Error deleting face:', error);
    return null;
  }
}

// Fetch all known faces from backend
export async function fetchKnownFaces() {
  try {
    const response = await axios.get(`${BASE_URL}/face/all`);
    return response.data.faces || [];
  } catch (error) {
    console.error('Error fetching known faces:', error);
    return [];
  }
}
// src/lib/api/faceService.ts

import axios from 'axios';
import { FaceFormData } from '@/types/face';

const BASE_URL = 'http://localhost:5173';

// 1. Send Face Descriptor for Recognition
export async function sendFaceDescriptor(descriptor: number[]) {
  try {
    const response = await axios.post(`${BASE_URL}/face/recognition`, { descriptor });
    return response.data.faceId as string;
  } catch (error) {
    console.error('Error recognizing face:', error);
    return null;
  }
}

// 2. Save Customer Info for a Face
export async function saveCustomerInfo(faceId: string, data: FaceFormData) {
  try {
    const payload = { faceId, ...data };
    const response = await axios.post(`${BASE_URL}/customer`, payload);
    return response.data.customerId as string;
  } catch (error) {
    console.error('Error saving customer info:', error);
    return null;
  }
}

// 3. Get Customer Info by Face ID
export async function fetchCustomerByFaceId(faceId: string) {
  try {
    const response = await axios.get(`${BASE_URL}/customer/by-faceid/${faceId}`);
    return response.data; // Should be a Customer object
  } catch (error) {
    console.error('Error fetching customer by faceId:', error);
    return null;
  }
}
