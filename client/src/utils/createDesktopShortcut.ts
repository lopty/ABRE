// Utility to create platform-specific desktop shortcuts

export const createDesktopShortcut = (appName: string, url: string, iconUrl: string) => {
  const userAgent = navigator.userAgent.toLowerCase();
  const isWindows = userAgent.includes('windows');
  const isMac = userAgent.includes('mac');
  const isLinux = userAgent.includes('linux');

  if (isWindows) {
    return createWindowsShortcut(appName, url, iconUrl);
  } else if (isMac) {
    return createMacShortcut(appName, url);
  } else if (isLinux) {
    return createLinuxShortcut(appName, url, iconUrl);
  } else {
    return createGenericShortcut(appName, url);
  }
};

const createWindowsShortcut = (appName: string, url: string, iconUrl: string) => {
  const shortcutContent = `[InternetShortcut]
URL=${url}
IconFile=${iconUrl}
IconIndex=0
HotKey=0
IDList=
[{000214A0-0000-0000-C000-000000000046}]
Prop3=19,11`;

  return {
    content: shortcutContent,
    filename: `${appName}.url`,
    instructions: `Your Windows desktop shortcut has been downloaded!

To use it:
1. Find "${appName}.url" in your Downloads folder
2. Copy or move it to your Desktop
3. Double-click to open ${appName}

The shortcut will open in your default browser. For a full app experience, look for the install icon (⊕) in your browser's address bar.`
  };
};

const createMacShortcut = (appName: string, url: string) => {
  const shortcutContent = `#!/bin/bash
open "${url}"`;

  return {
    content: shortcutContent,
    filename: `${appName}.command`,
    instructions: `Your Mac shortcut has been downloaded!

To use it:
1. Find "${appName}.command" in your Downloads folder
2. Move it to your Desktop or Applications folder
3. Double-click to open ${appName}

Note: You may need to make the file executable by running:
chmod +x "${appName}.command"

Or create a web shortcut by dragging the URL from your browser to the desktop.`
  };
};

const createLinuxShortcut = (appName: string, url: string, iconUrl: string) => {
  const shortcutContent = `[Desktop Entry]
Version=1.0
Type=Application
Name=${appName}
Comment=Launch ${appName}
Exec=xdg-open "${url}"
Icon=${iconUrl}
Terminal=false
Categories=Network;WebBrowser;`;

  return {
    content: shortcutContent,
    filename: `${appName}.desktop`,
    instructions: `Your Linux desktop file has been downloaded!

To use it:
1. Find "${appName}.desktop" in your Downloads folder
2. Copy it to your Desktop or ~/.local/share/applications/
3. Make it executable: chmod +x "${appName}.desktop"
4. Double-click to launch ${appName}

For desktop placement, you may need to right-click and select "Allow Launching" or trust the desktop file.`
  };
};

const createGenericShortcut = (appName: string, url: string) => {
  const shortcutContent = `# ${appName} - Quick Access

## Direct Link
${url}

## Creating Desktop Shortcuts

### Windows:
1. Right-click on desktop → "New" → "Shortcut"
2. Enter URL: ${url}
3. Name it "${appName}"

### Mac:
1. Open Safari/Chrome and visit: ${url}
2. Drag URL from address bar to desktop
3. Rename to "${appName}"

### Linux:
1. Create new file on desktop: ${appName}.desktop
2. Add these contents:
[Desktop Entry]
Name=${appName}
Exec=xdg-open "${url}"
Type=Application
Terminal=false

### Mobile:
1. Visit ${url} in your mobile browser
2. Android: Chrome menu → "Add to Home screen"
3. iOS: Share button → "Add to Home Screen"

## PWA Installation
For the best desktop app experience:
1. Visit ${url}
2. Look for install icon (⊕) in browser address bar
3. Click to install as desktop application`;

  return {
    content: shortcutContent,
    filename: `${appName} - Setup Guide.txt`,
    instructions: `Setup guide downloaded! Check your Downloads folder for detailed instructions on creating shortcuts for your operating system.`
  };
};

export const downloadShortcut = (shortcut: ReturnType<typeof createDesktopShortcut>) => {
  const blob = new Blob([shortcut.content], { type: 'text/plain' });
  const url = window.URL.createObjectURL(blob);
  
  const link = document.createElement('a');
  link.href = url;
  link.download = shortcut.filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
  
  return shortcut.instructions;
};