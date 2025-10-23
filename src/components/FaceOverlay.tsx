import { Face } from '@/types/face';

interface FaceOverlayProps {
  face: Face;
  onClick: () => void;
}

export function FaceOverlay({ face, onClick }: FaceOverlayProps) {
  const { boundingBox, name, confidence, isKnown } = face;

  return (
    <div
      className="absolute border-2 cursor-pointer transition-all duration-200 hover:shadow-lg"
      style={{
        left: `${boundingBox.x}%`,
        top: `${boundingBox.y}%`,
        width: `${boundingBox.width}%`,
        height: `${boundingBox.height}%`,
        borderColor: isKnown ? '#10b981' : '#f59e0b',
        boxShadow: isKnown ? '0 0 20px rgba(16, 185, 129, 0.3)' : '0 0 20px rgba(245, 158, 11, 0.3)',
      }}
      onClick={onClick}
    >
      {/* Face Label */}
      <div
        className="absolute -top-8 left-0 px-2 py-1 rounded text-xs font-medium text-white shadow-lg"
        style={{
          backgroundColor: isKnown ? '#10b981' : '#f59e0b',
        }}
      >
        {name} ({Math.round(confidence * 100)}%)
      </div>
    </div>
  );
}