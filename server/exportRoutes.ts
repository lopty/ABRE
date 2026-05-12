import { Router } from 'express';
import { db } from './db';
import { sql } from 'drizzle-orm';

const router = Router();

// Export database as JSON
router.get('/export/json', async (req, res) => {
  try {
    console.log('📄 Starting JSON database export...');

    const exportData: any = {
      exportDate: new Date().toISOString(),
      database: 'postgresql-neon',
      tables: {}
    };

    // Get all table names from the database
    const tables = await db.execute(sql`
      SELECT tablename 
      FROM pg_tables 
      WHERE schemaname = 'public' 
      ORDER BY tablename;
    `);

    console.log(`📋 Found ${tables.length} tables to export`);

    // Export each table
    for (const table of tables) {
      const tableName = table.tablename as string;
      console.log(`🔄 Exporting: ${tableName}`);
      
      try {
        const data = await db.execute(sql.raw(`SELECT * FROM "${tableName}"`));
        exportData.tables[tableName] = data;
        console.log(`✅ ${tableName}: ${data.length} records`);
      } catch (error) {
        console.log(`⚠️  ${tableName}: Export failed - ${error}`);
        exportData.tables[tableName] = { error: `Failed to export: ${error}` };
      }
    }

    // Set headers for file download
    const filename = `database_export_${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    
    console.log('📁 Sending export file...');
    res.json(exportData);

  } catch (error) {
    console.error('❌ Export failed:', error);
    res.status(500).json({ 
      error: 'Database export failed', 
      details: error instanceof Error ? error.message : 'Unknown error' 
    });
  }
});

// Export database as SQL
router.get('/export/sql', async (req, res) => {
  try {
    console.log('🗄️  Starting SQL database export...');

    let sqlExport = '-- Database Export SQL\\n';
    sqlExport += `-- Generated on: ${new Date().toISOString()}\\n`;
    sqlExport += `-- Database: PostgreSQL (Neon)\\n\\n`;

    // Get all table names
    const tables = await db.execute(sql`
      SELECT tablename 
      FROM pg_tables 
      WHERE schemaname = 'public' 
      ORDER BY tablename;
    `);

    console.log(`📋 Found ${tables.length} tables to export`);

    // Export each table
    for (const table of tables) {
      const tableName = table.tablename as string;
      console.log(`🔄 Exporting: ${tableName}`);
      
      try {
        const data = await db.execute(sql.raw(`SELECT * FROM "${tableName}"`));
        
        sqlExport += `\\n-- Table: ${tableName} (${data.length} records)\\n`;
        
        if (data.length > 0) {
          // Get column names from first row
          const columns = Object.keys(data[0]);
          
          sqlExport += `DELETE FROM "${tableName}";\\n`;
          sqlExport += `INSERT INTO "${tableName}" (${columns.map(col => `"${col}"`).join(', ')}) VALUES\\n`;
          
          const values = data.map((row: any, index: number) => {
            const rowValues = columns.map(col => {
              const value = row[col];
              if (value === null) return 'NULL';
              if (typeof value === 'string') return `'${value.replace(/'/g, "''")}'`;
              if (value instanceof Date) return `'${value.toISOString()}'`;
              if (typeof value === 'object') return `'${JSON.stringify(value).replace(/'/g, "''")}'`;
              return value;
            });
            return `  (${rowValues.join(', ')})${index === data.length - 1 ? ';' : ','}`;
          });
          
          sqlExport += values.join('\\n') + '\\n';
        } else {
          sqlExport += `-- No data in ${tableName}\\n`;
        }

        console.log(`✅ ${tableName}: ${data.length} records exported`);
      } catch (error) {
        console.log(`⚠️  ${tableName}: Export failed - ${error}`);
        sqlExport += `-- ERROR: Failed to export ${tableName}: ${error}\\n`;
      }
    }

    // Set headers for file download
    const filename = `database_export_${new Date().toISOString().replace(/[:.]/g, '-')}.sql`;
    res.setHeader('Content-Type', 'application/sql');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    
    console.log('📁 Sending SQL export file...');
    res.send(sqlExport);

  } catch (error) {
    console.error('❌ SQL export failed:', error);
    res.status(500).json({ 
      error: 'Database SQL export failed', 
      details: error instanceof Error ? error.message : 'Unknown error' 
    });
  }
});

// Get database statistics
router.get('/stats', async (req, res) => {
  try {
    // Get table list with row counts
    const stats = await db.execute(sql`
      SELECT 
        schemaname,
        tablename,
        n_live_tup as row_count
      FROM pg_stat_user_tables 
      ORDER BY n_live_tup DESC;
    `);

    // Get total database size
    const sizeResult = await db.execute(sql`
      SELECT pg_size_pretty(pg_database_size(current_database())) as database_size;
    `);

    res.json({
      tables: stats,
      totalSize: sizeResult[0]?.database_size || 'Unknown',
      exportDate: new Date().toISOString()
    });

  } catch (error) {
    console.error('❌ Stats failed:', error);
    res.status(500).json({ 
      error: 'Failed to get database statistics', 
      details: error instanceof Error ? error.message : 'Unknown error' 
    });
  }
});

export default router;