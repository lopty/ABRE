# Team-IT Application: Complete Migration Guide
## From Replit to External Hosting Server

This guide will walk you through the complete process of migrating your Team-IT workplace wellness application from Replit to your own hosting server (like Hostinger).

---

## 📁 **PART 1: Downloading Your Website Files**

### **Method 1: Download as ZIP from Replit**
1. Open your Replit application
2. Click on the **project name** in the top-left corner
3. This opens the spotlight page
4. Look for the **"Download as ZIP"** option
5. Click to download all your project files

### **Method 2: Using Git (Alternative)**
```bash
# If you have Git access, you can clone the repository
git clone [your-replit-git-url]
```

### **What You Get:**
- All source code files (`client/`, `server/`, etc.)
- Configuration files (`package.json`, `vite.config.ts`)
- Assets and images
- Documentation files

---

## 🗄️ **PART 2: Exporting Your Database**

Your Team-IT application uses a PostgreSQL database. Here's how to export it:

### **Step 1: Get Database Credentials**
1. In your Replit application, open the **Database tab**
2. Click on **"Commands"** section
3. Copy these credentials:
   - `DATABASE_URL`
   - `PGHOST`
   - `PGUSER`
   - `PGPASSWORD`
   - `PGDATABASE`

### **Step 2: Export Database Using pgdump**
```bash
# Method 1: Using pgdump command
pg_dump -h [PGHOST] -U [PGUSER] -d [PGDATABASE] > teamit_backup.sql

# Method 2: Complete dump with data
pg_dump -h [PGHOST] -U [PGUSER] -d [PGDATABASE] --data-only > teamit_data.sql

# Method 3: Schema + Data
pg_dump -h [PGHOST] -U [PGUSER] -d [PGDATABASE] --clean --if-exists > teamit_full_backup.sql
```

### **Step 3: Using Drizzle Studio (Alternative)**
1. In Replit Database tool, open **Drizzle Studio**
2. Browse your tables
3. Export data manually for each table you need

### **Database Tables to Export:**
Your Team-IT application contains these key tables:
- `users` (user accounts and profiles)
- `organizations` (company data)
- `branches` (office locations)
- `departments` (organizational structure)
- `tasks` (task management data)
- `messages` (chat and communication)
- `meetings` (meeting records)
- `subscriptions` (billing information)
- Plus any custom tables you've added

---

## 🏗️ **PART 3: Building for Production**

### **Step 1: Clean and Build**
```bash
# Install dependencies
npm install

# Build the project
npm run build
```

### **What This Creates:**
- `dist/public/` - Frontend files (HTML, CSS, JS, images)
- `dist/index.js` - Backend server bundle
- All optimized and minified for production

---

## 🚀 **PART 4: Setting Up on Your Hosting Server**

### **Step 1: Upload Files to Your Server**
Upload these files to your hosting server:
- **`dist/` folder** (entire folder)
- **`package.json`** (for dependencies)
- **`teamit_backup.sql`** (your database export)

### **Step 2: Install Dependencies**
```bash
# On your hosting server
npm install --production
```

### **Step 3: Database Setup**
```bash
# Create new PostgreSQL database on your server
createdb teamit_production

# Import your data
psql -d teamit_production < teamit_backup.sql

# Or if you have separate files:
psql -d teamit_production < teamit_schema.sql
psql -d teamit_production < teamit_data.sql
```

### **Step 4: Environment Variables**
Set these environment variables in your hosting control panel:

```env
NODE_ENV=production
DATABASE_URL=postgresql://username:password@localhost:5432/teamit_production
ANTHROPIC_API_KEY=your_anthropic_api_key
SENDGRID_API_KEY=your_sendgrid_key
MAILGUN_API_KEY=your_mailgun_key
APP_DOMAIN=https://your-domain.com
PORT=5000
```

### **Step 5: Start Your Application**
```bash
# Set the entry point in your hosting control panel to:
node dist/index.js

# Or if using PM2:
pm2 start dist/index.js --name "teamit-app"
```

---

## ⚙️ **PART 5: Hostinger-Specific Setup**

### **For Hostinger VPS/Cloud:**
1. **Upload files via FTP/SFTP**
   - Upload `dist/` folder to `/public_html/` or your app directory
   - Upload `package.json`

2. **Access SSH Terminal**
   - Run `npm install --production`
   - Import database using commands above

3. **Set Node.js Settings**
   - Entry file: `dist/index.js`
   - Node.js version: 18+ recommended

4. **Environment Variables**
   - Add all required environment variables in the control panel

### **For Hostinger Shared Hosting:**
Note: Shared hosting may not support Node.js applications. You'll need VPS or Cloud hosting.

---

## 🔧 **PART 6: Troubleshooting Common Issues**

### **Database Connection Issues**
```bash
# Test database connection
psql -h localhost -U yourusername -d teamit_production -c "SELECT version();"
```

### **Port Issues**
- Make sure port 5000 is available
- Or change port in your hosting settings

### **Permission Issues**
```bash
# Fix file permissions
chmod -R 755 dist/
chmod +x dist/index.js
```

### **Missing Dependencies**
```bash
# If modules are missing
npm install --production --force
```

---

## 📋 **PART 7: Post-Migration Checklist**

✅ **Files Uploaded Successfully**
- [ ] `dist/` folder uploaded
- [ ] `package.json` uploaded  
- [ ] Dependencies installed (`npm install --production`)

✅ **Database Setup Complete**
- [ ] Database created on new server
- [ ] Data imported successfully
- [ ] Database connection tested

✅ **Environment Variables Set**
- [ ] `DATABASE_URL` configured
- [ ] `ANTHROPIC_API_KEY` set
- [ ] `APP_DOMAIN` set to your new domain
- [ ] All other API keys configured

✅ **Application Testing**
- [ ] Application starts without errors
- [ ] Login functionality works
- [ ] Aria AI assistant responds
- [ ] User management works
- [ ] Task creation/assignment works
- [ ] Dashboard displays correctly

---

## 🎯 **PART 8: Key Features to Test**

After migration, test these critical Team-IT features:

### **Authentication & Users**
- [ ] Admin login
- [ ] User creation (single and bulk)
- [ ] Role-based permissions

### **Aria AI Assistant**
- [ ] Chat functionality
- [ ] User creation via AI
- [ ] Task assignment via AI
- [ ] Personalized responses

### **Core Features**
- [ ] Task management
- [ ] Analytics dashboard
- [ ] Email campaigns
- [ ] PDF generation
- [ ] Subscription management

### **Advanced Features**
- [ ] Gamification system
- [ ] Meeting management
- [ ] CRM functionality
- [ ] Performance tracking
- [ ] Burnout prevention system

---

## 🆘 **Emergency Backup Plan**

If something goes wrong during migration:

1. **Keep Replit Version Running**
   - Don't delete your Replit project until new server is 100% working

2. **Database Backup**
   - Create multiple backup files
   - Test imports before going live

3. **Rollback Process**
   - Keep original files
   - Document all changes made
   - Have a restore plan ready

---

## 📞 **Support**

For migration support:
- **Email**: support@teamitsuite.com
- **Issues**: Check application logs for specific error messages
- **Database**: Use PostgreSQL documentation for database-specific issues

---

**Migration Success!** 🎉

Your Team-IT workplace wellness application with Aria AI assistant is now running on your own hosting server, completely independent of the original platform.