import { useEffect, useRef, useState } from 'react';
import { Face } from '@/types/face';
import { FaceOverlay } from './FaceOverlay';
import { useFaceDetection } from '@/hooks/useFaceDetection';
import { Camera, AlertCircle, WifiOff, Download } from 'lucide-react';
import { recognizeFace, getCustomerByFaceId } from '@/api/api';

interface CameraFeedProps {
  onFaceClick: (face: Face) => void;
  onFacesUpdate: (faces: Face[]) => void;
  selectedCameraId: string;
  externalStreamUrl?: string;
}

export function CameraFeed({
  onFaceClick,
  onFacesUpdate,
  selectedCameraId,
  externalStreamUrl,
}: CameraFeedProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const remoteStreamRef = useRef(new MediaStream());
  const [cameraStatus, setCameraStatus] = useState<'loading' | 'active' | 'unavailable' | 'permission-denied'>('loading');
  const [connectionStatus, setConnectionStatus] = useState<'connected' | 'disconnected'>('connected');
  const reconnectTimeoutRef = useRef<number>();

  const {
    faces,
    isDetecting,
    isModelLoaded,
    loadingProgress,
    startDetection,
    stopDetection,
    updateFace,
  } = useFaceDetection(videoRef.current);

  const cleanupStream = () => {
    pcRef.current?.close();
    pcRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    remoteStreamRef.current.getTracks().forEach(t => remoteStreamRef.current.removeTrack(t));
    if (videoRef.current) {
      videoRef.current.srcObject = null;
      videoRef.current.src = '';
    }
  };

  const connectWHEP = async () => {
  console.log('connectWHEP triggered', externalStreamUrl);
  if (!externalStreamUrl || !videoRef.current) return;

  setCameraStatus('loading');
  cleanupStream();

  const pc = new RTCPeerConnection();
  pcRef.current = pc;
  pc.addTransceiver('video', { direction: 'recvonly' });

  pc.ontrack = ({ track }) => {
    remoteStreamRef.current.addTrack(track);
    if (videoRef.current!.srcObject !== remoteStreamRef.current) {
      videoRef.current!.srcObject = remoteStreamRef.current;
    }
  };

  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);

  await new Promise<void>((resolve) => {
    if (pc.iceGatheringState === 'complete') return resolve();
    pc.onicegatheringstatechange = () => {
      if (pc.iceGatheringState === 'complete') resolve();
    };
  });

  console.log(externalStreamUrl)
  const resp = await fetch(externalStreamUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/sdp' },
    body: pc.localDescription!.sdp,
  });

  if (!resp.ok) {
    console.error('WHEP POST failed:', resp.status, await resp.text());
    setCameraStatus('unavailable');
    return;
  }

  const answerSdp = await resp.text();
  console.log('Received SDP answer:', answerSdp);
  await pc.setRemoteDescription({ type: 'answer', sdp: answerSdp });

  videoRef.current.onloadedmetadata = () => {
    setCameraStatus('active');
    if (isModelLoaded) startDetection();
    videoRef.current!.play().catch(console.warn);
  };
};

  const initLocalCamera = async () => {
    console.log('Using deviceId:', selectedCameraId);
    setCameraStatus('loading');
    cleanupStream();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { deviceId: { exact: selectedCameraId } },
      });
      streamRef.current = stream;
      videoRef.current!.srcObject = stream;
      videoRef.current!.onloadedmetadata = () => {
        setCameraStatus('active');
        if (isModelLoaded) startDetection();
      };
    } catch (err: any) {
      cleanupStream();
      setCameraStatus(err.name.includes('Permission') ? 'permission-denied' : 'unavailable');
    }
  };

  const initCamera = () => {
    console.log('initCamera called');
    console.log('selectedCameraId:', selectedCameraId);
    console.log('externalStreamUrl:', externalStreamUrl);
    if (selectedCameraId === 'none') setCameraStatus('unavailable');
    else if (selectedCameraId === 'external') connectWHEP();
    else initLocalCamera();
  };

  useEffect(() => { onFacesUpdate(faces); }, [faces]);
  useEffect(() => {
    const online = () => setConnectionStatus('connected');
    const offline = () => setConnectionStatus('disconnected');
    window.addEventListener('online', online);
    window.addEventListener('offline', offline);
    return () => {
      window.removeEventListener('online', online);
      window.removeEventListener('offline', offline);
    };
  }, []);

  useEffect(() => {
    console.log('useEffect triggered for camera init with selectedCameraId:', selectedCameraId);
    stopDetection();
    initCamera();
    return () => {
      stopDetection();
      cleanupStream();
      clearTimeout(reconnectTimeoutRef.current);
    };
  }, [selectedCameraId, externalStreamUrl]);

  useEffect(() => {
    if (isModelLoaded && cameraStatus === 'active' && !isDetecting) startDetection();
  }, [isModelLoaded, cameraStatus]);

  useEffect(() => {
    (window as any).updateDetectedFace = updateFace;
    return () => { delete (window as any).updateDetectedFace; };
  }, [updateFace]);

  useEffect(() => {
    if (connectionStatus === 'connected' && cameraStatus === 'unavailable') {
      reconnectTimeoutRef.current = window.setTimeout(initCamera, 2000);
    }
  }, [connectionStatus, cameraStatus]);

