import { useEffect, useState, useCallback, useRef } from 'react';

export function useCameraDevices() {
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  // Use 'none' as default for clarity and to avoid permission issues
  const [selectedCameraId, setSelectedCameraId] = useState<string>('none');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [permissionRequested, setPermissionRequested] = useState(false);
  const permissionRequestedOnce = useRef(false);

  const requestCameraPermission = useCallback(async (deviceId?: string) => {
    console.log('requestCameraPermission called with deviceId:', deviceId);
    // Skip requesting permission if deviceId is 'none' or 'external'
    if (deviceId === 'none' || deviceId === 'external') {
      setCameraError(null);
      setPermissionRequested(true);
      return;
    }
    setCameraError(null);
    setPermissionRequested(true);
    try {
      if (!permissionRequestedOnce.current) {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        stream.getTracks().forEach(track => track.stop());
        permissionRequestedOnce.current = true;

        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoInputs = devices.filter(device => device.kind === 'videoinput');
        setCameras([
          {
            deviceId: 'none',
            label: 'Disable Camera',
            kind: 'videoinput',
            groupId: '',
            toJSON: () => ({ deviceId: 'none', label: 'Disable Camera', kind: 'videoinput', groupId: '' })
          } as MediaDeviceInfo,
          ...videoInputs,
          {
            deviceId: 'external',
            label: 'External Stream (WHEP)',
            kind: 'videoinput',
            groupId: '',
            toJSON: () => ({ deviceId: 'external', label: 'External Stream (MJPEG)', kind: 'videoinput', groupId: '' })
          } as MediaDeviceInfo,
        ]);

        if (videoInputs.length > 0 && !selectedCameraId) {
          setSelectedCameraId(videoInputs[0].deviceId);
          console.log('setSelectedCameraId called in requestCameraPermission:', videoInputs[0].deviceId);
        }
        if (videoInputs.length === 0) {
          setCameraError('No cameras found. Please connect a camera and reload.');
        }
      } else if (deviceId && deviceId !== 'none' && deviceId !== 'external') {
        await navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: deviceId } } });
      }
    } catch (err: any) {
      setCameraError('Camera access denied or unavailable. Please check browser permissions and reload.');
      console.error('Camera access error:', err);
    }
  }, [selectedCameraId]);

  useEffect(() => {
    if (!permissionRequested || !permissionRequestedOnce.current) return;
    let cancelled = false;

    async function enumerate() {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoInputs = devices.filter(device => device.kind === 'videoinput');
        if (cancelled) return;

        setCameras([
          {
            deviceId: 'none',
            label: 'Disable Camera',
            kind: 'videoinput',
            groupId: '',
            toJSON: () => ({ deviceId: 'none', label: 'Disable Camera', kind: 'videoinput', groupId: '' })
          } as MediaDeviceInfo,
          ...videoInputs,
          {
            deviceId: 'external',
            label: 'External Stream (WHEP)',
            kind: 'videoinput',
            groupId: '',
            toJSON: () => ({ deviceId: 'external', label: 'External Stream (MJPEG)', kind: 'videoinput', groupId: '' })
          } as MediaDeviceInfo,
        ]);

        if (videoInputs.length > 0 && !selectedCameraId) {
          setSelectedCameraId(videoInputs[0].deviceId);
          console.log('setSelectedCameraId called in requestCameraPermission:', videoInputs[0].deviceId);
        }
        if (videoInputs.length === 0) {
          setCameraError('No cameras found. Please connect a camera and reload.');
        }
      } catch (err) {
        if (cancelled) return;
        setCameraError('Failed to enumerate camera devices.');
        setCameras([
          {
            deviceId: 'none',
            label: 'Disable Camera',
            kind: 'videoinput',
            groupId: '',
            toJSON: () => ({ deviceId: 'none', label: 'Disable Camera', kind: 'videoinput', groupId: '' })
          } as MediaDeviceInfo
        ]);
        console.error('Device enumeration error:', err);
      }
    }

    enumerate();
    return () => { cancelled = true; };
  }, [permissionRequested, selectedCameraId]);

  return { cameras, selectedCameraId, setSelectedCameraId, cameraError, permissionRequested, requestCameraPermission };
}
