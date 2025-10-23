import { useState, useEffect } from 'react';
import { Face, FaceFormData } from '@/types/face';
import { useCameraDevices } from '@/hooks/useCameraDevices';
import { ThemeProvider } from '@/components/ThemeProvider';
import { Header } from '@/components/Header';
import { CameraFeed } from '@/components/CameraFeed';
import { FaceList } from '@/components/FaceList';
import { FaceModal } from '@/components/FaceModal';
import VideoStreamPlayer from './components/VideoStreamPlayer';
import { saveFaceToBackend, deleteFaceFromBackend, fetchKnownFaces } from '@/lib/api/faceService';
import { debounce } from '@/lib/utils';

// import { X } from 'lucide-react';

function App() {
  const [faces, setFaces] = useState<Face[]>([]);
  const [selectedFace, setSelectedFace] = useState<Face | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [knownFaces, setKnownFaces] = useState<Face[]>([]);
  const [externalStreamUrl, setExternalStreamUrl] = useState('http://192.168.168.232:8889/dxp/whep');
  const [lastPermissionCameraId] = useState<string>('');
  const { cameras, selectedCameraId, setSelectedCameraId, cameraError, permissionRequested, requestCameraPermission } = useCameraDevices();

  // Fetch known faces from backend on mount
  useEffect(() => {
    fetchKnownFaces().then(setKnownFaces);
  }, []);

  // Only request camera permission if not already granted for this camera
  useEffect(() => {
    if (selectedCameraId === 'none' || selectedCameraId === 'external') return;
    if (lastPermissionCameraId !== selectedCameraId) {
      requestCameraPermission(selectedCameraId);
    }
  }, [selectedCameraId, lastPermissionCameraId, requestCameraPermission]);

  // Descriptor-based face matching and confidence threshold
  const CONFIDENCE_THRESHOLD = 0.7;
  const euclid = (a: number[], b: number[]) => a.reduce((sum, val, i) => sum + (val - b[i]) ** 2, 0) ** 0.5;
  const matchFace = (descriptor: number[] | undefined) => {
    if (!descriptor) return null;
    let bestMatch: Face | null = null;
    let minDist = Infinity;
    for (const known of knownFaces) {
      if (!known.descriptor) continue;
      const dist = euclid(descriptor, known.descriptor);
      if (dist < minDist) {
        minDist = dist;
        bestMatch = known;
      }
    }
    return minDist < CONFIDENCE_THRESHOLD ? bestMatch : null;
  };

  // Merge detected faces with known faces, prevent flicker
  const handleFacesUpdate = (detectedFaces: Face[]) => {
    const filtered = detectedFaces.filter(f => (f.confidence ?? 1) >= CONFIDENCE_THRESHOLD);
    const merged = filtered.map(face => {
      const match = matchFace(face.descriptor);
      return match
        ? { ...face, id: match.id, name: match.name, isKnown: true }
        : face;
    });
    setFaces(prev => {
      // Only update changed faces, keep others
      const prevMap = new Map(prev.map(f => [f.id, f]));
      return merged.map(f => prevMap.get(f.id) ? { ...prevMap.get(f.id), ...f } : f);
    });
  };

  // Debounced modal open
  const openModalDebounced = debounce((face: Face) => {
    setSelectedFace(face);
    setIsModalOpen(true);
  }, 300);

  const handleFaceClick = (face: Face) => {
    if (!isModalOpen) openModalDebounced(face);
  };

  // Persist face data to backend
  const handleDeleteFace = async (faceId: string) => {
    await deleteFaceFromBackend(faceId);
    setFaces(prev => prev.map(f =>
      f.id === faceId
        ? { ...f, name: '', notes: '', isKnown: false }
        : f
    ));
    setKnownFaces(prev => prev.filter(f => f.id !== faceId));
  };

  const handleSaveFace = async (faceId: string, data: FaceFormData) => {
    await saveFaceToBackend(faceId, data);
    setFaces(prevFaces =>
      prevFaces.map(face =>
        face.id === faceId
          ? {
              ...face,
              name: data.fullName,
              notes: data.notes,
              isKnown: data.fullName.trim() !== '',
            }
          : face
      )
    );
    // Optionally update knownFaces
    setKnownFaces(prev => {
      const idx = prev.findIndex(f => f.id === faceId);
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = { ...updated[idx], name: data.fullName, notes: data.notes, isKnown: data.fullName.trim() !== '' };
        return updated;
      } else {
        // Find the face in faces[] to get all required properties
        const fullFace = faces.find(f => f.id === faceId);
        if (fullFace) {
          return [...prev, { ...fullFace, name: data.fullName, notes: data.notes, isKnown: true }];
        } else {
          // Fallback: create a blank Face with required properties
          return [...prev, {
            id: faceId,
            name: data.fullName,
            notes: data.notes,
            isKnown: true,
            confidence: 1,
            boundingBox: { x: 0, y: 0, width: 0, height: 0 },
            image: '',
            lastSeen: new Date(),
            descriptor: undefined
          }];
        }
      }
    });
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedFace(null);
  };

  console.log('Rendering CameraFeed with selectedCameraId:', selectedCameraId);

  return (
    <ThemeProvider>
      <div className="h-screen bg-background text-foreground flex flex-col overflow-hidden">
        <Header />
        <div className="flex-1 flex min-h-0">
          {/* Camera Feed Panel - Fixed 70% width */}
          <div className="w-[70%] p-6 min-h-0 flex-shrink-0">
            {!permissionRequested ? (
              <div className="w-full h-full flex flex-col items-center justify-center bg-gray-900 rounded-xl">
              <div className="text-center text-gray-200">
                <svg className="mx-auto mb-4 w-12 h-12 opacity-60" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M21 12c0 4.97-4.03 9-9 9s-9-4.03-9-9 4.03-9 9-9 9 4.03 9 9z" /></svg>
                <div className="text-lg font-semibold mb-2">Camera Access Needed</div>
                <div className="text-sm mb-4">Click below to enable camera and list available devices.</div>
                <button
                  className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors duration-200"
                  onClick={() => requestCameraPermission()}
                >
                  Enable Camera
                </button>
              </div>
              </div>
            ) : cameraError ? (
              <div className="w-full h-full flex items-center justify-center bg-red-900/80 rounded-xl">
                <div className="text-center text-red-200">
                  <svg className="mx-auto mb-4 w-12 h-12 opacity-60" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M21 12c0 4.97-4.03 9-9 9s-9-4.03-9-9 4.03-9 9-9 9 4.03 9 9z" /></svg>
                  <div className="text-lg font-semibold">Camera Error</div>
                  <div className="text-sm mt-2">{cameraError}</div>
                  <button
                    className="mt-4 px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors duration-200"
                    onClick={() => requestCameraPermission()}
                  >
                    Retry Camera Access
                  </button>
                </div>
              </div>
            ) : selectedCameraId === 'none' ? (
              <div className="w-full h-full flex items-center justify-center bg-gray-900 rounded-xl">
                <div className="text-center text-gray-400">
                  <svg className="mx-auto mb-4 w-12 h-12 opacity-40" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A2 2 0 0020 6.382V5a2 2 0 00-2-2H6a2 2 0 00-2 2v1.382a2 2 0 00.447 1.342L9 10m6 0v4a2 2 0 01-2 2H7a2 2 0 01-2-2v-4m11 0l-1.447 2.724A2 2 0 0115 14v-4z" /></svg>
                  <div className="text-lg font-semibold">Camera Disabled</div>
                  <div className="text-sm">Select a camera to resume detection.</div>
                </div>
              </div>
            ) : selectedCameraId === 'external' ? (
              <div className="w-full h-full flex flex-col items-center justify-center bg-gray-900 rounded-xl">
                <div className="text-center text-blue-300">
                  <svg
                    className="mx-auto mb-4 w-12 h-12 opacity-60"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 9v2m0 4h.01M21 12c0 4.97-4.03 9-9 9s-9-4.03-9-9 4.03-9 9-9 9 4.03 9 9z"
                    />
                  </svg>
                  <div className="text-lg font-semibold">External Stream (WHEP)</div>
                  <div className="text-sm">
                    Connecting to external stream...<br/>
                    If nothing appears, check your stream URL and network.
                  </div>
                  <input
                    type="text"
                    className="mt-4 px-4 py-2 rounded bg-gray-800 text-blue-200 w-full max-w-md"
                    value={externalStreamUrl}
                    onChange={e => setExternalStreamUrl(e.target.value)}
                    placeholder="Enter external stream URL"
                  />
                </div>
                <div className="mt-4 w-full">
                  <VideoStreamPlayer
                  streamUrl={externalStreamUrl}
                  onFacesUpdate={handleFacesUpdate}
                  />
                </div>
              </div>
            ) : (
              <CameraFeed
                selectedCameraId={selectedCameraId}
                onFaceClick={handleFaceClick}
                onFacesUpdate={handleFacesUpdate}
                externalStreamUrl={externalStreamUrl}
              />
            )}
          </div>
          {/* Face List Panel - Fixed 30% width */}
          <div className="w-[30%] flex-shrink-0">
            <FaceList
              faces={faces}
              onFaceClick={handleFaceClick}
              onDeleteFace={handleDeleteFace}
              cameras={cameras}
              selectedCameraId={selectedCameraId}
              onCameraChange={(id) => {
                setSelectedCameraId(id);
                if (id !== 'none' && id !== 'external') {
                  requestCameraPermission(id);
                }
              }}
            />
          </div>
        </div>
        
        <FaceModal
          face={selectedFace}
          isOpen={isModalOpen}
          onClose={handleCloseModal}
          onSave={handleSaveFace}
          onDelete={handleDeleteFace}
        />
      </div>
    </ThemeProvider>
  );
}

export default App;