import React, { useState } from 'react';
import { Button } from '../components/ui/button';
import { Download, Monitor, Smartphone, Globe, Shield, ExternalLink, Folder, MousePointer } from 'lucide-react';

const DownloadAppReal = () => {
  const [isGenerating, setIsGenerating] = useState(false);

  const downloadWindowsApp = () => {
    setIsGenerating(true);
    
    // Direct download of the actual Windows app
    window.open('https://github.com/lopty/Team-IT-Suite/releases/download/v1.0.0/Team.IT.Suite-win32-x64.zip', '_blank');
    
    setTimeout(() => setIsGenerating(false), 1000);
  };

  return (
    <div className="min-h-screen bg-gray-900">
      <div className="container mx-auto px-4 py-16 max-w-4xl">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-3xl font-semibold text-white mb-4">
            Download Team-IT Desktop App
          </h1>
          <p className="text-gray-400 mb-4">
            Get the real Team-IT desktop application for Windows.
          </p>
          <p className="text-sm text-gray-500 dark:text-gray-500">
            No more browser tabs - A true native Windows desktop app built with Electron.
          </p>
        </div>

        {/* Windows App Download */}
        <div className="max-w-2xl mx-auto mb-12">
          <div className="text-center p-12 border rounded-lg hover:shadow-lg transition-shadow bg-gradient-to-b from-blue-50 to-blue-100 dark:from-blue-900/20 dark:to-blue-800/20">
            <Monitor className="h-20 w-20 mx-auto mb-8 text-blue-600" />
            <h3 className="text-2xl font-semibold text-white mb-4">
              Team-IT Windows Desktop App
            </h3>
            <p className="text-gray-400 mb-8 text-lg">
              True native Windows desktop application with complete functionality
            </p>
            <Button 
              onClick={downloadWindowsApp}
              disabled={isGenerating}
              className="bg-blue-600 hover:bg-blue-700 text-white py-4 px-8 text-xl font-medium"
            >
              {isGenerating ? (
                <>Starting Download...</>
              ) : (
                <>
                  <Download className="h-6 w-6 mr-3" />
                  Download Windows App
                </>
              )}
            </Button>
            <p className="text-sm text-gray-500 mt-4">
              Downloads as ZIP file (approx. 150MB) - Extract and run the .exe file
            </p>
          </div>
        </div>

        {/* Benefits */}
        <div className="bg-gray-800 rounded-lg p-8 mb-8">
          <h2 className="text-xl font-semibold text-white mb-6 text-center">
            Why Use the Desktop App?
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="text-center">
              <Shield className="h-8 w-8 mx-auto mb-3 text-blue-600" />
              <h3 className="font-medium text-white mb-2">
                Dedicated Experience
              </h3>
              <p className="text-sm text-gray-400">
                Runs independently without browser tabs or distractions
              </p>
            </div>
            <div className="text-center">
              <Globe className="h-8 w-8 mx-auto mb-3 text-green-600" />
              <h3 className="font-medium text-white mb-2">
                Always Accessible
              </h3>
              <p className="text-sm text-gray-400">
                Launch directly from desktop, taskbar, or start menu
              </p>
            </div>
            <div className="text-center">
              <Monitor className="h-8 w-8 mx-auto mb-3 text-purple-600" />
              <h3 className="font-medium text-white mb-2">
                Native Integration
              </h3>
              <p className="text-sm text-gray-400">
                Integrates with your operating system like any other app
              </p>
            </div>
          </div>
        </div>

        {/* Installation Instructions */}
        <div className="mb-12">
          <h3 className="text-2xl font-semibold text-white mb-6 text-center">
            How to Install & Use
          </h3>
          
          {/* Windows Instructions */}
          <div className="p-6 bg-blue-900/20 rounded-lg border-l-4 border-blue-500">
            <h4 className="text-lg font-semibold text-white mb-4 flex items-center">
              <Monitor className="h-5 w-5 mr-2 text-blue-600" />
              Windows Installation Guide
            </h4>
            
            <div className="space-y-6">
              <div>
                <h5 className="font-medium text-white mb-3 flex items-center">
                  <Download className="h-4 w-4 mr-2" />
                  Step 1: Download & Extract
                </h5>
                <ol className="text-sm text-gray-300 space-y-2 list-decimal list-inside ml-6">
                  <li>Click the download button above to get the ZIP file</li>
                  <li>Wait for the download to complete (about 150MB)</li>
                  <li>Find the downloaded ZIP file in your Downloads folder</li>
                  <li>Right-click the ZIP file and select <strong>"Extract All..."</strong></li>
                  <li>Choose where to extract (Desktop or Documents folder work well)</li>
                  <li>Click <strong>"Extract"</strong> to unzip the files</li>
                </ol>
              </div>
              
              <div>
                <h5 className="font-medium text-white mb-3 flex items-center">
                  <MousePointer className="h-4 w-4 mr-2" />
                  Step 2: Run the Application
                </h5>
                <ol className="text-sm text-gray-300 space-y-2 list-decimal list-inside ml-6">
                  <li>Open the extracted folder</li>
                  <li>Look for the <strong>Team IT Suite.exe</strong> file</li>
                  <li>Double-click the .exe file to launch Team-IT</li>
                  <li>The app will open in its own window, separate from your browser</li>
                </ol>
              </div>
              
              <div>
                <h5 className="font-medium text-white mb-3 flex items-center">
                  <Folder className="h-4 w-4 mr-2" />
                  Step 3: Create Desktop Shortcut (Optional)
                </h5>
                <ol className="text-sm text-gray-300 space-y-2 list-decimal list-inside ml-6">
                  <li>Right-click on the <strong>Team IT Suite.exe</strong> file</li>
                  <li>Select <strong>"Send to"</strong> → <strong>"Desktop (create shortcut)"</strong></li>
                  <li>You'll now have a desktop shortcut for easy access</li>
                  <li>You can also pin it to your taskbar by right-clicking the shortcut</li>
                </ol>
              </div>
            </div>
            
            <div className="mt-6 p-4 bg-green-900/20 rounded-lg">
              <h5 className="font-medium text-green-300 mb-2">
                ✓ What You'll Get:
              </h5>
              <ul className="text-sm text-green-700 dark:text-green-400 space-y-1">
                <li>• Native Windows app that runs without a browser</li>
                <li>• Desktop icon and taskbar integration</li>
                <li>• Faster performance and better user experience</li>
                <li>• All Team-IT features working perfectly</li>
              </ul>
            </div>
          </div>
        </div>

        {/* FAQ */}
        <div className="border rounded-lg p-6">
          <h3 className="text-lg font-semibold text-white mb-4">
            Frequently Asked Questions
          </h3>
          <div className="space-y-4">
            <div>
              <h4 className="font-medium text-white mb-1">
                Is this safe to download?
              </h4>
              <p className="text-sm text-gray-400">
                Yes, this is the official Team-IT desktop app built with Electron. It's the same app you use in your browser, just packaged as a native Windows application.
              </p>
            </div>
            <div>
              <h4 className="font-medium text-white mb-1">
                Do I need to uninstall anything?
              </h4>
              <p className="text-sm text-gray-400">
                No installation required! Just extract and run. To remove it, simply delete the extracted folder and any shortcuts you created.
              </p>
            </div>
            <div>
              <h4 className="font-medium text-white mb-1">
                Will my data sync between the web and desktop app?
              </h4>
              <p className="text-sm text-gray-400">
                Yes! The desktop app connects to the same servers, so all your data, tasks, and settings are perfectly synchronized.
              </p>
            </div>
            <div>
              <h4 className="font-medium text-white mb-1">
                What about Mac support?
              </h4>
              <p className="text-sm text-gray-400">
                Mac support is coming soon! For now, Mac users can continue using Team-IT in their browser.
              </p>
            </div>
          </div>
        </div>

        {/* Footer note */}
        <div className="text-center mt-8">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Need help? Contact our support team or continue using Team-IT in your browser.
          </p>
        </div>
      </div>
    </div>
  );
};

export default DownloadAppReal;