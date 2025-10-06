import { useEffect, useRef, useState } from 'react';
import { X, RotateCcw, RotateCw } from 'lucide-react';
import { Chart as ChartJS, BarController, LineController } from 'chart.js';
import { Chart } from 'react-chartjs-2';

ChartJS.register(BarController, LineController);

interface MonthlyData {
  month: string;
  income: number;
  expenses: number;
  cumulativeBalance: number;
}

interface FullScreenChartModalProps {
  isOpen: boolean;
  onClose: () => void;
  chartData: MonthlyData[];
  timeRange: string;
  onTimeRangeChange: (range: '3M' | '6M' | '1Y' | 'All') => void;
}

export default function FullScreenChartModal({
  isOpen,
  onClose,
  chartData,
  timeRange,
  onTimeRangeChange,
}: FullScreenChartModalProps) {
  const [isZoomed, setIsZoomed] = useState(false);
  const [scale, setScale] = useState(1);
  const [translateX, setTranslateX] = useState(0);
  const [translateY, setTranslateY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [startPos, setStartPos] = useState({ x: 0, y: 0 });
  const [isPortrait, setIsPortrait] = useState(false);
  const [isLandscapeMobile, setIsLandscapeMobile] = useState(false);
  const [showInstructions, setShowInstructions] = useState(true);
  const chartRef = useRef<ChartJS>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';

      const checkOrientation = () => {
        const portrait = window.innerHeight > window.innerWidth;
        const landscapeMobile = !portrait && window.innerWidth < 950;
        setIsPortrait(portrait);
        setIsLandscapeMobile(landscapeMobile);
      };

      checkOrientation();

      const timer = setTimeout(() => {
        setShowInstructions(false);
      }, 4000);

      const handleEscape = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          onClose();
        }
      };

      document.addEventListener('keydown', handleEscape);
      window.addEventListener('resize', checkOrientation);

      return () => {
        document.body.style.overflow = '';
        document.removeEventListener('keydown', handleEscape);
        window.removeEventListener('resize', checkOrientation);
        clearTimeout(timer);
      };
    }
  }, [isOpen, onClose]);

  const handleResetZoom = () => {
    if (chartRef.current) {
      chartRef.current.resetZoom();
      setIsZoomed(false);
    }
    setScale(1);
    setTranslateX(0);
    setTranslateY(0);
  };

  const handlePinchZoom = (e: TouchEvent) => {
    if (e.touches.length === 2) {
      e.preventDefault();

      const touch1 = e.touches[0];
      const touch2 = e.touches[1];

      const distance = Math.hypot(
        touch2.clientX - touch1.clientX,
        touch2.clientY - touch1.clientY
      );

      if (!containerRef.current?.dataset.initialDistance) {
        containerRef.current!.dataset.initialDistance = distance.toString();
        containerRef.current!.dataset.initialScale = scale.toString();
      } else {
        const initialDistance = parseFloat(containerRef.current.dataset.initialDistance);
        const initialScale = parseFloat(containerRef.current.dataset.initialScale);
        const newScale = Math.max(1, Math.min(4, initialScale * (distance / initialDistance)));
        setScale(newScale);
        setIsZoomed(newScale > 1);
      }
    }
  };

  const handleTouchEnd = () => {
    if (containerRef.current) {
      delete containerRef.current.dataset.initialDistance;
      delete containerRef.current.dataset.initialScale;
    }
    setIsDragging(false);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1 && scale > 1) {
      setIsDragging(true);
      setStartPos({
        x: e.touches[0].clientX - translateX,
        y: e.touches[0].clientY - translateY,
      });
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      handlePinchZoom(e as any);
    } else if (isDragging && e.touches.length === 1 && scale > 1) {
      const newX = e.touches[0].clientX - startPos.x;
      const newY = e.touches[0].clientY - startPos.y;
      setTranslateX(newX);
      setTranslateY(newY);
    }
  };

  useEffect(() => {
    const container = containerRef.current;
    if (container && isOpen) {
      container.addEventListener('touchmove', handlePinchZoom as any, { passive: false });
      container.addEventListener('touchend', handleTouchEnd);

      return () => {
        container.removeEventListener('touchmove', handlePinchZoom as any);
        container.removeEventListener('touchend', handleTouchEnd);
      };
    }
  }, [isOpen, scale]);

  if (!isOpen) return null;

  const data = {
    labels: chartData.map((d) => d.month),
    datasets: [
      {
        type: 'bar' as const,
        label: 'Income',
        data: chartData.map((d) => d.income),
        backgroundColor: 'rgba(34, 197, 94, 0.8)',
        borderColor: 'rgb(34, 197, 94)',
        borderWidth: 2,
        yAxisID: 'y',
      },
      {
        type: 'bar' as const,
        label: 'Expenses',
        data: chartData.map((d) => -d.expenses),
        backgroundColor: 'rgba(239, 68, 68, 0.8)',
        borderColor: 'rgb(239, 68, 68)',
        borderWidth: 2,
        yAxisID: 'y',
      },
      {
        type: 'line' as const,
        label: 'Cumulative Balance',
        data: chartData.map((d) => d.cumulativeBalance),
        borderColor: 'rgb(59, 130, 246)',
        backgroundColor: 'rgba(59, 130, 246, 0.1)',
        borderWidth: 4,
        pointRadius: 6,
        pointHoverRadius: 9,
        tension: 0.3,
        yAxisID: 'y1',
        fill: false,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    layout: {
      padding: {
        left: isLandscapeMobile ? 5 : 10,
        right: isLandscapeMobile ? 5 : 10,
        top: isLandscapeMobile ? 5 : 10,
        bottom: isLandscapeMobile ? 25 : 10,
      },
    },
    interaction: {
      mode: 'index' as const,
      intersect: false,
    },
    plugins: {
      legend: {
        display: !isLandscapeMobile,
        position: (isPortrait ? 'bottom' : 'top') as const,
        labels: {
          usePointStyle: true,
          padding: isPortrait ? 12 : (isLandscapeMobile ? 8 : 20),
          font: {
            size: isPortrait ? 8 : (isLandscapeMobile ? 7 : 10),
          },
        },
      },
      title: {
        display: false,
      },
      tooltip: {
        enabled: true,
        backgroundColor: 'rgba(0, 0, 0, 0.9)',
        titleFont: {
          size: isPortrait ? 9 : (isLandscapeMobile ? 8 : 11),
        },
        bodyFont: {
          size: isPortrait ? 8 : (isLandscapeMobile ? 7 : 10),
        },
        padding: isPortrait ? 12 : (isLandscapeMobile ? 10 : 16),
        displayColors: true,
        callbacks: {
          title: function (context: any) {
            return `${context[0].label}`;
          },
          label: function (context: any) {
            const label = context.dataset.label || '';
            const value = context.parsed.y;

            if (label === 'Expenses') {
              return `${label}: $${Math.abs(value).toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}`;
            }

            return `${label}: $${value.toLocaleString('en-US', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}`;
          },
          footer: function (context: any) {
            const dataIndex = context[0].dataIndex;
            const monthData = chartData[dataIndex];
            const netChange = monthData.income - monthData.expenses;

            return [
              '',
              `Net Change: $${netChange.toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}`,
              `Ending Balance: $${monthData.cumulativeBalance.toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}`,
            ];
          },
        },
      },
      zoom: {
        zoom: {
          wheel: {
            enabled: true,
          },
          pinch: {
            enabled: true,
          },
          mode: 'x',
          onZoomComplete: () => {
            setIsZoomed(true);
          },
        },
        pan: {
          enabled: true,
          mode: 'x',
          onPanComplete: () => {
            setIsZoomed(true);
          },
        },
        limits: {
          x: { min: 'original', max: 'original' },
        },
      },
    },
    scales: {
      x: {
        grid: {
          display: true,
          color: 'rgba(0, 0, 0, 0.05)',
        },
        ticks: {
          font: {
            size: isPortrait ? 7 : (isLandscapeMobile ? 6 : 9),
          },
          maxRotation: isPortrait ? 90 : (isLandscapeMobile ? 45 : 0),
          minRotation: isPortrait ? 45 : 0,
        },
      },
      y: {
        type: 'linear' as const,
        display: true,
        position: 'left' as const,
        title: {
          display: !isPortrait && !isLandscapeMobile,
          text: 'Income / Expenses ($)',
          font: {
            size: 10,
          },
        },
        ticks: {
          font: {
            size: isPortrait ? 7 : (isLandscapeMobile ? 6 : 9),
          },
          callback: function (value: any) {
            return '$' + Math.abs(value).toLocaleString();
          },
        },
        grid: {
          color: 'rgba(0, 0, 0, 0.05)',
        },
      },
      y1: {
        type: 'linear' as const,
        display: true,
        position: 'right' as const,
        title: {
          display: !isPortrait && !isLandscapeMobile,
          text: 'Cumulative Balance ($)',
          font: {
            size: 10,
          },
        },
        grid: {
          drawOnChartArea: false,
        },
        ticks: {
          font: {
            size: isPortrait ? 7 : (isLandscapeMobile ? 6 : 9),
          },
          callback: function (value: any) {
            return '$' + value.toLocaleString();
          },
        },
      },
    },
  };

  return (
    <div className="fixed inset-0 z-50 bg-white flex flex-col overflow-hidden" style={{ height: '100vh', width: '100vw' }}>
      {!isLandscapeMobile && (
        <div className="flex items-center justify-between p-3 md:p-4 bg-white border-b border-gray-200">
          <h2 className="text-base md:text-lg font-semibold text-gray-900">Financial Overview</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition text-gray-700"
            aria-label="Close full screen"
          >
            <X className="h-5 w-5 md:h-6 md:w-6" />
          </button>
        </div>
      )}

      <div className={`flex-1 overflow-hidden relative ${
        isLandscapeMobile ? 'p-0 bg-white' : 'p-2 md:p-4 bg-gray-50'
      }`}>
        <div className="h-full flex flex-col">
          {isPortrait && (
            <div className="bg-gradient-to-r from-primary-50 to-primary-100 border border-primary-200 rounded-lg p-3 mb-3 text-center animate-pulse">
              <div className="flex items-center justify-center gap-2 text-primary-700">
                <RotateCw className="h-5 w-5" />
                <p className="text-sm font-medium">
                  Rotate your device to landscape for the best experience
                </p>
              </div>
            </div>
          )}
          {!isLandscapeMobile && (
            <div className="flex flex-col sm:flex-row items-center justify-center gap-2 mb-3 md:mb-4">
            <div className="flex rounded-lg border border-gray-300 overflow-hidden bg-white shadow-sm">
              <button
                onClick={() => onTimeRangeChange('3M')}
                className={`px-3 py-1.5 md:px-4 md:py-2 text-xs md:text-sm font-medium transition ${
                  timeRange === '3M'
                    ? 'bg-primary-600 text-white'
                    : 'text-gray-700 hover:bg-gray-50'
                }`}
              >
                3M
              </button>
              <button
                onClick={() => onTimeRangeChange('6M')}
                className={`px-3 py-1.5 md:px-4 md:py-2 text-xs md:text-sm font-medium border-l border-gray-300 transition ${
                  timeRange === '6M'
                    ? 'bg-primary-600 text-white'
                    : 'text-gray-700 hover:bg-gray-50'
                }`}
              >
                6M
              </button>
              <button
                onClick={() => onTimeRangeChange('1Y')}
                className={`px-3 py-1.5 md:px-4 md:py-2 text-xs md:text-sm font-medium border-l border-gray-300 transition ${
                  timeRange === '1Y'
                    ? 'bg-primary-600 text-white'
                    : 'text-gray-700 hover:bg-gray-50'
                }`}
              >
                1Y
              </button>
              <button
                onClick={() => onTimeRangeChange('All')}
                className={`px-3 py-1.5 md:px-4 md:py-2 text-xs md:text-sm font-medium border-l border-gray-300 transition ${
                  timeRange === 'All'
                    ? 'bg-primary-600 text-white'
                    : 'text-gray-700 hover:bg-gray-50'
                }`}
              >
                All
              </button>
            </div>
              {isZoomed && (
                <button
                  onClick={handleResetZoom}
                  className="inline-flex items-center gap-1 md:gap-2 px-3 py-1.5 md:px-4 md:py-2 bg-white hover:bg-gray-50 border border-gray-300 text-gray-700 text-xs md:text-sm font-medium rounded-lg shadow-sm transition"
                  title="Reset Zoom"
                >
                  <RotateCcw className="h-3.5 w-3.5 md:h-4 md:w-4" />
                  <span className="hidden sm:inline">Reset</span>
                </button>
              )}
            </div>
          )}

          <div
            ref={containerRef}
            className={`flex-1 relative overflow-hidden touch-none h-full w-full ${
              isLandscapeMobile ? 'pb-6' : ''
            }`}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={() => setIsDragging(false)}
          >
            <div
              style={{
                transform: `scale(${scale}) translate(${translateX / scale}px, ${translateY / scale}px)`,
                transformOrigin: 'center center',
                transition: isDragging ? 'none' : 'transform 0.2s ease-out',
                width: '100%',
                height: '100%',
              }}
            >
              <Chart ref={chartRef} type="bar" data={data} options={options} />
            </div>
          </div>

          {showInstructions && !isLandscapeMobile && (
            <div className="text-center mt-2 md:mt-4">
              <p className="text-xs md:text-sm text-gray-600">
                Pinch to zoom • Drag to pan{!isPortrait && ' • Scroll wheel to zoom'}
              </p>
            </div>
          )}

          {isLandscapeMobile && (
            <>
              <button
                onClick={onClose}
                className="absolute top-1 right-1 z-20 p-1.5 bg-white/90 hover:bg-white backdrop-blur-sm rounded-full shadow-lg border border-gray-200 transition text-gray-700"
                aria-label="Close full screen"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="absolute top-1 left-1 z-20 flex items-center gap-1.5">
                <div className="flex rounded-md border border-gray-300 overflow-hidden bg-white/90 backdrop-blur-sm shadow-lg">
                  <button
                    onClick={() => onTimeRangeChange('3M')}
                    className={`px-2.5 py-1 text-[7px] font-medium transition ${
                      timeRange === '3M'
                        ? 'bg-primary-600 text-white'
                        : 'text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    3M
                  </button>
                  <button
                    onClick={() => onTimeRangeChange('6M')}
                    className={`px-2.5 py-1 text-[10px] font-medium border-l border-gray-300 transition ${
                      timeRange === '6M'
                        ? 'bg-primary-600 text-white'
                        : 'text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    6M
                  </button>
                  <button
                    onClick={() => onTimeRangeChange('1Y')}
                    className={`px-2.5 py-1 text-[10px] font-medium border-l border-gray-300 transition ${
                      timeRange === '1Y'
                        ? 'bg-primary-600 text-white'
                        : 'text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    1Y
                  </button>
                  <button
                    onClick={() => onTimeRangeChange('All')}
                    className={`px-2.5 py-1 text-[10px] font-medium border-l border-gray-300 transition ${
                      timeRange === 'All'
                        ? 'bg-primary-600 text-white'
                        : 'text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    All
                  </button>
                </div>

                {isZoomed && (
                  <button
                    onClick={handleResetZoom}
                    className="inline-flex items-center gap-1 px-2 py-1 bg-white/90 hover:bg-white backdrop-blur-sm border border-gray-300 text-gray-700 text-[7px] font-medium rounded-md shadow-lg transition"
                    title="Reset Zoom"
                  >
                    <RotateCcw className="h-3 w-3" />
                  </button>
                )}
              </div>

              <div className="absolute bottom-1.5 left-1/2 transform -translate-x-1/2 z-10 pointer-events-none">
                <div className="bg-white/95 backdrop-blur-sm rounded-full px-3 py-1 shadow-lg border border-gray-200">
                  <div className="flex items-center gap-2">
                    <div className="flex gap-1 items-center">
                      <div className="w-2 h-2 rounded-full bg-green-500"></div>
                      <span className="text-[6px] text-gray-700 font-medium">Income</span>
                    </div>
                    <div className="w-px h-3 bg-gray-300"></div>
                    <div className="flex gap-1 items-center">
                      <div className="w-2 h-2 rounded-full bg-red-500"></div>
                      <span className="text-[6px] text-gray-700 font-medium">Expenses</span>
                    </div>
                    <div className="w-px h-3 bg-gray-300"></div>
                    <div className="flex gap-1 items-center">
                      <div className="w-2 h-2 rounded-full border-2 border-blue-500 bg-white"></div>
                      <span className="text-[6px] text-gray-700 font-medium">Balance</span>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