useEffect(() => {
  if (!faces.length) return;
  const seen = new Set<string>();
  const TH = 0.5;
  const euclid = (a: number[], b: number[]) => a.reduce((sum, val, i) => sum + (val - b[i]) ** 2, 0) ** 0.5;

  const upd = [...faces];

  upd.forEach(face => {
    if (!face.descriptor || seen.has(face.id) || face.hasBeenRecognized) return;
    seen.add(face.id);

    recognizeFace(face.descriptor).then(async fid => {
      if (!fid) return;

      upd.forEach(f => {
        if (f.descriptor && euclid(f.descriptor, face.descriptor!) < TH) {
          f.id = fid;
          f.isKnown = true;
          f.hasBeenRecognized = true;
        }
      });

      const customer = await getCustomerByFaceId(fid);
      upd.forEach(f => {
        if (f.id === fid) {
          f.name = customer?.fullName || `person ${fid.slice(-4)}`;
        }
      });

      onFacesUpdate([...upd]);
    });
  });
}, [faces]);


  const { msg, detail } = (() => {
    if (connectionStatus === 'disconnected') return { msg: 'No Internet Connection', detail: 'Check your network' };
    if (selectedCameraId === 'external') {
      if (cameraStatus === 'loading') return { msg: 'Connecting to External Stream...', detail: 'Waiting for WHEP stream...' };
      if (cameraStatus === 'unavailable') return { msg: 'External Stream Unavailable', detail: 'Check stream URL & network' };
    }
    if (cameraStatus === 'loading') return { msg: isModelLoaded ? 'Initializing Camera...' : 'Loading AI Models...', detail: isModelLoaded ? 'Please allow access' : `${loadingProgress}%` };
    if (cameraStatus === 'permission-denied') return { msg: 'Camera Access Denied', detail: 'Allow permissions & reload' };
    if (cameraStatus === 'unavailable') return { msg: 'Camera Unavailable', detail: 'Check connection & retry' };
    return { msg: '', detail: '' };
  })();

  return (
    <div className="relative w-full h-full bg-gray-900 rounded-xl overflow-hidden shadow-2xl flex items-center justify-center">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className={`absolute inset-0 w-full h-full object-cover ${cameraStatus === 'active' ? 'block' : 'hidden'}`}
      />
      {cameraStatus !== 'active' && (
        <div className="w-full h-full bg-gradient-to-br from-gray-800 via-gray-900 to-black flex items-center justify-center">
          <div className="text-center max-w-md px-6">
            <div className="w-24 h-24 bg-gray-700/50 rounded-full flex items-center justify-center mx-auto mb-6 backdrop-blur-sm border border-gray-600/30">
              {connectionStatus === 'disconnected' ? <WifiOff className="w-12 h-12 text-red-400" />
                : cameraStatus === 'permission-denied' ? <AlertCircle className="w-12 h-12 text-yellow-400" />
                : cameraStatus === 'unavailable' ? <AlertCircle className="w-12 h-12 text-red-400" />
                : !isModelLoaded ? <Download className="w-12 h-12 text-blue-400 animate-pulse" />
                : <Camera className="w-12 h-12 text-gray-300 animate-pulse" />}
            </div>
            <p className="text-gray-300 text-lg font-medium mb-2">{msg}</p>
            <p className="text-gray-500 text-sm mb-4">{detail}</p>
            {(cameraStatus === 'unavailable' || cameraStatus === 'permission-denied') && (
              <button
                onClick={initCamera}
                className="mt-4 px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg"
              >Retry Camera Access</button>
            )}
          </div>
        </div>
      )}
      {cameraStatus === 'active' && faces
        .filter(f => f.boundingBox.x >= 0 && f.boundingBox.y >= 0 && f.boundingBox.width > 0 && f.boundingBox.height > 0 && f.boundingBox.x + f.boundingBox.width <= 100 && f.boundingBox.y + f.boundingBox.height <= 100)
        .map(face => (
          <FaceOverlay key={face.id} face={face} onClick={() => onFaceClick(face)} />
        ))}
    </div>
  );
}
