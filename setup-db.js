#!/usr/bin/env node
const { execSync } = require('child_process');

console.log('🔧 Setting up database...\n');

try {
  console.log('📊 Pushing schema to database...');
  execSync('npx prisma db push --skip-generate', { stdio: 'inherit' });
  
  console.log('\n✅ Schema pushed successfully!\n');
  
  console.log('🌱 Running seed...');
  execSync('npm run prisma:seed', { stdio: 'inherit' });
  
  console.log('\n✅ Database setup complete!');
} catch (error) {
  console.error('\n❌ Setup failed:', error.message);
  process.exit(1);
}
