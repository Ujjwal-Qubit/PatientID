import { useEffect, useRef, useState, useCallback } from 'react';
import { Face } from '@/types/face';
import * as faceapi from 'face-api.js';

interface DetectedFace {
  detection: faceapi.FaceDetection;
  expressions?: faceapi.FaceExpressions;
  landmarks?: faceapi.FaceLandmarks68;
  descriptor?: Float32Array;
}

let globalFaceCounter = 1;

export function useFaceDetection(videoElement: HTMLVideoElement | null) {
  const [faces, setFaces] = useState<Face[]>([]);
  const [isDetecting, setIsDetecting] = useState(false);
  const [isModelLoaded, setIsModelLoaded] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const detectionIntervalRef = useRef<number>();
  const knownFacesRef = useRef<Map<string, Face>>(new Map());
  const faceNumberMap = useRef<Map<string, number>>(new Map());
  const faceDescriptorsRef = useRef<Map<string, Float32Array>>(new Map());
  const lastDetectionTime = useRef<number>(0);

  // Load face-api.js models with improved error handling
  useEffect(() => {
    const loadModels = async () => {
      try {
        setLoadingProgress(5);
        console.log('Starting face-api.js model loading...');
        
        // Prefer local models for fastest load, then fallback to CDN if needed
        const modelSources = [
          '/models', // Local first
          'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@latest/model',
          'https://cdn.jsdelivr.net/npm/face-api.js@0.22.2/weights'
        ];

        let modelsLoaded = false;
        
        for (const modelUrl of modelSources) {
          try {
            console.log(`Attempting to load models from: ${modelUrl}`);
            
            // Load TinyFaceDetector (lightweight and fast)
            await faceapi.nets.tinyFaceDetector.loadFromUri(modelUrl);
            setLoadingProgress(25);
            console.log('TinyFaceDetector loaded');
            
            // Load face landmarks (for better face tracking)
            await faceapi.nets.faceLandmark68Net.loadFromUri(modelUrl);
            setLoadingProgress(50);
            console.log('FaceLandmark68Net loaded');
            
            // Load face recognition (for face matching)
            await faceapi.nets.faceRecognitionNet.loadFromUri(modelUrl);
            setLoadingProgress(75);
            console.log('FaceRecognitionNet loaded');
            
            // Load expression detection (optional)
            try {
              await faceapi.nets.faceExpressionNet.loadFromUri(modelUrl);
              setLoadingProgress(90);
              console.log('FaceExpressionNet loaded');
            } catch (expError) {
              console.warn('Expression detection not available, continuing without it');
            }
            
            setLoadingProgress(100);
            setIsModelLoaded(true);
            modelsLoaded = true;
            console.log(`All models loaded successfully from: ${modelUrl}`);
            break;
            
          } catch (error) {
            console.warn(`Failed to load from ${modelUrl}:`, error);
            continue;
          }
        }
        
              if (!modelsLoaded) {
                setIsModelLoaded(false);
                setLoadingProgress(0);
                alert('Face detection models could not be loaded. Please check your network or model files.');
                throw new Error('Failed to load models from all sources');
              }
            } catch (error) {
              setIsModelLoaded(false);
              setLoadingProgress(0);
              alert('Critical error loading face detection models. Please reload the app.');
              throw error;
      }
    };

    loadModels();
  }, []);

  // Generate consistent face ID based on position and features
  const generateFaceId = useCallback((detection: faceapi.FaceDetection, descriptor?: Float32Array): string => {
    if (descriptor) {
      const threshold = 0.45; // Stricter for deduplication
      // Compare with existing face descriptors for recognition
      for (const [id, existingDescriptor] of faceDescriptorsRef.current) {
        try {
          const distance = faceapi.euclideanDistance(descriptor, existingDescriptor);
          if (distance < threshold) {
            // Update the descriptor to the latest for this ID
            faceDescriptorsRef.current.set(id, descriptor);
            return id; // Same person detected
          }
        } catch (error) {
          console.warn('Error comparing face descriptors:', error);
        }
      }
      // New person detected
      const newId = `person_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
      faceDescriptorsRef.current.set(newId, descriptor);
      return newId;
    }
    // Fallback to position-based ID, round more aggressively to avoid jitter
    const box = detection.box;
    return `face_${Math.round(box.x/10)*10}_${Math.round(box.y/10)*10}_${Math.round(box.width/10)*10}`;
  }, []);

  // Convert face-api detection to our Face interface
  const convertToFace = useCallback((detection: DetectedFace, videoWidth: number, videoHeight: number): Face => {
    const box = detection.detection.box;
    const id = generateFaceId(detection.detection, detection.descriptor);

    // Check if this is a known face
    const existingFace = knownFacesRef.current.get(id);

    // Determine dominant expression
    let dominantExpression = 'neutral';
    let expressionConfidence = 0;

    if (detection.expressions) {
      try {
        const expressions = detection.expressions.asSortedArray();
        if (expressions.length > 0) {
          dominantExpression = expressions[0].expression;
          expressionConfidence = expressions[0].probability;
        }
      } catch (error) {
        console.warn('Error processing expressions:', error);
      }
    }

    // Capture and freeze image when confidence crosses 0.85 (85%)
    let croppedImage = existingFace?.image || '';
    // Only capture ONCE per appearance, when confidence first crosses 0.85
    const shouldCapture = detection.detection.score >= 0.85 && (!existingFace || !existingFace.image || existingFace.confidence < 0.85);
    if (videoElement && shouldCapture) {
      try {
        const margin = 0.3; // 30% margin
        const videoW = videoElement.videoWidth;
        const videoH = videoElement.videoHeight;
        let sx = Math.floor(box.x - box.width * margin);
        let sy = Math.floor(box.y - box.height * margin);
        let sw = Math.floor(box.width + box.width * margin * 2);
        let sh = Math.floor(box.height + box.height * margin * 2);
        
        // Clamp to video bounds
        sx = Math.max(0, Math.min(sx, videoW - 1));
        sy = Math.max(0, Math.min(sy, videoH - 1));
        if (sx + sw > videoW) sw = videoW - sx;
        if (sy + sh > videoH) sh = videoH - sy;
        if (sw <= 0 || sh <= 0) throw new Error('Invalid crop size');
        const canvas = document.createElement('canvas');
        canvas.width = sw;
        canvas.height = sh;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(videoElement, sx, sy, sw, sh, 0, 0, sw, sh);
          croppedImage = canvas.toDataURL('image/png');
        }
      } catch (err) {
        // fallback to previous or default image
      }
    }
    
    let faceNumber = faceNumberMap.current.get(id);
    if (!faceNumber) {
      faceNumber = globalFaceCounter++;
      faceNumberMap.current.set(id, faceNumber);
    }
    // If the face was deleted (isKnown === false and name === ''), do not show a name
    let name = existingFace?.name || `Person ${faceNumber}`;
    let notes = existingFace?.notes || (expressionConfidence > 0.7 ? `Feeling ${dominantExpression}` : 'Recently detected');
    let isKnown = existingFace?.isKnown || false;
    if (existingFace && existingFace.isKnown === false && existingFace.name === '') {
      name = '';
      notes = '';
      isKnown = false;
    }
    const face: Face = {
      id,
      name,
      confidence: Math.min(detection.detection.score, 1.0),
      boundingBox: {
        x: Math.max(0, Math.min(100, (box.x / videoWidth) * 100)),
        y: Math.max(0, Math.min(100, (box.y / videoHeight) * 100)),
        width: Math.max(1, Math.min(100, (box.width / videoWidth) * 100)),
        height: Math.max(1, Math.min(100, (box.height / videoHeight) * 100)),
      },
      // Only update the image if it was just captured at >= 85% confidence
      image: (shouldCapture ? croppedImage : (existingFace?.image || '')),
      lastSeen: new Date(),
      notes,
      isKnown,
      descriptor: detection.descriptor ? Array.from(detection.descriptor) : undefined,
    };

    // Update known faces registry
    knownFacesRef.current.set(id, face);

    return face;
  }, [generateFaceId, videoElement]);

  // Optimized face detection with throttling
  const detectFaces = useCallback(async () => {
    if (!videoElement || videoElement.readyState !== 4 || !isModelLoaded) {
      return;
    }

    const now = Date.now();
    if (now - lastDetectionTime.current < 300) { // Throttle to max 3 FPS
      return;
    }
    lastDetectionTime.current = now;

    try {
      // Check if face-api models are actually loaded
      if (!faceapi.nets.tinyFaceDetector.isLoaded) {
        console.warn('TinyFaceDetector not loaded, skipping detection');
        return;
      }

      // Only run detection if video is ready and has dimensions
      if (videoElement.readyState !== 4 || videoElement.videoWidth === 0) {
        console.warn('Video not ready for detection');
        return;
      }
      // Perform detection with more robust settings
      const detections = await faceapi
        .detectAllFaces(videoElement, new faceapi.TinyFaceDetectorOptions({
          inputSize: 224,
          scoreThreshold: 0.5 // Less sensitive, fewer false positives
        }))
        .withFaceLandmarks()
        .withFaceDescriptors();

      // Convert to our Face format
      const detectedFaces: Face[] = detections.map((detection) => 
        convertToFace({
          detection: detection.detection,
          landmarks: detection.landmarks,
          descriptor: detection.descriptor
        }, videoElement.videoWidth, videoElement.videoHeight)
      );
      // Filter out faces that are too small, have low confidence, are out of bounds, or have too small area
      const validFaces = detectedFaces.filter(face => {
        const { x, y, width, height } = face.boundingBox;
        const right = x + width;
        const bottom = y + height;
        const area = width * height;
        // Adaptive minimum area: at least 2% of the frame
        const minArea = 4; // 2% of 100x100 normalized
        // Debug log for all bounding boxes
        console.log('Detected face box:', { x, y, width, height, right, bottom, area, confidence: face.confidence });
        return (
          face.confidence > 0.3 &&
          width > 2 &&
          height > 2 &&
          area > minArea &&
          x >= 0 &&
          y >= 0 &&
          width > 0 &&
          height > 0 &&
          right <= 100 &&
          bottom <= 100
        );
      });
      // Deduplicate by ID and filter out faces with empty/invalid image
      const uniqueFaces = Array.from(new Map(validFaces
        .filter(f => f.image && f.image.length > 50) // Only faces with a valid crop
        .map(f => [f.id, f])
      ).values());
      setFaces(uniqueFaces);

      if (validFaces.length > 0) {
        console.log(`Detected ${validFaces.length} valid faces`);
      }
    } catch (error) {
      console.error('Face detection error:', error);
      // Don't clear faces on error, keep last known state
    }
  }, [videoElement, convertToFace, isModelLoaded]);

  // Start detection with improved timing
  const startDetection = useCallback(() => {
    if (isDetecting || !isModelLoaded) {
      return;
    }
    
    setIsDetecting(true);
    console.log('Starting optimized face detection...');
    
    // Initial detection
    setTimeout(() => {
      detectFaces();
    }, 100);
    
    // Set up detection interval
    detectionIntervalRef.current = window.setInterval(() => {
      detectFaces();
    }, 400); // 2.5 FPS for good balance of performance and accuracy
    
  }, [isDetecting, detectFaces, isModelLoaded]);

  // Stop detection
  const stopDetection = useCallback(() => {
    setIsDetecting(false);
    if (detectionIntervalRef.current) {
      clearInterval(detectionIntervalRef.current);
      detectionIntervalRef.current = undefined;
    }
    console.log('Face detection stopped');
  }, []);

  // Update face information
  const updateFace = useCallback((faceId: string, updates: Partial<Face>) => {
    const existingFace = knownFacesRef.current.get(faceId);
    if (existingFace) {
      const updatedFace = { ...existingFace, ...updates };
      knownFacesRef.current.set(faceId, updatedFace);
      
      // Update current faces state
      setFaces(currentFaces => 
        currentFaces.map(face => 
          face.id === faceId ? { ...face, ...updates } : face
        )
      );
    }
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopDetection();
    };
  }, [stopDetection]);

  return {
    faces,
    isDetecting,
    isModelLoaded,
    loadingProgress,
    startDetection,
    stopDetection,
    updateFace,
    detectorAvailable: isModelLoaded
  };
}