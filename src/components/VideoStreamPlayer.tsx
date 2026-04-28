console.log('VideoStreamPlayer.tsx loaded');

import React, { useEffect, useRef } from 'react';
import * as faceapi from 'face-api.js';
import { Face } from '@/types/face';
import MediaMTXWebRTCReader from '../utils/MediaMTXWebRTCReader';

interface VideoStreamPlayerProps {
  streamUrl: string;
  onFacesUpdate?: (faces: Face[]) => void;
  onStreamStatus?: (active: boolean) => void;
}

const VideoStreamPlayer: React.FC<VideoStreamPlayerProps> = ({ streamUrl, onFacesUpdate, onStreamStatus }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const readerRef = useRef<MediaMTXWebRTCReader | null>(null);
  const mediaStreamRef = useRef<MediaStream>(new MediaStream());
  const detectionIntervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const loadModels = async () => {
      try {
        const modelPaths = [
          '/models/tiny_face_detector_model-weights_manifest.json',
          '/models/tiny_face_detector_model-shard1',
          '/models/face_recognition_model-weights_manifest.json',
          '/models/face_recognition_model-shard1',
          '/models/face_recognition_model-shard2',
          '/models/face_landmark_68_model-weights_manifest.json',
          '/models/face_landmark_68_model-shard1'
        ];
        for (const path of modelPaths) {
          const res = await fetch(path);
          const text = await res.text();
          console.log(`Model file fetch [${path}]:`, text.slice(0, 100));
        }

        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri('/models'),
          faceapi.nets.faceRecognitionNet.loadFromUri('/models'),
          faceapi.nets.faceLandmark68Net.loadFromUri('/models')
        ]);
        console.log('✅ All face-api models loaded.');
      } catch (err) {
        console.error('❌ Error loading face-api models:', err);
      }
    };
    loadModels();
  }, []);

  useEffect(() => {
    if (!streamUrl) return;

    mediaStreamRef.current.getTracks().forEach(track => track.stop());
    mediaStreamRef.current = new MediaStream();

    let streamActive = false;

    readerRef.current = new MediaMTXWebRTCReader({
      url: streamUrl,
      onTrack: (evt) => {
        mediaStreamRef.current.addTrack(evt.track);
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStreamRef.current;
          if (!streamActive) {
            streamActive = true;
            onStreamStatus?.(true);
          }
        }
      },
      onError: (err) => {
        console.error('WebRTC Reader error:', err);
        onStreamStatus?.(false);
      }
    });
    
    return () => {
      readerRef.current?.close();
      readerRef.current = null;
      mediaStreamRef.current.getTracks().forEach(track => track.stop());
      mediaStreamRef.current = new MediaStream();
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      onStreamStatus?.(false);
      if (detectionIntervalRef.current) {
        clearInterval(detectionIntervalRef.current);
      }
    };
  }, [streamUrl, onStreamStatus]);

  useEffect(() => {
    const detectFaces = async () => {
      if (!videoRef.current || videoRef.current.readyState < 2) return;

      const detections = await faceapi.detectAllFaces(videoRef.current, new faceapi.TinyFaceDetectorOptions()).withFaceLandmarks().withFaceDescriptors();

      // Capture full video frame
      const video = videoRef.current;
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      }

      const faces: Face[] = await Promise.all(detections.map(async (det, i) => {
        // Crop face from canvas
        const { x, y, width, height } = det.detection.box;
        const faceCanvas = document.createElement('canvas');
        faceCanvas.width = width;
        faceCanvas.height = height;
        const faceCtx = faceCanvas.getContext('2d');
        if (faceCtx) {
          faceCtx.drawImage(canvas, x, y, width, height, 0, 0, width, height);
        }
        const image = faceCanvas.toDataURL('image/png');

        // Recognize face and fetch customer data
        let customerData = null;
        let faceId = '';
        let isKnown = false;
        
        try {
          // @ts-ignore
          const recognizeFaceFn = (await import('@/api/api')).recognizeFace;
          faceId = (await recognizeFaceFn(Array.from(det.descriptor))) ?? '';
          if (faceId) {
            // @ts-ignore
            const getCustomerByFaceIdFn = (await import('@/api/api')).getCustomerByFaceId;
            customerData = await getCustomerByFaceIdFn(faceId);
            isKnown = !!customerData;
          }
        } catch (err) {
          console.error('Recognition error:', err);
        }
        
        return {
          id: faceId || `detected-${i}`,
          name: customerData?.fullName || `Person ${i + 1}`,
          confidence: 1,
          image: image,
          lastSeen: new Date(),
          boundingBox: det.detection.box,
          descriptor: Array.from(det.descriptor),
          isKnown,
          notes: customerData?.notes || '',
        };
      }));
      
      onFacesUpdate?.(faces);
    };
    
    detectionIntervalRef.current = setInterval(detectFaces, 1000);
    return () => {
      if (detectionIntervalRef.current) {
        clearInterval(detectionIntervalRef.current);
      }
    };
  }, [onFacesUpdate]);


  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      muted
      controls
      style={{ width: '100%', height: 'auto', backgroundColor: 'black' }}
    />
  );
};

export default VideoStreamPlayer;