#!/usr/bin/env tsx
/**
 * Setup Validation Script
 * Run with: pnpm setup:check
 *
 * Checks if your local environment is properly configured to run NextMedal
 */

import * as fs from 'node:fs';
import * as path from 'node:path';

type CheckResult = {
  name: string;
  status: 'pass' | 'fail' | 'warn';
  message: string;
  fix?: string;
};

const results: CheckResult[] = [];

function check(name: string, condition: boolean, message: string, fix?: string): void {
  results.push({
    name,
    status: condition ? 'pass' : 'fail',
    message: condition ? `✅ ${message}` : `❌ ${message}`,
    fix: condition ? undefined : fix,
  });
}

function warn(name: string, condition: boolean, message: string, suggestion?: string): void {
  if (!condition) {
    results.push({
      name,
      status: 'warn',
      message: `⚠️  ${message}`,
      fix: suggestion,
    });
  }
}

console.log('🔍 Validating NextMedal setup...\n');

// Check 1: Node version
const nodeVersion = process.versions.node;
const [majorVersion = 0, minorVersion = 0] = nodeVersion
  .split('.')
  .map((part) => Number.parseInt(part, 10) || 0);
check(
  'Node.js Version',
  majorVersion === 26 && minorVersion >= 13,
  `Node.js ${nodeVersion} is installed`,
  `Node.js ${nodeVersion} is not supported. Use Node.js >=26.13.0 <27 (see .nvmrc). Visit https://nodejs.org/`
);

// Check 2: .env.local exists
const envLocalPath = path.join(process.cwd(), '.env.local');
const envLocalExists = fs.existsSync(envLocalPath);
check(
  '.env.local File',
  envLocalExists,
  '.env.local file exists',
  'Run: cp .env.example .env.local'
);

// Check 3: Required env vars (if .env.local exists)
if (envLocalExists) {
  const envContent = fs.readFileSync(envLocalPath, 'utf-8');
  const envLines = envContent.split('\n');
  const envVars = new Map<string, string>();

  for (const line of envLines) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#')) {
      const [key, ...valueParts] = trimmed.split('=');
      const value = valueParts.join('=');
      if (key && value) {
        envVars.set(key, value);
      }
    }
  }

  check(
    'NEXT_PUBLIC_SANITY_PROJECT_ID',
    !!envVars.get('NEXT_PUBLIC_SANITY_PROJECT_ID')?.trim(),
    'NEXT_PUBLIC_SANITY_PROJECT_ID is set',
    'Get your project ID from https://www.sanity.io/manage'
  );

  check(
    'NEXT_PUBLIC_SANITY_DATASET',
    !!envVars.get('NEXT_PUBLIC_SANITY_DATASET')?.trim(),
    'NEXT_PUBLIC_SANITY_DATASET is set',
    'Set to "production" or your dataset name'
  );

  check(
    'NEXT_PUBLIC_BASE_URL',
    !!envVars.get('NEXT_PUBLIC_BASE_URL')?.trim(),
    'NEXT_PUBLIC_BASE_URL is set',
    'Set to http://localhost:3000 for local development'
  );

  check(
    'SANITY_API_READ_TOKEN',
    !!envVars.get('SANITY_API_READ_TOKEN')?.trim(),
    'SANITY_API_READ_TOKEN is set',
    'Create a Viewer token at https://www.sanity.io/manage → API → Tokens. ' +
      'Set SANITY_API_READ_TOKEN. A NEXT_PUBLIC_ name is copied into public JavaScript.'
  );

  warn(
    'NEXT_PUBLIC_SANITY_BROWSER_TOKEN',
    !envVars.get('NEXT_PUBLIC_SANITY_BROWSER_TOKEN')?.trim(),
    'NEXT_PUBLIC_SANITY_BROWSER_TOKEN is set. Remove it and use SANITY_API_READ_TOKEN.',
    'Delete NEXT_PUBLIC_SANITY_BROWSER_TOKEN from .env.local'
  );
}

// Check 4: node_modules exists
const nodeModulesPath = path.join(process.cwd(), 'node_modules');
check(
  'Dependencies Installed',
  fs.existsSync(nodeModulesPath),
  'node_modules directory exists',
  'Run: pnpm install'
);

// Check 5: pnpm-lock.yaml exists
const pnpmLockPath = path.join(process.cwd(), 'pnpm-lock.yaml');
check(
  'pnpm Lock File',
  fs.existsSync(pnpmLockPath),
  'pnpm-lock.yaml exists (using pnpm package manager)',
  'Install pnpm: npm install -g pnpm'
);

// Check 6: Important directories exist
const srcPath = path.join(process.cwd(), 'src');
check('Source Directory', fs.existsSync(srcPath), 'src/ directory exists');

const sanityConfigPath = path.join(process.cwd(), 'sanity.config.ts');
check('Sanity Config', fs.existsSync(sanityConfigPath), 'Sanity configuration exists');

// Print results
console.log('════════════════════════════════════════\n');

const passed = results.filter((r) => r.status === 'pass').length;
const failed = results.filter((r) => r.status === 'fail').length;
const warned = results.filter((r) => r.status === 'warn').length;

for (const result of results) {
  console.log(result.message);
  if (result.fix) {
    console.log(`   → ${result.fix}\n`);
  }
}

console.log('\n════════════════════════════════════════');
console.log(`\n📊 Summary: ${passed} passed, ${failed} failed, ${warned} warnings\n`);

if (failed === 0) {
  console.log('✨ Setup looks good! Run `pnpm dev` to start the development server.\n');
  console.log('📝 Next steps:');
  console.log('   1. Run: pnpm dev');
  console.log('   2. Open: http://localhost:3000/studio');
  console.log('   3. Create a Page document with slug "index"');
  console.log('   4. Publish it and visit http://localhost:3000\n');
  process.exit(0);
}
console.log('❌ Please fix the failed checks above before running the dev server.\n');
process.exit(1);
