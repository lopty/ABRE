import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import toast from 'react-hot-toast';
import { 
  Bold, 
  Italic, 
  Underline, 
  Image, 
  Link, 
  AlignLeft, 
  AlignCenter, 
  AlignRight,
  List,
  ListOrdered,
  Type,
  Upload,
  X,
  RotateCcw
} from 'lucide-react';

interface GmailLikeEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  className?: string;
}

interface ResizeHandle {
  imageId: string;
  isResizing: boolean;
  startX: number;
  startY: number;
  startWidth: number;
  startHeight: number;
}

export default function GmailLikeEditor({ value, onChange, placeholder = "Compose your email...", className }: GmailLikeEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [resizeHandle, setResizeHandle] = useState<ResizeHandle | null>(null);

  // Initialize editor content
  useEffect(() => {
    if (editorRef.current && value !== editorRef.current.innerHTML) {
      editorRef.current.innerHTML = value;
    }
  }, [value]);

  // Handle content changes
  const handleContentChange = useCallback(() => {
    if (editorRef.current) {
      const html = editorRef.current.innerHTML;
      onChange(html);
    }
  }, [onChange]);

  // Format text commands
  const executeCommand = (command: string, value?: string) => {
    document.execCommand(command, false, value);
    handleContentChange();
    editorRef.current?.focus();
  };

  // Handle image upload — uploads to server and returns a stable public HTTPS URL (Mailchimp-style)
  const uploadImage = async (file: File): Promise<string> => {
    if (file.size > 10 * 1048576) {
      throw new Error('File size exceeds 10MB limit');
    }
    if (!file.type.startsWith('image/')) {
      throw new Error('Please select an image file');
    }
    setIsUploading(true);
    try {
      // Read file as base64 data URL
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(new Error('Failed to read image file'));
        reader.readAsDataURL(file);
      });
      // Upload to server — get back a hosted public URL
      const token = localStorage.getItem('token');
      const response = await fetch('/api/crm/email-images/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ fileData: dataUrl, fileName: file.name, contentType: file.type }),
      });
      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.message || 'Upload failed');
      }
      const { url } = await response.json();
      return url;
    } finally {
      setIsUploading(false);
    }
  };

  // Handle file selection
  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const imageUrl = await uploadImage(file);
      await insertImage(imageUrl);
    } catch (error: any) {
      toast.error(error.message || 'Failed to upload image');
    }

    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Convert object path to public URL for email
  const getPublicImageUrl = async (objectPath: string): Promise<string> => {
    try {
      const response = await fetch('/api/admin/email-images/public-url', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-key': 'replit123admin'
        },
        body: JSON.stringify({ objectPath })
      });

      if (!response.ok) {
        throw new Error('Failed to get public URL');
      }

      const { publicUrl } = await response.json();
      return publicUrl;
    } catch (error) {
      console.error('Error getting public URL:', error);
      return objectPath; // Fallback to original path
    }
  };

  // Insert image at cursor position
  const insertImage = async (url: string) => {
    const imageId = `img_${Date.now()}`;
    
    // If this is an object path, convert it to a public URL for email compatibility
    let finalUrl = url;
    if (url.startsWith('/objects/')) {
      finalUrl = await getPublicImageUrl(url);
    }
    
    const imgHtml = `<img 
      id="${imageId}" 
      src="${finalUrl}" 
      style="max-width: 100%; height: auto; cursor: pointer; border: 2px solid transparent; display: block; margin: 10px 0;" 
      data-resizable="true"
      data-object-path="${url}"
      onclick="this.style.border = this.style.border === '2px solid #007bff' ? '2px solid transparent' : '2px solid #007bff'"
    />`;
    
    document.execCommand('insertHTML', false, imgHtml);
    handleContentChange();
    addImageResizeHandlers(imageId);
  };

  // Add resize handles to images
  const addImageResizeHandlers = (imageId: string) => {
    setTimeout(() => {
      const img = document.getElementById(imageId) as HTMLImageElement;
      if (img) {
        img.addEventListener('click', (e) => {
          e.stopPropagation();
          selectImage(img);
        });
      }
    }, 100);
  };

  // Select image and show resize handles
  const selectImage = (img: HTMLImageElement) => {
    // Remove selection from other images
    const allImages = editorRef.current?.querySelectorAll('img[data-resizable]');
    allImages?.forEach((image) => {
      (image as HTMLImageElement).style.border = '2px solid transparent';
    });

    // Select current image
    img.style.border = '2px solid #007bff';
    img.style.position = 'relative';
  };

  // Handle image paste from clipboard
  const handlePaste = async (event: ClipboardEvent) => {
    const items = event.clipboardData?.items;
    if (!items) return;

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.startsWith('image/')) {
        event.preventDefault();
        const file = item.getAsFile();
        if (file) {
          try {
            const imageUrl = await uploadImage(file);
            await insertImage(imageUrl);
          } catch (error: any) {
            toast.error(error.message || 'Failed to paste image');
          }
        }
        break;
      }
    }
  };

  // Set up paste listener
  useEffect(() => {
    const editor = editorRef.current;
    if (editor) {
      editor.addEventListener('paste', handlePaste);
      return () => editor.removeEventListener('paste', handlePaste);
    }
  }, []);

  // Handle key commands
  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey) {
      switch (event.key) {
        case 'b':
          event.preventDefault();
          executeCommand('bold');
          break;
        case 'i':
          event.preventDefault();
          executeCommand('italic');
          break;
        case 'u':
          event.preventDefault();
          executeCommand('underline');
          break;
      }
    }
  };

  // Add link
  const addLink = () => {
    const url = prompt('Enter URL:');
    if (url) {
      executeCommand('createLink', url);
    }
  };

  return (
    <Card className={`border border-gray-600 ${className}`}>
      <CardContent className="p-0">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-1 p-3 border-b border-gray-600 bg-gray-800">
          {/* Text Formatting */}
          <div className="flex items-center gap-1 border-r border-gray-600 pr-2 mr-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => executeCommand('bold')}
              className="h-8 w-8 p-0"
              title="Bold (Ctrl+B)"
            >
              <Bold className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => executeCommand('italic')}
              className="h-8 w-8 p-0"
              title="Italic (Ctrl+I)"
            >
              <Italic className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => executeCommand('underline')}
              className="h-8 w-8 p-0"
              title="Underline (Ctrl+U)"
            >
              <Underline className="h-4 w-4" />
            </Button>
          </div>

          {/* Alignment */}
          <div className="flex items-center gap-1 border-r border-gray-600 pr-2 mr-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => executeCommand('justifyLeft')}
              className="h-8 w-8 p-0"
              title="Align Left"
            >
              <AlignLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => executeCommand('justifyCenter')}
              className="h-8 w-8 p-0"
              title="Align Center"
            >
              <AlignCenter className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => executeCommand('justifyRight')}
              className="h-8 w-8 p-0"
              title="Align Right"
            >
              <AlignRight className="h-4 w-4" />
            </Button>
          </div>

          {/* Lists */}
          <div className="flex items-center gap-1 border-r border-gray-600 pr-2 mr-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => executeCommand('insertUnorderedList')}
              className="h-8 w-8 p-0"
              title="Bullet List"
            >
              <List className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => executeCommand('insertOrderedList')}
              className="h-8 w-8 p-0"
              title="Numbered List"
            >
              <ListOrdered className="h-4 w-4" />
            </Button>
          </div>

          {/* Media & Links */}
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="h-8 w-8 p-0"
              title="Insert Image"
            >
              {isUploading ? <Upload className="h-4 w-4 animate-spin" /> : <Image className="h-4 w-4" />}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={addLink}
              className="h-8 w-8 p-0"
              title="Insert Link"
            >
              <Link className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Constrain images to editor width */}
        <style>{`
          [contenteditable] img { max-width: 100% !important; height: auto !important; display: block; }
        `}</style>

        {/* Editor */}
        <div className="relative">
          <div
            ref={editorRef}
            contentEditable
            onInput={handleContentChange}
            onKeyDown={handleKeyDown}
            className="min-h-[300px] p-4 text-white bg-gray-900 focus:outline-none"
            style={{
              lineHeight: '1.6',
              fontSize: '14px',
              fontFamily: 'system-ui, -apple-system, sans-serif',
            }}
            // Images must never overflow the editor width
            // injected via a <style> tag rendered alongside the editor
            data-placeholder={placeholder}
            suppressContentEditableWarning={true}
          />
          
          {/* Placeholder */}
          {!value && (
            <div className="absolute top-4 left-4 text-gray-400 dark:text-gray-500 pointer-events-none">
              {placeholder}
            </div>
          )}
        </div>

        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileSelect}
          className="hidden"
        />

        {/* Helper text */}
        <div className="px-4 py-2 text-xs text-gray-500 dark:text-gray-400 border-t border-gray-600 bg-gray-800">
          💡 Tip: You can paste images directly from your clipboard, or click the image icon to upload. Max size: 1MB
        </div>
      </CardContent>
    </Card>
  );
}