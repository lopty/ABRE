import React from 'react';
import { Download, Play, Eye, FileText, Image as ImageIcon, Video } from 'lucide-react';
import { formatFileSize, getFileIcon, downloadFile, base64ToBlob } from '../utils/fileUtils';

interface FileAttachmentProps {
  fileName: string;
  fileSize: number;
  mimeType: string;
  fileData: string;
  thumbnail?: string;
  messageType: string;
  className?: string;
}

const FileAttachment: React.FC<FileAttachmentProps> = ({
  fileName,
  fileSize,
  mimeType,
  fileData,
  thumbnail,
  messageType,
  className = ''
}) => {
  const handleDownload = () => {
    downloadFile(fileData, fileName, mimeType);
  };

  const handlePreview = () => {
    if (messageType === 'image' || messageType === 'gif') {
      const blob = base64ToBlob(fileData, mimeType);
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank');
    } else if (messageType === 'video') {
      const blob = base64ToBlob(fileData, mimeType);
      const url = URL.createObjectURL(blob);
      const video = document.createElement('video');
      video.src = url;
      video.controls = true;
      video.style.maxWidth = '100%';
      video.style.maxHeight = '80vh';
      
      const newWindow = window.open('', '_blank');
      if (newWindow) {
        newWindow.document.body.appendChild(video);
        newWindow.document.title = fileName;
      }
    }
  };

  // Render based on message type
  if (messageType === 'image' || messageType === 'gif') {
    // Ensure fileData is valid before creating image src
    if (!fileData || fileData.length < 100) {
      // Show fallback for invalid/corrupt image data
      return (
        <div className={`bg-gray-800 border-2 border-dashed border-gray-600 rounded-lg p-4 max-w-sm ${className}`}>
          <div className="flex items-center space-x-3">
            <ImageIcon className="h-8 w-8 text-gray-400" />
            <div>
              <p className="text-sm font-medium text-white">Image unavailable</p>
              <p className="text-xs text-gray-500">File may be corrupted</p>
            </div>
          </div>
        </div>
      );
    }

    const imageSrc = `data:${mimeType};base64,${fileData}`;
    
    return (
      <div className={`group relative inline-block max-w-sm ${className}`}>
        <img
          src={imageSrc}
          alt={fileName}
          className="rounded-lg max-w-full h-auto shadow-md cursor-pointer hover:opacity-90 transition-opacity"
          onClick={handlePreview}
          style={{ maxHeight: '300px', minHeight: '100px' }}
          onError={(e) => {
            // Replace broken images with a fallback
            const target = e.target as HTMLImageElement;
            target.style.display = 'none';
            const parent = target.parentElement;
            if (parent) {
              parent.innerHTML = `
                <div class="bg-gray-800 border-2 border-dashed border-gray-600 rounded-lg p-4 max-w-sm">
                  <div class="flex items-center space-x-3">
                    <svg class="h-8 w-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"></path>
                    </svg>
                    <div>
                      <p class="text-sm font-medium text-white">Image failed to load</p>
                      <p class="text-xs text-gray-500">${fileName}</p>
                    </div>
                  </div>
                </div>
              `;
            }
          }}
        />
        {messageType === 'gif' && (
          <div className="absolute top-2 left-2 bg-black/70 text-white text-xs px-2 py-1 rounded">
            GIF
          </div>
        )}
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors rounded-lg flex items-center justify-center opacity-0 group-hover:opacity-100">
          <div className="flex space-x-2">
            <button
              onClick={handlePreview}
              className="p-2 bg-white/90 hover:bg-white rounded-full shadow-lg transition-colors"
              title="Preview"
            >
              <Eye className="h-4 w-4 text-gray-700" />
            </button>
            <button
              onClick={handleDownload}
              className="p-2 bg-white/90 hover:bg-white rounded-full shadow-lg transition-colors"
              title="Download"
            >
              <Download className="h-4 w-4 text-gray-700" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (messageType === 'video') {
    const videoSrc = `data:${mimeType};base64,${fileData}`;
    return (
      <div className={`group relative inline-block max-w-sm ${className}`}>
        {thumbnail ? (
          <div className="relative">
            <img
              src={`data:image/jpeg;base64,${thumbnail}`}
              alt={fileName}
              className="rounded-lg max-w-full h-auto shadow-md cursor-pointer"
              onClick={handlePreview}
              style={{ maxHeight: '200px' }}
            />
            <div className="absolute inset-0 flex items-center justify-center">
              <button
                onClick={handlePreview}
                className="p-3 bg-black/70 hover:bg-black/80 rounded-full shadow-lg transition-colors"
              >
                <Play className="h-6 w-6 text-white" />
              </button>
            </div>
          </div>
        ) : (
          <video
            src={videoSrc}
            className="rounded-lg max-w-full h-auto shadow-md"
            controls
            style={{ maxHeight: '300px' }}
          />
        )}
        <div className="mt-2 flex items-center justify-between text-sm text-gray-400">
          <span className="truncate flex-1">{fileName}</span>
          <button
            onClick={handleDownload}
            className="ml-2 p-1 hover:bg-gray-700 rounded transition-colors"
            title="Download"
          >
            <Download className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  // Document/other file types
  return (
    <div className={`bg-gray-800 border border-gray-700 rounded-lg p-4 max-w-sm ${className}`}>
      <div className="flex items-start space-x-3">
        <div className="flex-shrink-0 text-2xl">
          {getFileIcon(mimeType)}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-white truncate">
            {fileName}
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {formatFileSize(fileSize)}
          </p>
        </div>
        <div className="flex space-x-1">
          {mimeType === 'application/pdf' && (
            <button
              onClick={handlePreview}
              className="p-1 hover:bg-gray-700 rounded transition-colors"
              title="Preview"
            >
              <Eye className="h-4 w-4 text-gray-500 dark:text-gray-400" />
            </button>
          )}
          <button
            onClick={handleDownload}
            className="p-1 hover:bg-gray-700 rounded transition-colors"
            title="Download"
          >
            <Download className="h-4 w-4 text-gray-500 dark:text-gray-400" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default FileAttachment;