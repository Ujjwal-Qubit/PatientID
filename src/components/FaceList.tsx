
//
import { Face } from '@/types/face';
// import { FaceCard } from './FaceCard';
import { ScrollArea } from '@/components/ui/scroll-area';




interface FaceListProps {
  faces: Face[];
  onFaceClick: (face: Face) => void;
  onDeleteFace?: (faceId: string) => void;
  cameras: MediaDeviceInfo[];
  selectedCameraId: string;
  onCameraChange: (deviceId: string) => void;
}
export function FaceList({ faces, onFaceClick, cameras, selectedCameraId, onCameraChange }: FaceListProps) {
  // Remove duplicate faces by ID (shouldn't be needed, but just in case)
  const uniqueFaces = Array.from(new Map(faces.map(f => [f.id, f])).values());
  const knownFaces = uniqueFaces.filter((face: any) => face.isKnown);
  // Debug: log all face IDs
  console.log('Rendering faces:', uniqueFaces.map(f => f.id));
  // Make right panel white with a subtle gray border in light mode
  return (
    <div className="h-full bg-white border-l border-gray-200 flex flex-col dark:bg-card dark:border-border">
      <div className="p-4 border-b border-border">
        <h2 className="text-lg font-semibold">Detected Faces</h2>
        <p className="text-sm text-muted-foreground">
          {uniqueFaces.length} total • {knownFaces.length} known
        </p>
      </div>
      <ScrollArea className="flex-1">
        <div className="p-4">
          <div className="grid grid-cols-2 gap-4">
            {uniqueFaces.map((face) => (
              <div key={face.id} className="relative flex flex-col items-center bg-muted rounded-lg overflow-hidden shadow hover:shadow-lg transition-all">
                {/* Delete button moved to FaceModal */}
                <button
                  className="flex flex-col items-center w-full focus:outline-none bg-white border border-black hover:bg-gray-100 transition dark:bg-card dark:border-white"
                  onClick={() => onFaceClick(face)}
                  tabIndex={0}
                  aria-label={`Open details for ${face.name}`}
                >
                  <img
                    src={face.image}
                    alt={face.name}
                    className="w-full aspect-[4/5] object-cover bg-gray-200"
                    style={{ minHeight: 0, minWidth: 0 }}
                  />
                  <div className="w-full bg-card text-center py-2 border-t border-border">
                    <span className="text-sm font-medium text-foreground truncate block">{face.name}</span>
                  </div>
                </button>
              </div>
            ))}
          </div>
          {uniqueFaces.length === 0 && (
            <div className="text-center py-8">
              <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.982 18.725A7.488 7.488 0 0012 15.75a7.488 7.488 0 00-5.982 2.975m11.963 0a9 9 0 10-11.963 0m11.963 0A8.966 8.966 0 0112 21a8.966 8.966 0 01-5.982-2.275M15 9.75a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </div>
              <p className="text-muted-foreground">No faces detected</p>
            </div>
          )}
        </div>
      </ScrollArea>
      {/* Camera selection dropdown at the bottom */}
      <div className="p-4 border-t border-border mt-auto">
        <label className="block text-xs font-medium text-muted-foreground mb-1">Select Camera</label>
        <select
          className="w-full p-2 rounded border bg-background text-foreground"
          value={selectedCameraId}
          onChange={e => onCameraChange(e.target.value)}
        >
          {cameras.map(cam => (
            <option key={cam.deviceId} value={cam.deviceId}>{cam.label || `Camera ${cam.deviceId}`}</option>
          ))}
        </select>
      </div>
    </div>
  );
}

