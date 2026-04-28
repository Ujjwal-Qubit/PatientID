import { Face } from '@/types/face';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { User } from 'lucide-react';

interface FaceCardProps {
  face: Face;
  onClick: () => void;
}

export function FaceCard({ face, onClick }: FaceCardProps) {
  const { name, confidence, image, lastSeen, isKnown } = face;

  return (
    <Card 
      className="cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105"
      onClick={onClick}
    >
      <CardContent className="p-3">
        <div className="flex items-center space-x-3">
          <Avatar className="w-12 h-12">
            <AvatarImage src={image} alt={name} />
            <AvatarFallback>
              <User className="w-6 h-6" />
            </AvatarFallback>
          </Avatar>
          
          <div className="flex-1 min-w-0">
            <div className="flex items-center space-x-2 mb-1">
              <p className="font-medium text-sm truncate">{name}</p>
              <Badge 
                variant={isKnown ? "default" : "secondary"}
                className="text-xs"
              >
                {Math.round(confidence * 100)}%
              </Badge>
            </div>
            
            <p className="text-xs text-muted-foreground">
              Last seen: {lastSeen.toLocaleTimeString()}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}