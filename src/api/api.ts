import axios from 'axios';
import { Face, FaceFormData } from '@/types/face';

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:3000'; // Use env variable or fallback

// 1. Send face descriptor for recognition
export const recognizeFace = async (descriptor: number[]): Promise<string | null> => {
  try {
    const response = await axios.post(`${API_BASE}/face/recognition`, { descriptor });
    return response.data.faceId;
  } catch (err) {
    console.error('Error recognizing face:', err);
    return null;
  }
};

// 2. Create or update customer info
export const createOrUpdateCustomer = async (faceId: string, data: FaceFormData): Promise<string | null> => {
  try {
    const response = await axios.post(`${API_BASE}/customer`, { faceId, ...data });
    return response.data.customerId;
  } catch (err) {
    console.error('Error creating/updating customer:', err);
    return null;
  }
};

// 3. Get customer by faceId
export const getCustomerByFaceId = async (faceId: string): Promise<FaceFormData | null> => {
  try {
    const response = await axios.get(`${API_BASE}/customer/by-faceid/${faceId}`);
    return response.data;
  } catch (err) {
    console.error('Error fetching customer info:', err);
    return null;
  }
};
