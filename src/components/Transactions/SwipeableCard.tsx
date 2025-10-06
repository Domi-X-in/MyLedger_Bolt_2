import React, { useRef, useState, useEffect } from 'react';
import { CreditCard as EditIcon, Trash2, Clock } from 'lucide-react';

interface SwipeableCardProps {
  children: React.ReactNode;
  onEdit: () => void;
  onDelete: () => void;
  onViewHistory: () => void;
}

export default function SwipeableCard({ children, onEdit, onDelete, onViewHistory }: SwipeableCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [touchCurrent, setTouchCurrent] = useState<number | null>(null);
  const [isSwiping, setIsSwiping] = useState(false);
  const [swipeDirection, setSwipeDirection] = useState<'left' | 'right' | null>(null);

  const swipeThreshold = 80;
  const editThreshold = 120;
  const deleteThreshold = 120;
  const historyThreshold = 60;

  const offset = touchStart !== null && touchCurrent !== null ? touchCurrent - touchStart : 0;

  useEffect(() => {
    if (!isSwiping && offset !== 0) {
      const timer = setTimeout(() => {
        setTouchStart(null);
        setTouchCurrent(null);
        setSwipeDirection(null);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [isSwiping, offset]);

  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStart(e.touches[0].clientX);
    setIsSwiping(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStart === null) return;
    const current = e.touches[0].clientX;
    setTouchCurrent(current);

    const delta = current - touchStart;
    if (Math.abs(delta) > 10) {
      setSwipeDirection(delta > 0 ? 'right' : 'left');
    }
  };

  const handleTouchEnd = () => {
    setIsSwiping(false);

    if (touchStart !== null && touchCurrent !== null) {
      const delta = touchCurrent - touchStart;

      if (delta < -deleteThreshold) {
        onDelete();
      } else if (delta > editThreshold) {
        onEdit();
      } else if (delta > historyThreshold && delta < editThreshold) {
        onViewHistory();
      }
    }

    setTimeout(() => {
      setTouchStart(null);
      setTouchCurrent(null);
      setSwipeDirection(null);
    }, 300);
  };

  const clampedOffset = Math.max(-150, Math.min(150, offset));
  const showActions = Math.abs(clampedOffset) > swipeThreshold;

  const getSwipeColor = () => {
    if (swipeDirection === 'left') return 'bg-red-500';
    if (Math.abs(offset) > editThreshold) return 'bg-blue-500';
    return 'bg-purple-500';
  };

  const getSwipeLabel = () => {
    if (swipeDirection === 'left') return 'Delete';
    if (Math.abs(offset) > editThreshold) return 'Edit';
    return 'History';
  };

  return (
    <div className="relative overflow-hidden rounded-lg">
      <div
        className={`absolute inset-0 flex items-center justify-between px-6 ${getSwipeColor()}`}
      >
        <div className="flex items-center gap-3 text-white">
          <Clock className="h-5 w-5" />
          <span className="text-sm font-medium">History</span>
          <div className="w-px h-6 bg-white bg-opacity-30 mx-2"></div>
          <EditIcon className="h-5 w-5" />
          <span className="text-sm font-medium">Edit</span>
        </div>
        <div className="flex items-center gap-2 text-white">
          <span className="text-sm font-medium">Delete</span>
          <Trash2 className="h-5 w-5" />
        </div>
      </div>

      <div
        ref={cardRef}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        style={{
          transform: `translateX(${clampedOffset}px)`,
          transition: isSwiping ? 'none' : 'transform 0.3s ease-out',
        }}
        className="relative bg-white"
      >
        {children}
      </div>

      {showActions && (
        <div className={`absolute inset-y-0 ${swipeDirection === 'left' ? 'right-0 pr-4' : 'left-0 pl-4'} flex items-center`}>
          <button
            onClick={() => {
              if (swipeDirection === 'left') {
                onDelete();
              } else if (Math.abs(offset) > editThreshold) {
                onEdit();
              } else {
                onViewHistory();
              }
            }}
            className="px-4 py-2 text-xs font-semibold text-white bg-white bg-opacity-20 rounded-lg backdrop-blur-sm"
          >
            {swipeDirection === 'left' ? 'Delete' : getSwipeLabel()}
          </button>
        </div>
      )}
    </div>
  );
}
