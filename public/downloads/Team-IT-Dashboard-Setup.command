#!/bin/bash

echo "==============================================="
echo "    ABRE Dashboard Installer v1.0"
echo "==============================================="
echo ""
echo "Installing ABRE Dashboard..."
echo ""

# Create Applications directory entry
mkdir -p "/Applications/ABRE Dashboard.app/Contents/MacOS"
mkdir -p "/Applications/ABRE Dashboard.app/Contents/Resources"

# Create Info.plist
cat > "/Applications/ABRE Dashboard.app/Contents/Info.plist" << 'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>CFBundleExecutable</key>
    <string>ABRE Dashboard</string>
    <key>CFBundleIconFile</key>
    <string>team-it-icon</string>
    <key>CFBundleIdentifier</key>
    <string>com.teamit.dashboard</string>
    <key>CFBundleName</key>
    <string>ABRE Dashboard</string>
    <key>CFBundleVersion</key>
    <string>1.0</string>
    <key>CFBundleShortVersionString</key>
    <string>1.0</string>
    <key>CFBundlePackageType</key>
    <string>APPL</string>
</dict>
</plist>
EOF

# Create executable script
cat > "/Applications/ABRE Dashboard.app/Contents/MacOS/ABRE Dashboard" << 'EOF'
#!/bin/bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --app=https://albaselrealestate.ae/dashboard --window-size=1200,800 --user-data-dir="$HOME/Library/Application Support/TeamIT" > /dev/null 2>&1 &
EOF

# Make executable
chmod +x "/Applications/ABRE Dashboard.app/Contents/MacOS/ABRE Dashboard"

# Download icon if curl is available
if command -v curl >/dev/null 2>&1; then
    curl -s -o "/Applications/ABRE Dashboard.app/Contents/Resources/team-it-icon.png" "https://albaselrealestate.ae/team-it-icon.png"
fi

echo ""
echo "==============================================="
echo "   ABRE Dashboard installed successfully!"
echo "==============================================="
echo ""
echo "You can now find ABRE Dashboard in your Applications folder."
echo "To uninstall, simply delete the app from Applications."
echo ""
read -p "Press Enter to continue..."