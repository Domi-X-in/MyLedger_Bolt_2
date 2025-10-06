import { FileDown, Upload, Download, X } from 'lucide-react';
import { useEffect } from 'react';

interface ActionMenuProps {
  isOpen: boolean;
  onClose: () => void;
  onDownloadTemplate: () => void;
  onImport: () => void;
  onExport: () => void;
}

export default function ActionMenu({
  isOpen,
  onClose,
  onDownloadTemplate,
  onImport,
  onExport,
}: ActionMenuProps) {
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleAction = (action: () => void) => {
    action();
    onClose();
  };

  return (
    <>
      <div
        className="fixed inset-0 bg-black bg-opacity-40 z-40 md:hidden"
        onClick={onClose}
      />
      <div
        className={`fixed bottom-0 left-0 right-0 bg-white rounded-t-2xl shadow-2xl z-50 md:hidden transition-transform duration-300 ${
          isOpen ? 'translate-y-0' : 'translate-y-full'
        }`}
      >
        <div className="p-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-gray-900">Actions</h3>
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-100 rounded-full transition"
            >
              <X className="h-5 w-5 text-gray-500" />
            </button>
          </div>

          <div className="space-y-2">
            <button
              onClick={() => handleAction(onDownloadTemplate)}
              className="w-full flex items-center gap-3 px-4 py-3 text-left text-sm font-medium text-gray-700 hover:bg-gray-50 rounded-lg transition"
            >
              <FileDown className="h-5 w-5 text-gray-500" />
              Download Template
            </button>

            <button
              onClick={() => handleAction(onImport)}
              className="w-full flex items-center gap-3 px-4 py-3 text-left text-sm font-medium text-gray-700 hover:bg-gray-50 rounded-lg transition"
            >
              <Upload className="h-5 w-5 text-gray-500" />
              Import CSV
            </button>

            <button
              onClick={() => handleAction(onExport)}
              className="w-full flex items-center gap-3 px-4 py-3 text-left text-sm font-medium text-gray-700 hover:bg-gray-50 rounded-lg transition"
            >
              <Download className="h-5 w-5 text-gray-500" />
              Export CSV
            </button>
          </div>

          <button
            onClick={onClose}
            className="w-full mt-4 px-4 py-3 text-sm font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition"
          >
            Cancel
          </button>
        </div>
        <div className="h-safe-area-inset-bottom" />
      </div>
    </>
  );
}
